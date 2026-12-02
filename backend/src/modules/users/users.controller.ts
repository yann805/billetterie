import { z } from 'zod';
import { Request, Response } from 'express';
import { User, Ticket, Payment, Reservation } from '../../models/index.js';
import { ok, paginated } from '../../utils/api.js';
import { NotFoundError, UnauthorizedError } from '../../utils/errors.js';
import { asyncHandler } from '../../middleware/asyncHandler.js';
import { hashPassword } from '../../utils/password.js';

const updateProfileSchema = z.object({
  firstName: z.string().min(1).max(60).optional(),
  lastName: z.string().min(1).max(60).optional(),
  phone: z.string().optional(),
});

const changePasswordSchema = z.object({
  currentPassword: z.string().min(1),
  newPassword: z.string().min(8).max(128),
});

export const customerDashboard = asyncHandler(async (req: Request, res: Response) => {
  if (!req.userId) throw new UnauthorizedError();
  const [ticketsCount, ordersCount, totalSpentAgg, upcomingTickets] = await Promise.all([
    Ticket.countDocuments({ userId: req.userId }),
    Payment.countDocuments({ userId: req.userId, status: 'succeeded' }),
    Payment.aggregate([
      { $match: { userId: req.userId as any, status: 'succeeded' } },
      { $group: { _id: null, total: { $sum: '$amount' } } },
    ]),
    Ticket.find({ userId: req.userId, status: 'valid', eventDate: { $gte: new Date() } })
      .sort({ eventDate: 1 })
      .limit(5)
      .lean(),
  ]);
  ok(res, {
    ticketsCount,
    ordersCount,
    totalSpent: totalSpentAgg[0]?.total ?? 0,
    upcomingTickets,
  });
});

export const myOrders = asyncHandler(async (req: Request, res: Response) => {
  if (!req.userId) throw new UnauthorizedError();
  const page = Math.max(1, parseInt(req.query.page as string) || 1);
  const limit = Math.min(50, parseInt(req.query.limit as string) || 20);
  const skip = (page - 1) * limit;
  const filter = { userId: req.userId, status: 'succeeded' };
  const [payments, total] = await Promise.all([
    Payment.find(filter).sort({ paidAt: -1 }).skip(skip).limit(limit).lean(),
    Payment.countDocuments(filter),
  ]);

  // Attach ticket count per order
  const orderIds = payments.map((p) => p.orderId);
  const ticketCounts = await Ticket.aggregate([
    { $match: { orderId: { $in: orderIds } } },
    { $group: { _id: '$orderId', count: { $sum: 1 } } },
  ]);
  const countMap = new Map(ticketCounts.map((t) => [t._id, t.count]));

  paginated(
    res,
    payments.map((p) => ({
      id: p._id.toString(),
      orderId: p.orderId,
      paymentRef: p.paymentRef,
      amount: p.amount,
      currency: p.currency,
      provider: p.provider,
      status: p.status,
      paidAt: p.paidAt,
      eventId: p.eventId.toString(),
      ticketCount: countMap.get(p.orderId) ?? 0,
    })),
    page,
    limit,
    total,
  );
});

export const updateProfile = asyncHandler(async (req: Request, res: Response) => {
  if (!req.userId) throw new UnauthorizedError();
  const input = updateProfileSchema.parse(req.body);
  const user = await User.findByIdAndUpdate(
    req.userId,
    { $set: input },
    { new: true },
  );
  if (!user) throw new NotFoundError('Utilisateur');
  ok(res, user.toJSONSafe());
});

export const changePassword = asyncHandler(async (req: Request, res: Response) => {
  if (!req.userId) throw new UnauthorizedError();
  const input = changePasswordSchema.parse(req.body);
  const user = await User.findById(req.userId).select('+passwordHash');
  if (!user) throw new NotFoundError('Utilisateur');

  const { verifyPassword } = await import('../../utils/password.js');
  const valid = await verifyPassword(input.currentPassword, user.passwordHash);
  if (!valid) {
    throw new UnauthorizedError('Mot de passe actuel incorrect');
  }

  user.passwordHash = await hashPassword(input.newPassword);
  await user.save();
  ok(res, { message: 'Mot de passe modifié' });
});

export const myReservations = asyncHandler(async (req: Request, res: Response) => {
  if (!req.userId) throw new UnauthorizedError();
  const list = await Reservation.find({ userId: req.userId })
    .sort({ createdAt: -1 })
    .limit(20)
    .lean();
  ok(res, list);
});
