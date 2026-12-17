import { Router } from 'express';
import { z } from 'zod';
import { query, withTransaction } from '../../config/db';
import { requireAdminAuth } from '../../middlewares/auth';
import { parsePositiveIntParam, validateBody, validateQuery } from '../../middlewares/validate';
import { asyncHandler } from '../../utils/asyncHandler';
import { AppError } from '../../utils/errors';

export const canchasHorariosRouter = Router();
canchasHorariosRouter.use(requireAdminAuth());

const canchaBodySchema = z.object({
  descripcion: z.string().min(1).max(60),
  activo: z.boolean().default(true),
});

const horarioQuerySchema = z.object({
  canchaId: z.coerce.number().int().positive().optional(),
  fechaDesde: z.string().optional(),
  fechaHasta: z.string().optional(),
  disponible: z.enum(['true', 'false']).optional(),
});

const horarioBodySchema = z.object({
  canchaId: z.number().int().positive(),
  inicio: z.string().min(1),
  fin: z.string().min(1),
  precio: z.number().min(0),
  disponible: z.boolean().default(true),
});

const generarHorariosSchema = z.object({
  canchaId: z.number().int().positive(),
  fechaDesde: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
  fechaHasta: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
  horaInicio: z.string().regex(/^\d{2}:\d{2}$/),
  horaFin: z.string().regex(/^\d{2}:\d{2}$/),
  duracionMinutos: z.number().int().min(15).max(480),
  precio: z.number().min(0),
  diasSemana: z.array(z.number().int().min(0).max(6)).optional(),
});

canchasHorariosRouter.get(
  '/canchas',
  asyncHandler(async (_req, res) => {
    const result = await query(
      `SELECT canchaid, canchadescripcion, COALESCE(canchaestaactivo, true) AS canchaestaactivo
       FROM Canchas
       ORDER BY CanchaID`
    );
    res.json({ canchas: result.rows });
  })
);

canchasHorariosRouter.post(
  '/canchas',
  validateBody(canchaBodySchema),
  asyncHandler(async (req, res) => {
    const result = await query(
      `INSERT INTO Canchas (CanchaDescripcion, CanchaEstaActivo)
       VALUES ($1, $2)
       RETURNING canchaid, canchadescripcion, canchaestaactivo`,
      [req.body.descripcion.trim(), req.body.activo]
    );
    res.status(201).json({ cancha: result.rows[0] });
  })
);

canchasHorariosRouter.put(
  '/canchas/:id',
  validateBody(canchaBodySchema),
  asyncHandler(async (req, res) => {
    const id = parsePositiveIntParam(req.params.id, 'id');
    const result = await query(
      `UPDATE Canchas
       SET CanchaDescripcion = $1, CanchaEstaActivo = $2
       WHERE CanchaID = $3
       RETURNING canchaid, canchadescripcion, canchaestaactivo`,
      [req.body.descripcion.trim(), req.body.activo, id]
    );
    if (!result.rows[0]) {
      throw new AppError(404, 'Cancha no encontrada', 'NOT_FOUND');
    }
    res.json({ cancha: result.rows[0] });
  })
);

canchasHorariosRouter.get(
  '/horarios',
  validateQuery(horarioQuerySchema),
  asyncHandler(async (req, res) => {
    const q = req.query as unknown as z.infer<typeof horarioQuerySchema>;
    const conditions: string[] = [];
    const params: unknown[] = [];

    if (q.canchaId !== undefined) {
      params.push(q.canchaId);
      conditions.push(`h.CanchaID = $${params.length}`);
    }
    if (q.fechaDesde) {
      params.push(q.fechaDesde);
      conditions.push(`h.HorarioInicio >= $${params.length}::timestamp`);
    }
    if (q.fechaHasta) {
      params.push(q.fechaHasta);
      conditions.push(`h.HorarioInicio <= $${params.length}::timestamp`);
    }
    if (q.disponible !== undefined) {
      params.push(q.disponible === 'true');
      conditions.push(`COALESCE(h.HorarioEstaDisponible, false) = $${params.length}`);
    }

    const where = conditions.length > 0 ? `WHERE ${conditions.join(' AND ')}` : '';
    const result = await query(
      `SELECT h.horarioid, h.horarioinicio, h.horariofin, h.horarioprecio,
              h.horarioestadisponible, h.canchaid, c.canchadescripcion
       FROM Horarios h
       JOIN Canchas c ON c.canchaid = h.canchaid
       ${where}
       ORDER BY h.HorarioInicio ASC`,
      params
    );
    res.json({ horarios: result.rows });
  })
);

canchasHorariosRouter.post(
  '/horarios',
  validateBody(horarioBodySchema),
  asyncHandler(async (req, res) => {
    const inicio = new Date(req.body.inicio);
    const fin = new Date(req.body.fin);
    if (Number.isNaN(inicio.getTime()) || Number.isNaN(fin.getTime()) || fin <= inicio) {
      throw new AppError(400, 'Rango de fecha/hora inválido', 'INVALID_RANGE');
    }

    const result = await query(
      `INSERT INTO Horarios (CanchaID, HorarioInicio, HorarioFin, HorarioPrecio, HorarioEstaDisponible)
       VALUES ($1, $2, $3, $4, $5)
       RETURNING horarioid, canchaid, horarioinicio, horariofin, horarioprecio, horarioestadisponible`,
      [req.body.canchaId, req.body.inicio, req.body.fin, req.body.precio, req.body.disponible]
    );
    res.status(201).json({ horario: result.rows[0] });
  })
);

