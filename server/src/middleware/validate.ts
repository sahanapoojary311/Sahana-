import type { NextFunction, Request, Response } from 'express';
import type { ZodSchema } from 'zod';
import { AppError } from './errorHandler.js';

interface ValidationSchemas {
  body?: ZodSchema;
  query?: ZodSchema;
  params?: ZodSchema;
}

export function validateRequest(schemas: ValidationSchemas) {
  return (req: Request, _res: Response, next: NextFunction): void => {
    try {
      if (schemas.body) {
        const result = schemas.body.safeParse(req.body);
        if (!result.success) {
          throw new AppError(
            400,
            'VALIDATION_ERROR',
            'Invalid request body.',
            result.error.flatten()
          );
        }
        req.body = result.data;
      }

      if (schemas.query) {
        const result = schemas.query.safeParse(req.query);
        if (!result.success) {
          throw new AppError(
            400,
            'VALIDATION_ERROR',
            'Invalid query parameters.',
            result.error.flatten()
          );
        }
        req.query = result.data;
      }

      if (schemas.params) {
        const result = schemas.params.safeParse(req.params);
        if (!result.success) {
          throw new AppError(
            400,
            'VALIDATION_ERROR',
            'Invalid route parameters.',
            result.error.flatten()
          );
        }
        req.params = result.data;
      }

      next();
    } catch (err) {
      next(err);
    }
  };
}
