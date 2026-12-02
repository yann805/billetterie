import { Request, Response, NextFunction } from 'express';
import { logger } from '../utils/logger.js';

export function requestLogger(req: Request, res: Response, next: NextFunction): void {
  const start = Date.now();
  const { method, originalUrl } = req;

  res.on('finish', () => {
    const duration = Date.now() - start;
    const { statusCode } = res;
    const level = statusCode >= 500 ? 'error' : statusCode >= 400 ? 'warn' : 'info';
    logger[level](
      `${method} ${originalUrl} ${statusCode} ${duration}ms`,
      {
        method,
        url: originalUrl,
        status: statusCode,
        duration,
        ip: req.ip,
        userId: req.userId,
      },
    );
  });

  next();
}
