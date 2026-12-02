import { Router } from 'express';
import * as ctrl from './payments.controller.js';
import { attachUser, requireAuth } from '../../middleware/auth.js';
import { purchaseRateLimiter } from '../../middleware/rateLimit.js';

const router = Router();

router.post('/initiate', attachUser, requireAuth, purchaseRateLimiter, ctrl.initiatePayment);
router.post('/confirm', attachUser, requireAuth, purchaseRateLimiter, ctrl.confirmPayment);

export default router;
