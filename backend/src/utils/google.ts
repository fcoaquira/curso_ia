import { OAuth2Client } from 'google-auth-library';
import { env } from '../config/env';
import { AppError } from './errors';

export interface GoogleUserInfo {
  sub: string;
  email: string;
  name: string;
}

let oauthClient: OAuth2Client | null = null;

function getClient(): OAuth2Client {
  if (!env.GOOGLE_CLIENT_ID) {
    throw new AppError(
      503,
      'Google OAuth no está configurado en el servidor (falta GOOGLE_CLIENT_ID)',
      'GOOGLE_NOT_CONFIGURED'
    );
  }
  if (!oauthClient) {
    oauthClient = new OAuth2Client(env.GOOGLE_CLIENT_ID);
  }
  return oauthClient;
}

/**
 * Valida un idToken emitido por Google Sign-In y extrae sub, email y nombre.
 */
export async function verifyGoogleIdToken(idToken: string): Promise<GoogleUserInfo> {
  const client = getClient();
  try {
    const ticket = await client.verifyIdToken({
      idToken,
      audience: env.GOOGLE_CLIENT_ID,
    });
    const payload = ticket.getPayload();
    if (!payload || !payload.sub || !payload.email) {
      throw new AppError(401, 'Token de Google incompleto o inválido', 'INVALID_GOOGLE_TOKEN');
    }
    if (payload.email_verified === false) {
      throw new AppError(401, 'El email de Google no está verificado', 'GOOGLE_EMAIL_UNVERIFIED');
    }
    return {
      sub: payload.sub,
      email: payload.email.toLowerCase(),
      name: payload.name || payload.email.split('@')[0],
    };
  } catch (err) {
    if (err instanceof AppError) throw err;
    throw new AppError(401, 'No se pudo validar el token de Google', 'INVALID_GOOGLE_TOKEN');
  }
}
