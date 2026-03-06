/**
 * 定时任务调度器
 * - 释放超时 Reserved
 * - 24h 提醒
 * - 治疗后 2h 跟进
 */
import { query } from '../db.js';
import { addReminderEmail, addFollowUpEmail } from '../queues/emailQueue.js';
import { releaseExpiredReservations } from './reserveTimeout.js';

const RUN_INTERVAL_MS = 60 * 1000; // 每分钟

async function runReminders() {
  // 24小时后开始的 confirmed 预约 (简化版，生产环境可加 email_log 防重复)
  const reminders = await query(`
    SELECT a.id
    FROM appointments a
    JOIN slots s ON a.slot_id = s.id
    WHERE a.status = 'confirmed'
      AND s.start_time BETWEEN NOW() + INTERVAL '23 hours' AND NOW() + INTERVAL '25 hours'
  `);

  for (const row of reminders.rows) {
    const full = await getAppointmentDetails(row.id);
    if (full) {
      const delay = new Date(full.slot.start_time).getTime() - Date.now() - 24 * 60 * 60 * 1000;
      if (delay > 0) {
        await addReminderEmail(full, delay);
      } else {
        await addReminderEmail(full);
      }
    }
  }
}

async function runFollowUps() {
  // 2小时前结束的 completed 预约
  const followUps = await query(`
    SELECT a.id FROM appointments a
    JOIN slots s ON a.slot_id = s.id
    WHERE a.status = 'completed'
      AND s.end_time BETWEEN NOW() - INTERVAL '2 hours 10 min' AND NOW() - INTERVAL '1 hour 50 min'
  `);
  // 简化：不重复发送，可加 email_log 表
  for (const row of followUps.rows) {
    const full = await getAppointmentDetails(row.id);
    if (full) await addFollowUpEmail(full);
  }
}

async function getAppointmentDetails(appointmentId) {
  const res = await query(`
    SELECT a.*, p.name as patient_name, p.email as patient_email, p.phone as patient_phone,
           srv.name as service_name, srv.duration_minutes,
           s.start_time, s.end_time,
           t.name as therapist_name, t.email as therapist_email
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

async function tick() {
  try {
    await releaseExpiredReservations();
    // 可选：runReminders(); runFollowUps();
  } catch (err) {
    console.error('Scheduler error:', err);
  }
}

export function startScheduler() {
  tick();
  setInterval(tick, RUN_INTERVAL_MS);
  console.log('Scheduler started (reserve timeout every 1 min)');
}
