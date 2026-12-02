import { getRedis } from '../../config/redis.js';
import { env } from '../../config/env.js';
import { QueueSession } from '../../models/QueueSession.js';
import { customAlphabet } from 'nanoid';
import { logger } from '../../utils/logger.js';

const nanoid = customAlphabet('0123456789abcdefghijklmnopqrstuvwxyz', 24);

/**
 * Redis Sorted Set key for an event's queue.
 * Score = join timestamp (ms). Member = sessionId.
 */
function queueKey(eventId: string): string {
  return `queue:${eventId}`;
}

function activeSetKey(eventId: string): string {
  return `queue:active:${eventId}`; // a SET of admitted sessionIds
}

export interface QueueJoinResult {
  sessionId: string;
  position: number;
  totalWaiting: number;
  status: 'waiting' | 'active';
}

/**
 * A user joins the queue (or returns their existing session).
 * Protection against multiple entries: if the user already has an active
 * or waiting session for this event, we reuse it.
 */
export async function joinQueue(userId: string, eventId: string): Promise<QueueJoinResult> {
  const redis = getRedis();

  // Look up existing session for this user+event that's not expired
  const existing = await QueueSession.findOne({
    userId: userId as any,
    eventId: eventId as any,
    status: { $in: ['waiting', 'active'] },
  });

  let sessionId: string;
  let status: 'waiting' | 'active';

  if (existing) {
    sessionId = existing.sessionId;
    status = existing.status === 'active' ? 'active' : 'waiting';
    // refresh position
    const pos = await redis.zrank(queueKey(eventId), sessionId);
    if (pos === null && status === 'waiting') {
      // Re-add if missing (e.g. after Redis restart)
      await redis.zadd(queueKey(eventId), existing.joinedAt.getTime(), sessionId);
    }
  } else {
    sessionId = nanoid();
    const now = Date.now();
    await redis.zadd(queueKey(eventId), now, sessionId);
    await QueueSession.create({
      sessionId,
      userId: userId as any,
      eventId: eventId as any,
      status: 'waiting',
      position: 0,
      joinedAt: new Date(now),
      expiresAt: new Date(now + 30 * 60 * 1000),
    });
    status = 'waiting';
  }

  const totalWaiting = await redis.zcard(queueKey(eventId));
  const rank = await redis.zrank(queueKey(eventId), sessionId);
  const position = rank === null ? totalWaiting + 1 : rank + 1;

  // Update snapshot position
  await QueueSession.updateOne({ sessionId }, { $set: { position, status } }).exec();

  return { sessionId, position, totalWaiting, status };
}

export interface QueuePositionResult {
  sessionId: string;
  position: number;
  totalWaiting: number;
  ahead: number;
  status: 'waiting' | 'active' | 'expired';
  estimatedWaitSec: number;
}

export async function getPosition(sessionId: string, eventId: string): Promise<QueuePositionResult> {
  const redis = getRedis();

  const session = await QueueSession.findOne({ sessionId, eventId: eventId as any });
  if (!session) {
    return {
      sessionId,
      position: 0,
      totalWaiting: 0,
      ahead: 0,
      status: 'expired',
      estimatedWaitSec: 0,
    };
  }

  if (session.status === 'active') {
    return {
      sessionId,
      position: 0,
      totalWaiting: 0,
      ahead: 0,
      status: 'active',
      estimatedWaitSec: 0,
    };
  }

  const rank = await redis.zrank(queueKey(eventId), sessionId);
  const totalWaiting = await redis.zcard(queueKey(eventId));

  if (rank === null) {
    // Session lost from Redis (failover) — re-add based on DB joinedAt
    await redis.zadd(queueKey(eventId), session.joinedAt.getTime(), sessionId);
    return {
      sessionId,
      position: totalWaiting + 1,
      totalWaiting,
      ahead: totalWaiting,
      status: 'waiting',
      estimatedWaitSec: estimateWait(totalWaiting),
    };
  }

  const position = rank + 1;
  const ahead = position - 1;

  return {
    sessionId,
    position,
    totalWaiting,
    ahead,
    status: 'waiting',
    estimatedWaitSec: estimateWait(ahead),
  };
}

function estimateWait(ahead: number): number {
  // Rough estimate: each admission batch happens every poll interval
  const batches = Math.ceil(ahead / env.queue.batchSize);
  return batches * (env.queue.pollIntervalMs / 1000);
}

/**
 * Background admission loop — moves the first N waiting sessions to active
 * while the number of active (in-flight reservations) stays under the limit.
 *
 * In production this should run on a single worker (cron/lock), but for the
 * MVP each API instance runs it on a timer; the SET membership + ZPOPMIN is
 * atomic enough to avoid double admission.
 */
export async function admitBatch(eventId: string): Promise<number> {
  const redis = getRedis();

  const activeCount = await redis.scard(activeSetKey(eventId));
  const slots = Math.max(0, env.queue.maxActive - activeCount);
  if (slots === 0) return 0;

  const batchSize = Math.min(slots, env.queue.batchSize);
  let admitted = 0;

  for (let i = 0; i < batchSize; i++) {
    // ZPOPMIN returns [member, score]
    const result = await redis.zpopmin(queueKey(eventId), 1);
    if (!result || result.length === 0) break;
    const sessionId = result[0];
    if (!sessionId) break;

    await redis.sadd(activeSetKey(eventId), sessionId);
    await QueueSession.updateOne(
      { sessionId },
      { $set: { status: 'active', admittedAt: new Date(), position: 0 } },
    ).exec();
    admitted++;
  }

  if (admitted > 0) {
    logger.info('Queue admitted batch', { eventId, admitted });
  }

  // Clean up the active set periodically (TTL on the active flag)
  await redis.expire(activeSetKey(eventId), env.reservationTtl);

  return admitted;
}

/**
 * Mark a session as having left the active set (after reservation completed
 * or expired) so a slot frees up for the next person.
 */
export async function releaseSlot(sessionId: string, eventId: string): Promise<void> {
  const redis = getRedis();
  await redis.srem(activeSetKey(eventId), sessionId);
  await redis.zrem(queueKey(eventId), sessionId);
  await QueueSession.updateOne(
    { sessionId },
    { $set: { status: 'left', leftAt: new Date() } },
  ).exec();
}

/**
 * Remove expired sessions from the sorted set (cleanup).
 */
export async function cleanupQueue(eventId: string): Promise<number> {
  const redis = getRedis();
  const cutoff = Date.now() - 30 * 60 * 1000; // 30 min
  // Remove members whose score (join time) is older than 30 min IF they're not active
  const oldMembers = await redis.zrangebyscore(queueKey(eventId), '-inf', String(cutoff));
  let removed = 0;
  for (const m of oldMembers) {
    const isActive = await redis.sismember(activeSetKey(eventId), m);
    if (!isActive) {
      await redis.zrem(queueKey(eventId), m);
      removed++;
    }
  }
  return removed;
}
