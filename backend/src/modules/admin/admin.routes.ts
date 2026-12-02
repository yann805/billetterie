import { Router } from 'express';
import * as ctrl from './admin.controller.js';
import * as eventsCtrl from './admin.events.controller.js';
import * as categoriesCtrl from './admin.categories.controller.js';
import { attachUser, requireAdmin } from '../../middleware/auth.js';
import { mediaRouter } from '../media/media.routes.js';

const router = Router();

// All admin routes require authentication + admin role
router.use(attachUser, requireAdmin);

// Dashboard & analytics
router.get('/dashboard', ctrl.dashboard);
router.get('/analytics', ctrl.analytics);

// Event category labels
router.get('/categories', categoriesCtrl.listEventCategories);
router.post('/categories', categoriesCtrl.createEventCategory);
router.put('/categories/:categoryId', categoriesCtrl.updateEventCategory);
router.delete('/categories/:categoryId', categoriesCtrl.deleteEventCategory);

// Events CRUD
router.get('/events', eventsCtrl.listAdminEvents);
router.post('/events', eventsCtrl.createEvent);
router.get('/events/:id', eventsCtrl.getAdminEvent);
router.put('/events/:id', eventsCtrl.updateEvent);
router.delete('/events/:id', eventsCtrl.deleteEvent);
router.post('/events/:id/publish', eventsCtrl.publishEvent);
router.post('/events/:id/unpublish', eventsCtrl.unpublishEvent);
router.post('/events/:id/open-sales', eventsCtrl.openSales);
router.post('/events/:id/close-sales', eventsCtrl.closeSales);
router.post('/events/:id/toggle-featured', eventsCtrl.toggleFeatured);

// Event media upload
router.use('/events/:id/media', mediaRouter);

// Categories
router.get('/events/:id/categories', eventsCtrl.listCategories);
router.post('/events/:id/categories', eventsCtrl.createCategory);
router.put('/events/:id/categories/:categoryId', eventsCtrl.updateCategory);
router.delete('/events/:id/categories/:categoryId', eventsCtrl.deleteCategory);

// Seat plan
router.get('/events/:id/seats', eventsCtrl.getSeatPlan);
router.post('/events/:id/seats', eventsCtrl.generateSeatPlan);
router.patch('/events/:id/seats/block', eventsCtrl.toggleBlockedSeats);

// Sales
router.get('/sales', ctrl.listSales);
router.get('/sales/report.csv', ctrl.salesReportCsv);
router.get('/events/:id/report.pdf', ctrl.eventReportPdf);
router.get('/reservations', ctrl.listReservations);

// Agents
router.get('/agents', ctrl.listAgents);
router.post('/agents', ctrl.createAgent);
router.put('/agents/:id/assign', ctrl.assignAgent);
router.post('/agents/:id/toggle', ctrl.toggleAgent);

// Users
router.get('/users', ctrl.listUsers);

export default router;
