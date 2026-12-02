import mongoose, { Schema, Document, Model, Types } from 'mongoose';

export type ReservationStatus = 'active' | 'confirmed' | 'expired' | 'cancelled' | 'failed';

export interface IReservationSeat {
  seatId: Types.ObjectId;
  categoryId: Types.ObjectId;
  label: string;
  price: number;
}

export interface IReservation extends Document {
  _id: Types.ObjectId;
  reservationCode: string; // public id used as Redis value (SRS §8.3)
  userId: Types.ObjectId;
  eventId: Types.ObjectId;
  seats: IReservationSeat[];
  totalAmount: number;
  currency: string;
  status: ReservationStatus;
  expiresAt: Date;
  confirmedAt?: Date;
  cancelledAt?: Date;
  createdAt: Date;
  updatedAt: Date;
}

const ReservationSeatSchema = new Schema(
  {
    seatId: { type: Schema.Types.ObjectId, ref: 'Seat', required: true },
    categoryId: { type: Schema.Types.ObjectId, ref: 'EventCategory', required: true },
    label: { type: String, required: true },
    price: { type: Number, required: true, min: 0 },
  },
  { _id: false },
);

const ReservationSchema = new Schema<IReservation>(
  {
    reservationCode: { type: String, required: true, unique: true, index: true },
    userId: { type: Schema.Types.ObjectId, ref: 'User', required: true, index: true },
    eventId: { type: Schema.Types.ObjectId, ref: 'Event', required: true, index: true },
    seats: [ReservationSeatSchema],
    totalAmount: { type: Number, required: true, min: 0 },
    currency: { type: String, default: 'XOF' },
    status: {
      type: String,
      enum: ['active', 'confirmed', 'expired', 'cancelled', 'failed'],
      default: 'active',
      index: true,
    },
    expiresAt: { type: Date, required: true, index: true },
    confirmedAt: { type: Date },
    cancelledAt: { type: Date },
  },
  { timestamps: true, collection: 'reservations' },
);

ReservationSchema.index({ userId: 1, status: 1 });
ReservationSchema.index({ eventId: 1, status: 1, expiresAt: 1 });

export const Reservation: Model<IReservation> = mongoose.model<IReservation>(
  'Reservation',
  ReservationSchema,
);
