import http from 'http';
import { createApp } from './app.js';
import { connectDB, closeDB } from './config/db.js';
import { connectRedis, closeRedis } from './config/redis.js';
import { env } from './config/env.js';
import { logger } from './utils/logger.js';
import { expireReservations } from './modules/reservations/reservations.controller.js';
import { admitBatch, cleanupQueue } from './modules/queue/queue.service.js';
import { Event } from './models/Event.js';

async function bootstrap(): Promise<void> {
  try {
    // Connect to databases
    await connectDB();
    await connectRedis();

    const app = createApp();
    const server = http.createServer(app);

    server.listen(env.port, () => {
      logger.info(`🚀 Billetterie API running on http://localhost:${env.port} (${env.nodeEnv})`);
      logger.info(`📚 API root: http://localhost:${env.port}${env.apiPrefix}`);
      logger.info(`❤️  Health: http://localhost:${env.port}/health`);
    });

    // Graceful shutdown
    const shutdown = async (signal: string) => {
      logger.info('Shutting down gracefully...', { signal });
      server.close();
      await closeDB();
      await closeRedis();
      process.exit(0);
    };
    process.on('SIGTERM', () => shutdown('SIGTERM'));
    process.on('SIGINT', () => shutdown('SIGINT'));

    // Background tasks
    startBackgroundJobs();

    process.on('unhandledRejection', (reason: unknown) => {
      logger.error('Unhandled rejection', { reason });
    });
    process.on('uncaughtException', (err: Error) => {
      logger.error('Uncaught exception', { err });
    });
  } catch (err) {
    logger.error('Failed to bootstrap server', { err });
    process.exit(1);
  }
}

/**
 * Background workers:
 *  - Expire reservations past their TTL (frees seats, releases Redis locks).
 *  - Admit the next batch from every active event's queue.
 *  - Clean up stale queue members.
 *  - Auto-flip event status to 'sales_open' when salesOpenAt is reached.
 */
function startBackgroundJobs(): void {
  const RESERVATION_SWEEP_MS = 15_000;
  const QUEUE_ADMIT_MS = env.queue.pollIntervalMs;
  const STATUS_CHECK_MS = 30_000;

  // Reservation expiry sweeper
  setInterval(async () => {
    try {
      await expireReservations();
    } catch (err) {
      logger.error('Reservation sweeper error', { err });
    }
  }, RESERVATION_SWEEP_MS);

  // Queue admission + cleanup for every event with an active queue
  setInterval(async () => {
    try {
      const events = await Event.find({ status: 'sales_open' }).select('_id').lean();
      for (const e of events) {
        await admitBatch(e._id.toString());
        await cleanupQueue(e._id.toString());
      }
    } catch (err) {
      logger.error('Queue admission error', { err });
    }
  }, QUEUE_ADMIT_MS);

  // Auto open/close sales based on configured dates
  setInterval(async () => {
    try {
      const now = new Date();
      await Event.updateMany(
        { status: 'published', salesOpenAt: { $lte: now } },
        { $set: { status: 'sales_open' } },
      );
      await Event.updateMany(
        { status: 'sales_open', salesCloseAt: { $lte: now } },
        { $set: { status: 'sales_closed' } },
      );
    } catch (err) {
      logger.error('Event status auto-update error', { err });
    }
  }, STATUS_CHECK_MS);

  logger.info('Background jobs started (reservation sweeper, queue admission, status auto-update)');
}

bootstrap();
