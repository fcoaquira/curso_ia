import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { FormEvent, useState } from 'react';
import { api, extractApiError } from '../lib/api';
import { AdminRol, UsuarioRow } from '../types';

export function UsuariosPage() {
  const qc = useQueryClient();
  const [nombre, setNombre] = useState('');
  const [mail, setMail] = useState('');
  const [rol, setRol] = useState<AdminRol>('operador');
  const [clave, setClave] = useState('');
  const [err, setErr] = useState('');

  const { data: usuarios = [] } = useQuery<UsuarioRow[]>({
    queryKey: ['usuarios'],
    queryFn: async () => (await api.get('/api/admin/usuarios')).data.usuarios,
  });

  const crearUsuario = useMutation({
    mutationFn: async () =>
      api.post('/api/admin/usuarios', {
        nombre,
        mail,
        rol,
        clave: clave || undefined,
        activo: true,
      }),
    onSuccess: () => {
      setErr('');
      setNombre('');
      setMail('');
      setClave('');
      qc.invalidateQueries({ queryKey: ['usuarios'] });
    },
    onError: (e) => setErr(extractApiError(e)),
  });

  const toggleEstado = useMutation({
    mutationFn: async (u: UsuarioRow) =>
      api.patch(`/api/admin/usuarios/${u.usuarioid}/estado`, { activo: !u.usuarioactivo }),
    onSuccess: () => qc.invalidateQueries({ queryKey: ['usuarios'] }),
    onError: (e) => setErr(extractApiError(e)),
  });

  function onSubmit(e: FormEvent) {
    e.preventDefault();
    crearUsuario.mutate();
  }

  return (
    <div className="space-y-6">
      <div>
        <h2 className="text-xl font-bold text-slate-900">Usuarios Administrativos</h2>
        <p className="text-sm text-slate-500">
          Personal autorizado para acceder a la web administrativa (con Google o credenciales)
        </p>
      </div>

      {err && <div className="p-3 rounded-lg bg-red-50 border border-red-200 text-sm text-red-700">{err}</div>}

      <form
        onSubmit={onSubmit}
        className="bg-white rounded-xl border border-slate-200 p-5 grid grid-cols-1 md:grid-cols-5 gap-3 items-end text-sm"
      >
        <div>
          <label className="block text-xs text-slate-600 mb-1">Nombre</label>
          <input
            type="text"
            required
            value={nombre}
            onChange={(e) => setNombre(e.target.value)}
            className="w-full px-3 py-2 rounded-lg border border-slate-300"
          />
        </div>
        <div>
          <label className="block text-xs text-slate-600 mb-1">Email (Google o local)</label>
          <input
            type="email"
            required
            value={mail}
            onChange={(e) => setMail(e.target.value)}
            className="w-full px-3 py-2 rounded-lg border border-slate-300"
          />
        </div>
        <div>
          <label className="block text-xs text-slate-600 mb-1">Rol</label>
          <select
            value={rol}
            onChange={(e) => setRol(e.target.value as AdminRol)}
            className="w-full px-3 py-2 rounded-lg border border-slate-300"
          >
            <option value="operador">Operador</option>
            <option value="admin">Administrador</option>
          </select>
        </div>
        <div>
          <label className="block text-xs text-slate-600 mb-1">Clave (opcional si usa Google)</label>
          <input
            type="password"
            value={clave}
            onChange={(e) => setClave(e.target.value)}
            className="w-full px-3 py-2 rounded-lg border border-slate-300"
          />
        </div>
        <button
          type="submit"
          className="px-5 py-2 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white font-medium cursor-pointer"
        >
          Agregar Usuario
        </button>
      </form>

      <div className="bg-white rounded-xl border border-slate-200 p-5 overflow-x-auto">
        <table className="w-full text-sm text-left">
          <thead className="text-xs uppercase text-slate-500 border-b border-slate-200">
            <tr>
              <th className="py-2 pr-4">Nombre</th>
              <th className="py-2 pr-4">Email</th>
              <th className="py-2 pr-4">Rol</th>
              <th className="py-2 pr-4">Google</th>
              <th className="py-2 pr-4">Estado</th>
              <th className="py-2 text-right">Acciones</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100">
            {usuarios.map((u) => (
              <tr key={u.usuarioid}>
                <td className="py-2.5 pr-4 font-medium">{u.usuarionombre}</td>
                <td className="py-2.5 pr-4">{u.usuariomail}</td>
                <td className="py-2.5 pr-4 uppercase text-xs font-semibold">{u.usuariorol}</td>
                <td className="py-2.5 pr-4 text-xs">{u.tienegoogle ? 'Vinculado' : 'Pendiente'}</td>
                <td className="py-2.5 pr-4">
                  <span
                    className={`px-2 py-0.5 rounded-full text-xs ${
                      u.usuarioactivo
                        ? 'bg-emerald-50 text-emerald-700'
                        : 'bg-slate-100 text-slate-500'
                    }`}
                  >
                    {u.usuarioactivo ? 'Activo' : 'Inactivo'}
                  </span>
                </td>
                <td className="py-2.5 text-right">
                  <button
                    onClick={() => toggleEstado.mutate(u)}
                    className="text-xs text-slate-600 hover:underline cursor-pointer"
                  >
                    {u.usuarioactivo ? 'Desactivar' : 'Activar'}
                  </button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
