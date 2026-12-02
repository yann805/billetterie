import jwt from 'jsonwebtoken';
import { env } from '../config/env.js';
import { ObjectId } from 'mongoose';

export interface JwtPayload {
  sub: string;
  email: string;
  role: UserRole;
  name?: string;
}

export type UserRole = 'visitor' | 'customer' | 'admin' | 'superadmin' | 'agent';

export function signToken(payload: Omit<JwtPayload, 'sub'> & { sub: string | ObjectId }): string {
  return jwt.sign(payload as any, env.jwt.secret, {
    expiresIn: env.jwt.expiresIn as any,
  });
}

export function verifyToken(token: string): JwtPayload {
  return jwt.verify(token, env.jwt.secret) as JwtPayload;
}

export function decodeToken(token: string): JwtPayload | null {
  try {
    return jwt.decode(token) as JwtPayload;
  } catch {
    return null;
  }
}
