import mongoose, { Schema, Document, Model, Types } from 'mongoose';

export type TicketStatus = 'valid' | 'used' | 'cancelled' | 'refunded';

export interface ITicket extends Document {
  _id: Types.ObjectId;
  ticketCode: string; // human-readable TK-XXXX
  token: string; // signed token embedded in the QR
  userId: Types.ObjectId;
  eventId: Types.ObjectId;
  reservationId: Types.ObjectId;
  paymentId: Types.ObjectId;
  orderId: string;
  // CRITICAL uniqueness — SRS §16: unique index { eventId, seatId }
  seatId: Types.ObjectId;
  categoryId: Types.ObjectId;
  seatLabel: string;
  categoryName: string;
  price: number;
  currency: string;
  participantName: string;
  eventName: string;
  eventDate: Date;
  eventVenue: string;
  status: TicketStatus;
  usedAt?: Date;
  checkedInBy?: Types.ObjectId;
  qrDataUrl?: string; // cached data URL of the QR PNG
  createdAt: Date;
  updatedAt: Date;
}

const TicketSchema = new Schema<ITicket>(
  {
    ticketCode: { type: String, required: true, unique: true, index: true },
    token: { type: String, required: true, unique: true, index: true },
    userId: { type: Schema.Types.ObjectId, ref: 'User', required: true, index: true },
    eventId: { type: Schema.Types.ObjectId, ref: 'Event', required: true, index: true },
    reservationId: { type: Schema.Types.ObjectId, ref: 'Reservation', required: true },
    paymentId: { type: Schema.Types.ObjectId, ref: 'Payment', required: true },
    orderId: { type: String, required: true, index: true },
    seatId: { type: Schema.Types.ObjectId, ref: 'Seat', required: true },
    categoryId: { type: Schema.Types.ObjectId, ref: 'EventCategory', required: true },
    seatLabel: { type: String, required: true },
    categoryName: { type: String, required: true },
    price: { type: Number, required: true, min: 0 },
    currency: { type: String, default: 'XOF' },
    participantName: { type: String, required: true },
    eventName: { type: String, required: true },
    eventDate: { type: Date, required: true },
    eventVenue: { type: String, required: true },
    status: {
      type: String,
      enum: ['valid', 'used', 'cancelled', 'refunded'],
      default: 'valid',
      index: true,
    },
    usedAt: { type: Date },
    checkedInBy: { type: Schema.Types.ObjectId, ref: 'User' },
    qrDataUrl: { type: String },
  },
  { timestamps: true, collection: 'tickets' },
);

// SRS §16 — MANDATORY unique index on { eventId, seatId }
// Guarantees no double sale at the database level, even if application logic fails.
TicketSchema.index({ eventId: 1, seatId: 1 }, { unique: true });
TicketSchema.index({ userId: 1, status: 1, createdAt: -1 });

export const Ticket: Model<ITicket> = mongoose.model<ITicket>('Ticket', TicketSchema);
