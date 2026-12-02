import { Router } from 'express';
import * as ctrl from './checkin.controller.js';
import { attachUser, requireAgent } from '../../middleware/auth.js';

const router = Router();

router.use(attachUser, requireAgent);

router.get('/events', ctrl.agentEvents);
router.get('/dashboard', ctrl.agentDashboard);
router.get('/history', ctrl.agentHistory);
router.post('/validate', ctrl.validateTicket);

export default router;
