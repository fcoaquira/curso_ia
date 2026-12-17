import { query, withTransaction } from '../../config/db';
import { AppError } from '../../utils/errors';
import { getReservasConfig } from '../configuracion/configuracion.service';

export const ESTADOS_RESERVA = {
  PENDIENTE: 1,
  CONFIRMADA: 2,
  CANCELADA: 3,
  COMPLETADA: 4,
  PAGO_INFORMADO: 5,
} as const;

export interface ReservaDetalle {
  reservaid: number;
  reservafechaalta: string;
  clienteid: number;
  clientenombre: string | null;
  clientetelefono: string | null;
  clienteusuario: string | null;
  horarioid: number;
  horarioinicio: string;
  horariofin: string;
  canchaid: number;
  canchadescripcion: string | null;
  reservaestado: number;
  reservaestadonombre: string;
  reservasena: number;
  reservatotal: number;
  reservametodosena: string | null;
  reservaexpiraen: string | null;
  reservapagoinformadofecha: string | null;
  reservapagocomprobanteurl: string | null;
  reservapagonotas: string | null;
  reservaaprobadaporusuarioid: number | null;
  aprobadapornombre: string | null;
  reservaaprobadafecha: string | null;
  reservamotivorechazo: string | null;
}

const BASE_RESERVA_SELECT = `
  SELECT
    r.reservaid,
    r.reservafechaalta,
    r.clienteid,
    cl.clientenombre,
    cl.clientetelefono,
    cl.clienteusuario,
    r.horarioid,
    h.horarioinicio,
    h.horariofin,
    h.canchaid,
    ca.canchadescripcion,
    r.reservaestado,
    re.reservaestadonombre,
    COALESCE(r.reservasena, 0) AS reservasena,
    COALESCE(r.reservatotal, 0) AS reservatotal,
    r.reservametodosena,
    r.reservaexpiraen,
    r.reservapagoinformadofecha,
    r.reservapagocomprobanteurl,
    r.reservapagonotas,
    r.reservaaprobadaporusuarioid,
    u.usuarionombre AS aprobadapornombre,
    r.reservaaprobadafecha,
    r.reservamotivorechazo
  FROM Reservas r
  JOIN Clientes cl ON cl.clienteid = r.clienteid
  JOIN Horarios h ON h.horarioid = r.horarioid
  JOIN Canchas ca ON ca.canchaid = h.canchaid
  JOIN ReservaEstados re ON re.reservaestadoid = r.reservaestado
  LEFT JOIN Usuarios u ON u.usuarioid = r.reservaaprobadaporusuarioid
`;

export async function listReservas(filters: {
  clienteId?: number;
  canchaId?: number;
  estadoId?: number;
  fechaDesde?: string;
  fechaHasta?: string;
}): Promise<ReservaDetalle[]> {
  const conditions: string[] = [];
  const params: unknown[] = [];

  if (filters.clienteId !== undefined) {
    params.push(filters.clienteId);
    conditions.push(`r.clienteid = $${params.length}`);
  }
  if (filters.canchaId !== undefined) {
    params.push(filters.canchaId);
    conditions.push(`h.canchaid = $${params.length}`);
  }
  if (filters.estadoId !== undefined) {
    params.push(filters.estadoId);
    conditions.push(`r.reservaestado = $${params.length}`);
  }
  if (filters.fechaDesde) {
    params.push(filters.fechaDesde);
    conditions.push(`h.horarioinicio >= $${params.length}::timestamp`);
  }
  if (filters.fechaHasta) {
    params.push(filters.fechaHasta);
    conditions.push(`h.horarioinicio <= $${params.length}::timestamp`);
  }

  const where = conditions.length > 0 ? `WHERE ${conditions.join(' AND ')}` : '';
  const res = await query<ReservaDetalle>(
    `${BASE_RESERVA_SELECT} ${where} ORDER BY h.horarioinicio DESC, r.reservaid DESC`,
    params
  );
  return res.rows;
}

export async function getReservaById(reservaId: number): Promise<ReservaDetalle> {
  const res = await query<ReservaDetalle>(
    `${BASE_RESERVA_SELECT} WHERE r.reservaid = $1`,
    [reservaId]
  );
  if (!res.rows[0]) {
    throw new AppError(404, 'Reserva no encontrada', 'RESERVA_NOT_FOUND');
  }
  return res.rows[0];
}

