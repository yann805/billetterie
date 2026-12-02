import { z } from 'zod';
import { Request, Response } from 'express';
import { joinQueue, getPosition, releaseSlot } from './queue.service.js';
import { ok } from '../../utils/api.js';
import { AppError } from '../../utils/errors.js';
import { asyncHandler } from '../../middleware/asyncHandler.js';
import { logAudit } from '../../models/AuditLog.js';

const joinSchema = z.object({
  eventId: z.string().min(1),
});

const positionSchema = z.object({
  sessionId: z.string().min(1),
  eventId: z.string().min(1),
});

export const join = asyncHandler(async (req: Request, res: Response) => {
  if (!req.userId) throw new AppError('UNAUTHORIZED', 'Authentification requise', 401);
  const input = joinSchema.parse(req.body);
  const result = await joinQueue(req.userId, input.eventId);
  await logAudit({
    actorId: req.userId as any,
    actorRole: req.userRole,
    action: 'queue.join',
    resource: 'Event',
    resourceId: input.eventId as any,
    ipAddress: req.ip,
  });
  ok(res, result);
});

export const position = asyncHandler(async (req: Request, res: Response) => {
  const input = positionSchema.parse(req.query);
  const result = await getPosition(input.sessionId, input.eventId);
  ok(res, result);
});

export const leave = asyncHandler(async (req: Request, res: Response) => {
  if (!req.userId) throw new AppError('UNAUTHORIZED', 'Authentification requise', 401);
  const input = positionSchema.parse(req.body);
  await releaseSlot(input.sessionId, input.eventId);
  ok(res, { message: 'Vous avez quitté la file' });
});
