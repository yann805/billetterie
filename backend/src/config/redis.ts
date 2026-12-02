import IORedis from 'ioredis';
import { env } from './env.js';
import { logger } from '../utils/logger.js';

let redisClient: IORedis | null = null;

/**
 * Connect to Redis.
 *
 * High-availability (production): use Sentinel. When REDIS_SENTINEL_ENABLED=true,
 * we connect through Sentinel which automatically promotes a replica on master
 * failure. The application code never holds a stale master reference.
 *
 * Development: a single Redis instance is fine; the lock + queue logic is identical.
 */
export async function connectRedis(): Promise<IORedis> {
  if (redisClient) return redisClient;

  let client: IORedis;

  if (env.redis.sentinelEnabled) {
    logger.info('Connecting via Redis Sentinel...', { name: env.redis.sentinelName });
    client = new IORedis({
      sentinels: env.redis.sentinelHosts,
      name: env.redis.sentinelName,
      role: 'master',
      sentinelRetryStrategy: (times: number) => Math.min(times * 1000, 5000),
      maxRetriesPerRequest: 3,
      enableReadyCheck: true,
      lazyConnect: false,
    });
  } else {
    logger.info('Connecting to Redis...', { url: env.redis.url });
    client = new IORedis(env.redis.url, {
      maxRetriesPerRequest: 3,
      enableReadyCheck: true,
      retryStrategy: (times: number) => Math.min(times * 200, 2000),
    });
  }

  client.on('connect', () => logger.info('Redis client connected'));
  client.on('ready', () => logger.info('Redis client ready'));
  client.on('error', (err: Error) => logger.error('Redis client error', { err }));
  client.on('reconnecting', (delay: number) => logger.info('Redis reconnecting', { delay }));
  client.on('end', () => logger.warn('Redis connection ended'));

  redisClient = client;
  return client;
}

export function getRedis(): IORedis {
  if (!redisClient) {
    throw new Error('Redis not connected. Call connectRedis() first.');
  }
  return redisClient;
}

export async function closeRedis(): Promise<void> {
  if (redisClient) {
    await redisClient.quit();
    redisClient = null;
    logger.info('Redis connection closed');
  }
}

/**
 * Acquire a temporary seat lock using SET NX EX (SRS §8.3 reference command).
 * Returns true if the lock was acquired, false if the seat was already locked.
 */
export async function acquireSeatLock(
  seatId: string,
  reservationId: string,
  ttlSeconds: number = env.reservationTtl,
): Promise<boolean> {
  const redis = getRedis();
  const result = await redis.set(`seat:${seatId}`, reservationId, 'EX', ttlSeconds, 'NX');
  return result === 'OK';
}

/**
 * Release a seat lock ONLY if it still belongs to this reservation (CAS).
 * Prevents one user from releasing a lock that was re-acquired by another.
 */
export async function releaseSeatLock(seatId: string, reservationId: string): Promise<void> {
  const redis = getRedis();
  const script = `
    if redis.call('GET', KEYS[1]) == ARGV[1] then
      return redis.call('DEL', KEYS[1])
    else
      return 0
    end
  `;
  await redis.eval(script, 1, `seat:${seatId}`, reservationId);
}

/**
 * Extend the TTL of an existing reservation lock (still owned by reservationId).
 */
export async function extendSeatLock(
  seatId: string,
  reservationId: string,
  ttlSeconds: number = env.reservationTtl,
): Promise<boolean> {
  const redis = getRedis();
  const script = `
    if redis.call('GET', KEYS[1]) == ARGV[1] then
      return redis.call('EXPIRE', KEYS[1], ARGV[2])
    else
      return 0
    end
  `;
  const result = await redis.eval(script, 1, `seat:${seatId}`, reservationId, String(ttlSeconds));
  return result === 1;
}

export function seatLockKey(seatId: string): string {
  return `seat:${seatId}`;
}
