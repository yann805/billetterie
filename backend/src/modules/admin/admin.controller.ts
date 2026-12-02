import { Request, Response } from 'express';
import mongoose from 'mongoose';
import {
  Event,
  Ticket,
  Payment,
  Reservation,
  User,
  Checkin,
  EventCategory,
} from '../../models/index.js';
import { ok, paginated } from '../../utils/api.js';
import { NotFoundError, AppError } from '../../utils/errors.js';
import { asyncHandler } from '../../middleware/asyncHandler.js';
import { hashPassword } from '../../utils/password.js';
import { z } from 'zod';
import { customAlphabet } from 'nanoid';
import { logAudit } from '../../models/AuditLog.js';
import { generateTicketPdf } from '../../utils/pdf.js';
import { generateQrDataUrl } from '../../utils/qr.js';

const nanoid = customAlphabet('0123456789', 6);

// ---------- Dashboard --------------------------------------------------

export const dashboard = asyncHandler(async (_req: Request, res: Response) => {
  const [totalEvents, activeEvents, ticketsSold, pendingReservations, revenueAgg, availableSeats] =
    await Promise.all([
      Event.countDocuments({ status: { $ne: 'cancelled' } }),
      Event.countDocuments({ status: { $in: ['published', 'sales_open'] } }),
      Ticket.countDocuments({ status: 'valid' }),
      Reservation.countDocuments({ status: 'active' }),
      Payment.aggregate([
        { $match: { status: 'succeeded' } },
        { $group: { _id: null, total: { $sum: '$amount' } } },
      ]),
      Event.aggregate([{ $group: { _id: null, total: { $sum: '$seatsAvailable' } } }]),
    ]);

  const revenue = revenueAgg[0]?.total ?? 0;
  const totalAvailable = availableSeats[0]?.total ?? 0;

  // Sales last 14 days
  const since = new Date(Date.now() - 14 * 24 * 60 * 60 * 1000);
  const salesByDay = await Payment.aggregate([
    { $match: { status: 'succeeded', paidAt: { $gte: since } } },
    {
      $group: {
        _id: { $dateToString: { format: '%Y-%m-%d', date: '$paidAt' } },
        count: { $sum: 1 },
        revenue: { $sum: '$amount' },
      },
    },
    { $sort: { _id: 1 } },
  ]);

  // Recent sales
  const recentSales = await Payment.find({ status: 'succeeded' })
    .sort({ paidAt: -1 })
    .limit(10)
    .populate('userId', 'firstName lastName email')
    .lean();

  // Popular events
  const popularEvents = await Event.find({ status: { $in: ['published', 'sales_open'] } })
    .sort({ popularityScore: -1 })
    .limit(5)
    .lean();

  ok(res, {
    totals: {
      events: totalEvents,
      activeEvents,
      ticketsSold,
      pendingReservations,
      revenue,
      availableSeats: totalAvailable,
    },
    salesByDay,
    recentSales: recentSales.map((p) => ({
      id: p._id.toString(),
      orderId: p.orderId,
      amount: p.amount,
      currency: p.currency,
      paidAt: p.paidAt,
      user: p.userId
        ? {
            name: `${(p.userId as any).firstName} ${(p.userId as any).lastName}`,
            email: (p.userId as any).email,
          }
        : null,
    })),
    popularEvents: popularEvents.map((e) => ({
      id: e._id.toString(),
      name: e.name,
      seatsSold: e.seatsSold,
      popularityScore: e.popularityScore,
    })),
  });
});

// ---------- Analytics --------------------------------------------------

