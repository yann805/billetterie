import { z } from 'zod';
import { Request, Response } from 'express';
import mongoose from 'mongoose';
import { Event, EventCategory, Seat } from '../../models/index.js';
import { ok, paginated } from '../../utils/api.js';
import { NotFoundError, AppError } from '../../utils/errors.js';
import { asyncHandler } from '../../middleware/asyncHandler.js';
import { logAudit } from '../../models/AuditLog.js';
import { customAlphabet } from 'nanoid';

const slugify = (s: string) =>
  s
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '');

const nanoid = customAlphabet('abcdefghijklmnopqrstuvwxyz0123456789', 8);

const eventCreateSchema = z.object({
  name: z.string().min(2).max(120),
  category: z.string().min(1),
  description: z.string().min(10),
  longDescription: z.string().optional(),
  organizer: z.string().min(1),
  venue: z.string().min(1),
  city: z.string().optional(),
  country: z.string().default('Côte d’Ivoire'),
  address: z.string().optional(),
  startDate: z.string(),
  endDate: z.string(),
  doorTime: z.string().optional(),
  currency: z.string().default('XOF'),
  priceFrom: z.coerce.number().min(0).default(0),
  totalSeats: z.coerce.number().int().min(0).default(0),
  status: z.enum(['draft', 'published', 'sales_open', 'sales_closed', 'completed', 'cancelled']).default('draft'),
  isFeatured: z.boolean().default(false),
  salesOpenAt: z.string().optional(),
  salesCloseAt: z.string().optional(),
  conditionsAccess: z.string().optional(),
  practicalInfo: z.string().optional(),
  tags: z.array(z.string()).optional(),
  festivalId: z.string().optional(),
  coverImage: z.any().optional(),
  galleryImages: z.array(z.any()).optional(),
  promoVideo: z.any().optional(),
  presentationVideo: z.any().optional(),
});

const eventUpdateSchema = eventCreateSchema.partial();

const categorySchema = z.object({
  name: z.string().min(1),
  description: z.string().optional(),
  price: z.coerce.number().min(0),
  currency: z.string().default('XOF'),
  totalSeats: z.coerce.number().int().min(0),
  color: z.string().default('#2563eb'),
  accessConditions: z.string().optional(),
  sortOrder: z.coerce.number().int().default(0),
});

const seatPlanSchema = z.object({
  rows: z.array(
    z.object({
      rowLabel: z.string().min(1),
      categoryId: z.string().min(1),
      fromNumber: z.coerce.number().int().min(1),
      toNumber: z.coerce.number().int().min(1),
    }),
  ).min(1),
});

const blockedSeatSchema = z.object({
  seatIds: z.array(z.string()).min(1),
  blocked: z.boolean(),
});

// ---------- Events CRUD --------------------------------------------------

export const listAdminEvents = asyncHandler(async (req: Request, res: Response) => {
  const page = Math.max(1, parseInt(req.query.page as string) || 1);
  const limit = Math.min(60, parseInt(req.query.limit as string) || 20);
  const search = req.query.search as string;
  const status = req.query.status as string;

  const filter: any = {};
  if (search) filter.$text = { $search: search };
  if (status) filter.status = status;

  const skip = (page - 1) * limit;
  const [events, total] = await Promise.all([
    Event.find(filter).sort({ createdAt: -1 }).skip(skip).limit(limit).lean(),
    Event.countDocuments(filter),
  ]);
  paginated(res, events.map(serializeAdminEvent), page, limit, total);
});

export const getAdminEvent = asyncHandler(async (req: Request, res: Response) => {
  const event = await Event.findById(req.params.id).lean();
  if (!event) throw new NotFoundError('Événement');
  const categories = await EventCategory.find({ eventId: event._id }).sort('sortOrder').lean();
  ok(res, { ...serializeAdminEvent(event), categories: categories.map(serializeCategory) });
});

export const createEvent = asyncHandler(async (req: Request, res: Response) => {
  const input = eventCreateSchema.parse(req.body);
  const slug = `${slugify(input.name)}-${nanoid(4)}`;

  const event = await Event.create({
    ...input,
    startDate: new Date(input.startDate),
    endDate: new Date(input.endDate),
    doorTime: input.doorTime ? new Date(input.doorTime) : undefined,
    salesOpenAt: input.salesOpenAt ? new Date(input.salesOpenAt) : undefined,
    salesCloseAt: input.salesCloseAt ? new Date(input.salesCloseAt) : undefined,
    slug,
    seatsAvailable: input.totalSeats,
    coverImage: input.coverImage,
    galleryImages: input.galleryImages || [],
    promoVideo: input.promoVideo,
    presentationVideo: input.presentationVideo,
  });

  await logAudit({
    actorId: req.userId as any,
    actorRole: req.userRole,
    action: 'event.create',
    resource: 'Event',
    resourceId: event._id,
    ipAddress: req.ip,
  });

  ok(res, serializeAdminEvent(event), 201);
});

