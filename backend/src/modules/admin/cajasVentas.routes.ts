import { Router } from 'express';
import { z } from 'zod';
import { query, withTransaction } from '../../config/db';
import { requireAdminAuth } from '../../middlewares/auth';
import { parsePositiveIntParam, validateBody, validateQuery } from '../../middlewares/validate';
import { asyncHandler } from '../../utils/asyncHandler';
import { AppError } from '../../utils/errors';
import { ESTADOS_RESERVA } from '../reservas/reservas.service';

export const cajasVentasRouter = Router();
cajasVentasRouter.use(requireAdminAuth());

const abrirCajaSchema = z.object({
  saldoInicial: z.number().min(0).default(0),
  notas: z.string().max(200).optional(),
});

const cerrarCajaSchema = z.object({
  notas: z.string().max(200).optional(),
});

const ventaItemInputSchema = z.object({
  articuloId: z.number().int().positive(),
  cantidad: z.number().positive(),
  precio: z.number().min(0).optional(),
});

const createVentaSchema = z
  .object({
    metodoPago: z.string().min(1).max(30),
    reservaId: z.number().int().positive().nullable().optional(),
    montoReserva: z.number().min(0).optional(),
    cajaId: z.number().int().positive().optional(),
    items: z.array(ventaItemInputSchema).default([]),
  })
  .refine((data) => data.items.length > 0 || data.reservaId != null, {
    message: 'La venta debe incluir al menos un artículo o una reserva asociada',
  });

const ventasQuerySchema = z.object({
  cajaId: z.coerce.number().int().positive().optional(),
  fechaDesde: z.string().optional(),
  fechaHasta: z.string().optional(),
});

cajasVentasRouter.get(
  '/cajas',
  asyncHandler(async (_req, res) => {
    const result = await query(
      `SELECT cajaid, cajaapertura, cajacierre,
              COALESCE(cajasaldoinicial, 0) AS cajasaldoinicial,
              COALESCE(cajatotalventas, 0) AS cajatotalventas,
              notas
       FROM Cajas
       ORDER BY CajaID DESC`
    );
    res.json({ cajas: result.rows });
  })
);

cajasVentasRouter.get(
  '/cajas/actual',
  asyncHandler(async (_req, res) => {
    const result = await query(
      `SELECT cajaid, cajaapertura, cajacierre,
              COALESCE(cajasaldoinicial, 0) AS cajasaldoinicial,
              COALESCE(cajatotalventas, 0) AS cajatotalventas,
              notas
       FROM Cajas
       WHERE CajaCierre IS NULL
       ORDER BY CajaID DESC
       LIMIT 1`
    );
    res.json({ caja: result.rows[0] ?? null });
  })
);

cajasVentasRouter.post(
  '/cajas/abrir',
  validateBody(abrirCajaSchema),
  asyncHandler(async (req, res) => {
    const caja = await withTransaction(async (client) => {
      const openCheck = await client.query(
        `SELECT cajaid FROM Cajas WHERE CajaCierre IS NULL LIMIT 1 FOR UPDATE`
      );
      if (openCheck.rows.length > 0) {
        throw new AppError(409, 'Ya existe una caja abierta', 'CAJA_ALREADY_OPEN');
      }

      const inserted = await client.query(
        `INSERT INTO Cajas (CajaApertura, CajaSaldoInicial, CajaTotalVentas, Notas)
         VALUES (CURRENT_TIMESTAMP, $1, 0, $2)
         RETURNING cajaid, cajaapertura, cajacierre, cajasaldoinicial, cajatotalventas, notas`,
        [req.body.saldoInicial, req.body.notas?.trim() || null]
      );
      return inserted.rows[0];
    });

    res.status(201).json({ caja });
  })
);

