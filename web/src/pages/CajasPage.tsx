import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { FormEvent, useState } from 'react';
import { api, extractApiError } from '../lib/api';
import { formatCurrency, formatDateTime } from '../lib/format';
import { Caja, Venta } from '../types';

export function CajasPage() {
  const qc = useQueryClient();
  const [saldoInicial, setSaldoInicial] = useState(0);
  const [notas, setNotas] = useState('');
  const [notasCierre, setNotasCierre] = useState('');
  const [err, setErr] = useState('');

  const { data: cajaActual } = useQuery<Caja | null>({
    queryKey: ['caja-actual'],
    queryFn: async () => (await api.get('/api/admin/cajas/actual')).data.caja,
  });

  const { data: cajas = [] } = useQuery<Caja[]>({
    queryKey: ['cajas'],
    queryFn: async () => (await api.get('/api/admin/cajas')).data.cajas,
  });

  const { data: ventas = [] } = useQuery<Venta[]>({
    queryKey: ['ventas', cajaActual?.cajaid],
    queryFn: async () =>
      (
        await api.get('/api/admin/ventas', {
          params: cajaActual ? { cajaId: cajaActual.cajaid } : {},
        })
      ).data.ventas,
  });

  const abrirCaja = useMutation({
    mutationFn: async () => api.post('/api/admin/cajas/abrir', { saldoInicial, notas }),
    onSuccess: () => {
      setErr('');
      setNotas('');
      qc.invalidateQueries({ queryKey: ['caja-actual'] });
      qc.invalidateQueries({ queryKey: ['cajas'] });
    },
    onError: (e) => setErr(extractApiError(e)),
  });

  const cerrarCaja = useMutation({
    mutationFn: async (id: number) =>
      api.post(`/api/admin/cajas/${id}/cerrar`, { notas: notasCierre || undefined }),
    onSuccess: () => {
      setErr('');
      setNotasCierre('');
      qc.invalidateQueries({ queryKey: ['caja-actual'] });
      qc.invalidateQueries({ queryKey: ['cajas'] });
    },
    onError: (e) => setErr(extractApiError(e)),
  });

  function onAbrir(e: FormEvent) {
    e.preventDefault();
    abrirCaja.mutate();
  }

  return (
    <div className="space-y-6">
      <div>
        <h2 className="text-xl font-bold text-slate-900">Cajas</h2>
        <p className="text-sm text-slate-500">Apertura, control de ventas y arqueo de cierre</p>
      </div>

      {err && <div className="p-3 rounded-lg bg-red-50 border border-red-200 text-sm text-red-700">{err}</div>}

      <div className="bg-white rounded-xl border border-slate-200 p-5">
        {cajaActual ? (
          <div className="flex flex-wrap items-center justify-between gap-4">
            <div className="space-y-1">
              <div className="text-sm font-semibold text-emerald-700">
                Caja #{cajaActual.cajaid} Abierta
              </div>
              <div className="text-xs text-slate-500">
                Apertura: {formatDateTime(cajaActual.cajaapertura)}
              </div>
              <div className="flex gap-6 pt-1 text-sm">
                <span>
                  Saldo inicial: <strong>{formatCurrency(cajaActual.cajasaldoinicial)}</strong>
                </span>
                <span>
                  Ventas acumuladas: <strong>{formatCurrency(cajaActual.cajatotalventas)}</strong>
                </span>
                <span>
                  Total teórico:{' '}
                  <strong>
                    {formatCurrency(
                      Number(cajaActual.cajasaldoinicial) + Number(cajaActual.cajatotalventas)
                    )}
                  </strong>
                </span>
              </div>
            </div>

            <div className="flex gap-2 items-center">
              <input
                type="text"
                value={notasCierre}
                onChange={(e) => setNotasCierre(e.target.value)}
                placeholder="Notas de cierre (opcional)"
                className="px-3 py-2 rounded-lg border border-slate-300 text-sm"
              />
              <button
                onClick={() => cerrarCaja.mutate(cajaActual.cajaid)}
                disabled={cerrarCaja.isPending}
                className="px-4 py-2 rounded-lg bg-rose-600 hover:bg-rose-700 text-white text-sm font-medium cursor-pointer"
              >
                Cerrar Caja
              </button>
            </div>
          </div>
        ) : (
          <form onSubmit={onAbrir} className="flex flex-wrap gap-3 items-end text-sm">
            <div>
              <label className="block text-xs text-slate-600 mb-1">Saldo inicial ($)</label>
              <input
                type="number"
                min={0}
                value={saldoInicial}
                onChange={(e) => setSaldoInicial(Number(e.target.value))}
                className="px-3 py-2 rounded-lg border border-slate-300"
              />
            </div>
            <div className="flex-1 min-w-48">
              <label className="block text-xs text-slate-600 mb-1">Notas de apertura</label>
              <input
                type="text"
                value={notas}
                onChange={(e) => setNotas(e.target.value)}
                placeholder="Turno mañana / cambio inicial..."
                className="w-full px-3 py-2 rounded-lg border border-slate-300"
              />
            </div>
            <button
              type="submit"
              disabled={abrirCaja.isPending}
              className="px-5 py-2 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white font-medium cursor-pointer"
            >
              Abrir Caja
            </button>
          </form>
        )}
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <div className="bg-white rounded-xl border border-slate-200 p-5">
          <h3 className="font-semibold text-slate-900 mb-3">Historial de Cajas</h3>
          <div className="overflow-x-auto">
            <table className="w-full text-sm text-left">
              <thead className="text-xs uppercase text-slate-500 border-b border-slate-200">
                <tr>
                  <th className="py-2 pr-3">#</th>
                  <th className="py-2 pr-3">Apertura</th>
                  <th className="py-2 pr-3">Cierre</th>
                  <th className="py-2 pr-3">Inicial</th>
                  <th className="py-2">Ventas</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {cajas.map((c) => (
                  <tr key={c.cajaid}>
                    <td className="py-2 pr-3 font-medium">#{c.cajaid}</td>
                    <td className="py-2 pr-3 text-xs">{formatDateTime(c.cajaapertura)}</td>
                    <td className="py-2 pr-3 text-xs">
                      {c.cajacierre ? formatDateTime(c.cajacierre) : 'Abierta'}
                    </td>
                    <td className="py-2 pr-3">{formatCurrency(c.cajasaldoinicial)}</td>
                    <td className="py-2 font-medium">{formatCurrency(c.cajatotalventas)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>

        <div className="bg-white rounded-xl border border-slate-200 p-5">
          <h3 className="font-semibold text-slate-900 mb-3">
            {cajaActual ? `Ventas de Caja #${cajaActual.cajaid}` : 'Últimas Ventas'}
          </h3>
          <div className="overflow-x-auto">
            <table className="w-full text-sm text-left">
              <thead className="text-xs uppercase text-slate-500 border-b border-slate-200">
                <tr>
                  <th className="py-2 pr-3">#</th>
                  <th className="py-2 pr-3">Fecha</th>
                  <th className="py-2 pr-3">Método</th>
                  <th className="py-2">Total</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {ventas.map((v) => (
                  <tr key={v.ventaid}>
                    <td className="py-2 pr-3 font-medium">#{v.ventaid}</td>
                    <td className="py-2 pr-3 text-xs">{formatDateTime(v.ventafecha)}</td>
                    <td className="py-2 pr-3">{v.ventametodopago}</td>
                    <td className="py-2 font-semibold">{formatCurrency(v.ventatotal)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      </div>
    </div>
  );
}
