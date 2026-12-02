import { z } from 'zod';
import { Request, Response } from 'express';
import mongoose from 'mongoose';
import { Ticket, Checkin, Event, User } from '../../models/index.js';
import { ok } from '../../utils/api.js';
import { NotFoundError, ForbiddenError, AppError } from '../../utils/errors.js';
import { asyncHandler } from '../../middleware/asyncHandler.js';
import { verifyTicketToken } from '../../utils/qr.js';
import { logAudit } from '../../models/AuditLog.js';

const validateSchema = z.object({
  token: z.string().min(1).optional(),
  ticketCode: z.string().min(1).optional(),
  eventId: z.string().min(1),
}).refine((d) => d.token || d.ticketCode, {
  message: 'token ou ticketCode requis',
});

export type CheckinResult =
  | 'valid'
  | 'already_used'
  | 'not_found'
  | 'cancelled'
  | 'unpaid'
  | 'wrong_event';

interface ValidationResult {
  result: CheckinResult;
  ticket?: any;
  message: string;
}

/**
 * Validate a ticket scan — atomic (SRS §11.5).
 *
 * The core guarantee: only ONE agent can flip a ticket from 'valid' -> 'used'.
 * We achieve this with a conditional findOneAndUpdate inside a transaction:
 * if the ticket is still 'valid', we atomically mark it 'used' and record the
 * check-in. If another agent already flipped it, the condition fails and we
 * return 'already_used'.
 *
 * We also support being given either:
 *  - the QR token (signed) -> we decode the ticketId
 *  - a raw ticket code
 */
export const validateTicket = asyncHandler(async (req: Request, res: Response) => {
  if (!req.userId) throw new AppError('UNAUTHORIZED', 'Authentification requise', 401);
  const input = validateSchema.parse(req.body);

  // Verify the agent is assigned to this event
  const agent = await User.findById(req.userId).select('role isActive assignedEventIds').lean();
  if (!agent || agent.role !== 'agent' || !agent.isActive) {
    throw new ForbiddenError('Compte agent requis');
  }
  const targetEventId = new mongoose.Types.ObjectId(input.eventId);
  const isAssigned =
    agent.assignedEventIds?.some((id) => id.toString() === input.eventId) ?? false;
  if (!isAssigned) {
    throw new ForbiddenError('Vous n’êtes pas assigné à cet événement');
  }

  // Resolve the ticket id from the token or the code
  let ticketId: string | null = null;
  let tokenValid = true;

  if (input.token) {
    const decoded = verifyTicketToken(input.token);
    ticketId = decoded.ticketId;
    tokenValid = decoded.valid;
  }

  // Find the ticket by token, by code, or by id
  let ticketQuery: any;
  if (input.token && tokenValid && ticketId) {
    ticketQuery = { token: input.token };
  } else if (input.ticketCode) {
    ticketQuery = { ticketCode: input.ticketCode };
  } else if (ticketId) {
    ticketQuery = { _id: ticketId };
  } else {
    return ok(res, buildResult('not_found', null, 'Billet introuvable'));
  }

  const session = await mongoose.startSession();
  try {
    session.startTransaction();

    const ticket = await Ticket.findOne(ticketQuery).session(session);

    if (!ticket) {
      await session.abortTransaction();
      return ok(res, buildResult('not_found', null, 'Billet inexistant'));
    }

    // Wrong event?
    if (ticket.eventId.toString() !== input.eventId) {
      await session.abortTransaction();
      await Checkin.create(
        [{
          ticketId: ticket._id,
          ticketCode: ticket.ticketCode,
          eventId: targetEventId,
          userId: ticket.userId,
          agentId: req.userId,
          result: 'wrong_event',
          scannedAt: new Date(),
        }],
        { session },
      );
      await session.commitTransaction();
      return ok(res, buildResult('wrong_event', ticket, 'Billet associé à un autre événement'));
    }

    // Cancelled / refunded
    if (ticket.status === 'cancelled' || ticket.status === 'refunded') {
      await session.abortTransaction();
      await Checkin.create(
        [{
          ticketId: ticket._id,
          ticketCode: ticket.ticketCode,
          eventId: ticket.eventId,
          userId: ticket.userId,
          agentId: req.userId,
          result: 'cancelled',
          scannedAt: new Date(),
        }],
        { session },
      );
      await session.commitTransaction();
      return ok(res, buildResult('cancelled', ticket, 'Billet annulé'));
    }

    // THE ATOMIC STEP — flip valid -> used only if still valid
    const updated = await Ticket.findOneAndUpdate(
      { _id: ticket._id, status: 'valid' },
      {
        $set: {
          status: 'used',
          usedAt: new Date(),
          checkedInBy: new mongoose.Types.ObjectId(req.userId),
        },
      },
      { session, new: true },
    );

    if (!updated) {
      // Someone else already validated it
      await session.abortTransaction();
      await Checkin.create(
        [{
          ticketId: ticket._id,
          ticketCode: ticket.ticketCode,
          eventId: ticket.eventId,
          userId: ticket.userId,
          agentId: req.userId,
          result: 'already_used',
          scannedAt: new Date(),
        }],
      );
      return ok(res, buildResult('already_used', ticket, 'Billet déjà utilisé'));
    }

    await Checkin.create(
      [{
        ticketId: updated._id,
        ticketCode: updated.ticketCode,
        eventId: updated.eventId,
        userId: updated.userId,
        agentId: req.userId,
        result: 'valid',
        scannedAt: new Date(),
      }],
      { session },
    );

    await session.commitTransaction();

    await logAudit({
      actorId: req.userId as any,
      actorRole: 'agent',
      action: 'checkin.validate',
      resource: 'Ticket',
      resourceId: updated._id,
      ipAddress: req.ip,
    });

    ok(res, buildResult('valid', updated, 'Entrée validée'));
  } catch (err) {
    await session.abortTransaction();
    throw err;
  } finally {
    session.endSession();
  }
});