export async function createReserva(input: {
  clienteId: number;
  horarioId: number;
  sena?: number;
  metodoSena?: string | null;
  estadoInicial?: number;
  minutosExpiracionOverride?: number;
}): Promise<ReservaDetalle> {
  const estado = input.estadoInicial ?? ESTADOS_RESERVA.PENDIENTE;
  if (estado !== ESTADOS_RESERVA.PENDIENTE && estado !== ESTADOS_RESERVA.CONFIRMADA) {
    throw new AppError(400, 'Estado inicial de reserva inválido', 'INVALID_STATE');
  }

  const config =
    estado === ESTADOS_RESERVA.PENDIENTE && input.minutosExpiracionOverride === undefined
      ? await getReservasConfig()
      : null;
  const minutosExpiracion =
    estado === ESTADOS_RESERVA.PENDIENTE
      ? (input.minutosExpiracionOverride ?? config!.minutosExpiracion)
      : null;

  const reservaId = await withTransaction(async (client) => {
    const clienteRes = await client.query<{ clienteid: number; clienteactivo: boolean }>(
      `SELECT clienteid, clienteactivo FROM Clientes WHERE ClienteID = $1`,
      [input.clienteId]
    );
    if (!clienteRes.rows[0] || !clienteRes.rows[0].clienteactivo) {
      throw new AppError(404, 'Cliente no encontrado o inactivo', 'CLIENT_NOT_AVAILABLE');
    }

    const horarioRes = await client.query<{
      horarioid: number;
      horarioprecio: number | null;
      horarioestadisponible: boolean | null;
      canchaestaactivo: boolean | null;
    }>(
      `SELECT h.horarioid, h.horarioprecio, h.horarioestadisponible, c.canchaestaactivo
       FROM Horarios h
       JOIN Canchas c ON c.canchaid = h.canchaid
       WHERE h.horarioid = $1
       FOR UPDATE OF h`,
      [input.horarioId]
    );

    const horario = horarioRes.rows[0];
    if (!horario) {
      throw new AppError(404, 'Horario no encontrado', 'HORARIO_NOT_FOUND');
    }
    if (!horario.canchaestaactivo) {
      throw new AppError(400, 'La cancha asociada no está activa', 'CANCHA_INACTIVE');
    }
    if (!horario.horarioestadisponible) {
      throw new AppError(409, 'El horario seleccionado ya no está disponible', 'HORARIO_NOT_AVAILABLE');
    }

    const total = Number(horario.horarioprecio ?? 0);
    const sena = Number(input.sena ?? 0);
    if (sena > total && total > 0) {
      throw new AppError(400, 'La seña no puede superar el total del turno', 'INVALID_SENA');
    }

    const insertRes = await client.query<{ reservaid: number }>(
      `INSERT INTO Reservas
         (ReservaFechaAlta, ClienteID, ReservaSena, ReservaEstado, HorarioID, ReservaTotal, ReservaMetodoSena, ReservaExpiraEn)
       VALUES
         (
           CURRENT_TIMESTAMP,
           $1,
           $2,
           $3,
           $4,
           $5,
           $6,
           CASE WHEN $7::int IS NULL THEN NULL ELSE CURRENT_TIMESTAMP + ($7::int * interval '1 minute') END
         )
       RETURNING reservaid`,
      [
        input.clienteId,
        sena,
        estado,
        input.horarioId,
        total,
        input.metodoSena ?? null,
        minutosExpiracion,
      ]
    );

    await client.query(
      `UPDATE Horarios SET HorarioEstaDisponible = false WHERE HorarioID = $1`,
      [input.horarioId]
    );

    return insertRes.rows[0].reservaid;
  });

  return getReservaById(reservaId);
}

