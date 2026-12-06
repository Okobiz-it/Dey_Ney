import mongoose, { Schema, Document } from 'mongoose';
import { UserRole } from '../../utils/crypto';

export type UserStatus = 'pending' | 'active' | 'suspended' | 'rejected';

export interface IUser extends Document {
  email: string;
  passwordHash: string;
  role: UserRole;
  name: string;
  phone?: string;
  status: UserStatus;
  emailVerified: boolean;
  verificationTokenHash?: string;
  verificationExpires?: Date;
  resetTokenHash?: string;
  resetExpires?: Date;
  tokenVersion: number;
  failedLoginAttempts: number;
  lockUntil?: Date;
  lastLoginAt?: Date;
  createdAt: Date;
  updatedAt: Date;
}

const userSchema = new Schema<IUser>(
  {
    email: { type: String, required: true, unique: true, lowercase: true, trim: true, index: true },
    passwordHash: { type: String, required: true },
    role: {
      type: String,
      enum: ['vendor', 'admin', 'super_admin', 'support_staff'],
      required: true,
      index: true,
    },
    name: { type: String, required: true, trim: true, maxlength: 120 },
    phone: { type: String, trim: true },
    status: {
      type: String,
      enum: ['pending', 'active', 'suspended', 'rejected'],
      default: 'pending',
      index: true,
    },
    emailVerified: { type: Boolean, default: false },
    verificationTokenHash: { type: String },
    verificationExpires: { type: Date },
    resetTokenHash: { type: String },
    resetExpires: { type: Date },
    tokenVersion: { type: Number, default: 0 },
    failedLoginAttempts: { type: Number, default: 0 },
    lockUntil: { type: Date },
    lastLoginAt: { type: Date },
  },
  { timestamps: true, collection: 'users' }
);

userSchema.index({ role: 1, status: 1 });

export const UserModel = mongoose.model<IUser>('User', userSchema);