export const updateEvent = asyncHandler(async (req: Request, res: Response) => {
  const input = eventUpdateSchema.parse(req.body);
  const event = await Event.findById(req.params.id);
  if (!event) throw new NotFoundError('Événement');

  const update: any = { ...input };
  if (input.startDate) update.startDate = new Date(input.startDate);
  if (input.endDate) update.endDate = new Date(input.endDate);
  if (input.doorTime) update.doorTime = new Date(input.doorTime);
  if (input.salesOpenAt) update.salesOpenAt = new Date(input.salesOpenAt);
  if (input.salesCloseAt) update.salesCloseAt = new Date(input.salesCloseAt);

  const updated = await Event.findByIdAndUpdate(req.params.id, { $set: update }, { new: true });
  await logAudit({
    actorId: req.userId as any,
    actorRole: req.userRole,
    action: 'event.update',
    resource: 'Event',
    resourceId: updated!._id,
    ipAddress: req.ip,
  });
  ok(res, serializeAdminEvent(updated));
});

export const deleteEvent = asyncHandler(async (req: Request, res: Response) => {
  const event = await Event.findById(req.params.id);
  if (!event) throw new NotFoundError('Événement');
  // Soft archive: do not hard-delete sold events
  event.status = 'cancelled';
  await event.save();
  await logAudit({
    actorId: req.userId as any,
    actorRole: req.userRole,
    action: 'event.cancel',
    resource: 'Event',
    resourceId: event._id,
    ipAddress: req.ip,
  });
  ok(res, { message: 'Événement archivé/annulé' });
});

export const publishEvent = asyncHandler(async (req: Request, res: Response) => {
  const event = await Event.findById(req.params.id);
  if (!event) throw new NotFoundError('Événement');
  event.status = event.status === 'sales_open' ? 'sales_open' : 'published';
  await event.save();
  await logAudit({ actorId: req.userId as any, action: 'event.publish', resource: 'Event', resourceId: event._id, ipAddress: req.ip });
  ok(res, serializeAdminEvent(event));
});

export const unpublishEvent = asyncHandler(async (req: Request, res: Response) => {
  const event = await Event.findById(req.params.id);
  if (!event) throw new NotFoundError('Événement');
  event.status = 'draft';
  await event.save();
  ok(res, serializeAdminEvent(event));
});

export const openSales = asyncHandler(async (req: Request, res: Response) => {
  const event = await Event.findById(req.params.id);
  if (!event) throw new NotFoundError('Événement');
  event.status = 'sales_open';
  event.salesOpenAt = new Date();
  await event.save();
  await logAudit({ actorId: req.userId as any, action: 'event.sales_open', resource: 'Event', resourceId: event._id, ipAddress: req.ip });
  ok(res, serializeAdminEvent(event));
});

export const closeSales = asyncHandler(async (req: Request, res: Response) => {
  const event = await Event.findById(req.params.id);
  if (!event) throw new NotFoundError('Événement');
  event.status = 'sales_closed';
  event.salesCloseAt = new Date();
  await event.save();
  ok(res, serializeAdminEvent(event));
});

export const toggleFeatured = asyncHandler(async (req: Request, res: Response) => {
  const event = await Event.findById(req.params.id);
  if (!event) throw new NotFoundError('Événement');
  event.isFeatured = !event.isFeatured;
  await event.save();
  ok(res, serializeAdminEvent(event));
});

// ---------- Categories --------------------------------------------------

export const listCategories = asyncHandler(async (req: Request, res: Response) => {
  const cats = await EventCategory.find({ eventId: req.params.id }).sort('sortOrder price').lean();
  ok(res, cats.map(serializeCategory));
});

export const createCategory = asyncHandler(async (req: Request, res: Response) => {
  const input = categorySchema.parse(req.body);
  const event = await Event.findById(req.params.id);
  if (!event) throw new NotFoundError('Événement');

  const cat = await EventCategory.create({
    eventId: event._id,
    ...input,
    seatsAvailable: input.totalSeats,
  });
  ok(res, serializeCategory(cat), 201);
});

export const updateCategory = asyncHandler(async (req: Request, res: Response) => {
  const input = categorySchema.partial().parse(req.body);
  const cat = await EventCategory.findByIdAndUpdate(
    req.params.categoryId,
    { $set: input },
    { new: true },
  );
  if (!cat) throw new NotFoundError('Catégorie');
  ok(res, serializeCategory(cat));
});

