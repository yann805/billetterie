import { z } from 'zod';
import { Request, Response } from 'express';
import { User } from '../../models/User.js';
import { hashPassword, verifyPassword } from '../../utils/password.js';
import { signToken } from '../../utils/jwt.js';
import { ok, created } from '../../utils/api.js';
import { AppError, UnauthorizedError, NotFoundError, ConflictError } from '../../utils/errors.js';
import { asyncHandler } from '../../middleware/asyncHandler.js';
import { logAudit } from '../../models/AuditLog.js';
import { newPublicId } from '../../utils/ids.js';
import { env } from '../../config/env.js';

const registerSchema = z.object({
  firstName: z.string().min(1).max(60),
  lastName: z.string().min(1).max(60),
  email: z.string().email().toLowerCase(),
  password: z.string().min(8).max(128),
  phone: z.string().optional(),
});

const loginSchema = z.object({
  email: z.string().email().toLowerCase(),
  password: z.string().min(1),
});

const forgotSchema = z.object({
  email: z.string().email().toLowerCase(),
});

const resetSchema = z.object({
  token: z.string().min(1),
  password: z.string().min(8).max(128),
});

function setAuthCookie(res: Response, token: string): void {
  res.cookie('token', token, {
    httpOnly: true,
    secure: env.isProd,
    sameSite: env.isProd ? 'none' : 'lax',
    maxAge: 7 * 24 * 60 * 60 * 1000,
  });
}

function clearAuthCookie(res: Response): void {
  res.clearCookie('token');
}

export const register = asyncHandler(async (req: Request, res: Response) => {
  const input = registerSchema.parse(req.body);

  const existing = await User.findOne({ email: input.email });
  if (existing) {
    throw new ConflictError('Un compte existe déjà avec cet email');
  }

  const passwordHash = await hashPassword(input.password);
  const user = await User.create({
    firstName: input.firstName,
    lastName: input.lastName,
    email: input.email,
    passwordHash,
    phone: input.phone,
    role: 'customer',
    isEmailVerified: false,
  });

  const token = signToken({ sub: user._id.toString(), email: user.email, role: user.role, name: user.firstName });
  setAuthCookie(res, token);

  await logAudit({
    actorId: user._id,
    actorRole: user.role,
    action: 'auth.register',
    resource: 'User',
    resourceId: user._id,
    ipAddress: req.ip,
  });

  created(res, { user: user.toJSONSafe(), token });
});

export const login = asyncHandler(async (req: Request, res: Response) => {
  const input = loginSchema.parse(req.body);

  const user = await User.findOne({ email: input.email }).select('+passwordHash');
  if (!user) {
    throw new UnauthorizedError('Email ou mot de passe incorrect');
  }
  if (!user.isActive) {
    throw new UnauthorizedError('Votre compte a été désactivé');
  }

  const valid = await verifyPassword(input.password, user.passwordHash);
  if (!valid) {
    throw new UnauthorizedError('Email ou mot de passe incorrect');
  }

  user.lastLoginAt = new Date();
  await user.save();

  const token = signToken({ sub: user._id.toString(), email: user.email, role: user.role, name: user.firstName });
  setAuthCookie(res, token);

  await logAudit({
    actorId: user._id,
    actorRole: user.role,
    action: 'auth.login',
    resource: 'User',
    resourceId: user._id,
    ipAddress: req.ip,
  });

  ok(res, { user: user.toJSONSafe(), token });
});

export const logout = asyncHandler(async (req: Request, res: Response) => {
  if (req.user) {
    await logAudit({
      actorId: new (require('mongoose').Types.ObjectId)(req.user.sub),
      actorRole: req.user.role,
      action: 'auth.logout',
      resource: 'User',
      ipAddress: req.ip,
    });
  }
  clearAuthCookie(res);
  ok(res, { message: 'Déconnexion réussie' });
});

export const me = asyncHandler(async (req: Request, res: Response) => {
  if (!req.user) {
    throw new UnauthorizedError();
  }
  const user = await User.findById(req.user.sub);
  if (!user) throw new NotFoundError('Utilisateur');
  ok(res, { user: user.toJSONSafe() });
});

export const forgotPassword = asyncHandler(async (req: Request, res: Response) => {
  const input = forgotSchema.parse(req.body);
  const user = await User.findOne({ email: input.email });

  // Always return success to avoid account enumeration
  if (user && user.isActive) {
    const resetToken = newPublicId('RST');
    user.passwordResetToken = resetToken;
    user.passwordResetExpires = new Date(Date.now() + 60 * 60 * 1000); // 1h
    await user.save();
    // In production: send email with link `${FRONTEND_URL}/reset-password?token=${resetToken}`
    await logAudit({
      actorId: user._id,
      action: 'auth.forgot_password',
      resource: 'User',
      resourceId: user._id,
      ipAddress: req.ip,
    });
  }

  ok(res, {
    message:
      'Si un compte existe avec cet email, un lien de réinitialisation a été envoyé.',
  });
});

export const resetPassword = asyncHandler(async (req: Request, res: Response) => {
  const input = resetSchema.parse(req.body);

  const user = await User.findOne({
    passwordResetToken: input.token,
    passwordResetExpires: { $gt: new Date() },
  }).select('+passwordResetToken +passwordResetExpires');

  if (!user) {
    throw new AppError('INVALID_TOKEN', 'Lien de réinitialisation invalide ou expiré', 400);
  }

  user.passwordHash = await hashPassword(input.password);
  user.passwordResetToken = undefined;
  user.passwordResetExpires = undefined;
  await user.save();

  await logAudit({
    actorId: user._id,
    action: 'auth.reset_password',
    resource: 'User',
    resourceId: user._id,
    ipAddress: req.ip,
  });

  ok(res, { message: 'Mot de passe réinitialisé avec succès' });
});
