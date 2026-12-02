import { Request, Response, NextFunction } from 'express';
import { verifyToken, JwtPayload } from '../utils/jwt.js';
import { UnauthorizedError, ForbiddenError } from '../utils/errors.js';
import { User } from '../models/User.js';

declare global {
  // eslint-disable-next-line @typescript-eslint/no-namespace
  namespace Express {
    interface Request {
      user?: JwtPayload;
      userId?: string;
      userRole?: string;
    }
  }
}

/**
 * Extract the JWT from the Authorization header (Bearer) or the `token` cookie.
 */
function extractToken(req: Request): string | null {
  const header = req.headers.authorization;
  if (header && header.startsWith('Bearer ')) {
    return header.slice(7).trim();
  }
  if (req.cookies?.token) {
    return req.cookies.token as string;
  }
  return null;
}

/**
 * Authentication middleware — verifies the JWT and attaches the payload to req.user.
 * Does NOT fail if no token is present (use `requireAuth` for that).
 */
export async function attachUser(req: Request, _res: Response, next: NextFunction): Promise<void> {
  const token = extractToken(req);
  if (!token) return next();

  try {
    const payload = verifyToken(token);
    // Confirm the user still exists and is active
    const user = await User.findById(payload.sub).select('role isActive').lean();
    if (!user || !user.isActive) {
      return next(new UnauthorizedError('Compte désactivé ou introuvable'));
    }
    req.user = { ...payload, role: user.role };
    req.userId = payload.sub;
    req.userRole = user.role;
    next();
  } catch {
    // Invalid token — ignore silently for optional auth, fail for requireAuth
    next();
  }
}

/**
 * Require a valid authenticated user.
 */
export function requireAuth(req: Request, _res: Response, next: NextFunction): void {
  if (!req.user) {
    return next(new UnauthorizedError());
  }
  next();
}

/**
 * Role-based access control. Usage: requireRole('admin') or requireRole('admin', 'superadmin')
 */
export function requireRole(...roles: string[]) {
  return (req: Request, _res: Response, next: NextFunction): void => {
    if (!req.user) {
      return next(new UnauthorizedError());
    }
    if (!roles.includes(req.user.role)) {
      return next(new ForbiddenError("Vous n'avez pas la permission d'accéder à cette ressource"));
    }
    next();
  };
}

/**
 * Require admin OR superadmin.
 */
export const requireAdmin = requireRole('admin', 'superadmin');

/**
 * Require agent role.
 */
export const requireAgent = requireRole('agent');

/**
 * Require customer (or any authenticated user for purchase).
 */
export const requireCustomer = requireAuth;
