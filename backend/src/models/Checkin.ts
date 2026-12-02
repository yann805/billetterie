import mongoose, { Schema, Document, Model, Types } from 'mongoose';

export type CheckinResult =
  | 'valid'
  | 'already_used'
  | 'not_found'
  | 'cancelled'
  | 'unpaid'
  | 'wrong_event';

export interface ICheckin extends Document {
  _id: Types.ObjectId;
  ticketId: Types.ObjectId;
  ticketCode: string;
  eventId: Types.ObjectId;
  userId: Types.ObjectId; // ticket owner
  agentId: Types.ObjectId;
  result: CheckinResult;
  scannedAt: Date;
  deviceInfo?: string;
  notes?: string;
  createdAt: Date;
  updatedAt: Date;
}

const CheckinSchema = new Schema<ICheckin>(
  {
    ticketId: { type: Schema.Types.ObjectId, ref: 'Ticket', required: true, index: true },
    ticketCode: { type: String, required: true, index: true },
    eventId: { type: Schema.Types.ObjectId, ref: 'Event', required: true, index: true },
    userId: { type: Schema.Types.ObjectId, ref: 'User', required: true },
    agentId: { type: Schema.Types.ObjectId, ref: 'User', required: true, index: true },
    result: {
      type: String,
      enum: ['valid', 'already_used', 'not_found', 'cancelled', 'unpaid', 'wrong_event'],
      required: true,
      index: true,
    },
    scannedAt: { type: Date, default: Date.now },
    deviceInfo: { type: String },
    notes: { type: String },
  },
  { timestamps: true, collection: 'checkins' },
);

CheckinSchema.index({ eventId: 1, scannedAt: -1 });
CheckinSchema.index({ agentId: 1, scannedAt: -1 });

export const Checkin: Model<ICheckin> = mongoose.model<ICheckin>('Checkin', CheckinSchema);
