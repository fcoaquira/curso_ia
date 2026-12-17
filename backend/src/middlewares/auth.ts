import { NextFunction, Request, Response } from 'express';
import { AppError } from '../utils/errors';
import { AdminRol, AdminTokenPayload, ClientTokenPayload, verifyAccessToken } from '../utils/jwt';

declare global {
  namespace Express {
    interface Request {
      clientUser?: ClientTokenPayload;
      adminUser?: AdminTokenPayload;
    }
  }
}

function extractBearerToken(req: Request): string {
  const header = req.headers.authorization;
  if (!header || !header.startsWith('Bearer ')) {
    throw new AppError(401, 'Falta token de autorización Bearer', 'MISSING_TOKEN');
  }
  return header.slice(7).trim();
}

export function requireClientAuth(req: Request, _res: Response, next: NextFunction): void {
  const token = extractBearerToken(req);
  const payload = verifyAccessToken(token);
  if (payload.type !== 'client') {
    throw new AppError(403, 'Acceso exclusivo para clientes de la app móvil', 'FORBIDDEN_CLIENT_ONLY');
  }
  req.clientUser = payload;
  next();
}

export function requireAdminAuth(...allowedRoles: AdminRol[]) {
  return (req: Request, _res: Response, next: NextFunction): void => {
    const token = extractBearerToken(req);
    const payload = verifyAccessToken(token);
    if (payload.type !== 'admin') {
      throw new AppError(403, 'Acceso exclusivo para usuarios administrativos', 'FORBIDDEN_ADMIN_ONLY');
    }
    if (allowedRoles.length > 0 && !allowedRoles.includes(payload.rol)) {
      throw new AppError(403, 'No tenés permisos suficientes para esta operación', 'INSUFFICIENT_ROLE');
    }
    req.adminUser = payload;
    next();
  };
}
