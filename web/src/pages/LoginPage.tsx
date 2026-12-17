import { GoogleLogin } from '@react-oauth/google';
import { FormEvent, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import { extractApiError } from '../lib/api';

const GOOGLE_CLIENT_ID = import.meta.env.VITE_GOOGLE_CLIENT_ID || '';

export function LoginPage() {
  const { loginWithCredentials, loginWithGoogle } = useAuth();
  const navigate = useNavigate();

  const [email, setEmail] = useState('admin@canchas.local');
  const [clave, setClave] = useState('');
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    setError('');
    setLoading(true);
    try {
      await loginWithCredentials(email, clave);
      navigate('/', { replace: true });
    } catch (err) {
      setError(extractApiError(err, 'No se pudo iniciar sesión'));
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="min-h-screen flex items-center justify-center bg-slate-100 p-4">
      <div className="w-full max-w-md bg-white rounded-2xl shadow-sm border border-slate-200 p-8">
        <div className="mb-6">
          <h1 className="text-2xl font-bold text-slate-900">Canchas Admin</h1>
          <p className="text-sm text-slate-500 mt-1">
            Ingresá con tu cuenta administrativa para gestionar reservas, caja e inventario.
          </p>
        </div>

        {error && (
          <div className="mb-4 p-3 rounded-lg bg-red-50 border border-red-200 text-sm text-red-700">
            {error}
          </div>
        )}

        <form onSubmit={handleSubmit} className="space-y-4">
          <div>
            <label className="block text-sm font-medium text-slate-700 mb-1">Email</label>
            <input
              type="email"
              required
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              className="w-full px-3 py-2 rounded-lg border border-slate-300 text-sm focus:outline-none focus:ring-2 focus:ring-emerald-500"
              placeholder="admin@canchas.local"
            />
          </div>
          <div>
            <label className="block text-sm font-medium text-slate-700 mb-1">Contraseña</label>
            <input
              type="password"
              required
              value={clave}
              onChange={(e) => setClave(e.target.value)}
              className="w-full px-3 py-2 rounded-lg border border-slate-300 text-sm focus:outline-none focus:ring-2 focus:ring-emerald-500"
              placeholder="••••••••"
            />
          </div>
          <button
            type="submit"
            disabled={loading}
            className="w-full py-2.5 px-4 rounded-lg bg-emerald-600 hover:bg-emerald-700 disabled:opacity-50 text-white font-medium text-sm transition-colors cursor-pointer"
          >
            {loading ? 'Ingresando...' : 'Ingresar'}
          </button>
        </form>

        {GOOGLE_CLIENT_ID && (
          <div className="mt-6 pt-6 border-t border-slate-200 flex flex-col items-center gap-3">
            <span className="text-xs text-slate-400 uppercase tracking-wider">o ingresá con</span>
            <GoogleLogin
              onSuccess={async (cred) => {
                if (!cred.credential) return;
                setError('');
                try {
                  await loginWithGoogle(cred.credential);
                  navigate('/', { replace: true });
                } catch (err) {
                  setError(extractApiError(err, 'Cuenta de Google no autorizada'));
                }
              }}
              onError={() => setError('Error al autenticar con Google')}
            />
          </div>
        )}
      </div>
    </div>
  );
}
