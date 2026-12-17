import { useQuery } from '@tanstack/react-query';
import { AlertTriangle, CalendarCheck, DollarSign, Wallet } from 'lucide-react';
import { Link } from 'react-router-dom';
import { api } from '../lib/api';
import { formatCurrency, formatDateTime } from '../lib/format';
import { Articulo, Caja } from '../types';

interface DashboardData {
  cajaActual: Caja | null;
  reservasHoy: { total: number; pendientes: number; confirmadas: number; completadas: number };
  ventasHoy: { cantidad: number; total: number };
  articulosStockBajo: Articulo[];
  proximasReservas: Array<{
    reservaid: number;
    horarioinicio: string;
    horariofin: string;
    canchadescripcion: string;
    clientenombre: string;
    reservaestadonombre: string;
    reservaestado: number;
    reservasena: number;
    reservatotal: number;
  }>;
}

export function DashboardPage() {
  const { data, isLoading } = useQuery<DashboardData>({
    queryKey: ['dashboard'],
    queryFn: async () => (await api.get('/api/admin/dashboard')).data,
  });

  if (isLoading || !data) {
    return <div className="text-sm text-slate-500">Cargando resumen...</div>;
  }

  return (
    <div className="space-y-6">
      <div>
        <h2 className="text-xl font-bold text-slate-900">Resumen del Día</h2>
        <p className="text-sm text-slate-500">Estado general de reservas, caja y stock</p>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="bg-white rounded-xl border border-slate-200 p-5">
          <div className="flex items-center justify-between text-slate-500 text-sm">
            <span>Reservas Hoy</span>
            <CalendarCheck className="w-4 h-4 text-emerald-600" />
          </div>
          <div className="text-2xl font-bold text-slate-900 mt-2">{data.reservasHoy.total}</div>
          <div className="text-xs text-slate-500 mt-1">
            {data.reservasHoy.confirmadas} confirmadas · {data.reservasHoy.pendientes} pendientes
          </div>
        </div>

        <div className="bg-white rounded-xl border border-slate-200 p-5">
          <div className="flex items-center justify-between text-slate-500 text-sm">
            <span>Ventas Hoy</span>
            <DollarSign className="w-4 h-4 text-emerald-600" />
          </div>
          <div className="text-2xl font-bold text-slate-900 mt-2">
            {formatCurrency(data.ventasHoy.total)}
          </div>
          <div className="text-xs text-slate-500 mt-1">{data.ventasHoy.cantidad} operaciones</div>
        </div>

        <div className="bg-white rounded-xl border border-slate-200 p-5">
          <div className="flex items-center justify-between text-slate-500 text-sm">
            <span>Caja Actual</span>
            <Wallet className="w-4 h-4 text-emerald-600" />
          </div>
          <div className="text-2xl font-bold text-slate-900 mt-2">
            {data.cajaActual ? `#${data.cajaActual.cajaid}` : 'Cerrada'}
          </div>
          <div className="text-xs text-slate-500 mt-1">
            {data.cajaActual
              ? `Inicial ${formatCurrency(data.cajaActual.cajasaldoinicial)}`
              : 'Abrí una caja para operar en POS'}
          </div>
        </div>

        <div className="bg-white rounded-xl border border-slate-200 p-5">
          <div className="flex items-center justify-between text-slate-500 text-sm">
            <span>Alertas de Stock</span>
            <AlertTriangle className="w-4 h-4 text-amber-500" />
          </div>
          <div className="text-2xl font-bold text-slate-900 mt-2">
            {data.articulosStockBajo.length}
          </div>
          <div className="text-xs text-slate-500 mt-1">Artículos en mínimo o sin stock</div>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <div className="bg-white rounded-xl border border-slate-200 p-5">
          <div className="flex items-center justify-between mb-4">
            <h3 className="font-semibold text-slate-900">Próximas Reservas</h3>
            <Link to="/reservas" className="text-xs font-medium text-emerald-600 hover:underline">
              Ver todas
            </Link>
          </div>
          {data.proximasReservas.length === 0 ? (
            <p className="text-sm text-slate-500">No hay reservas próximas pendientes o confirmadas.</p>
          ) : (
            <div className="divide-y divide-slate-100">
              {data.proximasReservas.map((r) => (
                <div key={r.reservaid} className="py-3 flex items-center justify-between text-sm">
                  <div>
                    <div className="font-medium text-slate-900">
                      {r.canchadescripcion} — {r.clientenombre}
                    </div>
                    <div className="text-xs text-slate-500">{formatDateTime(r.horarioinicio)}</div>
                  </div>
                  <div className="text-right">
                    <span className="inline-block px-2 py-0.5 rounded-full text-xs font-medium bg-slate-100 text-slate-700">
                      {r.reservaestadonombre}
                    </span>
                    <div className="text-xs text-slate-500 mt-0.5">
                      {formatCurrency(r.reservatotal)}
                    </div>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>

        <div className="bg-white rounded-xl border border-slate-200 p-5">
          <div className="flex items-center justify-between mb-4">
            <h3 className="font-semibold text-slate-900">Stock Bajo / Mínimo</h3>
            <Link to="/articulos" className="text-xs font-medium text-emerald-600 hover:underline">
              Gestionar stock
            </Link>
          </div>
          {data.articulosStockBajo.length === 0 ? (
            <p className="text-sm text-slate-500">Todos los artículos tienen stock suficiente.</p>
          ) : (
            <div className="divide-y divide-slate-100">
              {data.articulosStockBajo.map((a) => (
                <div key={a.articuloid} className="py-2.5 flex items-center justify-between text-sm">
                  <span className="font-medium text-slate-800">{a.articulonombre}</span>
                  <span className="text-xs font-semibold px-2 py-0.5 rounded bg-amber-50 text-amber-700">
                    Stock: {a.articulocantidad} (Mín: {a.articulocantidadminima})
                  </span>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
