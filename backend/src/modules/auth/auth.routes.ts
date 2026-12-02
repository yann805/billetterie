import { Router } from 'express';
import * as ctrl from './auth.controller.js';
import { attachUser, requireAuth } from '../../middleware/auth.js';
import { authRateLimiter } from '../../middleware/rateLimit.js';

const router = Router();

router.post('/register', authRateLimiter, attachUser, ctrl.register);
router.post('/login', authRateLimiter, attachUser, ctrl.login);
router.post('/logout', attachUser, ctrl.logout);
router.get('/me', attachUser, requireAuth, ctrl.me);
router.post('/forgot-password', authRateLimiter, ctrl.forgotPassword);
router.post('/reset-password', authRateLimiter, ctrl.resetPassword);

export default router;
