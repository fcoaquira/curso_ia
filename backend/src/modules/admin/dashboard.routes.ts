import { Router } from 'express';
import { query } from '../../config/db';
import { requireAdminAuth } from '../../middlewares/auth';
import { asyncHandler } from '../../utils/asyncHandler';

export const dashboardRouter = Router();
dashboardRouter.use(requireAdminAuth());

dashboardRouter.get(
  '/dashboard',
  asyncHandler(async (_req, res) => {
    const [cajaRes, reservasHoyRes, ventasHoyRes, stockBajoRes, proximasRes] = await Promise.all([
      query(
        `SELECT cajaid, cajaapertura,
                COALESCE(cajasaldoinicial, 0) AS cajasaldoinicial,
                COALESCE(cajatotalventas, 0) AS cajatotalventas
         FROM Cajas
         WHERE CajaCierre IS NULL
         ORDER BY CajaID DESC
         LIMIT 1`
      ),
      query(
        `SELECT COUNT(*)::int AS total,
                COUNT(*) FILTER (WHERE r.ReservaEstado = 1)::int AS pendientes,
                COUNT(*) FILTER (WHERE r.ReservaEstado = 2)::int AS confirmadas,
                COUNT(*) FILTER (WHERE r.ReservaEstado = 4)::int AS completadas
         FROM Reservas r
         JOIN Horarios h ON h.horarioid = r.horarioid
         WHERE DATE(h.HorarioInicio) = CURRENT_DATE`
      ),
      query(
        `SELECT COUNT(*)::int AS cantidad,
                COALESCE(SUM(VentaTotal), 0) AS total
         FROM Ventas
         WHERE DATE(VentaFecha) = CURRENT_DATE`
      ),
      query(
        `SELECT articuloid, articulonombre, articulocantidad, articulocantidadminima
         FROM Articulos
         WHERE COALESCE(ArticuloCantidad, 0) <= COALESCE(ArticuloCantidadMinima, 0)
         ORDER BY ArticuloCantidad ASC
         LIMIT 10`
      ),
      query(
        `SELECT r.reservaid, h.horarioinicio, h.horariofin, ca.canchadescripcion,
                cl.clientenombre, re.reservaestadonombre, r.reservaestado,
                COALESCE(r.reservasena, 0) AS reservasena,
                COALESCE(r.reservatotal, 0) AS reservatotal
         FROM Reservas r
         JOIN Horarios h ON h.horarioid = r.horarioid
         JOIN Canchas ca ON ca.canchaid = h.canchaid
         JOIN Clientes cl ON cl.clienteid = r.clienteid
         JOIN ReservaEstados re ON re.reservaestadoid = r.reservaestado
         WHERE r.ReservaEstado IN (1, 2) AND h.HorarioInicio >= NOW() - INTERVAL '2 hours'
         ORDER BY h.HorarioInicio ASC
         LIMIT 8`
      ),
    ]);

    res.json({
      cajaActual: cajaRes.rows[0] ?? null,
      reservasHoy: reservasHoyRes.rows[0],
      ventasHoy: ventasHoyRes.rows[0],
      articulosStockBajo: stockBajoRes.rows,
      proximasReservas: proximasRes.rows,
    });
  })
);
