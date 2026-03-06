import { Router } from 'express';
import { query, withTransaction } from '../db.js';
import { acquireLock, releaseLock } from '../redis.js';
import { nanoid } from 'nanoid';
import { addConfirmationEmail, addReminderEmail, addFollowUpEmail } from '../queues/emailQueue.js';
import { config } from '../config.js';

const router = Router();

// 获取可预约时段 (考虑 buffer、假期、已预约)
router.get('/slots', async (req, res) => {
  try {
    const { therapist_id, date } = req.query;
    if (!therapist_id || !date) {
      return res.status(400).json({ error: '缺少 therapist_id 或 date' });
    }
    const startOfDay = new Date(date + 'T00:00:00Z');
    const endOfDay = new Date(date + 'T23:59:59Z');

    const result = await query(`
      SELECT s.id, s.start_time, s.end_time, s.status
      FROM slots s
      WHERE s.therapist_id = $1
        AND s.start_time >= $2
        AND s.start_time <= $3
        AND s.status = 'available'
        AND NOT EXISTS (
          SELECT 1 FROM therapist_unavailable u
          WHERE u.therapist_id = s.therapist_id
            AND u.start_time <= s.start_time AND u.end_time >= s.end_time
        )
      ORDER BY s.start_time
    `, [therapist_id, startOfDay, endOfDay]);

    res.json({ slots: result.rows });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: '获取时段失败' });
  }
});

// 预留槽位 (Reserved) - 顾客选时后先锁定
router.post('/reserve', async (req, res) => {
  const { slot_id } = req.body;
  if (!slot_id) return res.status(400).json({ error: '缺少 slot_id' });

  const lockId = await acquireLock(slot_id);
  if (!lockId) {
    return res.status(409).json({ error: '该时段正在被他人预约，请稍后重试' });
  }

  try {
    const result = await query(
      `UPDATE slots 
       SET status = 'reserved', reserved_until = NOW() + INTERVAL '${config.reservationTimeoutMinutes} minutes', updated_at = NOW()
       WHERE id = $1 AND status = 'available'
       RETURNING id, start_time, end_time`,
      [slot_id]
    );

    if (result.rows.length === 0) {
      await releaseLock(slot_id, lockId);
      return res.status(409).json({ error: '该时段已被占用' });
    }

    res.json({
      success: true,
      slot: result.rows[0],
      expires_in: config.reservationTimeoutMinutes * 60,
    });
  } catch (err) {
    await releaseLock(slot_id, lockId);
    console.error(err);
    res.status(500).json({ error: '预留失败' });
  } finally {
    await releaseLock(slot_id, lockId);
  }
});

// 创建预约 (完整流程：创建患者 -> 创建预约 -> 发邮件)
router.post('/', async (req, res) => {
  const { slot_id, service_id, therapist_id, patient, notes } = req.body;
  if (!slot_id || !service_id || !therapist_id || !patient) {
    return res.status(400).json({ error: '缺少必填字段' });
  }
  const { name, email, phone, patient_name, patient_dob, relationship } = patient;
  if (!name || !email || !phone) {
    return res.status(400).json({ error: '请填写联系人姓名、邮箱、电话' });
  }

  const lockId = await acquireLock(slot_id);
  if (!lockId) {
    return res.status(409).json({ error: '该时段正在被他人预约' });
  }

  try {
    const result = await withTransaction(async (client) => {
      // 检查 slot 状态
      const slotCheck = await client.query(
        `SELECT id, start_time, end_time, status FROM slots WHERE id = $1 FOR UPDATE`,
        [slot_id]
      );
      const slot = slotCheck.rows[0];
      if (!slot) throw new Error('时段不存在');
      if (slot.status !== 'available' && slot.status !== 'reserved') {
        throw new Error('该时段不可预约');
      }

      // 创建或查找患者
      let patientRes = await client.query(
        `SELECT id FROM patients WHERE email = $1 LIMIT 1`,
        [email]
      );
      let patientId;
      if (patientRes.rows.length > 0) {
        patientId = patientRes.rows[0].id;
        await client.query(
          `UPDATE patients SET name=$1, phone=$2, patient_name=$3, patient_dob=$4, relationship=$5, updated_at=NOW() WHERE id=$6`,
          [name, phone, patient_name || null, patient_dob || null, relationship || null, patientId]
        );
      } else {
        patientRes = await client.query(
          `INSERT INTO patients (name, email, phone, patient_name, patient_dob, relationship) 
           VALUES ($1, $2, $3, $4, $5, $6) RETURNING id`,
          [name, email, phone, patient_name || null, patient_dob || null, relationship || null]
        );
        patientId = patientRes.rows[0].id;
      }

      const cancelToken = nanoid(32);

      // 创建预约并更新 slot
      const appRes = await client.query(
        `INSERT INTO appointments (patient_id, therapist_id, service_id, slot_id, status, notes, cancel_token)
         VALUES ($1, $2, $3, $4, 'confirmed', $5, $6)
         RETURNING id, status, created_at`,
        [patientId, therapist_id, service_id, slot_id, notes || null, cancelToken]
      );
      const appointment = appRes.rows[0];

      await client.query(
        `UPDATE slots SET status = 'booked', reserved_until = NULL, updated_at = NOW() WHERE id = $1`,
        [slot_id]
      );

      return { appointment, patientId, slot, cancelToken };
    });

    const { appointment, patientId, slot } = result;

    // 异步发送邮件
    const [patientRow, serviceRow, therapistRow] = await Promise.all([
      query('SELECT name, email FROM patients WHERE id = $1', [patientId]),
      query('SELECT name, duration_minutes FROM services WHERE id = $1', [service_id]),
      query('SELECT name FROM therapists WHERE id = $1', [therapist_id]),
    ]);

    const emailData = {
      appointment: { id: appointment.id, cancel_token: result.cancelToken },
      patient: patientRow.rows[0],
      service: serviceRow.rows[0],
      slot: slot,
      therapist: therapistRow.rows[0],
    };
    await addConfirmationEmail(emailData);

    const reminderDelay = Math.max(0, new Date(slot.start_time).getTime() - Date.now() - 24 * 60 * 60 * 1000);
    if (reminderDelay > 0) {
      await addReminderEmail(emailData, reminderDelay);
    }

    res.status(201).json({
      success: true,
      appointment: {
        id: appointment.id,
        status: appointment.status,
        created_at: appointment.created_at,
      },
    });
  } catch (err) {
    console.error(err);
    res.status(400).json({ error: err.message || '预约失败' });
  } finally {
    await releaseLock(slot_id, lockId);
  }
});

