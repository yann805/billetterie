import mongoose, { Schema, Document, Model, Types } from 'mongoose';

export type MediaKind = 'image' | 'video' | 'document';

export interface IMediaAsset extends Document {
  _id: Types.ObjectId;
  fileId: string; // storage-side id (S3 key or local filename)
  name: string;
  mime: string;
  kind: MediaKind;
  size: number;
  width?: number;
  height?: number;
  durationSec?: number;
  url: string;
  storage: 'local' | 's3';
  uploadedBy: Types.ObjectId;
  ownerId?: Types.ObjectId; // event id when attached
  ownerType?: string;
  isPublic: boolean;
  createdAt: Date;
  updatedAt: Date;
}

const MediaAssetSchema = new Schema<IMediaAsset>(
  {
    fileId: { type: String, required: true, index: true },
    name: { type: String, required: true },
    mime: { type: String, required: true },
    kind: { type: String, enum: ['image', 'video', 'document'], required: true, index: true },
    size: { type: Number, required: true },
    width: { type: Number },
    height: { type: Number },
    durationSec: { type: Number },
    url: { type: String, required: true },
    storage: { type: String, enum: ['local', 's3'], default: 'local' },
    uploadedBy: { type: Schema.Types.ObjectId, ref: 'User', required: true },
    ownerId: { type: Schema.Types.ObjectId, refPath: 'ownerType' },
    ownerType: { type: String, enum: ['Event', 'Festival', 'User'] },
    isPublic: { type: Boolean, default: true },
  },
  { timestamps: true, collection: 'media_assets' },
);

MediaAssetSchema.index({ ownerId: 1, ownerType: 1 });

export const MediaAsset: Model<IMediaAsset> = mongoose.model<IMediaAsset>(
  'MediaAsset',
  MediaAssetSchema,
);
