import dotenv from 'dotenv';
import { z } from 'zod';

dotenv.config({ quiet: true });

const bool = (def: boolean) =>
  z
    .string()
    .optional()
    .transform((v) => (v === undefined || v === '' ? def : ['1', 'true', 'yes'].includes(v.toLowerCase())));

const schema = z.object({
  NODE_ENV: z.enum(['development', 'production', 'test']).default('development'),
  PORT: z.coerce.number().default(4000),
  CLIENT_ORIGIN: z.string().default('http://localhost:5173'),
  MONGODB_URI: z.string().optional().default(''),
  JWT_SECRET: z.string().default('dev-only-secret-change-me'),
  JWT_EXPIRES_IN: z.string().default('7d'),
  DEMO_MODE: bool(true),
  AUTO_SEED: bool(true),
  GEMINI_API_KEY: z.string().optional().default(''),
  GEMINI_MODEL: z.string().default('gemini-helium'),
  SWIGGY_PROVIDER: z.enum(['mock', 'mcp']).default('mock'),
  SWIGGY_MCP_URL: z.string().default('https://mcp.swiggy.com/food'),
  SWIGGY_MCP_ACCESS_TOKEN: z.string().optional().default(''),
  SWIGGY_DEFAULT_LAT: z.coerce.number().default(13.555),
  SWIGGY_DEFAULT_LNG: z.coerce.number().default(80.024),
});

const parsed = schema.parse(process.env);

if (parsed.NODE_ENV === 'production' && parsed.JWT_SECRET === 'dev-only-secret-change-me') {
  throw new Error('JWT_SECRET must be set in production');
}

export const env = parsed;
export const isProd = env.NODE_ENV === 'production';
export const isTest = env.NODE_ENV === 'test';
