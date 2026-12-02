import { Router } from 'express';
import * as ctrl from './reservations.controller.js';
import { attachUser, requireAuth } from '../../middleware/auth.js';
import { purchaseRateLimiter } from '../../middleware/rateLimit.js';

const router = Router();

router.post('/', attachUser, requireAuth, purchaseRateLimiter, ctrl.createReservation);
router.get('/:id', attachUser, requireAuth, ctrl.getReservation);
router.delete('/:id', attachUser, requireAuth, ctrl.cancelReservation);

export default router;
