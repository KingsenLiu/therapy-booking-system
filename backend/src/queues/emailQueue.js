import Queue from 'bull';
import { config } from '../config.js';
import { sendConfirmationEmail, sendReminderEmail, sendFollowUpEmail } from '../services/emailService.js';

export const emailQueue = new Queue('email', {
  redis: {
    host: config.redis.host,
    port: config.redis.port,
  },
  defaultJobOptions: {
    attempts: 3,
    backoff: { type: 'exponential', delay: 2000 },
    removeOnComplete: 100,
  },
});

emailQueue.process(async (job) => {
  const { type, ...data } = job.data;
  switch (type) {
    case 'confirmation':
      await sendConfirmationEmail(data);
      break;
    case 'reminder':
      await sendReminderEmail(data);
      break;
    case 'followup':
      await sendFollowUpEmail(data);
      break;
    default:
      throw new Error(`Unknown email type: ${type}`);
  }
});

export function addConfirmationEmail(data) {
  return emailQueue.add({ type: 'confirmation', ...data }, { priority: 1 });
}

export function addReminderEmail(data, delay) {
  return emailQueue.add({ type: 'reminder', ...data }, { delay, priority: 2 });
}

export function addFollowUpEmail(data, delay) {
  return emailQueue.add({ type: 'followup', ...data }, { delay, priority: 3 });
}
