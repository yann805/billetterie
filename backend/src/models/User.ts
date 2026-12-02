import mongoose, { Schema, Document, Model } from 'mongoose';

export type UserRole = 'visitor' | 'customer' | 'admin' | 'superadmin' | 'agent';

export interface IUser extends Document {
  _id: mongoose.Types.ObjectId;
  email: string;
  passwordHash: string;
  firstName: string;
  lastName: string;
  phone?: string;
  role: UserRole;
  isActive: boolean;
  isEmailVerified: boolean;
  avatarUrl?: string;
  assignedEventIds?: mongoose.Types.ObjectId[]; // for agents
  lastLoginAt?: Date;
  passwordResetToken?: string;
  passwordResetExpires?: Date;
  createdAt: Date;
  updatedAt: Date;
  toJSONSafe(): SafeUser;
}

export interface SafeUser {
  id: string;
  email: string;
  firstName: string;
  lastName: string;
  fullName: string;
  phone?: string;
  role: UserRole;
  isActive: boolean;
  isEmailVerified: boolean;
  avatarUrl?: string;
  assignedEventIds?: string[];
  lastLoginAt?: Date;
  createdAt: Date;
}

const UserSchema = new Schema<IUser>(
  {
    email: { type: String, required: true, unique: true, lowercase: true, trim: true, index: true },
    passwordHash: { type: String, required: true, select: false },
    firstName: { type: String, required: true, trim: true },
    lastName: { type: String, required: true, trim: true },
    phone: { type: String, trim: true },
    role: {
      type: String,
      enum: ['visitor', 'customer', 'admin', 'superadmin', 'agent'],
      default: 'customer',
      index: true,
    },
    isActive: { type: Boolean, default: true },
    isEmailVerified: { type: Boolean, default: false },
    avatarUrl: { type: String },
    assignedEventIds: [{ type: Schema.Types.ObjectId, ref: 'Event' }],
    lastLoginAt: { type: Date },
    passwordResetToken: { type: String, select: false },
    passwordResetExpires: { type: Date, select: false },
  },
  { timestamps: true, collection: 'users' },
);

UserSchema.methods.toJSONSafe = function (): SafeUser {
  return {
    id: this._id.toString(),
    email: this.email,
    firstName: this.firstName,
    lastName: this.lastName,
    fullName: `${this.firstName} ${this.lastName}`,
    phone: this.phone,
    role: this.role,
    isActive: this.isActive,
    isEmailVerified: this.isEmailVerified,
    avatarUrl: this.avatarUrl,
    assignedEventIds: this.assignedEventIds?.map((id: any) => id.toString()),
    lastLoginAt: this.lastLoginAt,
    createdAt: this.createdAt,
  };
};

UserSchema.index({ role: 1, isActive: 1 });

export const User: Model<IUser> = mongoose.model<IUser>('User', UserSchema);
