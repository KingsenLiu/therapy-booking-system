import nodemailer from 'nodemailer';
import ics from 'ics';
import { config } from '../config.js';

const transporter = nodemailer.createTransport({
  host: config.email.host,
  port: config.email.port,
  secure: false,
  auth: config.email.user ? { user: config.email.user, pass: config.email.pass } : undefined,
});

function formatTime(isoString) {
  return new Date(isoString).toLocaleString('zh-CN', {
    timeZone: 'Australia/Canberra',
    dateStyle: 'full',
    timeStyle: 'short',
  });
}

function createIcsAttachment(slot, service, therapist) {
  const start = new Date(slot.start_time);
  const durationMins = service.duration_minutes || 60;
  const event = {
    start: [start.getFullYear(), start.getMonth() + 1, start.getDate(), start.getHours(), start.getMinutes()],
    duration: { minutes: durationMins },
    title: `言语治疗预约 - ${service.name}`,
    description: `治疗师: ${therapist.name}\n地点: 请查看确认邮件`,
    location: 'Canberra, ACT',
  };
  const { error, value } = ics.createEvent(event);
  if (error) return null;
  return {
    filename: 'appointment.ics',
    content: value,
  };
}

const baseHtml = (content) => `
<!DOCTYPE html>
<html>
<head><meta charset="utf-8"><style>
  body{font-family:system-ui,sans-serif;line-height:1.6;color:#333;max-width:600px;margin:0 auto;padding:20px}
  .card{background:#f8fafc;border-radius:12px;padding:24px;margin:16px 0}
  .highlight{color:#0ea5e9;font-weight:600}
  .footer{color:#64748b;font-size:12px;margin-top:24px}
  a{color:#0ea5e9}
</style></head>
<body>${content}</body>
</html>`;

export async function sendConfirmationEmail({ appointment, patient, service, slot, therapist }) {
  const cancelUrl = `${config.appUrl}/cancel?token=${appointment.cancel_token}`;
  const icsAttachment = createIcsAttachment(slot, service, therapist);
  const attachments = icsAttachment ? [icsAttachment] : [];

  const html = baseHtml(`
    <h2>预约确认</h2>
    <p>尊敬的 ${patient.name}，您的言语治疗预约已确认。</p>
    <div class="card">
      <p><strong>服务项目：</strong>${service.name}</p>
      <p><strong>治疗师：</strong>${therapist.name}</p>
      <p><strong>预约时间：</strong><span class="highlight">${formatTime(slot.start_time)}</span></p>
      <p><strong>时长：</strong>${service.duration_minutes} 分钟</p>
      <p><strong>地点：</strong>请提前联系诊所获取具体地址或 Zoom 链接</p>
    </div>
    <p>📅 附件中包含 .ics 日历文件，您可将其添加到 Google Calendar 或 Outlook。</p>
    <p><strong>取消政策：</strong>如需取消，请至少提前 24 小时点击：<a href="${cancelUrl}">取消预约</a></p>
    <p class="footer">本邮件由系统自动发送，请勿直接回复。</p>
  `);

  await transporter.sendMail({
    from: config.email.from,
    to: patient.email,
    subject: `预约确认 - ${service.name} - ${formatTime(slot.start_time)}`,
    html,
    attachments,
  });
}

export async function sendReminderEmail({ appointment, patient, service, slot, therapist }) {
  const cancelUrl = `${config.appUrl}/cancel?token=${appointment.cancel_token}`;

  const html = baseHtml(`
    <h2>预约提醒</h2>
    <p>尊敬的 ${patient.name}，您有一个预约将在 24 小时后开始。</p>
    <div class="card">
      <p><strong>服务：</strong>${service.name}</p>
      <p><strong>治疗师：</strong>${therapist.name}</p>
      <p><strong>时间：</strong><span class="highlight">${formatTime(slot.start_time)}</span></p>
    </div>
    <p>请准时到达。如需取消：<a href="${cancelUrl}">点击取消</a></p>
    <p class="footer">本邮件由系统自动发送。</p>
  `);

  await transporter.sendMail({
    from: config.email.from,
    to: patient.email,
    subject: `预约提醒 - 明天 ${formatTime(slot.start_time)}`,
    html,
  });
}

export async function sendFollowUpEmail({ appointment, patient, service, therapist }) {
  const practiceUrl = `${config.appUrl}/practice-tips`;

  const html = baseHtml(`
    <h2>感谢您的到访</h2>
    <p>尊敬的 ${patient.name}，感谢您完成今日的 ${service.name} 治疗。</p>
    <p><strong>居家练习建议：</strong><a href="${practiceUrl}">查看练习指南</a></p>
    <p>如有任何问题，请联系 ${therapist.name}。</p>
    <p class="footer">本邮件由系统自动发送。</p>
  `);

  await transporter.sendMail({
    from: config.email.from,
    to: patient.email,
    subject: `治疗跟进 - 居家练习建议`,
    html,
  });
}
