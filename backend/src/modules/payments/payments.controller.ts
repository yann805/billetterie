import { z } from 'zod';
import { Request, Response } from 'express';
import mongoose from 'mongoose';
import {
  Reservation,
  Payment,
  Ticket,
  Seat,
  Event,
  EventCategory,
} from '../../models/index.js';
import { env } from '../../config/env.js';
import { getRedis } from '../../config/redis.js';
import { releaseSeatLock } from '../../config/redis.js';
import { ok } from '../../utils/api.js';
import {
  AppError,
  NotFoundError,
  ConflictError,
  UnauthorizedError,
  ForbiddenError,
} from '../../utils/errors.js';
import { asyncHandler } from '../../middleware/asyncHandler.js';
import { newOrderCode, newPaymentRef, newTicketCode } from '../../utils/ids.js';
import { buildTicketToken, generateQrDataUrl } from '../../utils/qr.js';
import { logAudit } from '../../models/AuditLog.js';
import { logger } from '../../utils/logger.js';

const initiateSchema = z.object({
  reservationCode: z.string().min(1),
  provider: z.enum(['simulator', 'orange_money', 'mtn_momo', 'wave', 'stripe']).default('simulator'),
});

const confirmSchema = z.object({
  paymentRef: z.string().min(1),
  // Simulator: a fake OTP / pin the client "enters"
  otp: z.string().optional(),
});

/**
 * Initiate a payment for a reservation.
 * Validates the reservation is still active and the user owns it.
 */
export const initiatePayment = asyncHandler(async (req: Request, res: Response) => {
  if (!req.userId) throw new UnauthorizedError();
  const input = initiateSchema.parse(req.body);

  const reservation = await Reservation.findOne({
    reservationCode: input.reservationCode,
    userId: req.userId,
  });
  if (!reservation) throw new NotFoundError('Réservation');
  if (reservation.status !== 'active') {
    throw new ConflictError(`La réservation est ${reservation.status}`);
  }
  if (reservation.expiresAt <= new Date()) {
    throw new AppError('RESERVATION_EXPIRED', 'La réservation a expiré', 410);
  }

  // Reject if a payment is already in flight for this reservation
  const existing = await Payment.findOne({
    reservationId: reservation._id,
    status: { $in: ['initiated', 'succeeded'] },
  });
  if (existing && existing.status === 'succeeded') {
    throw new ConflictError('Cette réservation est déjà payée');
  }

  const paymentRef = newPaymentRef();
  const orderId = newOrderCode();

  const payment = await Payment.create({
    paymentRef,
    orderId,
    userId: req.userId,
    reservationId: reservation._id,
    eventId: reservation.eventId,
    amount: reservation.totalAmount,
    currency: reservation.currency,
    provider: input.provider,
    status: 'initiated',
  });

  await logAudit({
    actorId: req.userId as any,
    action: 'payment.initiate',
    resource: 'Payment',
    resourceId: payment._id,
    ipAddress: req.ip,
    details: { amount: reservation.totalAmount, provider: input.provider },
  });

  ok(res, {
    paymentRef,
    orderId,
    amount: reservation.totalAmount,
    currency: reservation.currency,
    provider: input.provider,
    seats: reservation.seats.length,
    status: 'initiated',
    // Simulator instructions
    simulator: {
      message: 'Simulateur de paiement — confirmez avec l’OTP 0000 pour réussite garantie.',
      hint: 'En production, ce champ contiendrait l’URL de redirection Mobile Money.',
    },
  });
});

/**
 * Confirm a payment — the critical no-double-sale transaction.
 *
 * Steps inside one MongoDB transaction:
 *  1. Re-read the reservation with the session (must still be 'active').
 *  2. Re-read the payment (must be 'initiated').
 *  3. Decide outcome (simulator).
 *  4. On success:
 *     - Create tickets — the unique index { eventId, seatId } guarantees that
 *       even if two payments race, only one can win each seat.
 *     - Flip seats 'reserved' -> 'sold'.
 *     - Mark reservation 'confirmed' and payment 'succeeded'.
 *  5. On failure: mark payment 'failed'; keep the reservation alive so the
 *     user can retry (or it expires via the sweeper).
 */
