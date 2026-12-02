import express, { Request, Response } from 'express';
import cors from 'cors';
import helmet from 'helmet';
import compression from 'compression';
import cookieParser from 'cookie-parser';
import path from 'path';
import fs from 'fs';

import { env } from './config/env.js';
import { requestLogger } from './middleware/requestLogger.js';
import { globalRateLimiter } from './middleware/rateLimit.js';
import { attachUser } from './middleware/auth.js';
import { notFoundHandler, errorHandler } from './middleware/error.js';

import authRoutes from './modules/auth/auth.routes.js';
import eventRoutes from './modules/events/events.routes.js';
import queueRoutes from './modules/queue/queue.routes.js';
import reservationRoutes from './modules/reservations/reservations.routes.js';
import paymentRoutes from './modules/payments/payments.routes.js';
import ticketRoutes from './modules/tickets/tickets.routes.js';
import userRoutes from './modules/users/users.routes.js';
import adminRoutes from './modules/admin/admin.routes.js';
import checkinRoutes from './modules/checkin/checkin.routes.js';

export function createApp(): express.Application {
  const app = express();

  // Trust proxy (behind nginx/load balancer in production)
  app.set('trust proxy', 1);

  // Security & performance middleware
  app.use(helmet({ crossOriginResourcePolicy: { policy: 'cross-origin' } }));
  app.use(
    cors({
      origin: env.corsOrigin,
      credentials: true,
      methods: ['GET', 'POST', 'PUT', 'PATCH', 'DELETE', 'OPTIONS'],
      allowedHeaders: ['Content-Type', 'Authorization', 'X-Requested-With'],
    }),
  );
  app.use(compression());
  app.use(express.json({ limit: '2mb' }));
  app.use(express.urlencoded({ extended: true, limit: '2mb' }));
  app.use(cookieParser(env.cookieSecret));

  // Static media serving (local storage)
  const mediaDir = path.resolve(env.media.localDir);
  if (!fs.existsSync(mediaDir)) fs.mkdirSync(mediaDir, { recursive: true });
  app.use('/media', express.static(mediaDir, { maxAge: '7d' }));

  // Logging + rate limiting
  app.use(requestLogger);
  app.use(globalRateLimiter);

  // Attach user to every request (optional, does not fail)
  app.use(attachUser);

  // Health check
  app.get('/health', (_req: Request, res: Response) => {
    res.json({ status: 'ok', timestamp: new Date().toISOString(), env: env.nodeEnv });
  });

  // API routes
  const api = env.apiPrefix;
  app.use(`${api}/auth`, authRoutes);
  app.use(`${api}/events`, eventRoutes);
  app.use(`${api}/queue`, queueRoutes);
  app.use(`${api}/reservations`, reservationRoutes);
  app.use(`${api}/payments`, paymentRoutes);
  app.use(`${api}/tickets`, ticketRoutes);
  app.use(`${api}/me`, userRoutes);
  app.use(`${api}/admin`, adminRoutes);
  app.use(`${api}/checkin`, checkinRoutes);

  // API root — list available routes (poor-man's discovery)
  app.get(env.apiPrefix, (_req: Request, res: Response) => {
    res.json({
      name: 'Billetterie API',
      version: '2.0.0',
      docs: '/api/docs',
      endpoints: [
        '/api/auth',
        '/api/events',
        '/api/queue',
        '/api/reservations',
        '/api/payments',
        '/api/tickets',
        '/api/me',
        '/api/admin',
        '/api/checkin',
      ],
    });
  });

  // 404 + error handlers (must be last)
  app.use(notFoundHandler);
  app.use(errorHandler);

  return app;
}
