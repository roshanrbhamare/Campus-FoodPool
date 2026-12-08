import type { NextFunction, Request, Response } from 'express';
import type { ZodTypeAny, z } from 'zod';
import { badRequest } from '../utils/AppError.js';

type Part = 'body' | 'query' | 'params';

/** Validates and replaces req[part] with the parsed value (stored on req.valid for query in Express 5). */
export function validate(schema: ZodTypeAny, part: Part = 'body') {
  return (req: Request, _res: Response, next: NextFunction) => {
    const result = schema.safeParse(req[part]);
    if (!result.success) {
      const details = result.error.issues.map((i) => ({ field: i.path.join('.'), message: i.message }));
      return next(badRequest(details[0]?.message ?? 'Invalid input', details));
    }
    (req as unknown as { valid: Record<Part, unknown> }).valid = {
      ...((req as unknown as { valid?: Record<Part, unknown> }).valid ?? {}),
      [part]: result.data,
    } as Record<Part, unknown>;
    next();
  };
}

export function valid<S extends ZodTypeAny>(req: Request, part: Part, _schema: S): z.infer<S> {
  return (req as unknown as { valid: Record<Part, z.infer<S>> }).valid[part];
}
