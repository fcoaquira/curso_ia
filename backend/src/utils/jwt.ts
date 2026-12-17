import jwt, { SignOptions } from 'jsonwebtoken';
import { env } from '../config/env';
import { AppError } from './errors';

export type AdminRol = 'admin' | 'operador';

export interface ClientTokenPayload {
  sub: number;
  type: 'client';
  usuario: string | null;
  nombre: string | null;
}

export interface AdminTokenPayload {
  sub: number;
  type: 'admin';
  rol: AdminRol;
  email: string;
  nombre: string;
}

export type AuthTokenPayload = ClientTokenPayload | AdminTokenPayload;

export function signAccessToken(payload: AuthTokenPayload): string {
  return jwt.sign(payload, env.JWT_ACCESS_SECRET, {
    expiresIn: env.JWT_ACCESS_EXPIRES_IN as SignOptions['expiresIn'],
  });
}

export function signRefreshToken(payload: AuthTokenPayload): string {
  return jwt.sign(payload, env.JWT_REFRESH_SECRET, {
    expiresIn: env.JWT_REFRESH_EXPIRES_IN as SignOptions['expiresIn'],
  });
}

function verifyToken(token: string, secret: string): AuthTokenPayload {
  try {
    const decoded = jwt.verify(token, secret) as unknown as AuthTokenPayload;
    if (!decoded || typeof decoded.sub !== 'number' || !decoded.type) {
      throw new AppError(401, 'Token inválido', 'INVALID_TOKEN');
    }
    return decoded;
  } catch (err) {
    if (err instanceof AppError) throw err;
    throw new AppError(401, 'Token inválido o expirado', 'INVALID_TOKEN');
  }
}

export function verifyAccessToken(token: string): AuthTokenPayload {
  return verifyToken(token, env.JWT_ACCESS_SECRET);
}

export function verifyRefreshToken(token: string): AuthTokenPayload {
  return verifyToken(token, env.JWT_REFRESH_SECRET);
}
