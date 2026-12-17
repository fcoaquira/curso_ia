import { query, withTransaction } from '../../config/db';
import { env } from '../../config/env';

export interface ReservasConfig {
  minutosExpiracion: number;
  intervaloRevisionMinutos: number;
}

const KEY_EXPIRACION = 'RESERVA_MINUTOS_EXPIRACION';
const KEY_INTERVALO = 'RESERVA_INTERVALO_REVISION_MINUTOS';

export async function getReservasConfig(): Promise<ReservasConfig> {
  const res = await query<{ configclave: string; configvalor: string }>(
    `SELECT configclave, configvalor
     FROM ConfiguracionSistema
     WHERE ConfigClave IN ($1, $2)`,
    [KEY_EXPIRACION, KEY_INTERVALO]
  );

  const map = new Map(res.rows.map((r) => [r.configclave, Number(r.configvalor)]));

  const expVal = map.get(KEY_EXPIRACION);
  const intVal = map.get(KEY_INTERVALO);

  return {
    minutosExpiracion:
      Number.isFinite(expVal) && expVal! >= 1 ? expVal! : env.RESERVA_MINUTOS_EXPIRACION,
    intervaloRevisionMinutos:
      Number.isFinite(intVal) && intVal! >= 1 ? intVal! : env.RESERVA_INTERVALO_REVISION_MINUTOS,
  };
}

export async function updateReservasConfig(input: ReservasConfig): Promise<ReservasConfig> {
  await withTransaction(async (client) => {
    await client.query(
      `INSERT INTO ConfiguracionSistema (ConfigClave, ConfigValor, ConfigDescripcion, FechaModificacion)
       VALUES ($1, $2, 'Minutos que tiene el cliente para informar el pago antes de liberar el horario', CURRENT_TIMESTAMP)
       ON CONFLICT (ConfigClave) DO UPDATE
       SET ConfigValor = EXCLUDED.ConfigValor,
           FechaModificacion = CURRENT_TIMESTAMP`,
      [KEY_EXPIRACION, String(input.minutosExpiracion)]
    );

    await client.query(
      `INSERT INTO ConfiguracionSistema (ConfigClave, ConfigValor, ConfigDescripcion, FechaModificacion)
       VALUES ($1, $2, 'Intervalo en minutos para revisar y liberar reservas pendientes vencidas', CURRENT_TIMESTAMP)
       ON CONFLICT (ConfigClave) DO UPDATE
       SET ConfigValor = EXCLUDED.ConfigValor,
           FechaModificacion = CURRENT_TIMESTAMP`,
      [KEY_INTERVALO, String(input.intervaloRevisionMinutos)]
    );
  });

  return getReservasConfig();
}