cajasVentasRouter.post(
  '/cajas/:id/cerrar',
  validateBody(cerrarCajaSchema),
  asyncHandler(async (req, res) => {
    const id = parsePositiveIntParam(req.params.id, 'id');
    const result = await query(
      `UPDATE Cajas
       SET CajaCierre = CURRENT_TIMESTAMP,
           Notas = COALESCE($1, Notas)
       WHERE CajaID = $2 AND CajaCierre IS NULL
       RETURNING cajaid, cajaapertura, cajacierre, cajasaldoinicial, cajatotalventas, notas`,
      [req.body.notas?.trim() || null, id]
    );
    if (!result.rows[0]) {
      throw new AppError(404, 'Caja abierta no encontrada', 'CAJA_NOT_OPEN');
    }
    res.json({ caja: result.rows[0] });
  })
);

cajasVentasRouter.get(
  '/ventas',
  validateQuery(ventasQuerySchema),
  asyncHandler(async (req, res) => {
    const q = req.query as unknown as z.infer<typeof ventasQuerySchema>;
    const conditions: string[] = [];
    const params: unknown[] = [];

    if (q.cajaId !== undefined) {
      params.push(q.cajaId);
      conditions.push(`v.CajaID = $${params.length}`);
    }
    if (q.fechaDesde) {
      params.push(q.fechaDesde);
      conditions.push(`v.VentaFecha >= $${params.length}::timestamp`);
    }
    if (q.fechaHasta) {
      params.push(q.fechaHasta);
      conditions.push(`v.VentaFecha <= $${params.length}::timestamp`);
    }

    const where = conditions.length > 0 ? `WHERE ${conditions.join(' AND ')}` : '';
    const result = await query(
      `SELECT v.ventaid, v.ventafecha, v.ventatotal, v.ventametodopago, v.reservaid, v.cajaid,
              (SELECT COUNT(*)::int FROM VentasItems vi WHERE vi.VentaID = v.VentaID) AS itemscount
       FROM Ventas v
       ${where}
       ORDER BY v.VentaID DESC`,
      params
    );
    res.json({ ventas: result.rows });
  })
);

cajasVentasRouter.get(
  '/ventas/:id',
  asyncHandler(async (req, res) => {
    const id = parsePositiveIntParam(req.params.id, 'id');
    const ventaRes = await query(
      `SELECT ventaid, ventafecha, ventatotal, ventametodopago, reservaid, cajaid
       FROM Ventas WHERE VentaID = $1`,
      [id]
    );
    if (!ventaRes.rows[0]) {
      throw new AppError(404, 'Venta no encontrada', 'NOT_FOUND');
    }
    const itemsRes = await query(
      `SELECT vi.ventaid, vi.ventaitemseq, vi.articuloid, a.articulonombre,
              vi.ventaitemcantidad, vi.ventaitemprecio
       FROM VentasItems vi
       LEFT JOIN Articulos a ON a.articuloid = vi.articuloid
       WHERE vi.VentaID = $1
       ORDER BY vi.VentaItemSeq ASC`,
      [id]
    );
    res.json({ venta: ventaRes.rows[0], items: itemsRes.rows });
  })
);