export const deleteCategory = asyncHandler(async (req: Request, res: Response) => {
  const cat = await EventCategory.findById(req.params.categoryId);
  if (!cat) throw new NotFoundError('Catégorie');
  const soldCount = await Seat.countDocuments({ categoryId: cat._id, status: 'sold' });
  if (soldCount > 0) {
    throw new AppError('CATEGORY_HAS_SALES', 'Impossible de supprimer une catégorie avec des places vendues', 400);
  }
  await Seat.deleteMany({ categoryId: cat._id });
  await cat.deleteOne();
  ok(res, { message: 'Catégorie supprimée' });
});

// ---------- Seat plan --------------------------------------------------

export const getSeatPlan = asyncHandler(async (req: Request, res: Response) => {
  const seats = await Seat.find({ eventId: req.params.id })
    .sort({ rowLabel: 1, seatNumber: 1 })
    .lean();
  ok(res, {
    eventId: req.params.id,
    seats: seats.map((s) => ({
      id: s._id.toString(),
      row: s.rowLabel,
      number: s.seatNumber,
      label: s.label,
      categoryId: s.categoryId.toString(),
      status: s.status,
      isBlocked: s.isBlocked,
    })),
  });
});

export const generateSeatPlan = asyncHandler(async (req: Request, res: Response) => {
  const input = seatPlanSchema.parse(req.body);
  const event = await Event.findById(req.params.id);
  if (!event) throw new NotFoundError('Événement');

  const session = await mongoose.startSession();
  try {
    session.startTransaction();
    // Replace existing plan only if no seats are sold
    const sold = await Seat.countDocuments({ eventId: event._id, status: 'sold' }).session(session);
    if (sold > 0) {
      throw new AppError('SEATS_SOLD', 'Impossible de regénérer le plan : des places sont déjà vendues', 400);
    }
    await Seat.deleteMany({ eventId: event._id }).session(session);

    const docs: any[] = [];
    for (const row of input.rows) {
      const cat = await EventCategory.findById(row.categoryId).session(session);
      if (!cat) throw new NotFoundError('Catégorie');
      for (let n = row.fromNumber; n <= row.toNumber; n++) {
        docs.push({
          eventId: event._id,
          categoryId: cat._id,
          rowLabel: row.rowLabel,
          seatNumber: n,
          label: `${row.rowLabel}-${n}`,
          status: 'available',
        });
      }
    }
    if (docs.length > 0) await Seat.insertMany(docs, { session });

    const total = docs.length;
    await Event.updateOne({ _id: event._id }, { $set: { totalSeats: total, seatsAvailable: total, seatsSold: 0 } }).session(session);
    await session.commitTransaction();
    ok(res, { generated: docs.length, totalSeats: total });
  } catch (err) {
    await session.abortTransaction();
    throw err;
  } finally {
    session.endSession();
  }
});

export const toggleBlockedSeats = asyncHandler(async (req: Request, res: Response) => {
  const input = blockedSeatSchema.parse(req.body);
  const result = await Seat.updateMany(
    { _id: { $in: input.seatIds }, status: { $ne: 'sold' } },
    { $set: { isBlocked: input.blocked } },
  );
  ok(res, { modified: result.modifiedCount });
});

function serializeAdminEvent(e: any) {
  return {
    id: e._id.toString(),
    name: e.name,
    slug: e.slug,
    category: e.category,
    description: e.description,
    longDescription: e.longDescription,
    organizer: e.organizer,
    venue: e.venue,
    city: e.city,
    country: e.country,
    address: e.address,
    startDate: e.startDate,
    endDate: e.endDate,
    doorTime: e.doorTime,
    coverImage: e.coverImage,
    galleryImages: e.galleryImages,
    promoVideo: e.promoVideo,
    presentationVideo: e.presentationVideo,
    currency: e.currency,
    priceFrom: e.priceFrom,
    totalSeats: e.totalSeats,
    seatsSold: e.seatsSold,
    seatsAvailable: e.seatsAvailable,
    status: e.status,
    isFeatured: e.isFeatured,
    salesOpenAt: e.salesOpenAt,
    salesCloseAt: e.salesCloseAt,
    conditionsAccess: e.conditionsAccess,
    practicalInfo: e.practicalInfo,
    tags: e.tags,
    festivalId: e.festivalId?.toString(),
    createdAt: e.createdAt,
    updatedAt: e.updatedAt,
  };
}

function serializeCategory(c: any) {
  return {
    id: c._id.toString(),
    eventId: c.eventId.toString(),
    name: c.name,
    description: c.description,
    price: c.price,
    currency: c.currency,
    totalSeats: c.totalSeats,
    seatsAvailable: c.seatsAvailable,
    color: c.color,
    accessConditions: c.accessConditions,
    sortOrder: c.sortOrder,
  };
}
