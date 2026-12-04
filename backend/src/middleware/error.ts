import { Request, Response, NextFunction } from 'express';
import { ZodError } from 'zod';
import { AppError } from '../utils/errors.js';
import { logger } from '../utils/logger.js';
import { ApiResponse } from '../utils/api.js';

export function notFoundHandler(req: Request, res: Response): void {
  res.status(404).json({
    success: false,
    error: {
      code: 'ROUTE_NOT_FOUND',
      message: `La route ${req.method} ${req.originalUrl} n'existe pas`,
    },
  } satisfies ApiResponse);
}

// eslint-disable-next-line @typescript-eslint/no-unused-vars
export function errorHandler(err: unknown, req: Request, res: Response, _next: NextFunction): void {
  if (err instanceof AppError) {
    res.status(err.status).json({
      success: false,
      error: { code: err.code, message: err.message, details: err.details },
    } satisfies ApiResponse);
    return;
  }

  if (err instanceof ZodError) {
    res.status(422).json({
      success: false,
      error: {
        code: 'VALIDATION_ERROR',
        message: 'Données invalides',
        details: err.flatten(),
      },
    } satisfies ApiResponse);
    return;
  }

  // Mongoose duplicate key
  if (isDupKeyError(err)) {
    res.status(409).json({
      success: false,
      error: { code: 'DUPLICATE', message: 'Une ressource avec ces informations existe déjà' },
    } satisfies ApiResponse);
    return;
  }

  // Mongoose cast / validation
  if (isMongooseError(err)) {
    const msg = (err as any).message || 'Erreur de données';
    res.status(422).json({
      success: false,
      error: { code: 'DATA_ERROR', message: msg },
    } satisfies ApiResponse);
    return;
  }

  const errorDetails = err instanceof Error
    ? { name: err.name, message: err.message, stack: err.stack }
    : err;
  logger.error('Unhandled error', { err: errorDetails, path: req.originalUrl, method: req.method });
  res.status(500).json({
    success: false,
    error: {
      code: 'INTERNAL_ERROR',
      message: process.env.NODE_ENV === 'production' ? 'Erreur interne du serveur' : String(err),
    },
  } satisfies ApiResponse);
}

function isDupKeyError(err: any): boolean {
  return err?.code === 11000 || err?.name === 'MongoServerError' && err?.code === 11000;
}

function isMongooseError(err: any): boolean {
  return (
    err?.name === 'ValidationError' ||
    err?.name === 'CastError' ||
    err?.name === 'MongooseError'
  );
}