export async function informarPagoReserva(input: {
  reservaId: number;
  clienteIdOwner: number;
  importe: number;
  metodo: string;
  comprobanteUrl: string;
  notas?: string | null;
}): Promise<ReservaDetalle> {
  if (!Number.isFinite(input.importe) || input.importe <= 0) {
    throw new AppError(400, 'El importe informado debe ser mayor a cero', 'INVALID_IMPORTE');
  }
  const metodoLimpio = input.metodo.trim();
  if (!metodoLimpio) {
    throw new AppError(400, 'El método de pago es obligatorio', 'INVALID_METODO');
  }

  let expiredDuringCheck = false;

  await withTransaction(async (client) => {
    const res = await client.query<{
      reservaid: number;
      clienteid: number;
      horarioid: number;
      reservaestado: number;
      reservatotal: number | null;
      expirada: boolean;
    }>(
      `SELECT reservaid,
              clienteid,
              horarioid,
              reservaestado,
              reservatotal,
              (reservaexpiraen IS NOT NULL AND reservaexpiraen <= CURRENT_TIMESTAMP) AS expirada
       FROM Reservas
       WHERE ReservaID = $1
       FOR UPDATE`,
      [input.reservaId]
    );

    const reserva = res.rows[0];
    if (!reserva) {
      throw new AppError(404, 'Reserva no encontrada', 'RESERVA_NOT_FOUND');
    }
    if (reserva.clienteid !== input.clienteIdOwner) {
      throw new AppError(403, 'No podés informar el pago de una reserva de otro cliente', 'FORBIDDEN');
    }

    if (
      reserva.reservaestado !== ESTADOS_RESERVA.PENDIENTE &&
      reserva.reservaestado !== ESTADOS_RESERVA.PAGO_INFORMADO
    ) {
      throw new AppError(
        400,
        'Solo se puede informar el pago de reservas Pendientes o con Pago Informado',
        'INVALID_RESERVA_STATE'
      );
    }

    if (reserva.reservaestado === ESTADOS_RESERVA.PENDIENTE && reserva.expirada) {
      await client.query(
        `UPDATE Reservas
         SET ReservaEstado = $1,
             ReservaExpiraEn = NULL,
             ReservaMotivoRechazo = 'Vencida por falta de pago informado'
         WHERE ReservaID = $2`,
        [ESTADOS_RESERVA.CANCELADA, reserva.reservaid]
      );
      await client.query(
        `UPDATE Horarios SET HorarioEstaDisponible = true WHERE HorarioID = $1`,
        [reserva.horarioid]
      );
      expiredDuringCheck = true;
      return;
    }

    const total = Number(reserva.reservatotal ?? 0);
    if (total > 0 && input.importe > total) {
      throw new AppError(400, 'El importe informado no puede superar el total del turno', 'INVALID_IMPORTE');
    }

    await client.query(
      `UPDATE Reservas
       SET ReservaSena = $1,
           ReservaMetodoSena = $2,
           ReservaPagoComprobanteUrl = $3,
           ReservaPagoNotas = $4,
           ReservaPagoInformadoFecha = CURRENT_TIMESTAMP,
           ReservaEstado = $5,
           ReservaExpiraEn = NULL,
           ReservaMotivoRechazo = NULL
       WHERE ReservaID = $6`,
      [
        input.importe,
        metodoLimpio.slice(0, 30),
        input.comprobanteUrl,
        input.notas?.trim().slice(0, 255) || null,
        ESTADOS_RESERVA.PAGO_INFORMADO,
        input.reservaId,
      ]
    );
  });

  if (expiredDuringCheck) {
    throw new AppError(
      409,
      'El tiempo límite para informar el pago venció y la cancha fue liberada',
      'RESERVA_EXPIRADA'
    );
  }

  return getReservaById(input.reservaId);
}

export async function aprobarReserva(input: {
  reservaId: number;
  usuarioAdminId: number;
  sena?: number;
  metodoSena?: string | null;
}): Promise<ReservaDetalle> {
  await withTransaction(async (client) => {
    const res = await client.query<{
      reservaid: number;
      reservaestado: number;
      reservatotal: number | null;
    }>(
      `SELECT reservaid, reservaestado, reservatotal
       FROM Reservas
       WHERE ReservaID = $1
       FOR UPDATE`,
      [input.reservaId]
    );

    const reserva = res.rows[0];
    if (!reserva) {
      throw new AppError(404, 'Reserva no encontrada', 'RESERVA_NOT_FOUND');
    }

    if (
      reserva.reservaestado !== ESTADOS_RESERVA.PENDIENTE &&
      reserva.reservaestado !== ESTADOS_RESERVA.PAGO_INFORMADO
    ) {
      throw new AppError(
        400,
        'Solo se pueden aprobar reservas Pendientes o con Pago Informado',
        'INVALID_RESERVA_STATE'
      );
    }

    const total = Number(reserva.reservatotal ?? 0);
    if (input.sena !== undefined && total > 0 && input.sena > total) {
      throw new AppError(400, 'La seña no puede superar el total del turno', 'INVALID_SENA');
    }

    await client.query(
      `UPDATE Reservas
       SET ReservaEstado = $1,
           ReservaSena = COALESCE($2, ReservaSena),
           ReservaMetodoSena = COALESCE($3, ReservaMetodoSena),
           ReservaAprobadaPorUsuarioID = $4,
           ReservaAprobadaFecha = CURRENT_TIMESTAMP,
           ReservaExpiraEn = NULL,
           ReservaMotivoRechazo = NULL
       WHERE ReservaID = $5`,
      [
        ESTADOS_RESERVA.CONFIRMADA,
        input.sena ?? null,
        input.metodoSena ?? null,
        input.usuarioAdminId,
        input.reservaId,
      ]
    );
  });

  return getReservaById(input.reservaId);
}

