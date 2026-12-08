import { z } from 'zod';
import { POOL_LIMITS } from '../config/pricing.js';

const objectId = z.string().regex(/^[a-f\d]{24}$/i, 'Invalid id');
/** Clients send rupees; the API converts to integer paise. */
const rupees = (max: number) => z.coerce.number().min(0).max(max).transform((r) => Math.round(r * 100));

export const registerSchema = z.object({
  name: z.string().trim().min(2, 'Name is too short').max(80),
  email: z.string().trim().email('Enter a valid email'),
  password: z.string().min(8, 'Password must be at least 8 characters').max(100),
  college: z.string().trim().min(2, 'Select your college'),
  hostel: z.string().trim().min(1, 'Select your hostel/block'),
  phone: z.string().trim().regex(/^[6-9]\d{9}$/, 'Enter a valid 10-digit mobile number').optional().or(z.literal('')),
});

export const loginSchema = z.object({
  email: z.string().trim().email('Enter a valid email'),
  password: z.string().min(1, 'Enter your password'),
});

export const demoLoginSchema = z.object({ persona: z.enum(['student', 'organizer', 'admin', 'friend']) });

export const profileSchema = z.object({
  name: z.string().trim().min(2).max(80).optional(),
  hostel: z.string().trim().min(1).optional(),
  phone: z.string().trim().regex(/^[6-9]\d{9}$/, 'Enter a valid 10-digit mobile number').optional().or(z.literal('')),
  preferences: z
    .object({
      diet: z.enum(['veg', 'non-veg', 'any']).optional(),
      cuisines: z.array(z.string().max(40)).max(10).optional(),
      budgetPerOrder: rupees(5000).optional(),
    })
    .optional(),
});

export const createPoolSchema = z.object({
  name: z.string().trim().min(3, 'Give your FoodPool a name (3+ characters)').max(60),
  restaurantId: objectId,
  location: z.string().trim().min(1, 'Choose a pickup location'),
  maxMembers: z.coerce.number().int().min(POOL_LIMITS.minMembers).max(POOL_LIMITS.maxMembers),
  targetValue: rupees(20000).refine((v) => v >= 10000, 'Target must be at least ₹100'),
  targetDiscountPercent: z.coerce.number().min(0).max(50).optional(),
  joinDeadline: z.coerce.date(),
  pickupTime: z.coerce.date(),
  instructions: z.string().trim().max(500).optional(),
});

export const updatePoolSchema = createPoolSchema
  .omit({ restaurantId: true })
  .partial()
  .extend({ targetDiscountPercent: z.coerce.number().min(0).max(50).nullable().optional() })
  .refine((v) => Object.keys(v).length > 0, 'Nothing to update');

export const listPoolsSchema = z.object({
  scope: z.enum(['open', 'active', 'mine', 'completed', 'all']).optional(),
  restaurantId: objectId.optional(),
  location: z.string().optional(),
  maxMinutesLeft: z.coerce.number().int().positive().optional(),
  minProgress: z.coerce.number().min(0).max(100).optional(),
  q: z.string().max(60).optional(),
  sort: z.enum(['deadline', 'progress', 'newest']).optional(),
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(50).default(12),
});

export const cancelPoolSchema = z.object({ reason: z.string().trim().max(200).optional() });

export const addItemSchema = z.object({
  menuItemId: objectId,
  quantity: z.coerce.number().int().min(1).max(POOL_LIMITS.maxItemQuantity).default(1),
  note: z.string().trim().max(140).optional(),
});

export const updateItemSchema = z
  .object({
    quantity: z.coerce.number().int().min(1).max(POOL_LIMITS.maxItemQuantity).optional(),
    note: z.string().trim().max(140).optional(),
  })
  .refine((v) => v.quantity !== undefined || v.note !== undefined, 'Nothing to update');

export const checkoutSchema = z.object({ expectedTotal: z.coerce.number().int().min(0).optional() });

export const simulatePaymentSchema = z.object({
  outcome: z.enum(['success', 'failure']).default('success'),
  forUserId: objectId.optional(),
});

export const advanceStatusSchema = z.object({
  status: z.enum(['placed', 'preparing', 'ready', 'completed']).optional(),
});

export const paginationSchema = z.object({
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(50).default(10),
});

export const restaurantQuerySchema = z.object({
  q: z.string().max(60).optional(),
  cuisine: z.string().max(40).optional(),
  veg: z.enum(['true', 'false']).transform((v) => v === 'true').optional(),
  sort: z.enum(['rating', 'delivery', 'cost']).optional(),
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(50).default(20),
});

export const assistantSchema = z.object({
  message: z.string().trim().min(1, 'Ask a question').max(500),
  poolId: objectId.optional(),
});

export const swiggySearchSchema = z.object({ q: z.string().trim().min(2).max(60) });
export const swiggyImportSchema = z.object({
  externalId: z.string().min(1).max(40),
  name: z.string().min(1).max(100),
  cuisines: z.array(z.string()).max(10).optional(),
});
