import { NextFunction, Request, Response } from 'express';
import { MulterError } from 'multer';
import { ZodError } from 'zod';
import { AppError } from '../utils/errors';

interface PgError extends Error {
  code?: string;
  detail?: string;
  constraint?: string;
}

export function errorHandler(
  err: Error,
  _req: Request,
  res: Response,
  _next: NextFunction
): void {
  if (err instanceof AppError) {
    res.status(err.statusCode).json({
      error: err.code,
      message: err.message,
      ...(err.details !== undefined ? { details: err.details } : {}),
    });
    return;
  }

  if (err instanceof MulterError) {
    const message =
      err.code === 'LIMIT_FILE_SIZE'
        ? 'El archivo supera el tamaño máximo permitido de 5 MB'
        : `Error al subir archivo: ${err.message}`;
    res.status(400).json({
      error: 'UPLOAD_ERROR',
      message,
    });
    return;
  }

  if (err instanceof ZodError) {
    res.status(400).json({
      error: 'VALIDATION_ERROR',
      message: 'Datos de entrada inválidos',
      details: err.flatten().fieldErrors,
    });
    return;
  }

  const pgErr = err as PgError;
  if (pgErr.code === '23505') {
    res.status(409).json({
      error: 'UNIQUE_VIOLATION',
      message: 'Ya existe un registro con ese valor único',
      details: pgErr.constraint ?? pgErr.detail,
    });
    return;
  }

  if (pgErr.code === '23503') {
    res.status(400).json({
      error: 'FOREIGN_KEY_VIOLATION',
      message: 'Referencia inválida o registro asociado en uso',
      details: pgErr.constraint ?? pgErr.detail,
    });
    return;
  }

  if (pgErr.code === '22P02') {
    res.status(400).json({
      error: 'INVALID_SYNTAX',
      message: 'Formato de parámetro inválido',
    });
    return;
  }

  console.error('Unhandled error:', err);
  res.status(500).json({
    error: 'INTERNAL_ERROR',
    message: 'Error interno del servidor',
  });
}