export const analytics = asyncHandler(async (req: Request, res: Response) => {
  const eventId = req.query.eventId as string | undefined;
  const periodDays = parseInt(req.query.days as string) || 30;
  const since = new Date(Date.now() - periodDays * 24 * 60 * 60 * 1000);

  const match: any = { status: 'succeeded', paidAt: { $gte: since } };
  if (eventId) match.eventId = new mongoose.Types.ObjectId(eventId);

  const [salesByHour, salesByCategory, revenueAgg, reservationsExpired, fillRate, checkins] =
    await Promise.all([
      Payment.aggregate([
        { $match: match },
        { $group: { _id: { $hour: '$paidAt' }, count: { $sum: 1 }, revenue: { $sum: '$amount' } } },
        { $sort: { _id: 1 } },
      ]),
      eventId
        ? Ticket.aggregate([
            { $match: { eventId: new mongoose.Types.ObjectId(eventId) } },
            { $group: { _id: '$categoryName', count: { $sum: 1 }, revenue: { $sum: '$price' } } },
            { $sort: { count: -1 } },
          ])
        : Ticket.aggregate([
            { $match: { createdAt: { $gte: since } } },
            { $group: { _id: '$categoryName', count: { $sum: 1 }, revenue: { $sum: '$price' } } },
            { $sort: { count: -1 } },
          ]),
      Payment.aggregate([
        { $match: match },
        { $group: { _id: null, revenue: { $sum: '$amount' }, count: { $sum: 1 } } },
      ]),
      Reservation.countDocuments({ status: 'expired', createdAt: { $gte: since } }),
      eventId
        ? Event.findById(eventId).select('totalSeats seatsSold').lean()
        : Event.aggregate([
            { $match: { status: { $in: ['sales_open', 'published', 'completed'] } } },
            { $group: { _id: null, total: { $sum: '$totalSeats' }, sold: { $sum: '$seatsSold' } } },
          ]),
      eventId
        ? Checkin.countDocuments({ eventId, result: 'valid' })
        : Checkin.countDocuments({ scannedAt: { $gte: since }, result: 'valid' }),
    ]);

  // Abandon rate = expired reservations / (expired + confirmed)
  const confirmedCount = await Reservation.countDocuments({ status: 'confirmed', createdAt: { $gte: since } });
  const abandonmentRate =
    reservationsExpired + confirmedCount > 0
      ? reservationsExpired / (reservationsExpired + confirmedCount)
      : 0;

  // Average purchase duration = mean time from reservation.createdAt to payment.paidAt
  const avgDurationAgg = await Payment.aggregate([
    { $match: match },
    {
      $lookup: {
        from: 'reservations',
        localField: 'reservationId',
        foreignField: '_id',
        as: 'r',
      },
    },
    { $unwind: '$r' },
    {
      $group: {
        _id: null,
        avgMs: { $avg: { $subtract: ['$paidAt', '$r.createdAt'] } },
      },
    },
  ]);
  const avgPurchaseSec = (avgDurationAgg[0]?.avgMs ?? 0) / 1000;

  const totalRevenue = revenueAgg[0]?.revenue ?? 0;
  const totalSales = revenueAgg[0]?.count ?? 0;
  const fillRateValue = eventId
    ? fillRate && (fillRate as any).totalSeats > 0
      ? (fillRate as any).seatsSold / (fillRate as any).totalSeats
      : 0
    : (fillRate as any[])?.[0]
      ? (fillRate as any[])[0].sold / Math.max(1, (fillRate as any[])[0].total)
      : 0;

  ok(res, {
    periodDays,
    eventId: eventId || null,
    salesByHour: salesByHour.map((s) => ({ hour: s._id, count: s.count, revenue: s.revenue })),
    salesByCategory: salesByCategory.map((s) => ({ category: s._id, count: s.count, revenue: s.revenue })),
    revenue: totalRevenue,
    salesCount: totalSales,
    expiredReservations: reservationsExpired,
    abandonmentRate,
    avgPurchaseSec,
    fillRate: fillRateValue,
    checkins,
  });
});

// ---------- Sales / orders --------------------------------------------

export const listSales = asyncHandler(async (req: Request, res: Response) => {
  const page = Math.max(1, parseInt(req.query.page as string) || 1);
  const limit = Math.min(100, parseInt(req.query.limit as string) || 20);
  const eventId = req.query.eventId as string;
  const filter: any = { status: 'succeeded' };
  if (eventId) filter.eventId = eventId;
  const skip = (page - 1) * limit;
  const [payments, total] = await Promise.all([
    Payment.find(filter).sort({ paidAt: -1 }).skip(skip).limit(limit).populate('userId', 'firstName lastName email').lean(),
    Payment.countDocuments(filter),
  ]);
  paginated(
    res,
    payments.map((p) => ({
      id: p._id.toString(),
      orderId: p.orderId,
      paymentRef: p.paymentRef,
      amount: p.amount,
      currency: p.currency,
      provider: p.provider,
      paidAt: p.paidAt,
      eventId: p.eventId.toString(),
      user: p.userId
        ? { name: `${(p.userId as any).firstName} ${(p.userId as any).lastName}`, email: (p.userId as any).email }
        : null,
    })),
    page,
    limit,
    total,
  );
});

export const listReservations = asyncHandler(async (req: Request, res: Response) => {
  const page = Math.max(1, parseInt(req.query.page as string) || 1);
  const limit = Math.min(100, parseInt(req.query.limit as string) || 20);
  const status = req.query.status as string;
  const filter: any = {};
  if (status) filter.status = status;
  const skip = (page - 1) * limit;
  const [reservations, total] = await Promise.all([
    Reservation.find(filter).sort({ createdAt: -1 }).skip(skip).limit(limit).populate('userId', 'firstName lastName email').lean(),
    Reservation.countDocuments(filter),
  ]);
  paginated(res, reservations, page, limit, total);
});

// ---------- Agents ----------------------------------------------------

const agentSchema = z.object({
  firstName: z.string().min(1),
  lastName: z.string().min(1),
  email: z.string().email(),
  password: z.string().min(8),
  phone: z.string().optional(),
  assignedEventIds: z.array(z.string()).optional(),
});

export const listAgents = asyncHandler(async (_req: Request, res: Response) => {
  const agents = await User.find({ role: 'agent' })
    .select('-passwordHash')
    .populate('assignedEventIds', 'name startDate venue')
    .sort({ createdAt: -1 })
    .lean();
  ok(res, agents);
});

