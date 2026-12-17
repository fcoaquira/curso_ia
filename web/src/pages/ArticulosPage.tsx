import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { FormEvent, useState } from 'react';
import { api, extractApiError } from '../lib/api';
import { formatCurrency } from '../lib/format';
import { Articulo, Categoria } from '../types';

export function ArticulosPage() {
  const qc = useQueryClient();
  const [catNombre, setCatNombre] = useState('');
  const [err, setErr] = useState('');

  const [editId, setEditId] = useState<number | null>(null);
  const [nombre, setNombre] = useState('');
  const [precio, setPrecio] = useState(0);
  const [categoriaId, setCategoriaId] = useState<string>('');
  const [codigoBarras, setCodigoBarras] = useState('');
  const [cantidad, setCantidad] = useState(0);
  const [cantidadMinima, setCantidadMinima] = useState(0);

  const { data: categorias = [] } = useQuery<Categoria[]>({
    queryKey: ['categorias'],
    queryFn: async () => (await api.get('/api/admin/categorias')).data.categorias,
  });

  const { data: articulos = [] } = useQuery<Articulo[]>({
    queryKey: ['articulos'],
    queryFn: async () => (await api.get('/api/admin/articulos')).data.articulos,
  });

  const crearCategoria = useMutation({
    mutationFn: async () => api.post('/api/admin/categorias', { nombre: catNombre }),
    onSuccess: () => {
      setCatNombre('');
      setErr('');
      qc.invalidateQueries({ queryKey: ['categorias'] });
    },
    onError: (e) => setErr(extractApiError(e)),
  });

  const guardarArticulo = useMutation({
    mutationFn: async () => {
      const payload = {
        nombre,
        precio,
        categoriaId: categoriaId ? Number(categoriaId) : null,
        codigoBarras: codigoBarras || null,
        cantidad,
        cantidadMinima,
      };
      if (editId) return api.put(`/api/admin/articulos/${editId}`, payload);
      return api.post('/api/admin/articulos', payload);
    },
    onSuccess: () => {
      setErr('');
      setEditId(null);
      setNombre('');
      setPrecio(0);
      setCategoriaId('');
      setCodigoBarras('');
      setCantidad(0);
      setCantidadMinima(0);
      qc.invalidateQueries({ queryKey: ['articulos'] });
    },
    onError: (e) => setErr(extractApiError(e)),
  });

  function onSubmitArt(e: FormEvent) {
    e.preventDefault();
    guardarArticulo.mutate();
  }

  return (
    <div className="space-y-6">
      <div>
        <h2 className="text-xl font-bold text-slate-900">Artículos y Stock</h2>
        <p className="text-sm text-slate-500">Categorías, precios, códigos de barras y stock mínimo</p>
      </div>

      {err && <div className="p-3 rounded-lg bg-red-50 border border-red-200 text-sm text-red-700">{err}</div>}

      <div className="bg-white rounded-xl border border-slate-200 p-5 space-y-3">
        <h3 className="font-semibold text-slate-900">Categorías</h3>
        <form
          onSubmit={(e) => {
            e.preventDefault();
            crearCategoria.mutate();
          }}
          className="flex gap-2 max-w-md text-sm"
        >
          <input
            type="text"
            required
            value={catNombre}
            onChange={(e) => setCatNombre(e.target.value)}
            placeholder="Nueva categoría..."
            className="flex-1 px-3 py-2 rounded-lg border border-slate-300"
          />
          <button
            type="submit"
            className="px-4 py-2 rounded-lg bg-slate-900 text-white font-medium cursor-pointer"
          >
            Agregar
          </button>
        </form>
        <div className="flex flex-wrap gap-2">
          {categorias.map((c) => (
            <span
              key={c.categoriaid}
              className="px-3 py-1 rounded-full bg-slate-100 text-slate-700 text-xs font-medium"
            >
              {c.categorianombre}
            </span>
          ))}
        </div>
      </div>

      <form
        onSubmit={onSubmitArt}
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
          <label className="block text-xs text-slate-600 mb-1">Categoría</label>
          <select
            value={categoriaId}
            onChange={(e) => setCategoriaId(e.target.value)}
            className="w-full px-3 py-2 rounded-lg border border-slate-300"
          >
            <option value="">Sin categoría</option>
            {categorias.map((c) => (
              <option key={c.categoriaid} value={c.categoriaid}>
                {c.categorianombre}
              </option>
            ))}
          </select>
        </div>
        <div>
          <label className="block text-xs text-slate-600 mb-1">Precio ($)</label>
          <input
            type="number"
            min={0}
            step="0.01"
            value={precio}
            onChange={(e) => setPrecio(Number(e.target.value))}
            className="w-full px-3 py-2 rounded-lg border border-slate-300"
          />
        </div>
        <div>
          <label className="block text-xs text-slate-600 mb-1">Stock</label>
          <input
            type="number"
            min={0}
            value={cantidad}
            onChange={(e) => setCantidad(Number(e.target.value))}
            className="w-full px-3 py-2 rounded-lg border border-slate-300"
          />
        </div>
        <div>
          <label className="block text-xs text-slate-600 mb-1">Stock mínimo</label>
          <input
            type="number"
            min={0}
            value={cantidadMinima}
            onChange={(e) => setCantidadMinima(Number(e.target.value))}
            className="w-full px-3 py-2 rounded-lg border border-slate-300"
          />
        </div>
        <div className="md:col-span-2">
          <label className="block text-xs text-slate-600 mb-1">Código de barras</label>
          <input
            type="text"
            value={codigoBarras}
            onChange={(e) => setCodigoBarras(e.target.value)}
            className="w-full px-3 py-2 rounded-lg border border-slate-300"
          />
        </div>
        <div className="md:col-span-4 flex justify-end gap-2">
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
            {editId ? 'Actualizar Artículo' : 'Crear Artículo'}
          </button>
        </div>
      </form>

      <div className="bg-white rounded-xl border border-slate-200 p-5 overflow-x-auto">
        <table className="w-full text-sm text-left">
          <thead className="text-xs uppercase text-slate-500 border-b border-slate-200">
            <tr>
              <th className="py-2 pr-4">Artículo</th>
              <th className="py-2 pr-4">Categoría</th>
              <th className="py-2 pr-4">Código</th>
              <th className="py-2 pr-4">Precio</th>
              <th className="py-2 pr-4">Stock</th>
              <th className="py-2 text-right">Acciones</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100">
            {articulos.map((a) => {
              const bajo = Number(a.articulocantidad) <= Number(a.articulocantidadminima);
              return (
                <tr key={a.articuloid}>
                  <td className="py-2.5 pr-4 font-medium">{a.articulonombre}</td>
                  <td className="py-2.5 pr-4 text-slate-500">{a.categorianombre || '-'}</td>
                  <td className="py-2.5 pr-4 text-xs text-slate-500">{a.articulocodigobarras || '-'}</td>
                  <td className="py-2.5 pr-4">{formatCurrency(a.articuloprecio)}</td>
                  <td className="py-2.5 pr-4">
                    <span
                      className={`px-2 py-0.5 rounded-full text-xs font-medium ${
                        bajo ? 'bg-amber-50 text-amber-700' : 'bg-emerald-50 text-emerald-700'
                      }`}
                    >
                      {a.articulocantidad} (mín {a.articulocantidadminima})
                    </span>
                  </td>
                  <td className="py-2.5 text-right">
                    <button
                      onClick={() => {
                        setEditId(a.articuloid);
                        setNombre(a.articulonombre);
                        setPrecio(Number(a.articuloprecio));
                        setCategoriaId(a.categoriaid ? String(a.categoriaid) : '');
                        setCodigoBarras(a.articulocodigobarras || '');
                        setCantidad(Number(a.articulocantidad));
                        setCantidadMinima(Number(a.articulocantidadminima));
                      }}
                      className="text-xs text-emerald-600 hover:underline cursor-pointer"
                    >
                      Editar
                    </button>
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    </div>
  );
}
