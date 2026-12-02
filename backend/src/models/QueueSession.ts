import mongoose, { Schema, Document, Model, Types } from 'mongoose';

export type QueueStatus = 'waiting' | 'active' | 'admitted' | 'expired' | 'left';

export interface IQueueSession extends Document {
  _id: Types.ObjectId;
  sessionId: string; // public id (token given to client)
  userId: Types.ObjectId;
  eventId: Types.ObjectId;
  status: QueueStatus;
  position: number; // snapshot
  joinedAt: Date;
  admittedAt?: Date;
  expiresAt?: Date;
  leftAt?: Date;
  createdAt: Date;
  updatedAt: Date;
}

const QueueSessionSchema = new Schema<IQueueSession>(
  {
    sessionId: { type: String, required: true, unique: true, index: true },
    userId: { type: Schema.Types.ObjectId, ref: 'User', required: true, index: true },
    eventId: { type: Schema.Types.ObjectId, ref: 'Event', required: true, index: true },
    status: {
      type: String,
      enum: ['waiting', 'active', 'admitted', 'expired', 'left'],
      default: 'waiting',
      index: true,
    },
    position: { type: Number, default: 0 },
    joinedAt: { type: Date, default: Date.now },
    admittedAt: { type: Date },
    expiresAt: { type: Date },
    leftAt: { type: Date },
  },
  { timestamps: true, collection: 'queue_sessions' },
);

QueueSessionSchema.index({ eventId: 1, status: 1, joinedAt: 1 });

export const QueueSession: Model<IQueueSession> = mongoose.model<IQueueSession>(
  'QueueSession',
  QueueSessionSchema,
);
