import mongoose, { Document, Model, Schema, Types } from 'mongoose';

export interface IEventLabelCategory extends Document {
  _id: Types.ObjectId;
  name: string;
  key: string;
  createdAt: Date;
  updatedAt: Date;
}

const EventLabelCategorySchema = new Schema<IEventLabelCategory>(
  {
    name: { type: String, required: true, trim: true },
    key: { type: String, required: true, unique: true },
  },
  { timestamps: true, collection: 'event_label_categories' },
);

export const EventLabelCategory: Model<IEventLabelCategory> =
  mongoose.model<IEventLabelCategory>('EventLabelCategory', EventLabelCategorySchema);
