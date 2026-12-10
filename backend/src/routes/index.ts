import { Router } from 'express';
import rateLimit from 'express-rate-limit';
import * as authC from '../controllers/auth.controller.js';
import * as poolC from '../controllers/foodpool.controller.js';
import * as orderC from '../controllers/order.controller.js';
import * as miscC from '../controllers/misc.controller.js';
import { requireAdmin, requireAuth } from '../middleware/auth.js';
import { validate } from '../middleware/validate.js';
import * as s from '../validators/schemas.js';
import { isTest } from '../config/env.js';

const limiter = (max: number, windowMs = 60_000) =>
  rateLimit({ windowMs, limit: isTest ? 10_000 : max, standardHeaders: 'draft-7', legacyHeaders: false,
    message: { success: false, error: { code: 'RATE_LIMITED', message: 'Too many requests, please slow down' } } });

export const api = Router();

api.get('/health', (_req, res) => res.json({ success: true, data: { status: 'ok', time: new Date().toISOString() } }));
api.get('/meta', miscC.meta);

// Auth
const auth = Router();
auth.use(limiter(30));
auth.post('/register', validate(s.registerSchema), authC.register);
auth.post('/login', validate(s.loginSchema), authC.login);
auth.post('/demo-login', validate(s.demoLoginSchema), authC.demoLogin);
auth.post('/logout', authC.logout);
auth.get('/me', requireAuth, authC.me);
auth.patch('/me', requireAuth, validate(s.profileSchema), authC.updateProfile);
auth.post('/me/verify', requireAuth, authC.verify);
api.use('/auth', auth);

// Restaurants
api.get('/restaurants', requireAuth, validate(s.restaurantQuerySchema, 'query'), miscC.listRestaurants);
api.get('/restaurants/:id', requireAuth, miscC.getRestaurant);
api.get('/restaurants/:id/menu', requireAuth, miscC.getMenu);

// FoodPools
const pools = Router();
pools.use(requireAuth, limiter(240));
pools.get('/', validate(s.listPoolsSchema, 'query'), poolC.list);
pools.post('/', validate(s.createPoolSchema), poolC.create);
pools.get('/recommended', poolC.recommended);
pools.get('/invite/:code', poolC.byInvite);
pools.get('/:id', poolC.get);
pools.patch('/:id', validate(s.updatePoolSchema), poolC.update);
pools.post('/:id/join', poolC.join);
pools.post('/:id/leave', poolC.leave);
pools.post('/:id/close', poolC.close);
pools.post('/:id/cancel', validate(s.cancelPoolSchema), poolC.cancel);
pools.get('/:id/cart', poolC.getCart);
pools.post('/:id/items', validate(s.addItemSchema), poolC.addItem);
pools.patch('/:id/items/:itemId', validate(s.updateItemSchema), poolC.updateItem);
pools.delete('/:id/items/:itemId', poolC.removeItem);
pools.post('/:id/checkout', validate(s.checkoutSchema), poolC.checkout);
api.use('/foodpools', pools);

// Orders
const orders = Router();
orders.use(requireAuth);
orders.get('/history', validate(s.paginationSchema, 'query'), orderC.history);
orders.get('/:id', orderC.get);
orders.post('/:id/payment/simulate', validate(s.simulatePaymentSchema), orderC.simulatePayment);
orders.post('/:id/status', validate(s.advanceStatusSchema), orderC.advance);
api.use('/orders', orders);

// Assistant
api.post('/assistant/chat', requireAuth, limiter(20), validate(s.assistantSchema), miscC.ask);

// Swiggy integration
api.get('/integrations/swiggy/status', requireAuth, miscC.swiggyStatus);
api.get('/integrations/swiggy/search', requireAuth, limiter(20), validate(s.swiggySearchSchema, 'query'), miscC.swiggySearch);
api.post('/integrations/swiggy/import', requireAuth, requireAdmin, validate(s.swiggyImportSchema), miscC.swiggyImport);

// Admin
api.get('/admin/dashboard', requireAuth, requireAdmin, miscC.adminDashboard);
api.post('/admin/demo/reset', requireAuth, requireAdmin, miscC.demoReset);
