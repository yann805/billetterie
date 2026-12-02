import mongoose, { Schema, Document, Model, Types } from 'mongoose';

export type PaymentStatus = 'pending' | 'initiated' | 'succeeded' | 'failed' | 'refunded';

export interface IPayment extends Document {
  _id: Types.ObjectId;
  paymentRef: string;
  orderId: string;
  userId: Types.ObjectId;
  reservationId: Types.ObjectId;
  eventId: Types.ObjectId;
  amount: number;
  currency: string;
  provider: string; // simulator | orange_money | mtn_momo | wave | stripe
  providerTxId?: string;
  status: PaymentStatus;
  failureReason?: string;
  paidAt?: Date;
  refundedAt?: Date;
  metadata?: Record<string, any>;
  createdAt: Date;
  updatedAt: Date;
}

const PaymentSchema = new Schema<IPayment>(
  {
    paymentRef: { type: String, required: true, unique: true, index: true },
    orderId: { type: String, required: true, index: true },
    userId: { type: Schema.Types.ObjectId, ref: 'User', required: true, index: true },
    reservationId: { type: Schema.Types.ObjectId, ref: 'Reservation', required: true },
    eventId: { type: Schema.Types.ObjectId, ref: 'Event', required: true, index: true },
    amount: { type: Number, required: true, min: 0 },
    currency: { type: String, default: 'XOF' },
    provider: { type: String, default: 'simulator' },
    providerTxId: { type: String },
    status: {
      type: String,
      enum: ['pending', 'initiated', 'succeeded', 'failed', 'refunded'],
      default: 'pending',
      index: true,
    },
    failureReason: { type: String },
    paidAt: { type: Date },
    refundedAt: { type: Date },
    metadata: { type: Schema.Types.Mixed },
  },
  { timestamps: true, collection: 'payments' },
);

PaymentSchema.index({ reservationId: 1, status: 1 });

export const Payment: Model<IPayment> = mongoose.model<IPayment>('Payment', PaymentSchema);
