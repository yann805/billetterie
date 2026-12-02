import { Router } from 'express';
import * as ctrl from './queue.controller.js';
import { attachUser, requireAuth } from '../../middleware/auth.js';
import { purchaseRateLimiter } from '../../middleware/rateLimit.js';

const router = Router();

router.post('/join', attachUser, requireAuth, purchaseRateLimiter, ctrl.join);
router.get('/position', attachUser, ctrl.position);
router.post('/leave', attachUser, requireAuth, ctrl.leave);

export default router;
