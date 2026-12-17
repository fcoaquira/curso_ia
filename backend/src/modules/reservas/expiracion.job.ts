import { env } from '../../config/env';
import { getReservasConfig } from '../configuracion/configuracion.service';
import { liberarReservasVencidas } from './reservas.service';

let timer: NodeJS.Timeout | null = null;
let currentIntervalMinutes = env.RESERVA_INTERVALO_REVISION_MINUTOS;
let lastRunAt: string | null = null;
let lastLiberadasCount = 0;

async function runCycle() {
  try {
    const res = await liberarReservasVencidas();
    lastRunAt = new Date().toISOString();
    lastLiberadasCount = res.liberadasCount;
    if (res.liberadasCount > 0) {
      console.log(
        `[ExpiracionReservas] Liberadas ${res.liberadasCount} reserva(s) vencida(s): [${res.reservaIds.join(', ')}]`
      );
    }
  } catch (err) {
    console.error('[ExpiracionReservas] Error revisando reservas vencidas:', err);
  }
}

function scheduleNext(minutes: number) {
  if (timer) {
    clearInterval(timer);
    timer = null;
  }
  currentIntervalMinutes = Math.max(1, minutes);
  const ms = currentIntervalMinutes * 60 * 1000;
  timer = setInterval(() => {
    void runCycle();
  }, ms);
  timer.unref();
}

export async function startExpiracionJob() {
  try {
    const config = await getReservasConfig();
    scheduleNext(config.intervaloRevisionMinutos);
    console.log(
      `[ExpiracionReservas] Job iniciado (revisión cada ${config.intervaloRevisionMinutos} min, expiración de bloqueo: ${config.minutosExpiracion} min)`
    );
    await runCycle();
  } catch (err) {
    console.error('[ExpiracionReservas] No se pudo cargar config inicial, usando valores .env:', err);
    scheduleNext(env.RESERVA_INTERVALO_REVISION_MINUTOS);
  }
}

export function rescheduleExpiracionJob(minutes: number) {
  scheduleNext(minutes);
  console.log(`[ExpiracionReservas] Intervalo actualizado a ${currentIntervalMinutes} min`);
}

export function stopExpiracionJob() {
  if (timer) {
    clearInterval(timer);
    timer = null;
  }
}

export function getExpiracionJobStatus() {
  return {
    activo: timer !== null,
    intervaloRevisionMinutos: currentIntervalMinutes,
    lastRunAt,
    lastLiberadasCount,
  };
}
