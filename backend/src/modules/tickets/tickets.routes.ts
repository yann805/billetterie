import { Router } from 'express';
import * as ctrl from './tickets.controller.js';
import { attachUser, requireAuth } from '../../middleware/auth.js';

const router = Router();

router.get('/my-tickets', attachUser, requireAuth, ctrl.myTickets);
router.get('/:id', attachUser, requireAuth, ctrl.getTicket);
router.get('/:id/pdf', attachUser, requireAuth, ctrl.downloadTicketPdf);

export default router;
