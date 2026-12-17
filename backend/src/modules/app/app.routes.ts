import { Router } from 'express';
import { z } from 'zod';
import { query } from '../../config/db';
import { requireClientAuth } from '../../middlewares/auth';
import { uploadComprobante } from '../../middlewares/upload';
import { parsePositiveIntParam, validateBody, validateQuery } from '../../middlewares/validate';
import { asyncHandler } from '../../utils/asyncHandler';
import { AppError } from '../../utils/errors';
import { getReservasConfig } from '../configuracion/configuracion.service';
import * as reservasService from '../reservas/reservas.service';

export const appRouter = Router();

const horariosQuerySchema = z.object({
  canchaId: z.coerce.number().int().positive().optional(),
  fecha: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).optional(),
});

const createAppReservaSchema = z.object({
  horarioId: z.number().int().positive(),
  sena: z.number().min(0).optional(),
  metodoSena: z.string().max(30).optional(),
});

const informarPagoBodySchema = z.object({
  importe: z.coerce.number().positive('El importe debe ser mayor a cero'),
  metodo: z.string().trim().min(2, 'Ingresá el método de pago').max(30),
  notas: z.string().trim().max(255).optional(),
});

appRouter.get(
  '/configuracion-reservas',
  asyncHandler(async (_req, res) => {
    const config = await getReservasConfig();
    res.json({
      minutosExpiracion: config.minutosExpiracion,
      intervaloRevisionMinutos: config.intervaloRevisionMinutos,
    });
  })
);

appRouter.get(
  '/canchas',
  asyncHandler(async (_req, res) => {
    const result = await query(
      `SELECT canchaid, canchadescripcion, canchaestaactivo
       FROM Canchas
       WHERE COALESCE(CanchaEstaActivo, true) = true
       ORDER BY CanchaID`
    );
    res.json({ canchas: result.rows });
  })
);

appRouter.get(
  '/horarios',
  validateQuery(horariosQuerySchema),
  asyncHandler(async (req, res) => {
    const { canchaId, fecha } = req.query as unknown as z.infer<typeof horariosQuerySchema>;
    const conditions: string[] = [
      'COALESCE(h.HorarioEstaDisponible, false) = true',
      'COALESCE(c.CanchaEstaActivo, true) = true',
    ];
    const params: unknown[] = [];

    if (canchaId !== undefined) {
      params.push(canchaId);
      conditions.push(`h.CanchaID = $${params.length}`);
    }
    if (fecha) {
      params.push(fecha);
      conditions.push(`DATE(h.HorarioInicio) = $${params.length}::date`);
    }

    const result = await query(
      `SELECT h.horarioid, h.horarioinicio, h.horariofin, h.horarioprecio,
              h.horarioestadisponible, h.canchaid, c.canchadescripcion
       FROM Horarios h
       JOIN Canchas c ON c.canchaid = h.canchaid
       WHERE ${conditions.join(' AND ')}
       ORDER BY h.HorarioInicio ASC`,
      params
    );
    res.json({ horarios: result.rows });
  })
);

appRouter.get(
  '/reservas',
  requireClientAuth,
  asyncHandler(async (req, res) => {
    const reservas = await reservasService.listReservas({
      clienteId: req.clientUser!.sub,
    });
    res.json({ reservas });
  })
);

appRouter.post(
  '/reservas',
  requireClientAuth,
  validateBody(createAppReservaSchema),
  asyncHandler(async (req, res) => {
    const reserva = await reservasService.createReserva({
      clienteId: req.clientUser!.sub,
      horarioId: req.body.horarioId,
      sena: req.body.sena,
      metodoSena: req.body.metodoSena,
      estadoInicial: reservasService.ESTADOS_RESERVA.PENDIENTE,
    });
    res.status(201).json({ reserva });
  })
);

appRouter.post(
  '/reservas/:id/informar-pago',
  requireClientAuth,
  uploadComprobante.single('comprobante'),
  asyncHandler(async (req, res) => {
    const reservaId = parsePositiveIntParam(req.params.id, 'id');
    const parsed = informarPagoBodySchema.safeParse({
      importe: req.body?.importe ?? req.body?.sena,
      metodo: req.body?.metodo ?? req.body?.metodoSena,
      notas: req.body?.notas,
    });
    if (!parsed.success) {
      throw new AppError(
        400,
        'Datos de pago inválidos: verificá el importe y el método de pago',
        'VALIDATION_ERROR',
        parsed.error.flatten().fieldErrors
      );
    }

    if (!req.file) {
      throw new AppError(
        400,
        'Debés adjuntar la foto o imagen del comprobante de pago',
        'COMPROBANTE_REQUERIDO'
      );
    }

    const comprobanteUrl = `/uploads/comprobantes/${req.file.filename}`;
    const reserva = await reservasService.informarPagoReserva({
      reservaId,
      clienteIdOwner: req.clientUser!.sub,
      importe: parsed.data.importe,
      metodo: parsed.data.metodo,
      comprobanteUrl,
      notas: parsed.data.notas,
    });

    res.json({ reserva });
  })
);

appRouter.patch(
  '/reservas/:id/cancelar',
  requireClientAuth,
  asyncHandler(async (req, res) => {
    const reservaId = parsePositiveIntParam(req.params.id, 'id');
    const reserva = await reservasService.updateReserva({
      reservaId,
      nuevoEstado: reservasService.ESTADOS_RESERVA.CANCELADA,
      clienteIdOwner: req.clientUser!.sub,
    });
    res.json({ reserva });
  })
);
