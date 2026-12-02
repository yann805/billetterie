import rateLimit from 'express-rate-limit';
import { env } from '../config/env.js';
import { RateLimitError } from '../utils/errors.js';

export const globalRateLimiter = rateLimit({
  windowMs: env.rateLimit.windowMs,
  max: env.rateLimit.max,
  standardHeaders: true,
  legacyHeaders: false,
  keyGenerator: (req) => {
    // behind a proxy, use x-forwarded-for; otherwise connection remote address
    return (req.headers['x-forwarded-for'] as string)?.split(',')[0]?.trim() || req.ip || 'unknown';
  },
  handler: (_req, _res, next) => next(new RateLimitError()),
});

export const authRateLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 20, // 20 auth attempts per 15min per IP
  standardHeaders: true,
  legacyHeaders: false,
  keyGenerator: (req) =>
    (req.headers['x-forwarded-for'] as string)?.split(',')[0]?.trim() || req.ip || 'unknown',
  handler: (_req, _res, next) => next(new RateLimitError('Trop de tentatives d’authentification')),
});

export const purchaseRateLimiter = rateLimit({
  windowMs: 60 * 1000,
  max: 30, // 30 purchase attempts per minute per user
  standardHeaders: true,
  legacyHeaders: false,
  keyGenerator: (req) => req.userId || req.ip || 'unknown',
  handler: (_req, _res, next) =>
    next(new RateLimitError('Trop de tentatives d’achat, patientez quelques instants')),
});
