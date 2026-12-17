import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { FormEvent, useState } from 'react';
import { api, extractApiError } from '../lib/api';
import { formatCurrency, formatDateTime, todayISO } from '../lib/format';
import { Cancha, Horario } from '../types';

export function CanchasHorariosPage() {
  const qc = useQueryClient();
  const [canchaDesc, setCanchaDesc] = useState('');
  const [editCancha, setEditCancha] = useState<Cancha | null>(null);
  const [msg, setMsg] = useState('');
  const [err, setErr] = useState('');

  // Generador de horarios
  const [genCanchaId, setGenCanchaId] = useState<number>(0);
  const [fechaDesde, setFechaDesde] = useState(todayISO());
  const [fechaHasta, setFechaHasta] = useState(todayISO());
  const [horaInicio, setHoraInicio] = useState('09:00');
  const [horaFin, setHoraFin] = useState('23:00');
  const [duracionMinutos, setDuracionMinutos] = useState(60);
  const [precio, setPrecio] = useState(25000);

  // Filtro de grilla
  const [filterCanchaId, setFilterCanchaId] = useState<string>('');
  const [filterFecha, setFilterFecha] = useState<string>(todayISO());

  const { data: canchas = [] } = useQuery<Cancha[]>({
    queryKey: ['canchas'],
    queryFn: async () => (await api.get('/api/admin/canchas')).data.canchas,
  });

  const { data: horarios = [] } = useQuery<Horario[]>({
    queryKey: ['horarios', filterCanchaId, filterFecha],
    queryFn: async () => {
      const params: Record<string, string> = {};
      if (filterCanchaId) params.canchaId = filterCanchaId;
      if (filterFecha) {
        params.fechaDesde = `${filterFecha} 00:00:00`;
        params.fechaHasta = `${filterFecha} 23:59:59`;
      }
      return (await api.get('/api/admin/horarios', { params })).data.horarios;
    },
  });

  const saveCancha = useMutation({
    mutationFn: async () => {
      if (editCancha) {
        return api.put(`/api/admin/canchas/${editCancha.canchaid}`, {
          descripcion: canchaDesc,
          activo: editCancha.canchaestaactivo,
        });
      }
      return api.post('/api/admin/canchas', { descripcion: canchaDesc, activo: true });
    },
    onSuccess: () => {
      setCanchaDesc('');
      setEditCancha(null);
      setErr('');
      qc.invalidateQueries({ queryKey: ['canchas'] });
    },
    onError: (e) => setErr(extractApiError(e)),
  });

  const toggleCancha = useMutation({
    mutationFn: async (c: Cancha) =>
      api.put(`/api/admin/canchas/${c.canchaid}`, {
        descripcion: c.canchadescripcion,
        activo: !c.canchaestaactivo,
      }),
    onSuccess: () => qc.invalidateQueries({ queryKey: ['canchas'] }),
  });

  const generarHorarios = useMutation({
    mutationFn: async () => {
      const targetCancha = genCanchaId || canchas[0]?.canchaid;
      return api.post('/api/admin/horarios/generar', {
        canchaId: targetCancha,
        fechaDesde,
        fechaHasta,
        horaInicio,
        horaFin,
        duracionMinutos,
        precio,
      });
    },
    onSuccess: (res) => {
      setErr('');
      setMsg(`Se generaron ${res.data.creados} turnos nuevos.`);
      qc.invalidateQueries({ queryKey: ['horarios'] });
    },
    onError: (e) => {
      setMsg('');
      setErr(extractApiError(e));
    },
  });

  const deleteHorario = useMutation({
    mutationFn: async (id: number) => api.delete(`/api/admin/horarios/${id}`),
    onSuccess: () => qc.invalidateQueries({ queryKey: ['horarios'] }),
    onError: (e) => setErr(extractApiError(e, 'No se puede eliminar un horario con reservas')),
  });

  function onCanchaSubmit(e: FormEvent) {
    e.preventDefault();
    saveCancha.mutate();
  }

  return (
    <div className="space-y-6">
      <div>
        <h2 className="text-xl font-bold text-slate-900">Canchas y Horarios</h2>
        <p className="text-sm text-slate-500">Administrá las canchas y generá grillas de turnos</p>
      </div>

      {err && <div className="p-3 rounded-lg bg-red-50 border border-red-200 text-sm text-red-700">{err}</div>}
      {msg && <div className="p-3 rounded-lg bg-emerald-50 border border-emerald-200 text-sm text-emerald-700">{msg}</div>}

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <div className="bg-white rounded-xl border border-slate-200 p-5 space-y-4">
          <h3 className="font-semibold text-slate-900">Canchas</h3>
          <form onSubmit={onCanchaSubmit} className="flex gap-2">
            <input
              type="text"
              required
              value={canchaDesc}
              onChange={(e) => setCanchaDesc(e.target.value)}
              placeholder="Ej: Cancha 3 - Fútbol 7"
              className="flex-1 px-3 py-2 rounded-lg border border-slate-300 text-sm"
            />
            <button
              type="submit"
              className="px-4 py-2 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-sm font-medium cursor-pointer"
            >
              {editCancha ? 'Guardar' : 'Agregar'}
            </button>
            {editCancha && (
              <button
                type="button"
                onClick={() => {
                  setEditCancha(null);
                  setCanchaDesc('');
                }}
                className="px-3 py-2 rounded-lg border border-slate-300 text-sm cursor-pointer"
              >
                Cancelar
              </button>
            )}
          </form>

          <div className="divide-y divide-slate-100">
            {canchas.map((c) => (
              <div key={c.canchaid} className="py-2.5 flex items-center justify-between text-sm">
                <div className="flex items-center gap-2">
                  <span className="font-medium text-slate-800">{c.canchadescripcion}</span>
                  <span
                    className={`px-2 py-0.5 rounded-full text-xs ${
                      c.canchaestaactivo
                        ? 'bg-emerald-50 text-emerald-700'
                        : 'bg-slate-100 text-slate-500'
                    }`}
                  >
                    {c.canchaestaactivo ? 'Activa' : 'Inactiva'}
                  </span>
                </div>
                <div className="flex gap-2">
                  <button
                    onClick={() => {
                      setEditCancha(c);
                      setCanchaDesc(c.canchadescripcion);
                    }}
                    className="text-xs text-slate-600 hover:text-slate-900 cursor-pointer"
                  >
                    Editar
                  </button>
                  <button
                    onClick={() => toggleCancha.mutate(c)}
                    className="text-xs text-emerald-600 hover:underline cursor-pointer"
                  >
                    {c.canchaestaactivo ? 'Desactivar' : 'Activar'}
                  </button>
                </div>
              </div>
            ))}
          </div>
        </div>

        <div className="bg-white rounded-xl border border-slate-200 p-5 space-y-4">
          <h3 className="font-semibold text-slate-900">Generar Grilla de Horarios</h3>
          <div className="grid grid-cols-2 gap-3 text-sm">
            <div className="col-span-2">
              <label className="block text-xs text-slate-600 mb-1">Cancha</label>
              <select
                value={genCanchaId || canchas[0]?.canchaid || ''}
                onChange={(e) => setGenCanchaId(Number(e.target.value))}
                className="w-full px-3 py-2 rounded-lg border border-slate-300"
              >
                {canchas.map((c) => (
                  <option key={c.canchaid} value={c.canchaid}>
                    {c.canchadescripcion}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-xs text-slate-600 mb-1">Desde fecha</label>
              <input
                type="date"
                value={fechaDesde}
                onChange={(e) => setFechaDesde(e.target.value)}
                className="w-full px-3 py-2 rounded-lg border border-slate-300"
              />
            </div>
            <div>
              <label className="block text-xs text-slate-600 mb-1">Hasta fecha</label>
              <input
                type="date"
                value={fechaHasta}
                onChange={(e) => setFechaHasta(e.target.value)}
                className="w-full px-3 py-2 rounded-lg border border-slate-300"
              />
            </div>
            <div>
              <label className="block text-xs text-slate-600 mb-1">Hora inicio</label>
              <input
                type="time"
                value={horaInicio}
                onChange={(e) => setHoraInicio(e.target.value)}
                className="w-full px-3 py-2 rounded-lg border border-slate-300"
              />
            </div>
            <div>
              <label className="block text-xs text-slate-600 mb-1">Hora fin</label>
              <input
                type="time"
                value={horaFin}
                onChange={(e) => setHoraFin(e.target.value)}
                className="w-full px-3 py-2 rounded-lg border border-slate-300"
              />
            </div>
            <div>
              <label className="block text-xs text-slate-600 mb-1">Duración (min)</label>
              <input
                type="number"
                min={15}
                step={15}
                value={duracionMinutos}
                onChange={(e) => setDuracionMinutos(Number(e.target.value))}
                className="w-full px-3 py-2 rounded-lg border border-slate-300"
              />
            </div>
            <div>
              <label className="block text-xs text-slate-600 mb-1">Precio turno ($)</label>
              <input
                type="number"
                min={0}
                value={precio}
                onChange={(e) => setPrecio(Number(e.target.value))}
                className="w-full px-3 py-2 rounded-lg border border-slate-300"
              />
            </div>
          </div>
          <button
            type="button"
            onClick={() => generarHorarios.mutate()}
            disabled={generarHorarios.isPending || canchas.length === 0}
            className="w-full py-2.5 rounded-lg bg-slate-900 hover:bg-slate-800 text-white text-sm font-medium cursor-pointer disabled:opacity-50"
          >
            {generarHorarios.isPending ? 'Generando...' : 'Generar Horarios'}
          </button>
        </div>
      </div>

      <div className="bg-white rounded-xl border border-slate-200 p-5 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <h3 className="font-semibold text-slate-900">Turnos Cargados</h3>
          <div className="flex gap-2 text-sm">
            <select
              value={filterCanchaId}
              onChange={(e) => setFilterCanchaId(e.target.value)}
              className="px-3 py-1.5 rounded-lg border border-slate-300"
            >
              <option value="">Todas las canchas</option>
              {canchas.map((c) => (
                <option key={c.canchaid} value={c.canchaid}>
                  {c.canchadescripcion}
                </option>
              ))}
            </select>
            <input
              type="date"
              value={filterFecha}
              onChange={(e) => setFilterFecha(e.target.value)}
              className="px-3 py-1.5 rounded-lg border border-slate-300"
            />
          </div>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-sm text-left">
            <thead className="text-xs uppercase text-slate-500 border-b border-slate-200">
              <tr>
                <th className="py-2 pr-4">Cancha</th>
                <th className="py-2 pr-4">Inicio</th>
                <th className="py-2 pr-4">Fin</th>
                <th className="py-2 pr-4">Precio</th>
                <th className="py-2 pr-4">Estado</th>
                <th className="py-2 text-right">Acciones</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {horarios.length === 0 ? (
                <tr>
                  <td colSpan={6} className="py-6 text-center text-slate-500">
                    No hay turnos para el filtro seleccionado.
                  </td>
                </tr>
              ) : (
                horarios.map((h) => (
                  <tr key={h.horarioid}>
                    <td className="py-2.5 pr-4 font-medium">{h.canchadescripcion}</td>
                    <td className="py-2.5 pr-4">{formatDateTime(h.horarioinicio)}</td>
                    <td className="py-2.5 pr-4">{formatDateTime(h.horariofin)}</td>
                    <td className="py-2.5 pr-4">{formatCurrency(h.horarioprecio)}</td>
                    <td className="py-2.5 pr-4">
                      <span
                        className={`px-2 py-0.5 rounded-full text-xs font-medium ${
                          h.horarioestadisponible
                            ? 'bg-emerald-50 text-emerald-700'
                            : 'bg-rose-50 text-rose-700'
                        }`}
                      >
                        {h.horarioestadisponible ? 'Disponible' : 'Reservado'}
                      </span>
                    </td>
                    <td className="py-2.5 text-right">
                      {h.horarioestadisponible && (
                        <button
                          onClick={() => deleteHorario.mutate(h.horarioid)}
                          className="text-xs text-red-600 hover:underline cursor-pointer"
                        >
                          Eliminar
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
    </div>
  );
}
