import { z } from 'zod';
import { Request, Response } from 'express';
import mongoose from 'mongoose';
import {
  Reservation,
  Seat,
  Event,
  EventCategory,
} from '../../models/index.js';
import { acquireSeatLock, releaseSeatLock } from '../../config/redis.js';
import { env } from '../../config/env.js';
import { getRedis } from '../../config/redis.js';
import { releaseSlot } from '../queue/queue.service.js';
import { ok } from '../../utils/api.js';
import { AppError, NotFoundError, ConflictError, UnauthorizedError } from '../../utils/errors.js';
import { asyncHandler } from '../../middleware/asyncHandler.js';
import { newReservationId } from '../../utils/ids.js';
import { logAudit } from '../../models/AuditLog.js';
import { logger } from '../../utils/logger.js';

const createSchema = z.object({
  eventId: z.string().min(1),
  seatIds: z.array(z.string().min(1)).min(1).max(10),
  queueSessionId: z.string().optional(),
});

/**
 * Create a temporary reservation.
 *
 * Concurrency strategy (SRS §8.3 + §14.4):
 *  1. Acquire Redis locks for every seat with SET NX EX (10 min).
 *     If any seat is already locked, release the ones we got and 409.
 *  2. Atomically flip those seats from 'available' -> 'reserved' in MongoDB
 *     with a conditional update (status === 'available'). This protects even
 *     if a Redis lock expired in the meantime.
 *  3. Persist the Reservation document with expiresAt.
 *  4. Free the queue slot if the user came from the queue.
 */
export const createReservation = asyncHandler(async (req: Request, res: Response) => {
  if (!req.userId) throw new UnauthorizedError();
  const input = createSchema.parse(req.body);

  const session = await mongoose.startSession();
  const reservationCode = newReservationId();
  const acquired: string[] = [];

  try {
    // --- 1. Redis locks ----------------------------------------------------
    for (const seatId of input.seatIds) {
      const got = await acquireSeatLock(seatId, reservationCode, env.reservationTtl);
      if (!got) {
        // Roll back already-acquired locks
        for (const a of acquired) await releaseSeatLock(a, reservationCode);
        throw new ConflictError(
          'Une ou plusieurs places sélectionnées viennent d’être réservées. Veuillez rafraîchir le plan de salle.',
          { seatId },
        );
      }
      acquired.push(seatId);
    }

    // --- 2. MongoDB atomic conditional update ------------------------------
    session.startTransaction();
    const seats = await Seat.find({
      _id: { $in: input.seatIds },
      eventId: input.eventId,
    }).session(session);

    if (seats.length !== input.seatIds.length) {
      throw new NotFoundError('Place(s)');
    }

    // Verify all selected seats are still available at the DB level
    const unavailable = seats.filter((s) => s.status !== 'available' || s.isBlocked);
    if (unavailable.length > 0) {
      throw new ConflictError('Places non disponibles', {
        seats: unavailable.map((s) => s.label),
      });
    }

    // Build reservation line items from the categories
    const categoryIds = [...new Set(seats.map((s) => s.categoryId.toString()))];
    const categories = await EventCategory.find({ _id: { $in: categoryIds } }).session(session);
    const catMap = new Map(categories.map((c) => [c._id.toString(), c]));

    let total = 0;
    const lineItems = seats.map((s) => {
      const cat = catMap.get(s.categoryId.toString());
      if (!cat) throw new AppError('DATA_ERROR', 'Catégorie de place introuvable', 500);
      total += cat.price;
      return {
        seatId: s._id,
        categoryId: cat._id,
        label: s.label,
        price: cat.price,
      };
    });

    const event = await Event.findById(input.eventId).session(session);
    if (!event) throw new NotFoundError('Événement');
    if (!['sales_open', 'published'].includes(event.status)) {
      throw new AppError('SALES_CLOSED', 'Les ventes ne sont pas ouvertes pour cet événement', 400);
    }
    if (event.seatsAvailable < seats.length) {
      throw new ConflictError('Places insuffisantes');
    }

    // Atomically reserve the seats (conditional on status === 'available')
    const updateResult = await Seat.updateMany(
      {
        _id: { $in: input.seatIds },
        status: 'available',
        isBlocked: false,
      },
      {
        $set: { status: 'reserved', reservationId: reservationCode },
      },
      { session },
    );

    if (updateResult.modifiedCount !== input.seatIds.length) {
      // Someone else grabbed them between our check and update
      throw new ConflictError('Conflit de réservation — réessayez');
    }

    // Decrement availability on the event
    for (const categoryId of categoryIds) {
      const categorySeatCount = seats.filter((seat) => seat.categoryId.toString() === categoryId).length;
      await EventCategory.updateOne(
        { _id: categoryId },
        { $inc: { seatsAvailable: -categorySeatCount } },
        { session },
      );
    }

    await Event.updateOne(
      { _id: event._id },
      { $inc: { seatsAvailable: -seats.length } },
    ).session(session);

    const expiresAt = new Date(Date.now() + env.reservationTtl * 1000);

    const reservation = await Reservation.create(
      [
        {
          reservationCode,
          userId: req.userId,
          eventId: event._id,
          seats: lineItems,
          totalAmount: total,
          currency: event.currency,
          status: 'active',
          expiresAt,
        },
      ],
      { session },
    );

    await session.commitTransaction();

    // Free the queue slot if present
    if (input.queueSessionId) {
      try {
        await releaseSlot(input.queueSessionId, input.eventId);
      } catch (err) {
        logger.warn('Failed to release queue slot', { err });
      }
    }

    await logAudit({
      actorId: req.userId as any,
      action: 'reservation.create',
      resource: 'Reservation',
      resourceId: reservation[0]._id,
      ipAddress: req.ip,
      details: { seatCount: seats.length, total },
    });

    ok(res, serializeReservation(reservation[0]), 201);
  } catch (err) {
    if (session.inTransaction()) await session.abortTransaction();
    // Release Redis locks we acquired
    for (const a of acquired) {
      try {
        await releaseSeatLock(a, reservationCode);
      } catch {
        /* ignore */
      }
    }
    throw err;
  } finally {
    session.endSession();
  }
});

