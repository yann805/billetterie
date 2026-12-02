import mongoose, { Schema, Document, Model } from 'mongoose';

export interface IEventCategory extends Document {
  _id: mongoose.Types.ObjectId;
  eventId: mongoose.Types.ObjectId;
  name: string;
  description?: string;
  price: number;
  currency: string;
  totalSeats: number;
  seatsAvailable: number; // denormalised, updated on sale
  color?: string; // for seat plan
  accessConditions?: string;
  sortOrder: number;
  createdAt: Date;
  updatedAt: Date;
}

const EventCategorySchema = new Schema<IEventCategory>(
  {
    eventId: { type: Schema.Types.ObjectId, ref: 'Event', required: true, index: true },
    name: { type: String, required: true, trim: true },
    description: { type: String },
    price: { type: Number, required: true, min: 0 },
    currency: { type: String, default: 'XOF' },
    totalSeats: { type: Number, required: true, min: 0 },
    seatsAvailable: { type: Number, required: true, min: 0 },
    color: { type: String, default: '#2563eb' },
    accessConditions: { type: String },
    sortOrder: { type: Number, default: 0 },
  },
  { timestamps: true, collection: 'event_categories' },
);

EventCategorySchema.index({ eventId: 1, name: 1 }, { unique: true });

export const EventCategory: Model<IEventCategory> = mongoose.model<IEventCategory>(
  'EventCategory',
  EventCategorySchema,
);
