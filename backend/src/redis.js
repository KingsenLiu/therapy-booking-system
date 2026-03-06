import Redis from 'ioredis';
import { config } from './config.js';

export const redis = new Redis({
  host: config.redis.host,
  port: config.redis.port,
  retryStrategy: (times) => (times > 3 ? null : Math.min(times * 200, 2000)),
});

/**
 * 分布式锁 - 防止同一 slot 被并发预约
 * @param {string} key - 锁的 key (如 slot_id)
 * @param {number} ttlSeconds - 锁过期时间
 * @returns {Promise<string|null>} - 成功返回 lockId，失败返回 null
 */
export async function acquireLock(key, ttlSeconds = 30) {
  const lockId = `lock:${Date.now()}:${Math.random().toString(36).slice(2)}`;
  const lockKey = `slot_lock:${key}`;
  const result = await redis.set(lockKey, lockId, 'EX', ttlSeconds, 'NX');
  return result === 'OK' ? lockId : null;
}

/**
 * 释放锁
 */
export async function releaseLock(key, lockId) {
  const lockKey = `slot_lock:${key}`;
  const script = `
    if redis.call("get", KEYS[1]) == ARGV[1] then
      return redis.call("del", KEYS[1])
    else
      return 0
    end
  `;
  return redis.eval(script, 1, lockKey, lockId);
}