export const agentEvents = asyncHandler(async (req: Request, res: Response) => {
  if (!req.userId) throw new AppError('UNAUTHORIZED', 'Authentification requise', 401);
  const agent = await User.findById(req.userId).populate('assignedEventIds').lean();
  if (!agent) throw new NotFoundError('Agent');
  ok(res, (agent.assignedEventIds as any[])?.map((e) => ({
    id: e._id.toString(),
    name: e.name,
    startDate: e.startDate,
    venue: e.venue,
    status: e.status,
  })) ?? []);
});

export const agentDashboard = asyncHandler(async (req: Request, res: Response) => {
  if (!req.userId) throw new AppError('UNAUTHORIZED', 'Authentification requise', 401);
  const agent = await User.findById(req.userId).select('assignedEventIds').lean();
  if (!agent) throw new NotFoundError('Agent');
  const eventIds = agent.assignedEventIds ?? [];

  const [validated, recent, byEvent] = await Promise.all([
    Checkin.countDocuments({ agentId: req.userId, result: 'valid' }),
    Checkin.find({ agentId: req.userId }).sort({ scannedAt: -1 }).limit(20).lean(),
    Checkin.aggregate([
      { $match: { agentId: new mongoose.Types.ObjectId(req.userId) } },
      { $group: { _id: '$result', count: { $sum: 1 } } },
    ]),
  ]);

  ok(res, {
    assignedEvents: eventIds.length,
    validatedTotal: validated,
    recentCheckins: recent,
    resultsBreakdown: byEvent.reduce((acc, r) => ({ ...acc, [r._id]: r.count }), {}),
  });
});

export const agentHistory = asyncHandler(async (req: Request, res: Response) => {
  if (!req.userId) throw new AppError('UNAUTHORIZED', 'Authentification requise', 401);
  const page = Math.max(1, parseInt(req.query.page as string) || 1);
  const limit = Math.min(100, parseInt(req.query.limit as string) || 20);
  const eventId = req.query.eventId as string;
  const filter: any = { agentId: req.userId };
  if (eventId) filter.eventId = eventId;
  const skip = (page - 1) * limit;
  const [items, total] = await Promise.all([
    Checkin.find(filter).sort({ scannedAt: -1 }).skip(skip).limit(limit).lean(),
    Checkin.countDocuments(filter),
  ]);
  ok(res, { items, page, limit, total });
});

function buildResult(result: CheckinResult, ticket: any, message: string): ValidationResult {
  return {
    result,
    message,
    ticket: ticket
      ? {
          id: ticket._id.toString(),
          ticketCode: ticket.ticketCode,
          eventName: ticket.eventName,
          eventDate: ticket.eventDate,
          seatLabel: ticket.seatLabel,
          categoryName: ticket.categoryName,
          participantName: ticket.participantName,
          status: ticket.status,
          usedAt: ticket.usedAt,
        }
      : undefined,
  };
}
