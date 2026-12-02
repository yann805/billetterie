import mongoose, { Schema, Document, Model, Types } from 'mongoose';

export interface IAuditLog extends Document {
  _id: Types.ObjectId;
  actorId?: Types.ObjectId;
  actorRole?: string;
  action: string; // e.g. "event.publish", "payment.confirm"
  resource: string;
  resourceId?: Types.ObjectId;
  ipAddress?: string;
  userAgent?: string;
  details?: Record<string, any>;
  status: 'success' | 'failure';
  errorMessage?: string;
  createdAt: Date;
  updatedAt: Date;
}

const AuditLogSchema = new Schema<IAuditLog>(
  {
    actorId: { type: Schema.Types.ObjectId, ref: 'User', index: true },
    actorRole: { type: String },
    action: { type: String, required: true, index: true },
    resource: { type: String, required: true },
    resourceId: { type: Schema.Types.ObjectId, index: true },
    ipAddress: { type: String },
    userAgent: { type: String },
    details: { type: Schema.Types.Mixed },
    status: { type: String, enum: ['success', 'failure'], default: 'success' },
    errorMessage: { type: String },
  },
  { timestamps: true, collection: 'audit_logs' },
);

AuditLogSchema.index({ action: 1, createdAt: -1 });
AuditLogSchema.index({ actorId: 1, createdAt: -1 });

export interface AuditLogInput {
  actorId?: Types.ObjectId | string;
  actorRole?: string;
  action: string;
  resource: string;
  resourceId?: Types.ObjectId | string;
  ipAddress?: string;
  userAgent?: string;
  details?: Record<string, any>;
  status?: 'success' | 'failure';
  errorMessage?: string;
}

export const AuditLog: Model<IAuditLog> = mongoose.model<IAuditLog>('AuditLog', AuditLogSchema);

export async function logAudit(entry: AuditLogInput): Promise<void> {
  try {
    await AuditLog.create(entry as any);
  } catch {
    // never fail a request because of audit logging
  }
}