export async function rechazarPagoReserva(input: {
  reservaId: number;
  usuarioAdminId: number;
  motivo?: string | null;
  liberarHorario?: boolean;
}): Promise<ReservaDetalle> {
  const liberar = input.liberarHorario !== false;
  const config = !liberar ? await getReservasConfig() : null;

  await withTransaction(async (client) => {
    const res = await client.query<{
      reservaid: number;
      horarioid: number;
      reservaestado: number;
    }>(
      `SELECT reservaid, horarioid, reservaestado
       FROM Reservas
       WHERE ReservaID = $1
       FOR UPDATE`,
      [input.reservaId]
    );

    const reserva = res.rows[0];
    if (!reserva) {
      throw new AppError(404, 'Reserva no encontrada', 'RESERVA_NOT_FOUND');
    }

    if (
      reserva.reservaestado !== ESTADOS_RESERVA.PENDIENTE &&
      reserva.reservaestado !== ESTADOS_RESERVA.PAGO_INFORMADO
    ) {
      throw new AppError(
        400,
        'Solo se pueden rechazar reservas Pendientes o con Pago Informado',
        'INVALID_RESERVA_STATE'
      );
    }

    const motivoFinal =
      input.motivo?.trim().slice(0, 255) ||
      (liberar
        ? 'Pago rechazado por administración'
        : 'Comprobante rechazado. Por favor informá nuevamente el pago.');

    if (liberar) {
      await client.query(
        `UPDATE Reservas
         SET ReservaEstado = $1,
             ReservaExpiraEn = NULL,
             ReservaAprobadaPorUsuarioID = $2,
             ReservaAprobadaFecha = CURRENT_TIMESTAMP,
             ReservaMotivoRechazo = $3
         WHERE ReservaID = $4`,
        [ESTADOS_RESERVA.CANCELADA, input.usuarioAdminId, motivoFinal, input.reservaId]
      );
      await client.query(
        `UPDATE Horarios SET HorarioEstaDisponible = true WHERE HorarioID = $1`,
        [reserva.horarioid]
      );
    } else {
      await client.query(
        `UPDATE Reservas
         SET ReservaEstado = $1,
             ReservaExpiraEn = CURRENT_TIMESTAMP + ($2::int * interval '1 minute'),
             ReservaAprobadaPorUsuarioID = $3,
             ReservaAprobadaFecha = CURRENT_TIMESTAMP,
             ReservaMotivoRechazo = $4
         WHERE ReservaID = $5`,
        [
          ESTADOS_RESERVA.PENDIENTE,
          config!.minutosExpiracion,
          input.usuarioAdminId,
          motivoFinal,
          input.reservaId,
        ]
      );
    }
  });

  return getReservaById(input.reservaId);
}

export async function liberarReservasVencidas(): Promise<{
  liberadasCount: number;
  reservaIds: number[];
  horarioIds: number[];
}> {
  return withTransaction(async (client) => {
    const expiredRes = await client.query<{ reservaid: number; horarioid: number }>(
      `SELECT reservaid, horarioid
       FROM Reservas
       WHERE ReservaEstado = $1
         AND ReservaExpiraEn IS NOT NULL
         AND ReservaExpiraEn <= CURRENT_TIMESTAMP
       FOR UPDATE SKIP LOCKED`,
      [ESTADOS_RESERVA.PENDIENTE]
    );

    if (expiredRes.rows.length === 0) {
      return { liberadasCount: 0, reservaIds: [], horarioIds: [] };
    }

    const reservaIds = expiredRes.rows.map((r) => r.reservaid);
    const horarioIds = expiredRes.rows.map((r) => r.horarioid);

    await client.query(
      `UPDATE Reservas
       SET ReservaEstado = $1,
           ReservaExpiraEn = NULL,
           ReservaMotivoRechazo = 'Vencida automáticamente por falta de pago informado'
       WHERE ReservaID = ANY($2::int[])`,
      [ESTADOS_RESERVA.CANCELADA, reservaIds]
    );

    await client.query(
      `UPDATE Horarios
       SET HorarioEstaDisponible = true
       WHERE HorarioID = ANY($1::int[])`,
      [horarioIds]
    );

    return {
      liberadasCount: reservaIds.length,
      reservaIds,
      horarioIds,
    };
  });
}