// 取消预约 (通过 token)
router.post('/cancel', async (req, res) => {
  const { token } = req.body;
  if (!token) return res.status(400).json({ error: '缺少取消链接 token' });

  const result = await withTransaction(async (client) => {
    const app = await client.query(
      `SELECT a.id, a.slot_id, s.start_time FROM appointments a JOIN slots s ON a.slot_id = s.id 
       WHERE a.cancel_token = $1 AND a.status IN ('pending','confirmed')`,
      [token]
    );
    if (app.rows.length === 0) throw new Error('预约不存在或已取消');
    const { id, slot_id, start_time } = app.rows[0];
    const hoursUntil = (new Date(start_time) - Date.now()) / (60 * 60 * 1000);
    if (hoursUntil < 24) throw new Error('需至少提前 24 小时取消');

    await client.query(
      `UPDATE appointments SET status='canceled', canceled_at=NOW(), updated_at=NOW() WHERE id=$1`,
      [id]
    );
    await client.query(
      `UPDATE slots SET status='available', reserved_until=NULL, updated_at=NOW() WHERE id=$1`,
      [slot_id]
    );
    return { id };
  }).catch((e) => ({ err: e.message }));

  if (result.err) {
    return res.status(400).json({ error: result.err });
  }
  res.json({ success: true, message: '已取消预约' });
});

// 治疗师：更新预约状态
router.patch('/:id/status', async (req, res) => {
  const { id } = req.params;
  const { status } = req.body;
  const allowed = ['pending', 'confirmed', 'completed', 'canceled', 'no_show'];
  if (!allowed.includes(status)) {
    return res.status(400).json({ error: '无效状态' });
  }

  const result = await query(
    `UPDATE appointments SET status=$1, updated_at=NOW() WHERE id=$2 RETURNING id`,
    [status, id]
  );
  if (result.rows.length === 0) {
    return res.status(404).json({ error: '预约不存在' });
  }

  if (status === 'completed') {
    const app = await query(`SELECT a.id, a.patient_id, a.service_id, a.therapist_id, s.start_time, s.end_time
      FROM appointments a JOIN slots s ON a.slot_id = s.id WHERE a.id=$1`, [id]);
    const r = app.rows[0];
    const followUpDelay = Math.max(0, new Date(r.end_time).getTime() - Date.now() + 2 * 60 * 60 * 1000);
    const details = await getAppointmentDetailsForEmail(id);
    if (details) await addFollowUpEmail(details, followUpDelay);
  }

  res.json({ success: true, appointment: result.rows[0] });
});

async function getAppointmentDetailsForEmail(appointmentId) {
  const res = await query(`
    SELECT a.id, a.cancel_token, p.name as patient_name, p.email as patient_email,
           srv.name as service_name, s.start_time, s.end_time, t.name as therapist_name
    FROM appointments a
    JOIN patients p ON a.patient_id = p.id
    JOIN services srv ON a.service_id = srv.id
    JOIN slots s ON a.slot_id = s.id
    JOIN therapists t ON a.therapist_id = t.id
    WHERE a.id = $1
  `, [appointmentId]);
  const r = res.rows[0];
  if (!r) return null;
  return {
    appointment: { id: r.id, cancel_token: r.cancel_token },
    patient: { name: r.patient_name, email: r.patient_email },
    service: { name: r.service_name },
    slot: { start_time: r.start_time, end_time: r.end_time },
    therapist: { name: r.therapist_name },
  };
}

export default router;
