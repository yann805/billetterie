import mongoose, { Schema, Document, Model, Types } from 'mongoose';

export type SeatStatus = 'available' | 'reserved' | 'sold' | 'blocked';

export interface ISeat extends Document {
  _id: Types.ObjectId;
  eventId: Types.ObjectId;
  categoryId: Types.ObjectId;
  rowLabel: string; // e.g. "A"
  seatNumber: number;
  label: string; // e.g. "A-12"
  status: SeatStatus;
  reservationId?: string;
  ticketId?: Types.ObjectId;
  isBlocked: boolean;
  createdAt: Date;
  updatedAt: Date;
}

const SeatSchema = new Schema<ISeat>(
  {
    eventId: { type: Schema.Types.ObjectId, ref: 'Event', required: true, index: true },
    categoryId: { type: Schema.Types.ObjectId, ref: 'EventCategory', required: true, index: true },
    rowLabel: { type: String, required: true, trim: true },
    seatNumber: { type: Number, required: true },
    label: { type: String, required: true, trim: true },
    status: {
      type: String,
      enum: ['available', 'reserved', 'sold', 'blocked'],
      default: 'available',
      index: true,
    },
    reservationId: { type: String, index: true },
    ticketId: { type: Schema.Types.ObjectId, ref: 'Ticket' },
    isBlocked: { type: Boolean, default: false },
  },
  { timestamps: true, collection: 'seats' },
);

// UNIQUE INDEX per SRS §16 — prevents two seats with same row/number per event
SeatSchema.index({ eventId: 1, rowLabel: 1, seatNumber: 1 }, { unique: true });
SeatSchema.index({ eventId: 1, status: 1 });
SeatSchema.index({ eventId: 1, label: 1 });

export const Seat: Model<ISeat> = mongoose.model<ISeat>('Seat', SeatSchema);
