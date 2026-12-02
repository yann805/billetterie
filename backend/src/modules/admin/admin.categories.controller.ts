import { z } from 'zod';
import { Request, Response } from 'express';
import { Event, EventLabelCategory } from '../../models/index.js';
import { ok } from '../../utils/api.js';
import { AppError, ConflictError, NotFoundError } from '../../utils/errors.js';
import { asyncHandler } from '../../middleware/asyncHandler.js';
import { logAudit } from '../../models/AuditLog.js';

const categorySchema = z.object({
  name: z.string().trim().min(1).max(60),
});

const categoryKey = (name: string) => name.trim().toLocaleLowerCase();

const serializeCategory = (category: { _id: unknown; name: string }, eventCount: number) => ({
  id: String(category._id),
  name: category.name,
  eventCount,
});

export const listEventCategories = asyncHandler(async (_req: Request, res: Response) => {
  const existingNames = await Event.distinct('category');
  for (const name of existingNames) {
    if (typeof name !== 'string') continue;
    const trimmedName = name.trim();
    if (!trimmedName) continue;
    await EventLabelCategory.findOneAndUpdate(
      { key: categoryKey(trimmedName) },
      { $setOnInsert: { name: trimmedName, key: categoryKey(trimmedName) } },
      { upsert: true, new: true, setDefaultsOnInsert: true },
    );
  }

  const [categories, eventCounts] = await Promise.all([
    EventLabelCategory.find().sort({ name: 1 }).lean(),
    Event.aggregate<{ _id: string; count: number }>([
      { $group: { _id: '$category', count: { $sum: 1 } } },
    ]),
  ]);
  const countsByName = new Map(eventCounts.map(({ _id, count }) => [_id, count]));
  ok(res, categories.map((category) => serializeCategory(
    category,
    countsByName.get(category.name) ?? 0,
  )));
});

export const createEventCategory = asyncHandler(async (req: Request, res: Response) => {
  const { name } = categorySchema.parse(req.body);
  const key = categoryKey(name);
  const category = await EventLabelCategory.create({ name, key });
  await logAudit({
    actorId: req.userId,
    actorRole: req.userRole,
    action: 'event-category.create',
    resource: 'EventLabelCategory',
    resourceId: category._id,
    ipAddress: req.ip,
  });
  ok(res, serializeCategory(category, 0), 201);
});

export const updateEventCategory = asyncHandler(async (req: Request, res: Response) => {
  const { name } = categorySchema.parse(req.body);
  const category = await EventLabelCategory.findById(req.params.categoryId);
  if (!category) throw new NotFoundError('Catégorie');

  const duplicate = await EventLabelCategory.findOne({
    key: categoryKey(name),
    _id: { $ne: category._id },
  });
  if (duplicate) throw new ConflictError('Une catégorie avec ce nom existe déjà');

  const previousName = category.name;
  await Event.updateMany({ category: previousName }, { $set: { category: name } });
  category.name = name;
  category.key = categoryKey(name);
  await category.save();

  const eventCount = await Event.countDocuments({ category: name });
  await logAudit({
    actorId: req.userId,
    actorRole: req.userRole,
    action: 'event-category.update',
    resource: 'EventLabelCategory',
    resourceId: category._id,
    ipAddress: req.ip,
    details: { previousName, name },
  });
  ok(res, serializeCategory(category, eventCount));
});

export const deleteEventCategory = asyncHandler(async (req: Request, res: Response) => {
  const category = await EventLabelCategory.findById(req.params.categoryId);
  if (!category) throw new NotFoundError('Catégorie');

  const eventCount = await Event.countDocuments({ category: category.name });
  if (eventCount > 0) {
    throw new AppError(
      'CATEGORY_IN_USE',
      'Impossible de supprimer une catégorie utilisée par un événement',
      409,
      { eventCount },
    );
  }

  await category.deleteOne();
  await logAudit({
    actorId: req.userId,
    actorRole: req.userRole,
    action: 'event-category.delete',
    resource: 'EventLabelCategory',
    resourceId: category._id,
    ipAddress: req.ip,
    details: { name: category.name },
  });
  ok(res, { message: 'Catégorie supprimée' });
});