cajasVentasRouter.post(
  '/ventas',
  validateBody(createVentaSchema),
  asyncHandler(async (req, res) => {
    const { metodoPago, reservaId, montoReserva, cajaId, items } = req.body as z.infer<
      typeof createVentaSchema
    >;

    const ventaCreada = await withTransaction(async (client) => {
      const cajaRes = cajaId
        ? await client.query<{ cajaid: number }>(
            `SELECT cajaid FROM Cajas WHERE CajaID = $1 AND CajaCierre IS NULL FOR UPDATE`,
            [cajaId]
          )
        : await client.query<{ cajaid: number }>(
            `SELECT cajaid FROM Cajas WHERE CajaCierre IS NULL ORDER BY CajaID DESC LIMIT 1 FOR UPDATE`
          );

      const caja = cajaRes.rows[0];
      if (!caja) {
        throw new AppError(
          400,
          'Debe haber una caja abierta para registrar una venta',
          'NO_OPEN_CAJA'
        );
      }

      let total = 0;

      if (reservaId != null) {
        const resReserva = await client.query<{
          reservaid: number;
          reservaestado: number;
          reservatotal: number | null;
          reservasena: number | null;
        }>(
          `SELECT reservaid, reservaestado, reservatotal, reservasena
           FROM Reservas WHERE ReservaID = $1 FOR UPDATE`,
          [reservaId]
        );
        const reserva = resReserva.rows[0];
        if (!reserva) {
          throw new AppError(404, 'Reserva asociada no encontrada', 'RESERVA_NOT_FOUND');
        }
        if (reserva.reservaestado === ESTADOS_RESERVA.CANCELADA) {
          throw new AppError(400, 'No se puede cobrar una reserva cancelada', 'RESERVA_CANCELLED');
        }
        const saldoPendiente = Math.max(
          0,
          Number(reserva.reservatotal ?? 0) - Number(reserva.reservasena ?? 0)
        );
        total += montoReserva !== undefined ? montoReserva : saldoPendiente;

        await client.query(
          `UPDATE Reservas SET ReservaEstado = $1 WHERE ReservaID = $2`,
          [ESTADOS_RESERVA.COMPLETADA, reservaId]
        );
      }

      const preparedItems: Array<{ articuloId: number; cantidad: number; precio: number }> = [];
      for (const item of items) {
        const artRes = await client.query<{
          articuloid: number;
          articulonombre: string | null;
          articuloprecio: number | null;
          articulocantidad: number | null;
        }>(
          `SELECT articuloid, articulonombre, articuloprecio, articulocantidad
           FROM Articulos WHERE ArticuloID = $1 FOR UPDATE`,
          [item.articuloId]
        );
        const art = artRes.rows[0];
        if (!art) {
          throw new AppError(404, `Artículo ${item.articuloId} no encontrado`, 'ARTICULO_NOT_FOUND');
        }
        const stockActual = Number(art.articulocantidad ?? 0);
        if (stockActual < item.cantidad) {
          throw new AppError(
            409,
            `Stock insuficiente para "${art.articulonombre ?? art.articuloid}" (disponible: ${stockActual})`,
            'INSUFFICIENT_STOCK'
          );
        }
        const precioUnit = item.precio !== undefined ? item.precio : Number(art.articuloprecio ?? 0);
        total += precioUnit * item.cantidad;
        preparedItems.push({ articuloId: art.articuloid, cantidad: item.cantidad, precio: precioUnit });

        await client.query(
          `UPDATE Articulos
           SET ArticuloCantidad = COALESCE(ArticuloCantidad, 0) - $1
           WHERE ArticuloID = $2`,
          [item.cantidad, art.articuloid]
        );
      }

      const ventaInsert = await client.query(
        `INSERT INTO Ventas (VentaFecha, VentaTotal, VentaMetodoPago, ReservaID, CajaID)
         VALUES (CURRENT_TIMESTAMP, $1, $2, $3, $4)
         RETURNING ventaid, ventafecha, ventatotal, ventametodopago, reservaid, cajaid`,
        [Number(total.toFixed(2)), metodoPago.trim(), reservaId ?? null, caja.cajaid]
      );
      const venta = ventaInsert.rows[0];

      for (let i = 0; i < preparedItems.length; i++) {
        const it = preparedItems[i];
        await client.query(
          `INSERT INTO VentasItems (VentaID, ArticuloID, VentaItemCantidad, VentaItemPrecio, VentaItemSeq)
           VALUES ($1, $2, $3, $4, $5)`,
          [venta.ventaid, it.articuloId, it.cantidad, it.precio, i + 1]
        );
      }

      await client.query(
        `UPDATE Cajas
         SET CajaTotalVentas = COALESCE(CajaTotalVentas, 0) + $1
         WHERE CajaID = $2`,
        [Number(total.toFixed(2)), caja.cajaid]
      );

      return venta;
    });

    res.status(201).json({ venta: ventaCreada });
  })
);