export const createAgent = asyncHandler(async (req: Request, res: Response) => {
  const input = agentSchema.parse(req.body);
  const existing = await User.findOne({ email: input.email });
  if (existing) throw new AppError('DUPLICATE', 'Un agent existe déjà avec cet email', 409);

  const passwordHash = await hashPassword(input.password);
  const agent = await User.create({
    firstName: input.firstName,
    lastName: input.lastName,
    email: input.email,
    passwordHash,
    phone: input.phone,
    role: 'agent',
    isActive: true,
    assignedEventIds: input.assignedEventIds || [],
  });

  await logAudit({
    actorId: req.userId as any,
    actorRole: req.userRole,
    action: 'agent.create',
    resource: 'User',
    resourceId: agent._id,
    ipAddress: req.ip,
  });

  ok(res, agent.toJSONSafe(), 201);
});

export const assignAgent = asyncHandler(async (req: Request, res: Response) => {
  const { eventIds } = req.body as { eventIds: string[] };
  const agent = await User.findById(req.params.id);
  if (!agent || agent.role !== 'agent') throw new NotFoundError('Agent');
  agent.assignedEventIds = eventIds.map((id) => new mongoose.Types.ObjectId(id));
  await agent.save();
  ok(res, agent.toJSONSafe());
});

export const toggleAgent = asyncHandler(async (req: Request, res: Response) => {
  const agent = await User.findById(req.params.id);
  if (!agent || agent.role !== 'agent') throw new NotFoundError('Agent');
  agent.isActive = !agent.isActive;
  await agent.save();
  ok(res, agent.toJSONSafe());
});

// ---------- Users ----------------------------------------------------

export const listUsers = asyncHandler(async (req: Request, res: Response) => {
  const page = Math.max(1, parseInt(req.query.page as string) || 1);
  const limit = Math.min(100, parseInt(req.query.limit as string) || 20);
  const role = req.query.role as string;
  const filter: any = {};
  if (role) filter.role = role;
  const skip = (page - 1) * limit;
  const [users, total] = await Promise.all([
    User.find(filter).select('-passwordHash').sort({ createdAt: -1 }).skip(skip).limit(limit).lean(),
    User.countDocuments(filter),
  ]);
  paginated(res, users, page, limit, total);
});

// ---------- Reports (CSV) --------------------------------------------

export const salesReportCsv = asyncHandler(async (req: Request, res: Response) => {
  const eventId = req.query.eventId as string;
  const filter: any = { status: 'succeeded' };
  if (eventId) filter.eventId = eventId;

  const payments = await Payment.find(filter)
    .sort({ paidAt: -1 })
    .populate('userId', 'firstName lastName email')
    .lean();

  const header = ['Order ID', 'Payment Ref', 'Date', 'Amount', 'Currency', 'Customer', 'Email'];
  const rows = payments.map((p) => [
    p.orderId,
    p.paymentRef,
    p.paidAt?.toISOString() ?? '',
    String(p.amount),
    p.currency,
    p.userId ? `${(p.userId as any).firstName} ${(p.userId as any).lastName}` : '',
    p.userId ? (p.userId as any).email : '',
  ]);

  const csv = [header, ...rows].map((r) => r.map((c) => `"${String(c).replace(/"/g, '""')}"`).join(',')).join('\n');
  res.setHeader('Content-Type', 'text/csv; charset=utf-8');
  res.setHeader('Content-Disposition', `attachment; filename="sales-report-${Date.now()}.csv"`);
  res.send(csv);
});

export const eventReportPdf = asyncHandler(async (req: Request, res: Response) => {
  const event = await Event.findById(req.params.id).lean();
  if (!event) throw new NotFoundError('Événement');

  const [tickets, checkins] = await Promise.all([
    Ticket.find({ eventId: event._id }).lean(),
    Checkin.find({ eventId: event._id }).lean(),
  ]);

  const PDFDocument = (await import('pdfkit')).default;
  const doc = new PDFDocument({ size: 'A4', margin: 40 });
  const chunks: Buffer[] = [];
  doc.on('data', (c) => chunks.push(c));
  doc.on('end', () => {
    res.setHeader('Content-Type', 'application/pdf');
    res.setHeader('Content-Disposition', `attachment; filename="report-${event.slug}.pdf"`);
    res.send(Buffer.concat(chunks));
  });

  doc.fontSize(18).font('Helvetica-Bold').text(`Rapport — ${event.name}`, { underline: true });
  doc.moveDown();
  doc.fontSize(10).font('Helvetica');
  doc.text(`Date: ${event.startDate.toLocaleDateString('fr-FR')}`);
  doc.text(`Lieu: ${event.venue}`);
  doc.text(`Billets vendus: ${tickets.length} / ${event.totalSeats}`);
  doc.text(`Contrôles: ${checkins.length}`);
  doc.moveDown();
  doc.text('Liste des billets:', { underline: true });
  tickets.forEach((t) => {
    doc.text(`${t.ticketCode} — ${t.seatLabel} — ${t.participantName} — ${t.status}`);
  });
  doc.end();
});