export const getReservation = asyncHandler(async (req: Request, res: Response) => {
  if (!req.userId) throw new UnauthorizedError();
  const r = await Reservation.findOne({
    reservationCode: req.params.id,
    userId: req.userId,
  }).lean();
  if (!r) throw new NotFoundError('Réservation');
  ok(res, serializeReservation(r));
});

export const cancelReservation = asyncHandler(async (req: Request, res: Response) => {
  if (!req.userId) throw new UnauthorizedError();
  const session = await mongoose.startSession();
  try {
    session.startTransaction();
    const r = await Reservation.findOne({
      reservationCode: req.params.id,
      userId: req.userId,
      status: 'active',
    }).session(session);
    if (!r) throw new NotFoundError('Réservation active');

    // Free the seats
    await Seat.updateMany(
      { _id: { $in: r.seats.map((s) => s.seatId) }, status: 'reserved' },
      { $set: { status: 'available', reservationId: null } },
      { session },
    );

    const categoryIds = [...new Set(r.seats.map((s) => s.categoryId.toString()))];
    await EventCategory.updateMany(
      { _id: { $in: categoryIds } },
      { $inc: { seatsAvailable: r.seats.length } },
    ).session(session);
    await Event.updateOne(
      { _id: r.eventId },
      { $inc: { seatsAvailable: r.seats.length } },
    ).session(session);

    r.status = 'cancelled';
    r.cancelledAt = new Date();
    await r.save({ session });

    await session.commitTransaction();

    // Release Redis locks
    for (const s of r.seats) {
      await releaseSeatLock(s.seatId.toString(), r.reservationCode);
    }

    await logAudit({
      actorId: req.userId as any,
      action: 'reservation.cancel',
      resource: 'Reservation',
      resourceId: r._id,
      ipAddress: req.ip,
    });

    ok(res, { message: 'Réservation annulée' });
  } catch (err) {
    if (session.inTransaction()) await session.abortTransaction();
    throw err;
  } finally {
    session.endSession();
  }
});

/**
 * Background sweeper — expires reservations whose TTL elapsed and frees the
 * corresponding seats. Called periodically from the server.
 */
export async function expireReservations(): Promise<number> {
  const now = new Date();
  const expired = await Reservation.find({
    status: 'active',
    expiresAt: { $lte: now },
  }).limit(200);

  if (expired.length === 0) return 0;

  const session = await mongoose.startSession();
  let count = 0;
  try {
    session.startTransaction();
    for (const r of expired) {
      await Seat.updateMany(
        { _id: { $in: r.seats.map((s) => s.seatId) }, status: 'reserved' },
        { $set: { status: 'available', reservationId: null } },
        { session },
      );
      const categoryIds = [...new Set(r.seats.map((s) => s.categoryId.toString()))];
      await EventCategory.updateMany(
        { _id: { $in: categoryIds } },
        { $inc: { seatsAvailable: r.seats.length } },
        { session },
      );
      await Event.updateOne(
        { _id: r.eventId },
        { $inc: { seatsAvailable: r.seats.length } },
        { session },
      );
      r.status = 'expired';
      await r.save({ session });
      count++;
    }
    await session.commitTransaction();
  } catch (err) {
    await session.abortTransaction();
    logger.error('Reservation expiry failed', { err });
    throw err;
  } finally {
    session.endSession();
  }

  // Clean Redis locks for expired reservations
  const redis = getRedis();
  for (const r of expired) {
    for (const s of r.seats) {
      try {
        await releaseSeatLock(s.seatId.toString(), r.reservationCode);
      } catch {
        /* ignore */
      }
    }
  }

  logger.info('Expired reservations swept', { count });
  return count;
}

function serializeReservation(r: any) {
  const now = Date.now();
  const remaining = Math.max(0, Math.floor((new Date(r.expiresAt).getTime() - now) / 1000));
  return {
    id: r.reservationCode,
    reservationCode: r.reservationCode,
    eventId: r.eventId.toString(),
    seats: r.seats.map((s: any) => ({
      seatId: s.seatId.toString(),
      label: s.label,
      price: s.price,
      categoryId: s.categoryId.toString(),
    })),
    totalAmount: r.totalAmount,
    currency: r.currency,
    status: r.status,
    expiresAt: r.expiresAt,
    secondsRemaining: remaining,
    createdAt: r.createdAt,
  };
}
