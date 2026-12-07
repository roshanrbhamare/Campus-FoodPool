import { Schema, model, type InferSchemaType, type HydratedDocument } from 'mongoose';

export const POOL_STATUSES = ['open', 'locked', 'ordered', 'completed', 'cancelled'] as const;
export type PoolStatus = (typeof POOL_STATUSES)[number];

/**
 * Members are embedded: a pool has at most 20 members, membership is always read with the pool,
 * and embedding allows atomic capacity/deadline checks in a single findOneAndUpdate.
 */
const memberSchema = new Schema(
  {
    user: { type: Schema.Types.ObjectId, ref: 'User', required: true },
    joinedAt: { type: Date, default: () => new Date() },
  },
  { _id: false },
);

const milestoneSchema = new Schema(
  {
    threshold: { type: Number, required: true },
    label: { type: String, required: true },
    percentOff: { type: Number, required: true },
    maxDiscount: { type: Number, required: true },
  },
  { _id: false },
);

const foodPoolSchema = new Schema(
  {
    name: { type: String, required: true, trim: true, maxlength: 60 },
    inviteCode: { type: String, required: true, unique: true },
    creator: { type: Schema.Types.ObjectId, ref: 'User', required: true, index: true },
    restaurant: { type: Schema.Types.ObjectId, ref: 'Restaurant', required: true, index: true },
    campus: { type: String, required: true, index: true },
    location: { type: String, required: true },
    members: { type: [memberSchema], default: [] },
    maxMembers: { type: Number, required: true, min: 2, max: 20 },
    targetValue: { type: Number, required: true, min: 0 }, // paise
    targetDiscountPercent: { type: Number, min: 0, max: 50 },
    /** Cached sum of cart line subtotals. Recomputed by the server after every cart mutation. */
    currentValue: { type: Number, default: 0 },
    itemCount: { type: Number, default: 0 },
    joinDeadline: { type: Date, required: true, index: true },
    pickupTime: { type: Date, required: true },
    instructions: { type: String, default: '', maxlength: 500 },
    status: { type: String, enum: POOL_STATUSES, default: 'open', index: true },
    milestones: { type: [milestoneSchema], default: [] },
    order: { type: Schema.Types.ObjectId, ref: 'Order' },
    cancelledReason: { type: String },
  },
  { timestamps: true },
);

foodPoolSchema.index({ campus: 1, status: 1, joinDeadline: 1 });
foodPoolSchema.index({ 'members.user': 1 });

export type FoodPoolShape = InferSchemaType<typeof foodPoolSchema>;
export type FoodPoolDoc = HydratedDocument<FoodPoolShape>;
export const FoodPool = model('FoodPool', foodPoolSchema);
