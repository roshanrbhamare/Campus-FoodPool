import { Schema, model, type InferSchemaType, type HydratedDocument } from 'mongoose';

const userSchema = new Schema(
  {
    name: { type: String, required: true, trim: true, maxlength: 80 },
    email: { type: String, required: true, unique: true, lowercase: true, trim: true },
    passwordHash: { type: String, required: true, select: false },
    college: { type: String, required: true, trim: true },
    hostel: { type: String, required: true, trim: true },
    phone: { type: String, trim: true, default: '' },
    avatarColor: { type: String, default: '#FC8019' },
    preferences: {
      diet: { type: String, enum: ['veg', 'non-veg', 'any'], default: 'any' },
      cuisines: { type: [String], default: [] },
      budgetPerOrder: { type: Number, default: 25000 }, // paise
    },
    role: { type: String, enum: ['student', 'admin'], default: 'student', index: true },
    /** Simulated verification only. The prototype does NOT verify enrolment with any college. */
    verification: {
      status: { type: String, enum: ['unverified', 'simulated_verified'], default: 'unverified' },
      verifiedAt: { type: Date },
    },
  },
  { timestamps: true },
);

userSchema.index({ college: 1, hostel: 1 });

export type UserDoc = HydratedDocument<InferSchemaType<typeof userSchema>>;
export const User = model('User', userSchema);
