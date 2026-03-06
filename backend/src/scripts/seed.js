/**
 * 生成未来 14 天的可预约时段
 * Buffer: 15分钟, 每时段 60 分钟
 */
import { query } from '../db.js';

const BUFFER_MINUTES = 15;
const SLOT_DURATION = 60;
const SLOT_INTERVAL = SLOT_DURATION + BUFFER_MINUTES;

async function seed() {
  const therapists = await query('SELECT id FROM therapists');
  if (therapists.rows.length === 0) {
    console.log('请先运行 database/init.sql 创建治疗师');
    process.exit(1);
  }

  for (const { id: therapistId } of therapists.rows) {
    for (let d = 0; d < 14; d++) {
      const date = new Date();
      date.setDate(date.getDate() + d);
      if (date.getDay() === 0) continue; // 周日休息

      for (let h = 0; h < 5; h++) {
        const start = new Date(date);
        start.setHours(9 + Math.floor((h * SLOT_INTERVAL) / 60), (h * SLOT_INTERVAL) % 60, 0, 0);
        const end = new Date(start);
        end.setMinutes(end.getMinutes() + SLOT_DURATION);

        if (start.getHours() >= 17) break;

        await query(
          `INSERT INTO slots (therapist_id, start_time, end_time, status)
           VALUES ($1, $2, $3, 'available')
           ON CONFLICT (therapist_id, start_time) DO NOTHING`,
          [therapistId, start.toISOString(), end.toISOString()]
        );
      }
    }
  }
  console.log('Slots seeded successfully');
}

seed().catch(console.error).finally(() => process.exit(0));