export const confirmPayment = asyncHandler(async (req: Request, res: Response) => {
  if (!req.userId) throw new UnauthorizedError();
  const input = confirmSchema.parse(req.body);

  const session = await mongoose.startSession();
  try {
    session.startTransaction();

    const payment = await Payment.findOne({ paymentRef: input.paymentRef }).session(session);
    if (!payment) throw new NotFoundError('Paiement');
    if (payment.userId.toString() !== req.userId) throw new ForbiddenError();
    if (payment.status === 'succeeded') throw new ConflictError('Paiement déjà confirmé');
    if (payment.status === 'failed') throw new ConflictError('Paiement déjà échoué');

    const reservation = await Reservation.findOne({
      _id: payment.reservationId,
    }).session(session);
    if (!reservation) throw new NotFoundError('Réservation');
    if (reservation.status === 'confirmed') throw new ConflictError('Réservation déjà confirmée');
    if (reservation.status !== 'active' || reservation.expiresAt <= new Date()) {
      payment.status = 'failed';
      payment.failureReason = 'Reservation expired';
      await payment.save({ session });
      await session.commitTransaction();
      throw new AppError('RESERVATION_EXPIRED', 'La réservation a expiré — recommencez', 410);
    }

    // --- Simulator decision ------------------------------------------------
    const success =
      env.payment.provider === 'simulator'
        ? input.otp === '0000' || Math.random() < env.payment.successRate
        : true; // real provider verification would happen here

    if (!success) {
      payment.status = 'failed';
      payment.failureReason = 'Simulated failure';
      await payment.save({ session });
      await session.commitTransaction();
      await logAudit({
        actorId: req.userId as any,
        action: 'payment.failed',
        resource: 'Payment',
        resourceId: payment._id,
        ipAddress: req.ip,
      });
      throw new AppError('PAYMENT_FAILED', 'Le paiement a échoué. Réessayez.', 402);
    }

    // --- Read event + seats within transaction -----------------------------
    const event = await Event.findById(reservation.eventId).session(session);
    if (!event) throw new NotFoundError('Événement');

    const seats = await Seat.find({
      _id: { $in: reservation.seats.map((s) => s.seatId) },
    }).session(session);

    // Verify all seats still reserved by THIS reservation
    const stolen = seats.filter(
      (s) => s.status !== 'reserved' || s.reservationId !== reservation.reservationCode,
    );
    if (stolen.length > 0) {
      payment.status = 'failed';
      payment.failureReason = 'Seats no longer held by reservation';
      await payment.save({ session });
      await session.commitTransaction();
      throw new ConflictError(
        'Les places ne sont plus réservées pour vous. Recommencez la sélection.',
      );
    }

    // --- Build tickets -----------------------------------------------------
    const participantName = await getParticipantName(req.userId!);
    const categoryIds = [...new Set(reservation.seats.map((s) => s.categoryId.toString()))];
    const categories = await EventCategory.find({ _id: { $in: categoryIds } }).session(session);
    const catMap = new Map(categories.map((c) => [c._id.toString(), c]));

    const ticketsToCreate = reservation.seats.map((s) => {
      const cat = catMap.get(s.categoryId.toString());
      const ticketId = new mongoose.Types.ObjectId();
      const token = buildTicketToken(ticketId.toString());
      return {
        _id: ticketId,
        ticketCode: newTicketCode(),
        token,
        userId: req.userId,
        eventId: event._id,
        reservationId: reservation._id,
        paymentId: payment._id,
        orderId: payment.orderId,
        seatId: s.seatId,
        categoryId: s.categoryId,
        seatLabel: s.label,
        categoryName: cat?.name ?? 'Standard',
        price: s.price,
        currency: reservation.currency,
        participantName,
        eventName: event.name,
        eventDate: event.startDate,
        eventVenue: event.venue,
        status: 'valid',
      };
    });

    // Create tickets — the unique index { eventId, seatId } will reject a
    // double sale even if two transactions race past the seat check.
    let createdTickets;
    try {
      createdTickets = await Ticket.create(ticketsToCreate, { session, ordered: true });
    } catch (err: any) {
      if (err?.code === 11000) {
        payment.status = 'failed';
        payment.failureReason = 'Double sale prevented by unique index';
        await payment.save({ session });
        await session.commitTransaction();
        throw new ConflictError('Double vente évitée — ces places sont déjà vendues');
      }
      throw err;
    }

    // Flip seats 'reserved' -> 'sold' atomically
    await Seat.updateMany(
      { _id: { $in: reservation.seats.map((s) => s.seatId) }, status: 'reserved' },
      {
        $set: {
          status: 'sold',
          ticketId: null,
          reservationId: null,
        },
      },
      { session },
    );
    // Attach the ticket id to each seat
    for (const t of createdTickets) {
      await Seat.updateOne(
        { _id: t.seatId },
        { $set: { ticketId: t._id } },
        { session },
      );
    }

    // Update counters
    await Event.updateOne(
      { _id: event._id },
      {
        $inc: { seatsSold: reservation.seats.length, popularityScore: reservation.seats.length },
      },
      { session },
    );

    // Mark reservation confirmed + payment succeeded
    reservation.status = 'confirmed';
    reservation.confirmedAt = new Date();
    await reservation.save({ session });

    payment.status = 'succeeded';
    payment.providerTxId = `SIM-${Date.now()}`;
    payment.paidAt = new Date();
    await payment.save({ session });

    await session.commitTransaction();

    // Release Redis locks (seats are now sold, lock no longer needed)
    const redis = getRedis();
    for (const s of reservation.seats) {
      await releaseSeatLock(s.seatId.toString(), reservation.reservationCode);
    }

    // Generate QR codes asynchronously (after commit, to keep transaction short)
    for (const t of createdTickets) {
      try {
        const qr = await generateQrDataUrl(t.token);
        await Ticket.updateOne({ _id: t._id }, { $set: { qrDataUrl: qr } });
      } catch (err) {
        logger.warn('QR generation deferred', { err, ticketId: t._id });
      }
    }

    await logAudit({
      actorId: req.userId as any,
      action: 'payment.confirm',
      resource: 'Payment',
      resourceId: payment._id,
      ipAddress: req.ip,
      details: { tickets: createdTickets.length, amount: payment.amount },
    });

    ok(res, {
      orderId: payment.orderId,
      paymentRef: payment.paymentRef,
      status: 'succeeded',
      ticketIds: createdTickets.map((t) => t._id.toString()),
      ticketCodes: createdTickets.map((t) => t.ticketCode),
      amount: payment.amount,
      currency: payment.currency,
    });
  } catch (err) {
    if (session.inTransaction()) await session.abortTransaction();
    throw err;
  } finally {
    session.endSession();
  }
});

async function getParticipantName(userId: string): Promise<string> {
  const User = (await import('../../models/User.js')).User;
  const user = await User.findById(userId).select('firstName lastName').lean();
  return user ? `${user.firstName} ${user.lastName}` : 'Participant';
}
