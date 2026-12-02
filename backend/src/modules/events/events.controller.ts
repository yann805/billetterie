import { z } from 'zod';
import { Request, Response } from 'express';
import { Event, EventCategory, Seat, IEvent, AvailabilityStatus } from '../../models/index.js';
import { ok, paginated } from '../../utils/api.js';
import { NotFoundError } from '../../utils/errors.js';
import { asyncHandler } from '../../middleware/asyncHandler.js';

const listQuerySchema = z.object({
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(60).default(12),
  search: z.string().optional(),
  category: z.string().optional(),
  city: z.string().optional(),
  startDate: z.string().optional(),
  endDate: z.string().optional(),
  minPrice: z.coerce.number().optional(),
  maxPrice: z.coerce.number().optional(),
  availability: z
    .enum(['available', 'coming_soon', 'almost_sold_out', 'sold_out', 'sales_closed'])
    .optional(),
  sort: z
    .enum(['recent', 'soonest', 'price_asc', 'price_desc', 'popular'])
    .default('soonest'),
});

export type SortKey = 'recent' | 'soonest' | 'price_asc' | 'price_desc' | 'popular';

const sortMap: Record<SortKey, Record<string, 1 | -1>> = {
  recent: { createdAt: -1 },
  soonest: { startDate: 1 },
  price_asc: { priceFrom: 1 },
  price_desc: { priceFrom: -1 },
  popular: { popularityScore: -1, viewCount: -1 },
};

/**
 * Compute the availability status from real data (SRS §6.4).
 */
export function computeAvailability(event: Pick<IEvent, 'status' | 'seatsAvailable' | 'seatsSold' | 'totalSeats' | 'startDate' | 'salesCloseAt'>): AvailabilityStatus {
  if (event.status === 'sales_closed' || event.status === 'completed' || event.status === 'cancelled') {
    return 'sales_closed';
  }
  if (event.status === 'published' || (event.startDate && event.startDate > new Date() && event.status !== 'sales_open')) {
    return 'coming_soon';
  }
  if (event.seatsAvailable === 0 || event.totalSeats === 0) {
    return 'sold_out';
  }
  if (event.totalSeats > 0 && event.seatsAvailable / event.totalSeats < 0.1) {
    return 'almost_sold_out';
  }
  return 'available';
}

export const listEvents = asyncHandler(async (req: Request, res: Response) => {
  const q = listQuerySchema.parse(req.query);

  const filter: any = {
    status: { $in: ['published', 'sales_open'] },
  };

  if (q.search) {
    filter.$text = { $search: q.search };
  }
  if (q.category) filter.category = q.category;
  if (q.city) filter.city = new RegExp(q.city, 'i');
  if (q.startDate) filter.startDate = { $gte: new Date(q.startDate) };
  if (q.endDate) {
    filter.startDate = { ...filter.startDate, $lte: new Date(q.endDate) };
  }
  if (q.minPrice !== undefined || q.maxPrice !== undefined) {
    filter.priceFrom = {};
    if (q.minPrice !== undefined) filter.priceFrom.$gte = q.minPrice;
    if (q.maxPrice !== undefined) filter.priceFrom.$lte = q.maxPrice;
  }

  const sort = sortMap[q.sort];
  const skip = (q.page - 1) * q.limit;

  const [events, total] = await Promise.all([
    Event.find(filter).sort(sort).skip(skip).limit(q.limit).lean(),
    Event.countDocuments(filter),
  ]);

  const data = events.map((e) => ({
    ...serializeEvent(e),
    availability: computeAvailability(e),
  }));

  paginated(res, data, q.page, q.limit, total);
});

export const featuredEvents = asyncHandler(async (_req: Request, res: Response) => {
  const events = await Event.find({
    isFeatured: true,
    status: { $in: ['published', 'sales_open'] },
  })
    .sort({ popularityScore: -1, startDate: 1 })
    .limit(8)
    .lean();

  const data = events.map((e) => ({
    ...serializeEvent(e),
    availability: computeAvailability(e),
  }));

  ok(res, data);
});

