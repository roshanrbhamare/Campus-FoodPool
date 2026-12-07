import { Schema, model, type InferSchemaType } from 'mongoose';

export const ORDER_STATUSES = ['awaiting_payment', 'placed', 'preparing', 'ready', 'completed', 'cancelled'] as const;
export type OrderStatus = (typeof ORDER_STATUSES)[number];

const orderLineSchema = new Schema(
  {
    user: { type: Schema.Types.ObjectId, ref: 'User', required: true },
    menuItemId: { type: Schema.Types.ObjectId, required: true },
    name: { type: String, required: true },
    isVeg: { type: Boolean, required: true },
    quantity: { type: Number, required: true },
    price: { type: Number, required: true },
    subtotal: { type: Number, required: true },
  },
  { _id: false },
);

const contributionSchema = new Schema(
  {
    user: { type: Schema.Types.ObjectId, ref: 'User', required: true },
    itemCount: Number,
    foodValue: Number,
    discountShare: Number,
    taxShare: Number,
    deliveryShare: Number,
    total: Number,
    soloEstimate: Number,
    savings: Number,
    paymentStatus: { type: String, enum: ['pending', 'success', 'failed'], default: 'pending' },
  },
  { _id: false },
);

const orderSchema = new Schema(
  {
    /** Unique: one order per FoodPool is the last line of defence against duplicate checkout. */
    foodPool: { type: Schema.Types.ObjectId, ref: 'FoodPool', required: true, unique: true },
    restaurant: { type: Schema.Types.ObjectId, ref: 'Restaurant', required: true, index: true },
    organizer: { type: Schema.Types.ObjectId, ref: 'User', required: true },
    participants: [{ type: Schema.Types.ObjectId, ref: 'User', index: true }],
    items: { type: [orderLineSchema], default: [] },
    contributions: { type: [contributionSchema], default: [] },
    pricing: {
      foodValue: Number,
      discount: Number,
      tax: Number,
      deliveryFee: Number,
      total: Number,
      soloTotal: Number,
      savings: Number,
      milestoneLabel: String,
    },
    status: { type: String, enum: ORDER_STATUSES, default: 'awaiting_payment', index: true },
    paymentStatus: { type: String, enum: ['pending', 'partial', 'paid', 'failed'], default: 'pending' },
    statusHistory: {
      type: [{ status: String, at: { type: Date, default: () => new Date() }, note: String, _id: false }],
      default: [],
    },
    fulfilment: { type: String, enum: ['pickup', 'delivery'], default: 'pickup' },
    pickupPoint: { type: String },
    /** Always 'simulated' in the prototype. */
    mode: { type: String, enum: ['simulated'], default: 'simulated' },
  },
  { timestamps: true },
);

export type OrderShape = InferSchemaType<typeof orderSchema>;
export const Order = model('Order', orderSchema);
