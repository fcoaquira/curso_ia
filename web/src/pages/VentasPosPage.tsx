import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Trash2 } from 'lucide-react';
import { useEffect, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { api, extractApiError } from '../lib/api';
import { formatCurrency, formatDateTime } from '../lib/format';
import { Articulo, Caja, Reserva } from '../types';

interface CartItem {
  articulo: Articulo;
  cantidad: number;
}

export function VentasPosPage() {
  const qc = useQueryClient();
  const [searchParams] = useSearchParams();
  const [search, setSearch] = useState('');
  const [cart, setCart] = useState<CartItem[]>([]);
  const [reservaId, setReservaId] = useState<number | ''>('');
  const [metodoPago, setMetodoPago] = useState('Efectivo');
  const [msg, setMsg] = useState('');
  const [err, setErr] = useState('');

  useEffect(() => {
    const paramId = Number(searchParams.get('reservaId'));
    if (paramId > 0) setReservaId(paramId);
  }, [searchParams]);

  const { data: cajaActual } = useQuery<Caja | null>({
    queryKey: ['caja-actual'],
    queryFn: async () => (await api.get('/api/admin/cajas/actual')).data.caja,
  });

  const { data: articulos = [] } = useQuery<Articulo[]>({
    queryKey: ['articulos', search],
    queryFn: async () =>
      (await api.get('/api/admin/articulos', { params: search ? { search } : {} })).data.articulos,
  });

  const { data: reservasCobrables = [] } = useQuery<Reserva[]>({
    queryKey: ['reservas-cobrables'],
    queryFn: async () => {
      const all: Reserva[] = (await api.get('/api/admin/reservas')).data.reservas;
      return all.filter((r) => r.reservaestado === 1 || r.reservaestado === 2);
    },
  });

  const selectedReserva = reservasCobrables.find((r) => r.reservaid === reservaId);
  const saldoReserva = selectedReserva
    ? Math.max(0, Number(selectedReserva.reservatotal) - Number(selectedReserva.reservasena))
    : 0;

  const subtotalArticulos = cart.reduce(
    (sum, item) => sum + Number(item.articulo.articuloprecio) * item.cantidad,
    0
  );
  const totalVenta = subtotalArticulos + saldoReserva;

  function addToCart(art: Articulo) {
    setCart((prev) => {
      const idx = prev.findIndex((i) => i.articulo.articuloid === art.articuloid);
      if (idx >= 0) {
        const next = [...prev];
        next[idx] = { ...next[idx], cantidad: next[idx].cantidad + 1 };
        return next;
      }
      return [...prev, { articulo: art, cantidad: 1 }];
    });
  }

  const registrarVenta = useMutation({
    mutationFn: async () =>
      api.post('/api/admin/ventas', {
        metodoPago,
        reservaId: reservaId || null,
        montoReserva: reservaId ? saldoReserva : undefined,
        items: cart.map((i) => ({
          articuloId: i.articulo.articuloid,
          cantidad: i.cantidad,
        })),
      }),
    onSuccess: (res) => {
      setErr('');
      setMsg(`Venta #${res.data.venta.ventaid} registrada por ${formatCurrency(res.data.venta.ventatotal)}.`);
      setCart([]);
      setReservaId('');
      qc.invalidateQueries({ queryKey: ['caja-actual'] });
      qc.invalidateQueries({ queryKey: ['articulos'] });
      qc.invalidateQueries({ queryKey: ['reservas'] });
      qc.invalidateQueries({ queryKey: ['reservas-cobrables'] });
    },
    onError: (e) => {
      setMsg('');
      setErr(extractApiError(e));
    },
  });

  return (
    <div className="space-y-6">
      <div>
        <h2 className="text-xl font-bold text-slate-900">Punto de Venta (POS)</h2>
        <p className="text-sm text-slate-500">Cobro de cantina, alquiler de equipo y saldo de reservas</p>
      </div>

      {!cajaActual && (
        <div className="p-4 rounded-xl bg-amber-50 border border-amber-200 text-sm text-amber-800">
          No hay una caja abierta en este momento. Abrí una caja desde el módulo <strong>Cajas</strong> para poder registrar ventas.
        </div>
      )}

      {err && <div className="p-3 rounded-lg bg-red-50 border border-red-200 text-sm text-red-700">{err}</div>}
      {msg && <div className="p-3 rounded-lg bg-emerald-50 border border-emerald-200 text-sm text-emerald-700">{msg}</div>}

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        <div className="lg:col-span-2 bg-white rounded-xl border border-slate-200 p-5 space-y-4">
          <div className="flex gap-3">
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Buscar artículo por nombre o código de barras..."
              className="flex-1 px-3 py-2 rounded-lg border border-slate-300 text-sm"
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-3">
            {articulos.map((a) => (
              <button
                key={a.articuloid}
                type="button"
                disabled={a.articulocantidad <= 0}
                onClick={() => addToCart(a)}
                className="text-left p-3 rounded-xl border border-slate-200 hover:border-emerald-500 hover:bg-emerald-50/40 disabled:opacity-40 transition-colors cursor-pointer"
              >
                <div className="font-medium text-sm text-slate-900 truncate">{a.articulonombre}</div>
                <div className="text-xs text-slate-500 mt-0.5">{a.categorianombre || 'Sin categoría'}</div>
                <div className="flex items-center justify-between mt-2">
                  <span className="font-bold text-emerald-700 text-sm">
                    {formatCurrency(a.articuloprecio)}
                  </span>
                  <span className="text-xs text-slate-500">Stock: {a.articulocantidad}</span>
                </div>
              </button>
            ))}
          </div>
        </div>

        <div className="bg-white rounded-xl border border-slate-200 p-5 space-y-4 flex flex-col">
          <h3 className="font-semibold text-slate-900">Ticket de Venta</h3>

          <div>
            <label className="block text-xs text-slate-600 mb-1">Reserva asociada (opcional)</label>
            <select
              value={reservaId}
              onChange={(e) => setReservaId(e.target.value ? Number(e.target.value) : '')}
              className="w-full px-3 py-2 rounded-lg border border-slate-300 text-sm"
            >
              <option value="">Venta mostrador (sin reserva)</option>
              {reservasCobrables.map((r) => (
                <option key={r.reservaid} value={r.reservaid}>
                  #{r.reservaid} {r.clientenombre} · {formatDateTime(r.horarioinicio)}
                </option>
              ))}
            </select>
            {selectedReserva && (
              <div className="mt-2 p-2.5 rounded-lg bg-slate-50 text-xs text-slate-700 flex justify-between">
                <span>Saldo turno (Total - Seña)</span>
                <span className="font-semibold">{formatCurrency(saldoReserva)}</span>
              </div>
            )}
          </div>

          <div className="flex-1 divide-y divide-slate-100 max-h-64 overflow-y-auto">
            {cart.length === 0 ? (
              <p className="text-xs text-slate-400 py-4 text-center">Sin artículos agregados.</p>
            ) : (
              cart.map((item) => (
                <div key={item.articulo.articuloid} className="py-2 flex items-center justify-between text-sm gap-2">
                  <div className="min-w-0 flex-1">
                    <div className="font-medium truncate">{item.articulo.articulonombre}</div>
                    <div className="text-xs text-slate-500">
                      {formatCurrency(item.articulo.articuloprecio)} c/u
                    </div>
                  </div>
                  <input
                    type="number"
                    min={1}
                    max={item.articulo.articulocantidad}
                    value={item.cantidad}
                    onChange={(e) => {
                      const cant = Math.max(1, Number(e.target.value));
                      setCart((prev) =>
                        prev.map((c) =>
                          c.articulo.articuloid === item.articulo.articuloid
                            ? { ...c, cantidad: cant }
                            : c
                        )
                      );
                    }}
                    className="w-16 px-2 py-1 rounded border border-slate-300 text-xs text-center"
                  />
                  <button
                    type="button"
                    onClick={() =>
                      setCart((prev) =>
                        prev.filter((c) => c.articulo.articuloid !== item.articulo.articuloid)
                      )
                    }
                    className="text-slate-400 hover:text-red-600 cursor-pointer"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>
              ))
            )}
          </div>

          <div>
            <label className="block text-xs text-slate-600 mb-1">Método de pago</label>
            <select
              value={metodoPago}
              onChange={(e) => setMetodoPago(e.target.value)}
              className="w-full px-3 py-2 rounded-lg border border-slate-300 text-sm"
            >
              <option value="Efectivo">Efectivo</option>
              <option value="Transferencia">Transferencia</option>
              <option value="Tarjeta">Tarjeta</option>
              <option value="MercadoPago">MercadoPago</option>
            </select>
          </div>

          <div className="pt-3 border-t border-slate-200 flex items-center justify-between">
            <span className="font-semibold text-slate-900">Total</span>
            <span className="text-xl font-bold text-emerald-700">{formatCurrency(totalVenta)}</span>
          </div>

          <button
            type="button"
            disabled={!cajaActual || (cart.length === 0 && !reservaId) || registrarVenta.isPending}
            onClick={() => registrarVenta.mutate()}
            className="w-full py-2.5 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white font-medium text-sm disabled:opacity-50 cursor-pointer"
          >
            {registrarVenta.isPending ? 'Registrando...' : 'Cobrar y Registrar Venta'}
          </button>
        </div>
      </div>
    </div>
  );
}
