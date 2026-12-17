import { useQuery } from '@tanstack/react-query';
import {
  CalendarCheck,
  CalendarClock,
  LayoutDashboard,
  LogOut,
  Package,
  ShoppingCart,
  ShieldCheck,
  Users,
  Wallet,
} from 'lucide-react';
import { NavLink, Outlet } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import { api } from '../lib/api';
import { formatCurrency } from '../lib/format';
import { Caja } from '../types';

export function Layout() {
  const { usuario, logout } = useAuth();

  const { data: cajaActual } = useQuery<Caja | null>({
    queryKey: ['caja-actual'],
    queryFn: async () => (await api.get('/api/admin/cajas/actual')).data.caja,
    refetchInterval: 30000,
  });

  const navItems = [
    { to: '/', label: 'Dashboard', icon: LayoutDashboard, end: true },
    { to: '/reservas', label: 'Reservas', icon: CalendarCheck },
    { to: '/canchas', label: 'Canchas y Horarios', icon: CalendarClock },
    { to: '/pos', label: 'Punto de Venta', icon: ShoppingCart },
    { to: '/cajas', label: 'Cajas', icon: Wallet },
    { to: '/articulos', label: 'Artículos y Stock', icon: Package },
    { to: '/clientes', label: 'Clientes', icon: Users },
  ];

  if (usuario?.rol === 'admin') {
    navItems.push({ to: '/usuarios', label: 'Usuarios Admin', icon: ShieldCheck });
  }

  return (
    <div className="min-h-screen flex bg-slate-50">
      <aside className="w-64 bg-slate-900 text-slate-100 flex flex-col shrink-0">
        <div className="px-5 py-5 border-b border-slate-800">
          <h1 className="text-lg font-bold tracking-tight text-emerald-400">Canchas Admin</h1>
          <p className="text-xs text-slate-400 mt-0.5">Gestión de Reservas y POS</p>
        </div>

        <nav className="flex-1 p-3 space-y-1">
          {navItems.map((item) => {
            const Icon = item.icon;
            return (
              <NavLink
                key={item.to}
                to={item.to}
                end={item.end}
                className={({ isActive }) =>
                  `flex items-center gap-3 px-3 py-2.5 rounded-lg text-sm font-medium transition-colors ${
                    isActive
                      ? 'bg-emerald-600 text-white'
                      : 'text-slate-300 hover:bg-slate-800 hover:text-white'
                  }`
                }
              >
                <Icon className="w-4 h-4" />
                {item.label}
              </NavLink>
            );
          })}
        </nav>

        <div className="p-4 border-t border-slate-800 space-y-3">
          <div className="text-xs">
            <div className="font-medium text-white truncate">{usuario?.nombre}</div>
            <div className="text-slate-400 truncate">{usuario?.mail}</div>
            <span className="inline-block mt-1 px-2 py-0.5 rounded bg-slate-800 text-emerald-400 uppercase text-[10px] font-semibold">
              {usuario?.rol}
            </span>
          </div>
          <button
            onClick={logout}
            className="w-full flex items-center justify-center gap-2 px-3 py-2 rounded-lg bg-slate-800 hover:bg-slate-700 text-xs font-medium text-slate-200 transition-colors cursor-pointer"
          >
            <LogOut className="w-3.5 h-3.5" />
            Cerrar sesión
          </button>
        </div>
      </aside>

      <div className="flex-1 flex flex-col min-w-0">
        <header className="h-14 bg-white border-b border-slate-200 px-6 flex items-center justify-between">
          <div className="text-sm text-slate-500">Panel Operativo</div>
          <div className="flex items-center gap-3 text-sm">
            {cajaActual ? (
              <span className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-emerald-50 text-emerald-700 border border-emerald-200 font-medium">
                <span className="w-2 h-2 rounded-full bg-emerald-500" />
                Caja #{cajaActual.cajaid} abierta · Ventas: {formatCurrency(cajaActual.cajatotalventas)}
              </span>
            ) : (
              <span className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-amber-50 text-amber-700 border border-amber-200 font-medium">
                <span className="w-2 h-2 rounded-full bg-amber-500" />
                Sin caja abierta
              </span>
            )}
          </div>
        </header>

        <main className="flex-1 p-6 overflow-auto">
          <Outlet />
        </main>
      </div>
    </div>
  );
}
