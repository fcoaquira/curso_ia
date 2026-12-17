import { Router } from 'express';
import { z } from 'zod';
import { requireAdminAuth, requireClientAuth } from '../../middlewares/auth';
import { validateBody } from '../../middlewares/validate';
import { asyncHandler } from '../../utils/asyncHandler';
import * as authService from './auth.service';

export const appAuthRouter = Router();
export const adminAuthRouter = Router();

const registerClientSchema = z.object({
  nombre: z.string().min(2).max(60),
  usuario: z.string().min(3).max(60),
  clave: z.string().min(6).max(100),
  mail: z.string().email().max(100).optional(),
  telefono: z.string().max(30).optional(),
});

const loginClientSchema = z.object({
  usuario: z.string().min(1).max(60),
  clave: z.string().min(1).max(100),
});

const googleLoginSchema = z.object({
  idToken: z.string().min(10),
});

const refreshSchema = z.object({
  refreshToken: z.string().min(10),
});

const loginAdminSchema = z.object({
  email: z.string().email().max(100),
  clave: z.string().min(1).max(100),
});

appAuthRouter.post(
  '/register',
  validateBody(registerClientSchema),
  asyncHandler(async (req, res) => {
    const result = await authService.registerClient(req.body);
    res.status(201).json(result);
  })
);

appAuthRouter.post(
  '/login',
  validateBody(loginClientSchema),
  asyncHandler(async (req, res) => {
    const result = await authService.loginClient(req.body);
    res.json(result);
  })
);

appAuthRouter.post(
  '/google',
  validateBody(googleLoginSchema),
  asyncHandler(async (req, res) => {
    const result = await authService.loginClientWithGoogle(req.body.idToken);
    res.json(result);
  })
);

appAuthRouter.post(
  '/refresh',
  validateBody(refreshSchema),
  asyncHandler(async (req, res) => {
    const result = await authService.refreshClientSession(req.body.refreshToken);
    res.json(result);
  })
);

appAuthRouter.get(
  '/me',
  requireClientAuth,
  asyncHandler(async (req, res) => {
    const cliente = await authService.getClientProfile(req.clientUser!.sub);
    res.json({ cliente });
  })
);

adminAuthRouter.post(
  '/login',
  validateBody(loginAdminSchema),
  asyncHandler(async (req, res) => {
    const result = await authService.loginAdmin(req.body);
    res.json(result);
  })
);

adminAuthRouter.post(
  '/google',
  validateBody(googleLoginSchema),
  asyncHandler(async (req, res) => {
    const result = await authService.loginAdminWithGoogle(req.body.idToken);
    res.json(result);
  })
);

adminAuthRouter.post(
  '/refresh',
  validateBody(refreshSchema),
  asyncHandler(async (req, res) => {
    const result = await authService.refreshAdminSession(req.body.refreshToken);
    res.json(result);
  })
);

adminAuthRouter.get(
  '/me',
  requireAdminAuth(),
  asyncHandler(async (req, res) => {
    const usuario = await authService.getAdminProfile(req.adminUser!.sub);
    res.json({ usuario });
  })
);
