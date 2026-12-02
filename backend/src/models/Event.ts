import mongoose, { Schema, Document, Model, Types } from 'mongoose';

export type EventStatus =
  | 'draft'
  | 'published'
  | 'sales_open'
  | 'sales_closed'
  | 'completed'
  | 'cancelled';

export type AvailabilityStatus =
  | 'available'
  | 'coming_soon'
  | 'almost_sold_out'
  | 'sold_out'
  | 'sales_closed';

export interface IMediaRef {
  assetId: Types.ObjectId;
  url: string;
  name: string;
  mime: string;
  size: number;
  width?: number;
  height?: number;
}

export interface IEvent extends Document {
  _id: Types.ObjectId;
  festivalId?: Types.ObjectId;
  name: string;
  slug: string;
  category: string; // e.g. Musique, Concert, Théâtre...
  description: string;
  longDescription?: string;
  organizer: string;
  venue: string;
  city?: string;
  country?: string;
  address?: string;
  startDate: Date;
  endDate: Date;
  doorTime?: Date;
  coverImage?: IMediaRef;
  galleryImages?: IMediaRef[];
  promoVideo?: IMediaRef;
  presentationVideo?: IMediaRef;
  currency: string;
  priceFrom: number;
  totalSeats: number;
  seatsSold: number;
  seatsAvailable: number;
  status: EventStatus;
  isFeatured: boolean;
  salesOpenAt?: Date;
  salesCloseAt?: Date;
  conditionsAccess?: string;
  practicalInfo?: string;
  tags?: string[];
  viewCount: number;
  popularityScore: number;
  createdAt: Date;
  updatedAt: Date;
}

const MediaRefSchema = new Schema(
  {
    assetId: { type: Schema.Types.ObjectId, ref: 'MediaAsset' },
    url: String,
    name: String,
    mime: String,
    size: Number,
    width: Number,
    height: Number,
  },
  { _id: false },
);

const EventSchema = new Schema<IEvent>(
  {
    festivalId: { type: Schema.Types.ObjectId, ref: 'Festival' },
    name: { type: String, required: true, trim: true },
    slug: { type: String, required: true, unique: true, lowercase: true, index: true },
    category: { type: String, required: true, index: true },
    description: { type: String, required: true },
    longDescription: { type: String },
    organizer: { type: String, required: true },
    venue: { type: String, required: true },
    city: { type: String, index: true },
    country: { type: String, default: 'Côte d’Ivoire' },
    address: { type: String },
    startDate: { type: Date, required: true, index: true },
    endDate: { type: Date, required: true },
    doorTime: { type: Date },
    coverImage: MediaRefSchema,
    galleryImages: [MediaRefSchema],
    promoVideo: MediaRefSchema,
    presentationVideo: MediaRefSchema,
    currency: { type: String, default: 'XOF' },
    priceFrom: { type: Number, default: 0, min: 0 },
    totalSeats: { type: Number, default: 0, min: 0 },
    seatsSold: { type: Number, default: 0, min: 0 },
    seatsAvailable: { type: Number, default: 0, min: 0 },
    status: {
      type: String,
      enum: ['draft', 'published', 'sales_open', 'sales_closed', 'completed', 'cancelled'],
      default: 'draft',
      index: true,
    },
    isFeatured: { type: Boolean, default: false, index: true },
    salesOpenAt: { type: Date },
    salesCloseAt: { type: Date },
    conditionsAccess: { type: String },
    practicalInfo: { type: String },
    tags: [{ type: String }],
    viewCount: { type: Number, default: 0 },
    popularityScore: { type: Number, default: 0 },
  },
  { timestamps: true, collection: 'events' },
);

EventSchema.index({ status: 1, startDate: 1 });
EventSchema.index({ category: 1, status: 1 });
EventSchema.index({ name: 'text', description: 'text', venue: 'text' });

export const Event: Model<IEvent> = mongoose.model<IEvent>('Event', EventSchema);
