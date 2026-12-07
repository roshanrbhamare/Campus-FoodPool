import { Schema, model, type InferSchemaType } from 'mongoose';

/** SIMULATED payments only. No real money moves and no card/UPI details are collected. */
const paymentSchema = new Schema(
  {
    user: { type: Schema.Types.ObjectId, ref: 'User', required: true, index: true },
    order: { type: Schema.Types.ObjectId, ref: 'Order', required: true, index: true },
    foodPool: { type: Schema.Types.ObjectId, ref: 'FoodPool', required: true },
    amount: { type: Number, required: true, min: 0 },
    status: { type: String, enum: ['pending', 'success', 'failed'], default: 'pending' },
    simulatedTransactionId: { type: String },
    method: { type: String, enum: ['simulated_upi', 'simulated_cash'], default: 'simulated_upi' },
    attempts: { type: Number, default: 0 },
    settledBy: { type: Schema.Types.ObjectId, ref: 'User' },
  },
  { timestamps: true },
);

paymentSchema.index({ order: 1, user: 1 }, { unique: true });

export type PaymentShape = InferSchemaType<typeof paymentSchema>;
export const Payment = model('Payment', paymentSchema);
