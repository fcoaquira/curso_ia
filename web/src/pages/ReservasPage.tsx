import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { FormEvent, useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import { api, extractApiError } from '../lib/api';
import { formatCurrency, formatDateTime } from '../lib/format';
import { Cancha, Cliente, ConfiguracionReservas, Horario, Reserva, ReservaEstado } from '../types';

const API_BASE = import.meta.env.VITE_API_URL || '';

function estadoBadgeClass(estado: number) {
  switch (estado) {
    case 1:
      return 'bg-amber-100 text-amber-800';
    case 5:
      return 'bg-indigo-100 text-indigo-800';
    case 2:
      return 'bg-emerald-100 text-emerald-800';
    case 3:
      return 'bg-red-100 text-red-800';
    case 4:
      return 'bg-slate-200 text-slate-700';
    default:
      return 'bg-slate-100 text-slate-800';
  }
}

export function ReservasPage() {
  const qc = useQueryClient();
  const navigate = useNavigate();
  const { usuario } = useAuth();
  const [estadoFiltro, setEstadoFiltro] = useState('');
  const [canchaFiltro, setCanchaFiltro] = useState('');
  const [err, setErr] = useState('');
  const [infoMsg, setInfoMsg] = useState('');

  // Nueva reserva
  const [clienteId, setClienteId] = useState<number>(0);
  const [horarioId, setHorarioId] = useState<number>(0);
  const [sena, setSena] = useState<number>(0);
  const [metodoSena, setMetodoSena] = useState('Efectivo');
  const [estadoInicial, setEstadoInicial] = useState<number>(2);

  // Configuración de expiración y revisión automática
  const [minutosExpiracion, setMinutosExpiracion] = useState<number>(15);
  const [intervaloRevisionMinutos, setIntervaloRevisionMinutos] = useState<number>(5);

  // Modales de comprobante y rechazo
  const [comprobanteModal, setComprobanteModal] = useState<Reserva | null>(null);
  const [rechazarModal, setRechazarModal] = useState<Reserva | null>(null);
  const [motivoRechazo, setMotivoRechazo] = useState('');
  const [liberarHorarioRechazo, setLiberarHorarioRechazo] = useState(true);

  const { data: reservas = [] } = useQuery<Reserva[]>({
    queryKey: ['reservas', estadoFiltro, canchaFiltro],
    queryFn: async () => {
      const params: Record<string, string> = {};
      if (estadoFiltro) params.estadoId = estadoFiltro;
      if (canchaFiltro) params.canchaId = canchaFiltro;
      return (await api.get('/api/admin/reservas', { params })).data.reservas;
    },
    refetchInterval: 30000,
  });

  const { data: config } = useQuery<ConfiguracionReservas>({
    queryKey: ['reservas-config'],
    queryFn: async () => (await api.get('/api/admin/configuracion')).data,
  });

  useEffect(() => {
    if (config) {
      setMinutosExpiracion(config.minutosExpiracion);
      setIntervaloRevisionMinutos(config.intervaloRevisionMinutos);
    }
  }, [config]);

  const { data: estados = [] } = useQuery<ReservaEstado[]>({
    queryKey: ['reserva-estados'],
    queryFn: async () => (await api.get('/api/admin/reserva-estados')).data.estados,
  });

  const { data: canchas = [] } = useQuery<Cancha[]>({
    queryKey: ['canchas'],
    queryFn: async () => (await api.get('/api/admin/canchas')).data.canchas,
  });

  const { data: clientes = [] } = useQuery<Cliente[]>({
    queryKey: ['clientes'],
    queryFn: async () => (await api.get('/api/admin/clientes')).data.clientes,
  });

  const { data: horariosDisp = [] } = useQuery<Horario[]>({
    queryKey: ['horarios-disponibles'],
    queryFn: async () =>
      (await api.get('/api/admin/horarios', { params: { disponible: 'true' } })).data.horarios,
  });

  const crearReserva = useMutation({
    mutationFn: async () =>
      api.post('/api/admin/reservas', {
        clienteId: clienteId || clientes[0]?.clienteid,
        horarioId: horarioId || horariosDisp[0]?.horarioid,
        sena,
        metodoSena: sena > 0 ? metodoSena : null,
        estadoInicial,
      }),
    onSuccess: () => {
      setErr('');
      setInfoMsg('Reserva creada correctamente.');
      setSena(0);
      qc.invalidateQueries({ queryKey: ['reservas'] });
      qc.invalidateQueries({ queryKey: ['horarios-disponibles'] });
    },
    onError: (e) => setErr(extractApiError(e)),
  });

  const aprobarReserva = useMutation({
    mutationFn: async (id: number) => api.post(`/api/admin/reservas/${id}/aprobar`, {}),
    onSuccess: () => {
      setErr('');
      setInfoMsg('Reserva aprobada y confirmada.');
      qc.invalidateQueries({ queryKey: ['reservas'] });
      qc.invalidateQueries({ queryKey: ['horarios-disponibles'] });
    },
    onError: (e) => setErr(extractApiError(e)),
  });

  const rechazarReserva = useMutation({
    mutationFn: async ({
      id,
      motivo,
      liberarHorario,
    }: {
      id: number;
      motivo: string;
      liberarHorario: boolean;
    }) =>
      api.post(`/api/admin/reservas/${id}/rechazar`, {
        motivo: motivo.trim() || undefined,
        liberarHorario,
      }),
    onSuccess: () => {
      setErr('');
      setRechazarModal(null);
      setMotivoRechazo('');
      setInfoMsg('Pago rechazado correctamente.');
      qc.invalidateQueries({ queryKey: ['reservas'] });
      qc.invalidateQueries({ queryKey: ['horarios-disponibles'] });
    },
    onError: (e) => setErr(extractApiError(e)),
  });

  const cambiarEstado = useMutation({
    mutationFn: async ({ id, estadoId }: { id: number; estadoId: number }) =>
      api.patch(`/api/admin/reservas/${id}`, { estadoId }),
    onSuccess: () => {
      setErr('');
      qc.invalidateQueries({ queryKey: ['reservas'] });
      qc.invalidateQueries({ queryKey: ['horarios-disponibles'] });
    },
    onError: (e) => setErr(extractApiError(e)),
  });

  const guardarConfig = useMutation({
    mutationFn: async () =>
      api.put('/api/admin/configuracion', {
        minutosExpiracion,
        intervaloRevisionMinutos,
      }),
    onSuccess: () => {
      setErr('');
      setInfoMsg('Configuración de vencimientos actualizada.');
      qc.invalidateQueries({ queryKey: ['reservas-config'] });
    },
    onError: (e) => setErr(extractApiError(e)),
  });

  const liberarVencidas = useMutation({
    mutationFn: async () =>
      (await api.post('/api/admin/reservas/liberar-vencidas')).data as {
        liberadasCount: number;
      },
    onSuccess: (data) => {
      setErr('');
      setInfoMsg(
        data.liberadasCount > 0
          ? `Se liberaron ${data.liberadasCount} reserva(s) pendiente(s) vencida(s).`
          : 'No había reservas pendientes vencidas para liberar.'
      );
      qc.invalidateQueries({ queryKey: ['reservas'] });
      qc.invalidateQueries({ queryKey: ['horarios-disponibles'] });
      qc.invalidateQueries({ queryKey: ['reservas-config'] });
    },
    onError: (e) => setErr(extractApiError(e)),
  });

  function onSubmit(e: FormEvent) {
    e.preventDefault();
    crearReserva.mutate();
  }

  const pendientesAprobacionCount = reservas.filter((r) => r.reservaestado === 5).length;

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap justify-between items-start gap-3">
        <div>
          <h2 className="text-xl font-bold text-slate-900">Reservas y Aprobación de Pagos</h2>
          <p className="text-sm text-slate-500">
            Agenda, revisión de comprobantes informados por clientes y liberación automática de vencimientos
          </p>
        </div>
        {pendientesAprobacionCount > 0 && (
          <button
            type="button"
            onClick={() => setEstadoFiltro('5')}
            className="px-3 py-1.5 rounded-lg bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-medium cursor-pointer"
          >
            {pendientesAprobacionCount} pago(s) esperando aprobación
          </button>
        )}
      </div>

      {err && <div className="p-3 rounded-lg bg-red-50 border border-red-200 text-sm text-red-700">{err}</div>}
      {infoMsg && (
        <div className="p-3 rounded-lg bg-emerald-50 border border-emerald-200 text-sm text-emerald-700">
          {infoMsg}
        </div>
      )}

      {/* Configuración de vencimientos */}
      <div className="bg-white rounded-xl border border-slate-200 p-4 flex flex-wrap items-end justify-between gap-4 text-sm">
        <div className="flex flex-wrap items-end gap-3">
          <div>
            <label className="block text-xs text-slate-600 mb-1">
              Tiempo límite para informar pago (min)
            </label>
            <input
              type="number"
              min={1}
              max={1440}
              disabled={usuario?.rol !== 'admin'}
              value={minutosExpiracion}
              onChange={(e) => setMinutosExpiracion(Number(e.target.value))}
              className="w-40 px-3 py-1.5 rounded-lg border border-slate-300 disabled:bg-slate-100"
            />
          </div>
          <div>
            <label className="block text-xs text-slate-600 mb-1">
              Revisar vencidas cada (min)
            </label>
            <input
              type="number"
              min={1}
              max={1440}
              disabled={usuario?.rol !== 'admin'}
              value={intervaloRevisionMinutos}
              onChange={(e) => setIntervaloRevisionMinutos(Number(e.target.value))}
              className="w-40 px-3 py-1.5 rounded-lg border border-slate-300 disabled:bg-slate-100"
            />
          </div>
          {usuario?.rol === 'admin' && (
            <button
              type="button"
              disabled={guardarConfig.isPending}
              onClick={() => guardarConfig.mutate()}
              className="px-4 py-1.5 rounded-lg bg-slate-800 hover:bg-slate-900 text-white text-xs font-medium cursor-pointer disabled:opacity-50"
            >
              {guardarConfig.isPending ? 'Guardando...' : 'Guardar tiempos'}
            </button>
          )}
        </div>

        <div className="flex items-center gap-3">
          {config?.job?.lastRunAt && (
            <span className="text-xs text-slate-500">
              Última revisión: {formatDateTime(config.job.lastRunAt)} ({config.job.lastLiberadasCount} liberadas)
            </span>
          )}
          <button
            type="button"
            disabled={liberarVencidas.isPending}
            onClick={() => liberarVencidas.mutate()}
            className="px-3 py-1.5 rounded-lg border border-amber-300 bg-amber-50 hover:bg-amber-100 text-amber-800 text-xs font-medium cursor-pointer disabled:opacity-50"
          >
            {liberarVencidas.isPending ? 'Revisando...' : 'Revisar vencidas ahora'}
          </button>
        </div>
      </div>

      {/* Nueva reserva administrativa */}
      <form
        onSubmit={onSubmit}
        className="bg-white rounded-xl border border-slate-200 p-5 grid grid-cols-1 md:grid-cols-6 gap-3 items-end text-sm"
      >
        <div className="md:col-span-2">
          <label className="block text-xs text-slate-600 mb-1">Cliente</label>
          <select
            value={clienteId || clientes[0]?.clienteid || ''}
            onChange={(e) => setClienteId(Number(e.target.value))}
            className="w-full px-3 py-2 rounded-lg border border-slate-300"
          >
            {clientes.map((cl) => (
              <option key={cl.clienteid} value={cl.clienteid}>
                {cl.clientenombre} {cl.clientetelefono ? `(${cl.clientetelefono})` : ''}
              </option>
            ))}
          </select>
        </div>

        <div className="md:col-span-2">
          <label className="block text-xs text-slate-600 mb-1">Turno disponible</label>
          <select
            value={horarioId || horariosDisp[0]?.horarioid || ''}
            onChange={(e) => setHorarioId(Number(e.target.value))}
            className="w-full px-3 py-2 rounded-lg border border-slate-300"
          >
            {horariosDisp.map((h) => (
              <option key={h.horarioid} value={h.horarioid}>
                {h.canchadescripcion} · {formatDateTime(h.horarioinicio)} ({formatCurrency(h.horarioprecio)})
              </option>
            ))}
          </select>
        </div>

        <div>
          <label className="block text-xs text-slate-600 mb-1">Seña ($)</label>
          <input
            type="number"
            min={0}
            value={sena}
            onChange={(e) => setSena(Number(e.target.value))}
            className="w-full px-3 py-2 rounded-lg border border-slate-300"
          />
        </div>

        <div>
          <label className="block text-xs text-slate-600 mb-1">Estado</label>
          <select
            value={estadoInicial}
            onChange={(e) => setEstadoInicial(Number(e.target.value))}
            className="w-full px-3 py-2 rounded-lg border border-slate-300"
          >
            <option value={2}>Confirmada</option>
            <option value={1}>Pendiente</option>
          </select>
        </div>

        <div className="md:col-span-2">
          <label className="block text-xs text-slate-600 mb-1">Método de seña</label>
          <select
            value={metodoSena}
            onChange={(e) => setMetodoSena(e.target.value)}
            className="w-full px-3 py-2 rounded-lg border border-slate-300"
          >
            <option value="Efectivo">Efectivo</option>
            <option value="Transferencia">Transferencia</option>
            <option value="MercadoPago">MercadoPago</option>
          </select>
        </div>

        <div className="md:col-span-4 flex justify-end">
          <button
            type="submit"
            disabled={crearReserva.isPending || clientes.length === 0 || horariosDisp.length === 0}
            className="px-5 py-2 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white font-medium cursor-pointer disabled:opacity-50"
          >
            {crearReserva.isPending ? 'Creando...' : 'Crear Reserva'}
          </button>
        </div>
      </form>

      {/* Listado */}
      <div className="bg-white rounded-xl border border-slate-200 p-5 space-y-4">
        <div className="flex flex-wrap justify-between gap-3 items-center">
          <h3 className="font-semibold text-slate-900">Listado de Reservas</h3>
          <div className="flex gap-2 text-sm">
            <select
              value={canchaFiltro}
              onChange={(e) => setCanchaFiltro(e.target.value)}
              className="px-3 py-1.5 rounded-lg border border-slate-300"
            >
              <option value="">Todas las canchas</option>
              {canchas.map((c) => (
                <option key={c.canchaid} value={c.canchaid}>
                  {c.canchadescripcion}
                </option>
              ))}
            </select>
            <select
              value={estadoFiltro}
              onChange={(e) => setEstadoFiltro(e.target.value)}
              className="px-3 py-1.5 rounded-lg border border-slate-300"
            >
              <option value="">Todos los estados</option>
              {estados.map((es) => (
                <option key={es.reservaestadoid} value={es.reservaestadoid}>
                  {es.reservaestadonombre}
                </option>
              ))}
            </select>
          </div>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-sm text-left">
            <thead className="text-xs uppercase text-slate-500 border-b border-slate-200">
              <tr>
                <th className="py-2 pr-4">#</th>
                <th className="py-2 pr-4">Cliente</th>
                <th className="py-2 pr-4">Cancha / Turno</th>
                <th className="py-2 pr-4">Pago / Seña</th>
                <th className="py-2 pr-4">Estado</th>
                <th className="py-2 text-right">Acciones</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {reservas.length === 0 ? (
                <tr>
                  <td colSpan={6} className="py-6 text-center text-slate-500">
                    No hay reservas registradas.
                  </td>
                </tr>
              ) : (
                reservas.map((r) => (
                  <tr key={r.reservaid}>
                    <td className="py-2.5 pr-4 text-slate-500">#{r.reservaid}</td>
                    <td className="py-2.5 pr-4">
                      <div className="font-medium text-slate-900">{r.clientenombre}</div>
                      <div className="text-xs text-slate-500">{r.clientetelefono || '-'}</div>
                    </td>
                    <td className="py-2.5 pr-4">
                      <div className="font-medium">{r.canchadescripcion}</div>
                      <div className="text-xs text-slate-500">{formatDateTime(r.horarioinicio)}</div>
                    </td>
                    <td className="py-2.5 pr-4">
                      <div>Total: {formatCurrency(r.reservatotal)}</div>
                      <div className="text-xs text-slate-600">
                        Seña: {formatCurrency(r.reservasena)}
                        {r.reservametodosena ? ` · ${r.reservametodosena}` : ''}
                      </div>
                      {r.reservapagonotas && (
                        <div className="text-xs text-slate-500">Ref: {r.reservapagonotas}</div>
                      )}
                      {r.reservapagocomprobanteurl && (
                        <button
                          type="button"
                          onClick={() => setComprobanteModal(r)}
                          className="mt-1 text-xs text-indigo-600 hover:underline font-medium cursor-pointer"
                        >
                          Ver comprobante
                        </button>
                      )}
                    </td>
                    <td className="py-2.5 pr-4">
                      <span
                        className={`px-2 py-0.5 rounded-full text-xs font-medium ${estadoBadgeClass(
                          r.reservaestado
                        )}`}
                      >
                        {r.reservaestadonombre}
                      </span>
                      {r.reservaestado === 1 && r.reservaexpiraen && (
                        <div className="text-[11px] text-amber-700 mt-1">
                          Vence: {formatDateTime(r.reservaexpiraen)}
                        </div>
                      )}
                      {r.reservamotivorechazo && (
                        <div className="text-[11px] text-red-600 mt-1">{r.reservamotivorechazo}</div>
                      )}
                    </td>
                    <td className="py-2.5 text-right space-x-2 whitespace-nowrap">
                      {(r.reservaestado === 5 || r.reservaestado === 1) && (
                        <>
                          <button
                            onClick={() => aprobarReserva.mutate(r.reservaid)}
                            className="text-xs text-emerald-600 font-medium hover:underline cursor-pointer"
                          >
                            Aprobar
                          </button>
                          <button
                            onClick={() => {
                              setRechazarModal(r);
                              setMotivoRechazo('');
                              setLiberarHorarioRechazo(true);
                            }}
                            className="text-xs text-orange-600 font-medium hover:underline cursor-pointer"
                          >
                            Rechazar
                          </button>
                        </>
                      )}
                      {r.reservaestado === 2 && (
                        <button
                          onClick={() => navigate(`/pos?reservaId=${r.reservaid}`)}
                          className="text-xs text-indigo-600 hover:underline cursor-pointer"
                        >
                          Cobrar en POS
                        </button>
                      )}
                      {(r.reservaestado === 1 || r.reservaestado === 2 || r.reservaestado === 5) && (
                        <button
                          onClick={() => cambiarEstado.mutate({ id: r.reservaid, estadoId: 3 })}
                          className="text-xs text-red-600 hover:underline cursor-pointer"
                        >
                          Cancelar
                        </button>
                      )}
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Modal Comprobante */}
      {comprobanteModal && (
        <div className="fixed inset-0 z-50 bg-black/60 flex items-center justify-center p-4">
          <div className="bg-white rounded-xl max-w-lg w-full p-5 space-y-4">
            <div className="flex justify-between items-center">
              <h4 className="font-semibold text-slate-900">
                Comprobante · Reserva #{comprobanteModal.reservaid}
              </h4>
              <button
                onClick={() => setComprobanteModal(null)}
                className="text-sm text-slate-500 hover:text-slate-800 cursor-pointer"
              >
                Cerrar
              </button>
            </div>
            <div className="text-xs text-slate-600 space-y-1">
              <div>
                <strong>Cliente:</strong> {comprobanteModal.clientenombre}
              </div>
              <div>
                <strong>Importe informado:</strong> {formatCurrency(comprobanteModal.reservasena)} (
                {comprobanteModal.reservametodosena || '-'})
              </div>
              {comprobanteModal.reservapagonotas && (
                <div>
                  <strong>Notas/Referencia:</strong> {comprobanteModal.reservapagonotas}
                </div>
              )}
            </div>
            <div className="bg-slate-100 rounded-lg p-2 flex justify-center max-h-[60vh] overflow-auto">
              <img
                src={`${API_BASE}${comprobanteModal.reservapagocomprobanteurl}`}
                alt={`Comprobante reserva ${comprobanteModal.reservaid}`}
                className="max-h-[55vh] object-contain rounded"
              />
            </div>
            {(comprobanteModal.reservaestado === 5 || comprobanteModal.reservaestado === 1) && (
              <div className="flex justify-end gap-2">
                <button
                  onClick={() => {
                    const target = comprobanteModal;
                    setComprobanteModal(null);
                    setRechazarModal(target);
                    setMotivoRechazo('');
                    setLiberarHorarioRechazo(true);
                  }}
                  className="px-4 py-2 rounded-lg border border-red-200 text-red-700 text-xs font-medium hover:bg-red-50 cursor-pointer"
                >
                  Rechazar
                </button>
                <button
                  onClick={() => {
                    aprobarReserva.mutate(comprobanteModal.reservaid);
                    setComprobanteModal(null);
                  }}
                  className="px-4 py-2 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-medium cursor-pointer"
                >
                  Aprobar Reserva
                </button>
              </div>
            )}
          </div>
        </div>
      )}

      {/* Modal Rechazo */}
      {rechazarModal && (
        <div className="fixed inset-0 z-50 bg-black/60 flex items-center justify-center p-4">
          <div className="bg-white rounded-xl max-w-md w-full p-5 space-y-4">
            <h4 className="font-semibold text-slate-900">
              Rechazar pago · Reserva #{rechazarModal.reservaid}
            </h4>
            <div>
              <label className="block text-xs text-slate-600 mb-1">Motivo del rechazo (opcional)</label>
              <input
                type="text"
                value={motivoRechazo}
                onChange={(e) => setMotivoRechazo(e.target.value)}
                placeholder="Ej: Comprobante ilegible o importe incorrecto"
                className="w-full px-3 py-2 rounded-lg border border-slate-300 text-sm"
              />
            </div>
            <label className="flex items-center gap-2 text-sm text-slate-700">
              <input
                type="checkbox"
                checked={liberarHorarioRechazo}
                onChange={(e) => setLiberarHorarioRechazo(e.target.checked)}
              />
              Cancelar reserva y liberar la cancha inmediatamente
            </label>
            <div className="flex justify-end gap-2">
              <button
                onClick={() => setRechazarModal(null)}
                className="px-4 py-2 rounded-lg border border-slate-300 text-slate-700 text-xs font-medium cursor-pointer"
              >
                Volver
              </button>
              <button
                disabled={rechazarReserva.isPending}
                onClick={() =>
                  rechazarReserva.mutate({
                    id: rechazarModal.reservaid,
                    motivo: motivoRechazo,
                    liberarHorario: liberarHorarioRechazo,
                  })
                }
                className="px-4 py-2 rounded-lg bg-red-600 hover:bg-red-700 text-white text-xs font-medium cursor-pointer disabled:opacity-50"
              >
                Confirmar rechazo
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
