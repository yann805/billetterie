import { z } from 'zod';
import { Request, Response } from 'express';
import { Ticket, Payment, Reservation, Event } from '../../models/index.js';
import { ok, paginated } from '../../utils/api.js';
import { NotFoundError, UnauthorizedError, ForbiddenError } from '../../utils/errors.js';
import { asyncHandler } from '../../middleware/asyncHandler.js';
import { generateTicketPdf } from '../../utils/pdf.js';
import { generateQrDataUrl } from '../../utils/qr.js';
import { logger } from '../../utils/logger.js';

const listSchema = z.object({
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(50).default(20),
  status: z.enum(['valid', 'used', 'cancelled', 'refunded']).optional(),
});

export const myTickets = asyncHandler(async (req: Request, res: Response) => {
  if (!req.userId) throw new UnauthorizedError();
  const q = listSchema.parse(req.query);
  const filter: any = { userId: req.userId };
  if (q.status) filter.status = q.status;
  const skip = (q.page - 1) * q.limit;

  const [tickets, total] = await Promise.all([
    Ticket.find(filter).sort({ createdAt: -1 }).skip(skip).limit(q.limit).lean(),
    Ticket.countDocuments(filter),
  ]);

  paginated(res, tickets.map(serializeTicket), q.page, q.limit, total);
});

export const getTicket = asyncHandler(async (req: Request, res: Response) => {
  if (!req.userId) throw new UnauthorizedError();
  const ticket = await Ticket.findById(req.params.id).lean();
  if (!ticket) throw new NotFoundError('Billet');
  if (ticket.userId.toString() !== req.userId) throw new ForbiddenError();
  ok(res, serializeTicket(ticket));
});

/**
 * Download the ticket as a PDF (SRS §9.4).
 */
export const downloadTicketPdf = asyncHandler(async (req: Request, res: Response) => {
  if (!req.userId) throw new UnauthorizedError();
  const ticket = await Ticket.findById(req.params.id).lean();
  if (!ticket) throw new NotFoundError('Billet');
  if (ticket.userId.toString() !== req.userId) throw new ForbiddenError();

  // Lazily generate the QR if missing
  let qr = ticket.qrDataUrl;
  if (!qr) {
    qr = await generateQrDataUrl(ticket.token);
    await Ticket.updateOne({ _id: ticket._id }, { $set: { qrDataUrl: qr } });
  }

  const event = await Event.findById(ticket.eventId).select('startDate venue').lean();
  const startDate = event?.startDate ?? ticket.eventDate;

  const pdfBuffer = await generateTicketPdf({
    ticketId: ticket.ticketCode,
    eventName: ticket.eventName,
    participantName: ticket.participantName,
    date: startDate.toLocaleDateString('fr-FR', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' }),
    time: startDate.toLocaleTimeString('fr-FR', { hour: '2-digit', minute: '2-digit' }),
    venue: ticket.eventVenue,
    category: ticket.categoryName,
    seatLabel: ticket.seatLabel,
    price: ticket.price,
    currency: ticket.currency,
    qrDataUrl: qr,
    orderId: ticket.orderId,
  });

  res.setHeader('Content-Type', 'application/pdf');
  res.setHeader('Content-Disposition', `attachment; filename="billet-${ticket.ticketCode}.pdf"`);
  res.send(pdfBuffer);
});

function serializeTicket(t: any) {
  return {
    id: t._id.toString(),
    ticketCode: t.ticketCode,
    eventName: t.eventName,
    eventDate: t.eventDate,
    eventVenue: t.eventVenue,
    seatLabel: t.seatLabel,
    categoryName: t.categoryName,
    price: t.price,
    currency: t.currency,
    participantName: t.participantName,
    status: t.status,
    usedAt: t.usedAt,
    orderId: t.orderId,
    qrDataUrl: t.qrDataUrl,
    createdAt: t.createdAt,
  };
}
