import { Router } from 'express';
import { query } from '../db.js';

const router = Router();

// 今日预约
router.get('/today', async (req, res) => {
  try {
    const { therapist_id } = req.query;
    let sql = `
      SELECT a.id, a.status, a.notes, a.created_at,
             p.name as patient_name, p.phone, p.patient_name as recipient_name,
             srv.name as service_name, srv.duration_minutes,
             s.start_time, s.end_time
      FROM appointments a
      JOIN patients p ON a.patient_id = p.id
      JOIN services srv ON a.service_id = srv.id
      JOIN slots s ON a.slot_id = s.id
      WHERE (s.start_time AT TIME ZONE 'Australia/Canberra')::date = (NOW() AT TIME ZONE 'Australia/Canberra')::date
        AND a.status NOT IN ('canceled')
    `;
    const params = [];
    if (therapist_id) {
      sql += ' AND a.therapist_id = $1';
      params.push(therapist_id);
    }
    sql += ' ORDER BY s.start_time';
    const result = await query(sql, params);
    res.json(result.rows);
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: '获取今日预约失败' });
  }
});

// 财务报表 - 本周/本月收入
router.get('/revenue', async (req, res) => {
  try {
    const { period = 'week' } = req.query;
    const interval = period === 'month' ? '30 days' : '7 days';
    const result = await query(`
      SELECT 
        COUNT(*) as count,
        COALESCE(SUM(srv.price_cents), 0) as total_cents
      FROM appointments a
      JOIN services srv ON a.service_id = srv.id
      WHERE a.status = 'completed'
        AND a.updated_at >= NOW() - INTERVAL '${interval}'
    `);
    const row = result.rows[0];
    res.json({
      count: parseInt(row.count, 10),
      total_cents: parseInt(row.total_cents, 10),
      total_dollars: (row.total_cents / 100).toFixed(2),
    });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: '获取收入失败' });
  }
});

// 患者画像 - 某患者的预约历史
router.get('/patient/:id', async (req, res) => {
  try {
    const { id } = req.params;
    const patient = await query(
      'SELECT id, name, email, phone, patient_name, patient_dob, relationship, notes FROM patients WHERE id = $1',
      [id]
    );
    if (patient.rows.length === 0) {
      return res.status(404).json({ error: '患者不存在' });
    }
    const history = await query(`
      SELECT a.id, a.status, a.notes, a.created_at,
             srv.name as service_name, s.start_time
      FROM appointments a
      JOIN services srv ON a.service_id = srv.id
      JOIN slots s ON a.slot_id = s.id
      WHERE a.patient_id = $1
      ORDER BY s.start_time DESC
      LIMIT 20
    `, [id]);
    res.json({
      patient: patient.rows[0],
      appointments: history.rows,
    });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: '获取患者信息失败' });
  }
});

export default router;
