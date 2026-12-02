import { Router } from 'express';
import * as ctrl from './events.controller.js';

const router = Router();

// Public — no auth required (SRS §7.1)
router.get('/', ctrl.listEvents);
router.get('/featured', ctrl.featuredEvents);
router.get('/upcoming', ctrl.upcomingEvents);
router.get('/categories', ctrl.listCategories);
router.get('/:id', ctrl.getEvent);
router.get('/:id/categories', ctrl.getEventCategories);
router.get('/:id/seats', ctrl.getEventSeats);

export default router;