canchasHorariosRouter.put(
  '/horarios/:id',
  validateBody(horarioBodySchema.partial()),
  asyncHandler(async (req, res) => {
    const id = parsePositiveIntParam(req.params.id, 'id');
    const result = await query(
      `UPDATE Horarios
       SET CanchaID = COALESCE($1, CanchaID),
           HorarioInicio = COALESCE($2, HorarioInicio),
           HorarioFin = COALESCE($3, HorarioFin),
           HorarioPrecio = COALESCE($4, HorarioPrecio),
           HorarioEstaDisponible = COALESCE($5, HorarioEstaDisponible)
       WHERE HorarioID = $6
       RETURNING horarioid, canchaid, horarioinicio, horariofin, horarioprecio, horarioestadisponible`,
      [
        req.body.canchaId ?? null,
        req.body.inicio ?? null,
        req.body.fin ?? null,
        req.body.precio ?? null,
        req.body.disponible ?? null,
        id,
      ]
    );
    if (!result.rows[0]) {
      throw new AppError(404, 'Horario no encontrado', 'NOT_FOUND');
    }
    res.json({ horario: result.rows[0] });
  })
);

canchasHorariosRouter.delete(
  '/horarios/:id',
  asyncHandler(async (req, res) => {
    const id = parsePositiveIntParam(req.params.id, 'id');
    const result = await query(`DELETE FROM Horarios WHERE HorarioID = $1 RETURNING horarioid`, [id]);
    if (!result.rows[0]) {
      throw new AppError(404, 'Horario no encontrado', 'NOT_FOUND');
    }
    res.json({ deleted: true, horarioId: id });
  })
);

function parseTimeToMinutes(hhmm: string): number {
  const [h, m] = hhmm.split(':').map(Number);
  return h * 60 + m;
}

function formatLocalTimestamp(date: Date, totalMinutes: number): string {
  const yyyy = date.getFullYear();
  const mm = String(date.getMonth() + 1).padStart(2, '0');
  const dd = String(date.getDate()).padStart(2, '0');
  const hh = String(Math.floor(totalMinutes / 60)).padStart(2, '0');
  const mi = String(totalMinutes % 60).padStart(2, '0');
  return `${yyyy}-${mm}-${dd} ${hh}:${mi}:00`;
}

canchasHorariosRouter.post(
  '/horarios/generar',
  validateBody(generarHorariosSchema),
  asyncHandler(async (req, res) => {
    const { canchaId, fechaDesde, fechaHasta, horaInicio, horaFin, duracionMinutos, precio, diasSemana } =
      req.body;

    const startMin = parseTimeToMinutes(horaInicio);
    const endMin = parseTimeToMinutes(horaFin);
    if (endMin <= startMin) {
      throw new AppError(400, 'La hora de fin debe ser posterior a la de inicio', 'INVALID_RANGE');
    }

    const startDate = new Date(`${fechaDesde}T00:00:00`);
    const endDate = new Date(`${fechaHasta}T00:00:00`);
    if (endDate < startDate) {
      throw new AppError(400, 'La fecha hasta debe ser mayor o igual a fecha desde', 'INVALID_RANGE');
    }

    const allowedDays = diasSemana && diasSemana.length > 0 ? new Set(diasSemana) : null;

    const created = await withTransaction(async (client) => {
      const canchaRes = await client.query(`SELECT canchaid FROM Canchas WHERE CanchaID = $1`, [canchaId]);
      if (!canchaRes.rows[0]) {
        throw new AppError(404, 'Cancha no encontrada', 'NOT_FOUND');
      }

      let count = 0;
      for (let d = new Date(startDate); d <= endDate; d.setDate(d.getDate() + 1)) {
        if (allowedDays && !allowedDays.has(d.getDay())) continue;

        for (let cur = startMin; cur + duracionMinutos <= endMin; cur += duracionMinutos) {
          const slotInicio = formatLocalTimestamp(d, cur);
          const slotFin = formatLocalTimestamp(d, cur + duracionMinutos);

          const overlap = await client.query(
            `SELECT 1 FROM Horarios
             WHERE CanchaID = $1 AND HorarioInicio < $3::timestamp AND HorarioFin > $2::timestamp
             LIMIT 1`,
            [canchaId, slotInicio, slotFin]
          );
          if (overlap.rows.length > 0) continue;

          await client.query(
            `INSERT INTO Horarios (CanchaID, HorarioInicio, HorarioFin, HorarioPrecio, HorarioEstaDisponible)
             VALUES ($1, $2::timestamp, $3::timestamp, $4, true)`,
            [canchaId, slotInicio, slotFin, precio]
          );
          count++;
        }
      }
      return count;
    });

    res.status(201).json({ creados: created });
  })
);
