import mongoose, { Schema, Document, Model } from 'mongoose';

export interface IFestival extends Document {
  _id: mongoose.Types.ObjectId;
  name: string;
  slug: string;
  description?: string;
  logoUrl?: string;
  bannerUrl?: string;
  startDate: Date;
  endDate: Date;
  venue: string;
  city?: string;
  country?: string;
  organizer: string;
  isActive: boolean;
  createdAt: Date;
  updatedAt: Date;
}

const FestivalSchema = new Schema<IFestival>(
  {
    name: { type: String, required: true, trim: true },
    slug: { type: String, required: true, unique: true, lowercase: true, index: true },
    description: { type: String },
    logoUrl: { type: String },
    bannerUrl: { type: String },
    startDate: { type: Date, required: true },
    endDate: { type: Date, required: true },
    venue: { type: String, required: true },
    city: { type: String },
    country: { type: String, default: 'Côte d’Ivoire' },
    organizer: { type: String, required: true },
    isActive: { type: Boolean, default: true },
  },
  { timestamps: true, collection: 'festivals' },
);

FestivalSchema.index({ startDate: 1, endDate: 1 });

export const Festival: Model<IFestival> = mongoose.model<IFestival>('Festival', FestivalSchema);
