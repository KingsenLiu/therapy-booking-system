/**
 * 定时任务：释放超时未确认的 Reserved 槽位
 * 建议通过 cron 每 1-2 分钟执行一次
 */
import { query } from '../db.js';
import { config } from '../config.js';

const TIMEOUT_MINUTES = config.reservationTimeoutMinutes;

export async function releaseExpiredReservations() {
  const result = await query(
    `UPDATE slots 
     SET status = 'available', reserved_until = NULL, updated_at = NOW()
     WHERE status = 'reserved' 
       AND reserved_until < NOW()
     RETURNING id`
  );
  return result.rows.length;
}

// 若直接运行此脚本
if (import.meta.url === `file://${process.argv[1]}`) {
  releaseExpiredReservations()
    .then((n) => console.log(`Released ${n} expired reservations`))
    .catch(console.error)
    .finally(() => process.exit(0));
}