export const upcomingEvents = asyncHandler(async (req: Request, res: Response) => {
  const limit = Math.min(parseInt(req.query.limit as string) || 6, 20);
  const events = await Event.find({
    status: { $in: ['published', 'sales_open'] },
    startDate: { $gte: new Date() },
  })
    .sort({ startDate: 1 })
    .limit(limit)
    .lean();

  const data = events.map((e) => ({
    ...serializeEvent(e),
    availability: computeAvailability(e),
  }));

  ok(res, data);
});

export const getEvent = asyncHandler(async (req: Request, res: Response) => {
  const idOrSlug = req.params.id;
  const isObjectId = /^[0-9a-fA-F]{24}$/.test(idOrSlug);

  const event = await Event.findOne(
    isObjectId ? { _id: idOrSlug, status: { $in: ['published', 'sales_open'] } } : { slug: idOrSlug, status: { $in: ['published', 'sales_open'] } },
  ).lean();

  if (!event) throw new NotFoundError('Événement');

  // Increment view count (fire-and-forget)
  Event.updateOne({ _id: event._id }, { $inc: { viewCount: 1, popularityScore: 0.1 } }).exec();

  const categories = await EventCategory.find({ eventId: event._id }).sort('sortOrder price').lean();

  ok(res, {
    ...serializeEvent(event),
    availability: computeAvailability(event),
    categories: categories.map((c) => ({
      id: c._id.toString(),
      name: c.name,
      description: c.description,
      price: c.price,
      currency: c.currency,
      totalSeats: c.totalSeats,
      seatsAvailable: c.seatsAvailable,
      color: c.color,
      accessConditions: c.accessConditions,
    })),
  });
});

export const getEventCategories = asyncHandler(async (req: Request, res: Response) => {
  const idOrSlug = req.params.id;
  const isObjectId = /^[0-9a-fA-F]{24}$/.test(idOrSlug);
  const event = await Event.findOne(
    isObjectId ? { _id: idOrSlug } : { slug: idOrSlug },
  ).select('_id').lean();
  if (!event) throw new NotFoundError('Événement');

  const categories = await EventCategory.find({ eventId: event._id }).sort('sortOrder price').lean();
  ok(res, categories.map((c) => ({
    id: c._id.toString(),
    name: c.name,
    description: c.description,
    price: c.price,
    currency: c.currency,
    totalSeats: c.totalSeats,
    seatsAvailable: c.seatsAvailable,
    color: c.color,
    accessConditions: c.accessConditions,
  })));
});

export const getEventSeats = asyncHandler(async (req: Request, res: Response) => {
  const idOrSlug = req.params.id;
  const isObjectId = /^[0-9a-fA-F]{24}$/.test(idOrSlug);
  const event = await Event.findOne(
    isObjectId ? { _id: idOrSlug } : { slug: idOrSlug },
  ).select('_id status seatsAvailable').lean();
  if (!event) throw new NotFoundError('Événement');

  const seats = await Seat.find({ eventId: event._id })
    .sort({ rowLabel: 1, seatNumber: 1 })
    .lean();

  // Group by row for the interactive seat plan
  const byRow: Record<string, any[]> = {};
  for (const s of seats) {
    const row = s.rowLabel;
    if (!byRow[row]) byRow[row] = [];
    byRow[row].push({
      id: s._id.toString(),
      row: s.rowLabel,
      number: s.seatNumber,
      label: s.label,
      categoryId: s.categoryId.toString(),
      status: s.isBlocked ? 'blocked' : s.status,
    });
  }

  const rows = Object.keys(byRow)
    .sort()
    .map((row) => ({ row, seats: byRow[row] }));

  ok(res, {
    eventId: event._id.toString(),
    rows,
    seatsAvailable: event.seatsAvailable,
    totalSeats: seats.length,
  });
});

export const listCategories = asyncHandler(async (_req: Request, res: Response) => {
  // Distinct categories across published events
  const cats = await Event.distinct('category', {
    status: { $in: ['published', 'sales_open'] },
  });
  ok(res, cats.sort());
});

function serializeEvent(e: any) {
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
  };
}
