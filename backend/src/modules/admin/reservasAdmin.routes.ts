import { Router } from 'express';
import { z } from 'zod';
import { query } from '../../config/db';
import { requireAdminAuth } from '../../middlewares/auth';
import { parsePositiveIntParam, validateBody, validateQuery } from '../../middlewares/validate';
import { asyncHandler } from '../../utils/asyncHandler';
import { getReservasConfig, updateReservasConfig } from '../configuracion/configuracion.service';
import { getExpiracionJobStatus, rescheduleExpiracionJob } from '../reservas/expiracion.job';
import * as reservasService from '../reservas/reservas.service';

export const reservasAdminRouter = Router();
reservasAdminRouter.use(requireAdminAuth());

const reservasFilterSchema = z.object({
  clienteId: z.coerce.number().int().positive().optional(),
  canchaId: z.coerce.number().int().positive().optional(),
  estadoId: z.coerce.number().int().positive().optional(),
  fechaDesde: z.string().optional(),
  fechaHasta: z.string().optional(),
});

const createAdminReservaSchema = z.object({
  clienteId: z.number().int().positive(),
  horarioId: z.number().int().positive(),
  sena: z.number().min(0).optional(),
  metodoSena: z.string().max(30).nullable().optional(),
  estadoInicial: z.number().int().min(1).max(2).optional(),
});

const updateAdminReservaSchema = z.object({
  estadoId: z.number().int().min(1).max(5).optional(),
  sena: z.number().min(0).optional(),
  metodoSena: z.string().max(30).nullable().optional(),
});

const aprobarReservaSchema = z.object({
  sena: z.number().min(0).optional(),
  metodoSena: z.string().max(30).nullable().optional(),
});

const rechazarReservaSchema = z.object({
  motivo: z.string().trim().max(255).optional(),
  liberarHorario: z.boolean().optional(),
});

const updateConfigSchema = z.object({
  minutosExpiracion: z.number().int().min(1).max(1440),
  intervaloRevisionMinutos: z.number().int().min(1).max(1440),
});

reservasAdminRouter.get(
  '/reserva-estados',
  asyncHandler(async (_req, res) => {
    const result = await query(
      `SELECT reservaestadoid, reservaestadonombre, reservaestadoactivo
       FROM ReservaEstados
       ORDER BY ReservaEstadoID`
    );
    res.json({ estados: result.rows });
  })
);

reservasAdminRouter.get(
  '/configuracion',
  asyncHandler(async (_req, res) => {
    const config = await getReservasConfig();
    res.json({
      ...config,
      job: getExpiracionJobStatus(),
    });
  })
);

reservasAdminRouter.put(
  '/configuracion',
  requireAdminAuth('admin'),
  validateBody(updateConfigSchema),
  asyncHandler(async (req, res) => {
    const updated = await updateReservasConfig(req.body);
    rescheduleExpiracionJob(updated.intervaloRevisionMinutos);
    res.json({
      ...updated,
      job: getExpiracionJobStatus(),
    });
  })
);

reservasAdminRouter.post(
  '/reservas/liberar-vencidas',
  asyncHandler(async (_req, res) => {
    const resultado = await reservasService.liberarReservasVencidas();
    res.json(resultado);
  })
);

reservasAdminRouter.get(
  '/reservas',
  validateQuery(reservasFilterSchema),
  asyncHandler(async (req, res) => {
    const filters = req.query as unknown as z.infer<typeof reservasFilterSchema>;
    const reservas = await reservasService.listReservas(filters);
    res.json({ reservas });
  })
);

reservasAdminRouter.post(
  '/reservas',
  validateBody(createAdminReservaSchema),
  asyncHandler(async (req, res) => {
    const reserva = await reservasService.createReserva(req.body);
    res.status(201).json({ reserva });
  })
);

reservasAdminRouter.post(
  '/reservas/:id/aprobar',
  validateBody(aprobarReservaSchema),
  asyncHandler(async (req, res) => {
    const reservaId = parsePositiveIntParam(req.params.id, 'id');
    const reserva = await reservasService.aprobarReserva({
      reservaId,
      usuarioAdminId: req.adminUser!.sub,
      sena: req.body?.sena,
      metodoSena: req.body?.metodoSena,
    });
    res.json({ reserva });
  })
);

reservasAdminRouter.post(
  '/reservas/:id/rechazar',
  validateBody(rechazarReservaSchema),
  asyncHandler(async (req, res) => {
    const reservaId = parsePositiveIntParam(req.params.id, 'id');
    const reserva = await reservasService.rechazarPagoReserva({
      reservaId,
      usuarioAdminId: req.adminUser!.sub,
      motivo: req.body?.motivo,
      liberarHorario: req.body?.liberarHorario,
    });
    res.json({ reserva });
  })
);

reservasAdminRouter.patch(
  '/reservas/:id',
  validateBody(updateAdminReservaSchema),
  asyncHandler(async (req, res) => {
    const reservaId = parsePositiveIntParam(req.params.id, 'id');
    const reserva = await reservasService.updateReserva({
      reservaId,
      nuevoEstado: req.body.estadoId,
      sena: req.body.sena,
      metodoSena: req.body.metodoSena,
      usuarioAdminId: req.adminUser!.sub,
    });
    res.json({ reserva });
  })
);
