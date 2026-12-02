import { Router } from 'express';
import * as ctrl from './users.controller.js';
import { attachUser, requireAuth } from '../../middleware/auth.js';

const router = Router();

router.get('/dashboard', attachUser, requireAuth, ctrl.customerDashboard);
router.get('/orders', attachUser, requireAuth, ctrl.myOrders);
router.get('/reservations', attachUser, requireAuth, ctrl.myReservations);
router.put('/profile', attachUser, requireAuth, ctrl.updateProfile);
router.put('/password', attachUser, requireAuth, ctrl.changePassword);

export default router;