export async function updateReserva(input: {
  reservaId: number;
  nuevoEstado?: number;
  sena?: number;
  metodoSena?: string | null;
  clienteIdOwner?: number;
  usuarioAdminId?: number;
}): Promise<ReservaDetalle> {
  await withTransaction(async (client) => {
    const res = await client.query<{
      reservaid: number;
      clienteid: number;
      horarioid: number;
      reservaestado: number;
      reservasena: number | null;
      reservatotal: number | null;
      reservametodosena: string | null;
    }>(
      `SELECT reservaid, clienteid, horarioid, reservaestado, reservasena, reservatotal, reservametodosena
       FROM Reservas
       WHERE ReservaID = $1
       FOR UPDATE`,
      [input.reservaId]
    );

    const reserva = res.rows[0];
    if (!reserva) {
      throw new AppError(404, 'Reserva no encontrada', 'RESERVA_NOT_FOUND');
    }

    if (input.clienteIdOwner !== undefined) {
      if (reserva.clienteid !== input.clienteIdOwner) {
        throw new AppError(403, 'No podés modificar una reserva de otro cliente', 'FORBIDDEN');
      }
      if (
        reserva.reservaestado !== ESTADOS_RESERVA.PENDIENTE &&
        reserva.reservaestado !== ESTADOS_RESERVA.CONFIRMADA &&
        reserva.reservaestado !== ESTADOS_RESERVA.PAGO_INFORMADO
      ) {
        throw new AppError(
          400,
          'Solo se pueden cancelar reservas Pendientes, con Pago Informado o Confirmadas',
          'CANNOT_CANCEL'
        );
      }
    }

    const targetEstado = input.nuevoEstado ?? reserva.reservaestado;

    if (
      targetEstado === ESTADOS_RESERVA.CANCELADA &&
      reserva.reservaestado !== ESTADOS_RESERVA.CANCELADA
    ) {
      await client.query(
        `UPDATE Horarios SET HorarioEstaDisponible = true WHERE HorarioID = $1`,
        [reserva.horarioid]
      );
    } else if (
      reserva.reservaestado === ESTADOS_RESERVA.CANCELADA &&
      (targetEstado === ESTADOS_RESERVA.PENDIENTE ||
        targetEstado === ESTADOS_RESERVA.CONFIRMADA ||
        targetEstado === ESTADOS_RESERVA.PAGO_INFORMADO)
    ) {
      const hRes = await client.query<{ horarioestadisponible: boolean | null }>(
        `SELECT horarioestadisponible FROM Horarios WHERE HorarioID = $1 FOR UPDATE`,
        [reserva.horarioid]
      );
      if (!hRes.rows[0]?.horarioestadisponible) {
        throw new AppError(
          409,
          'El horario ya fue tomado por otra reserva activa',
          'HORARIO_NOT_AVAILABLE'
        );
      }
      await client.query(
        `UPDATE Horarios SET HorarioEstaDisponible = false WHERE HorarioID = $1`,
        [reserva.horarioid]
      );
    }

    const clearingExpira =
      targetEstado === ESTADOS_RESERVA.CONFIRMADA ||
      targetEstado === ESTADOS_RESERVA.CANCELADA ||
      targetEstado === ESTADOS_RESERVA.COMPLETADA;

    await client.query(
      `UPDATE Reservas
       SET ReservaEstado = $1::int,
           ReservaSena = COALESCE($2, ReservaSena),
           ReservaMetodoSena = COALESCE($3, ReservaMetodoSena),
           ReservaExpiraEn = CASE WHEN $4::boolean THEN NULL ELSE ReservaExpiraEn END,
           ReservaAprobadaPorUsuarioID = CASE
             WHEN $1::int = $5::int AND $6::int IS NOT NULL THEN $6::int
             ELSE ReservaAprobadaPorUsuarioID
           END,
           ReservaAprobadaFecha = CASE
             WHEN $1::int = $5::int AND $6::int IS NOT NULL THEN CURRENT_TIMESTAMP
             ELSE ReservaAprobadaFecha
           END
       WHERE ReservaID = $7::int`,
      [
        targetEstado,
        input.sena ?? null,
        input.metodoSena ?? null,
        clearingExpira,
        ESTADOS_RESERVA.CONFIRMADA,
        input.usuarioAdminId ?? null,
        input.reservaId,
      ]
    );
  });

  return getReservaById(input.reservaId);
}
