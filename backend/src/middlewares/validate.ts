import { NextFunction, Request, Response } from 'express';
import { ZodSchema } from 'zod';
import { AppError } from '../utils/errors';

export function validateBody<T>(schema: ZodSchema<T>) {
  return (req: Request, _res: Response, next: NextFunction): void => {
    req.body = schema.parse(req.body);
    next();
  };
}

export function validateQuery<T>(schema: ZodSchema<T>) {
  return (req: Request, _res: Response, next: NextFunction): void => {
    req.query = schema.parse(req.query) as unknown as Request['query'];
    next();
  };
}

export function parsePositiveIntParam(value: string | string[] | undefined, name = 'id'): number {
  if (typeof value !== 'string') {
    throw new AppError(400, `Parámetro ${name} inválido`, 'INVALID_PARAM');
  }
  const num = Number(value);
  if (!Number.isInteger(num) || num <= 0) {
    throw new AppError(400, `Parámetro ${name} inválido`, 'INVALID_PARAM');
  }
  return num;
}
