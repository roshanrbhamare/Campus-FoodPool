/* eslint-disable @typescript-eslint/no-explicit-any */
import bcrypt from 'bcryptjs';
import jwt from 'jsonwebtoken';
import { User } from '../models/User.js';
import { env } from '../config/env.js';
import { badRequest, conflict, notFound, unauthorized } from '../utils/AppError.js';

export interface JwtPayload {
  sub: string;
  role: 'student' | 'admin';
}

const COLORS = ['#FC8019', '#E23744', '#1BA672', '#5B5BD6', '#D97706', '#0EA5E9', '#DB2777', '#7C3AED'];

export function signToken(user: { _id: unknown; role: string }) {
  return jwt.sign({ sub: String(user._id), role: user.role as JwtPayload["role"] } satisfies JwtPayload, env.JWT_SECRET, {
    expiresIn: env.JWT_EXPIRES_IN as jwt.SignOptions['expiresIn'],
  });
}

export function verifyToken(token: string): JwtPayload {
  return jwt.verify(token, env.JWT_SECRET) as JwtPayload;
}

export function publicUser(u: any) {
  return {
    id: String(u._id),
    name: u.name,
    email: u.email,
    college: u.college,
    hostel: u.hostel,
    phone: u.phone ?? '',
    avatarColor: u.avatarColor,
    preferences: u.preferences,
    role: u.role,
    verification: u.verification,
    createdAt: u.createdAt,
  };
}

export async function register(input: { name: string; email: string; password: string; college: string; hostel: string; phone?: string }) {
  const exists = await User.exists({ email: input.email.toLowerCase() });
  if (exists) throw conflict('An account with this email already exists', 'EMAIL_TAKEN');
  const passwordHash = await bcrypt.hash(input.password, 10);
  const user = await User.create({
    ...input,
    passwordHash,
    avatarColor: COLORS[Math.floor(Math.random() * COLORS.length)],
    role: 'student',
  });
  return { user: publicUser(user), token: signToken(user) };
}

export async function login(email: string, password: string) {
  const user = await User.findOne({ email: email.toLowerCase() }).select('+passwordHash');
  if (!user || !(await bcrypt.compare(password, user.passwordHash))) throw unauthorized('Incorrect email or password');
  return { user: publicUser(user), token: signToken(user) };
}

export async function me(userId: string) {
  const user = await User.findById(userId);
  if (!user) throw unauthorized('Session expired');
  return publicUser(user);
}

export async function updateProfile(userId: string, input: Record<string, unknown>) {
  const user = await User.findById(userId);
  if (!user) throw notFound('User not found');
  const { preferences, ...rest } = input as { preferences?: Record<string, unknown> };
  Object.assign(user, rest);
  if (preferences) user.set('preferences', { ...user.toObject().preferences, ...preferences });
  await user.save();
  return publicUser(user);
}

/**
 * SIMULATED student verification. The prototype marks the account as verified when the email domain
 * looks academic. It does not contact any college and must not be presented as real verification.
 */
export async function simulateVerification(userId: string) {
  const user = await User.findById(userId);
  if (!user) throw notFound('User not found');
  if (!/\.(edu|ac\.in|edu\.in)$|iiits\.in$/i.test(user.email.split('@')[1] ?? ''))
    throw badRequest('Simulated verification needs an academic email (e.g. .ac.in, .edu.in, iiits.in)');
  user.verification = { status: 'simulated_verified', verifiedAt: new Date() };
  await user.save();
  return publicUser(user);
}
