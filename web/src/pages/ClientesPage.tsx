import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { FormEvent, useState } from 'react';
import { api, extractApiError } from '../lib/api';
import { Cliente } from '../types';

export function ClientesPage() {
  const qc = useQueryClient();
  const [search, setSearch] = useState('');
  const [err, setErr] = useState('');

  const [editId, setEditId] = useState<number | null>(null);
  const [nombre, setNombre] = useState('');
  const [mail, setMail] = useState('');
  const [telefono, setTelefono] = useState('');
  const [usuario, setUsuario] = useState('');
  const [clave, setClave] = useState('');

  const { data: clientes = [] } = useQuery<Cliente[]>({
    queryKey: ['clientes', search],
    queryFn: async () =>
      (await api.get('/api/admin/clientes', { params: search ? { search } : {} })).data.clientes,
  });

  const guardar = useMutation({
    mutationFn: async () => {
      const payload = {
        nombre,
        mail: mail || null,
        telefono: telefono || null,
        usuario: usuario || null,
        clave: clave || null,
        activo: true,
      };
      if (editId) return api.put(`/api/admin/clientes/${editId}`, payload);
      return api.post('/api/admin/clientes', payload);
    },
    onSuccess: () => {
      setErr('');
      setEditId(null);
      setNombre('');
      setMail('');
      setTelefono('');
      setUsuario('');
      setClave('');
      qc.invalidateQueries({ queryKey: ['clientes'] });
    },
    onError: (e) => setErr(extractApiError(e)),
  });

  const toggleActivo = useMutation({
    mutationFn: async (c: Cliente) =>
      api.patch(`/api/admin/clientes/${c.clienteid}/estado`, { activo: !c.clienteactivo }),
    onSuccess: () => qc.invalidateQueries({ queryKey: ['clientes'] }),
  });

  function onSubmit(e: FormEvent) {
    e.preventDefault();
    guardar.mutate();
  }

  return (
    <div className="space-y-6">
      <div>
        <h2 className="text-xl font-bold text-slate-900">Clientes</h2>
        <p className="text-sm text-slate-500">Padrón de clientes y credenciales para la app móvil</p>
      </div>

      {err && <div className="p-3 rounded-lg bg-red-50 border border-red-200 text-sm text-red-700">{err}</div>}

      <form
        onSubmit={onSubmit}
        className="bg-white rounded-xl border border-slate-200 p-5 grid grid-cols-1 md:grid-cols-6 gap-3 items-end text-sm"
      >
        <div className="md:col-span-2">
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
          <label className="block text-xs text-slate-600 mb-1">Teléfono</label>
          <input
            type="text"
            value={telefono}
            onChange={(e) => setTelefono(e.target.value)}
            className="w-full px-3 py-2 rounded-lg border border-slate-300"
          />
        </div>
        <div>
          <label className="block text-xs text-slate-600 mb-1">Email</label>
          <input
            type="email"
            value={mail}
            onChange={(e) => setMail(e.target.value)}
            className="w-full px-3 py-2 rounded-lg border border-slate-300"
          />
        </div>
        <div>
          <label className="block text-xs text-slate-600 mb-1">Usuario móvil</label>
          <input
            type="text"
            value={usuario}
            onChange={(e) => setUsuario(e.target.value)}
            className="w-full px-3 py-2 rounded-lg border border-slate-300"
          />
        </div>
        <div>
          <label className="block text-xs text-slate-600 mb-1">Clave móvil</label>
          <input
            type="password"
            value={clave}
            onChange={(e) => setClave(e.target.value)}
            placeholder={editId ? '(sin cambios)' : 'Mín. 6 caracteres'}
            className="w-full px-3 py-2 rounded-lg border border-slate-300"
          />
        </div>
        <div className="md:col-span-6 flex justify-end gap-2">
          {editId && (
            <button
              type="button"
              onClick={() => {
                setEditId(null);
                setNombre('');
              }}
              className="px-4 py-2 rounded-lg border border-slate-300 cursor-pointer"
            >
              Cancelar
            </button>
          )}
          <button
            type="submit"
            className="px-5 py-2 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white font-medium cursor-pointer"
          >
            {editId ? 'Actualizar Cliente' : 'Crear Cliente'}
          </button>
        </div>
      </form>

      <div className="bg-white rounded-xl border border-slate-200 p-5 space-y-4">
        <input
          type="text"
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          placeholder="Buscar por nombre, usuario, email o teléfono..."
          className="w-full max-w-md px-3 py-2 rounded-lg border border-slate-300 text-sm"
        />

        <div className="overflow-x-auto">
          <table className="w-full text-sm text-left">
            <thead className="text-xs uppercase text-slate-500 border-b border-slate-200">
              <tr>
                <th className="py-2 pr-4">Nombre</th>
                <th className="py-2 pr-4">Teléfono</th>
                <th className="py-2 pr-4">Email</th>
                <th className="py-2 pr-4">Acceso Móvil</th>
                <th className="py-2 pr-4">Estado</th>
                <th className="py-2 text-right">Acciones</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {clientes.map((c) => (
                <tr key={c.clienteid}>
                  <td className="py-2.5 pr-4 font-medium">{c.clientenombre}</td>
                  <td className="py-2.5 pr-4">{c.clientetelefono || '-'}</td>
                  <td className="py-2.5 pr-4">{c.clientemail || '-'}</td>
                  <td className="py-2.5 pr-4 text-xs text-slate-600">
                    {c.clienteusuario ? `@${c.clienteusuario}` : 'Sin usuario'}{' '}
                    {c.tienegoogle && '· Google'}
                  </td>
                  <td className="py-2.5 pr-4">
                    <span
                      className={`px-2 py-0.5 rounded-full text-xs ${
                        c.clienteactivo
                          ? 'bg-emerald-50 text-emerald-700'
                          : 'bg-slate-100 text-slate-500'
                      }`}
                    >
                      {c.clienteactivo ? 'Activo' : 'Inactivo'}
                    </span>
                  </td>
                  <td className="py-2.5 text-right space-x-2">
                    <button
                      onClick={() => {
                        setEditId(c.clienteid);
                        setNombre(c.clientenombre);
                        setMail(c.clientemail || '');
                        setTelefono(c.clientetelefono || '');
                        setUsuario(c.clienteusuario || '');
                        setClave('');
                      }}
                      className="text-xs text-emerald-600 hover:underline cursor-pointer"
                    >
                      Editar
                    </button>
                    <button
                      onClick={() => toggleActivo.mutate(c)}
                      className="text-xs text-slate-600 hover:underline cursor-pointer"
                    >
                      {c.clienteactivo ? 'Desactivar' : 'Activar'}
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
