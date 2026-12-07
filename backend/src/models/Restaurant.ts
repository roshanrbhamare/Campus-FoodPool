import { Schema, model, type InferSchemaType } from 'mongoose';

/**
 * Menu items are embedded in the restaurant: menus are always read together with their restaurant,
 * are bounded in size (tens of items) and change rarely. Cart lines store a price snapshot, so
 * menu edits never alter an existing FoodPool cart.
 */
const menuItemSchema = new Schema({
  name: { type: String, required: true },
  description: { type: String, default: '' },
  category: { type: String, required: true },
  price: { type: Number, required: true, min: 0 }, // paise
  isVeg: { type: Boolean, required: true },
  image: { type: String, default: '' },
  isAvailable: { type: Boolean, default: true },
  isBestseller: { type: Boolean, default: false },
});

const restaurantSchema = new Schema(
  {
    name: { type: String, required: true, trim: true },
    slug: { type: String, required: true, unique: true },
    description: { type: String, default: '' },
    image: { type: String, default: '' },
    cuisines: { type: [String], default: [], index: true },
    /** DEMO DATA: rating and delivery estimates are illustrative, not real Swiggy values. */
    rating: { type: Number, min: 0, max: 5, default: 4 },
    ratingCount: { type: Number, default: 0 },
    deliveryEstimateMins: { type: Number, default: 30 },
    costForTwo: { type: Number, default: 30000 },
    priceLevel: { type: Number, min: 1, max: 3, default: 2 },
    isPureVeg: { type: Boolean, default: false },
    servesCampuses: { type: [String], default: [] },
    isActive: { type: Boolean, default: true },
    source: { type: String, enum: ['demo', 'swiggy_mcp'], default: 'demo' },
    externalId: { type: String },
    menu: { type: [menuItemSchema], default: [] },
  },
  { timestamps: true },
);

restaurantSchema.index({ name: 'text', cuisines: 'text', 'menu.name': 'text' });

export type RestaurantShape = InferSchemaType<typeof restaurantSchema>;
export const Restaurant = model('Restaurant', restaurantSchema);
