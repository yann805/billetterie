import mongoose, { Schema, Document, Model, Types } from 'mongoose';

export type ResaleStatus = 'listed' | 'sold' | 'cancelled' | 'expired';

export interface IResaleListing extends Document {
  _id: Types.ObjectId;
  ticketId: Types.ObjectId;
  sellerId: Types.ObjectId;
  eventId: Types.ObjectId;
  price: number;
  currency: string;
  status: ResaleStatus;
  listedAt: Date;
  soldAt?: Date;
  buyerId?: Types.ObjectId;
  createdAt: Date;
  updatedAt: Date;
}

const ResaleListingSchema = new Schema<IResaleListing>(
  {
    ticketId: { type: Schema.Types.ObjectId, ref: 'Ticket', required: true, unique: true },
    sellerId: { type: Schema.Types.ObjectId, ref: 'User', required: true, index: true },
    eventId: { type: Schema.Types.ObjectId, ref: 'Event', required: true, index: true },
    price: { type: Number, required: true, min: 0 },
    currency: { type: String, default: 'XOF' },
    status: {
      type: String,
      enum: ['listed', 'sold', 'cancelled', 'expired'],
      default: 'listed',
      index: true,
    },
    listedAt: { type: Date, default: Date.now },
    soldAt: { type: Date },
    buyerId: { type: Schema.Types.ObjectId, ref: 'User' },
  },
  { timestamps: true, collection: 'resale_listings' },
);

export const ResaleListing: Model<IResaleListing> = mongoose.model<IResaleListing>(
  'ResaleListing',
  ResaleListingSchema,
);
