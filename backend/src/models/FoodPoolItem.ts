import { Schema, model, type InferSchemaType } from 'mongoose';

/**
 * Cart lines live in their own collection: many members write concurrently, each line has a single
 * owner (simple ownership checks), and lines are queried per pool and per user.
 */
const foodPoolItemSchema = new Schema(
  {
    foodPool: { type: Schema.Types.ObjectId, ref: 'FoodPool', required: true, index: true },
    user: { type: Schema.Types.ObjectId, ref: 'User', required: true },
    menuItemId: { type: Schema.Types.ObjectId, required: true },
    name: { type: String, required: true },
    isVeg: { type: Boolean, required: true },
    image: { type: String, default: '' },
    quantity: { type: Number, required: true, min: 1, max: 20 },
    priceSnapshot: { type: Number, required: true, min: 0 }, // paise at time of adding
    subtotal: { type: Number, required: true, min: 0 },
    note: { type: String, default: '', maxlength: 140 },
  },
  { timestamps: true },
);

foodPoolItemSchema.index({ foodPool: 1, user: 1, menuItemId: 1 }, { unique: true });

export type FoodPoolItemShape = InferSchemaType<typeof foodPoolItemSchema>;
export const FoodPoolItem = model('FoodPoolItem', foodPoolItemSchema);
