import bcrypt from 'bcryptjs';
import { query } from '../../config/db';
import { AppError } from '../../utils/errors';
import { verifyGoogleIdToken } from '../../utils/google';
import {
  AdminRol,
  AdminTokenPayload,
  ClientTokenPayload,
  signAccessToken,
  signRefreshToken,
  verifyRefreshToken,
} from '../../utils/jwt';

interface ClienteRow {
  clienteid: number;
  clientenombre: string | null;
  clientemail: string | null;
  clientetelefono: string | null;
  clienteusuario: string | null;
  clienteclave: string | null;
  googlesub: string | null;
  clienteactivo: boolean;
}

interface UsuarioRow {
  usuarioid: number;
  usuarionombre: string;
  usuariomail: string;
  usuariorol: AdminRol;
  usuarioclave: string | null;
  googlesub: string | null;
  usuarioactivo: boolean;
}

function sanitizeCliente(row: ClienteRow) {
  return {
    clienteId: row.clienteid,
    nombre: row.clientenombre,
    mail: row.clientemail,
    telefono: row.clientetelefono,
    usuario: row.clienteusuario,
    tieneGoogle: Boolean(row.googlesub),
    activo: row.clienteactivo,
  };
}

function sanitizeUsuario(row: UsuarioRow) {
  return {
    usuarioId: row.usuarioid,
    nombre: row.usuarionombre,
    mail: row.usuariomail,
    rol: row.usuariorol,
    tieneGoogle: Boolean(row.googlesub),
    activo: row.usuarioactivo,
  };
}

function buildClientAuthResponse(row: ClienteRow) {
  const payload: ClientTokenPayload = {
    sub: row.clienteid,
    type: 'client',
    usuario: row.clienteusuario,
    nombre: row.clientenombre,
  };
  return {
    accessToken: signAccessToken(payload),
    refreshToken: signRefreshToken(payload),
    cliente: sanitizeCliente(row),
  };
}

function buildAdminAuthResponse(row: UsuarioRow) {
  const payload: AdminTokenPayload = {
    sub: row.usuarioid,
    type: 'admin',
    rol: row.usuariorol,
    email: row.usuariomail,
    nombre: row.usuarionombre,
  };
  return {
    accessToken: signAccessToken(payload),
    refreshToken: signRefreshToken(payload),
    usuario: sanitizeUsuario(row),
  };
}

export async function registerClient(input: {
  nombre: string;
  usuario: string;
  clave: string;
  mail?: string;
  telefono?: string;
}) {
  const claveHash = await bcrypt.hash(input.clave, 10);
  const res = await query<ClienteRow>(
    `INSERT INTO Clientes (ClienteNombre, ClienteUsuario, ClienteClave, ClienteMail, ClienteTelefono, ClienteActivo)
     VALUES ($1, $2, $3, $4, $5, true)
     RETURNING clienteid, clientenombre, clientemail, clientetelefono, clienteusuario, clienteclave, googlesub, clienteactivo`,
    [
      input.nombre.trim(),
      input.usuario.trim(),
      claveHash,
      input.mail?.trim().toLowerCase() || null,
      input.telefono?.trim() || null,
    ]
  );
  return buildClientAuthResponse(res.rows[0]);
}

export async function loginClient(input: { usuario: string; clave: string }) {
  const res = await query<ClienteRow>(
    `SELECT clienteid, clientenombre, clientemail, clientetelefono, clienteusuario, clienteclave, googlesub, clienteactivo
     FROM Clientes
     WHERE ClienteUsuario = $1`,
    [input.usuario.trim()]
  );
  const row = res.rows[0];
  if (!row || !row.clienteclave) {
    throw new AppError(401, 'Usuario o clave inválidos', 'INVALID_CREDENTIALS');
  }
  if (!row.clienteactivo) {
    throw new AppError(403, 'El cliente se encuentra inactivo', 'CLIENT_INACTIVE');
  }
  const ok = await bcrypt.compare(input.clave, row.clienteclave);
  if (!ok) {
    throw new AppError(401, 'Usuario o clave inválidos', 'INVALID_CREDENTIALS');
  }
  return buildClientAuthResponse(row);
}

export async function loginClientWithGoogle(idToken: string) {
  const googleUser = await verifyGoogleIdToken(idToken);
  const existing = await query<ClienteRow>(
    `SELECT clienteid, clientenombre, clientemail, clientetelefono, clienteusuario, clienteclave, googlesub, clienteactivo
     FROM Clientes
     WHERE GoogleSub = $1 OR LOWER(ClienteMail) = LOWER($2)
     LIMIT 1`,
    [googleUser.sub, googleUser.email]
  );

  let row = existing.rows[0];
  if (row) {
    if (!row.clienteactivo) {
      throw new AppError(403, 'El cliente se encuentra inactivo', 'CLIENT_INACTIVE');
    }
    if (!row.googlesub || !row.clientemail) {
      const updated = await query<ClienteRow>(
        `UPDATE Clientes
         SET GoogleSub = COALESCE(GoogleSub, $1),
             ClienteMail = COALESCE(ClienteMail, $2),
             FechaModificacion = CURRENT_TIMESTAMP
         WHERE ClienteID = $3
         RETURNING clienteid, clientenombre, clientemail, clientetelefono, clienteusuario, clienteclave, googlesub, clienteactivo`,
        [googleUser.sub, googleUser.email, row.clienteid]
      );
      row = updated.rows[0];
    }
  } else {
    const inserted = await query<ClienteRow>(
      `INSERT INTO Clientes (ClienteNombre, ClienteMail, GoogleSub, ClienteActivo)
       VALUES ($1, $2, $3, true)
       RETURNING clienteid, clientenombre, clientemail, clientetelefono, clienteusuario, clienteclave, googlesub, clienteactivo`,
      [googleUser.name.slice(0, 60), googleUser.email.slice(0, 100), googleUser.sub]
    );
    row = inserted.rows[0];
  }

  return buildClientAuthResponse(row);
}

export async function refreshClientSession(refreshToken: string) {
  const payload = verifyRefreshToken(refreshToken);
  if (payload.type !== 'client') {
    throw new AppError(401, 'Refresh token inválido para cliente', 'INVALID_TOKEN');
  }
  const res = await query<ClienteRow>(
    `SELECT clienteid, clientenombre, clientemail, clientetelefono, clienteusuario, clienteclave, googlesub, clienteactivo
     FROM Clientes
     WHERE ClienteID = $1`,
    [payload.sub]
  );
  const row = res.rows[0];
  if (!row || !row.clienteactivo) {
    throw new AppError(401, 'Cliente no encontrado o inactivo', 'CLIENT_INACTIVE');
  }
  return buildClientAuthResponse(row);
}

export async function getClientProfile(clienteId: number) {
  const res = await query<ClienteRow>(
    `SELECT clienteid, clientenombre, clientemail, clientetelefono, clienteusuario, clienteclave, googlesub, clienteactivo
     FROM Clientes
     WHERE ClienteID = $1`,
    [clienteId]
  );
  const row = res.rows[0];
  if (!row) {
    throw new AppError(404, 'Cliente no encontrado', 'NOT_FOUND');
  }
  return sanitizeCliente(row);
}

export async function loginAdmin(input: { email: string; clave: string }) {
  const res = await query<UsuarioRow>(
    `SELECT usuarioid, usuarionombre, usuariomail, usuariorol, usuarioclave, googlesub, usuarioactivo
     FROM Usuarios
     WHERE LOWER(UsuarioMail) = LOWER($1)`,
    [input.email.trim()]
  );
  const row = res.rows[0];
  if (!row || !row.usuarioclave) {
    throw new AppError(401, 'Email o clave inválidos', 'INVALID_CREDENTIALS');
  }
  if (!row.usuarioactivo) {
    throw new AppError(403, 'El usuario administrativo está inactivo', 'USER_INACTIVE');
  }
  const ok = await bcrypt.compare(input.clave, row.usuarioclave);
  if (!ok) {
    throw new AppError(401, 'Email o clave inválidos', 'INVALID_CREDENTIALS');
  }
  return buildAdminAuthResponse(row);
}

export async function loginAdminWithGoogle(idToken: string) {
  const googleUser = await verifyGoogleIdToken(idToken);
  const res = await query<UsuarioRow>(
    `SELECT usuarioid, usuarionombre, usuariomail, usuariorol, usuarioclave, googlesub, usuarioactivo
     FROM Usuarios
     WHERE GoogleSub = $1 OR LOWER(UsuarioMail) = LOWER($2)
     LIMIT 1`,
    [googleUser.sub, googleUser.email]
  );
  let row = res.rows[0];
  if (!row) {
    throw new AppError(
      403,
      'Tu cuenta de Google no está autorizada para acceder al panel administrativo',
      'ADMIN_NOT_AUTHORIZED'
    );
  }
  if (!row.usuarioactivo) {
    throw new AppError(403, 'El usuario administrativo está inactivo', 'USER_INACTIVE');
  }
  if (!row.googlesub) {
    const updated = await query<UsuarioRow>(
      `UPDATE Usuarios
       SET GoogleSub = $1, FechaModificacion = CURRENT_TIMESTAMP
       WHERE UsuarioID = $2
       RETURNING usuarioid, usuarionombre, usuariomail, usuariorol, usuarioclave, googlesub, usuarioactivo`,
      [googleUser.sub, row.usuarioid]
    );
    row = updated.rows[0];
  }
  return buildAdminAuthResponse(row);
}

export async function refreshAdminSession(refreshToken: string) {
  const payload = verifyRefreshToken(refreshToken);
  if (payload.type !== 'admin') {
    throw new AppError(401, 'Refresh token inválido para administrador', 'INVALID_TOKEN');
  }
  const res = await query<UsuarioRow>(
    `SELECT usuarioid, usuarionombre, usuariomail, usuariorol, usuarioclave, googlesub, usuarioactivo
     FROM Usuarios
     WHERE UsuarioID = $1`,
    [payload.sub]
  );
  const row = res.rows[0];
  if (!row || !row.usuarioactivo) {
    throw new AppError(401, 'Usuario administrativo no encontrado o inactivo', 'USER_INACTIVE');
  }
  return buildAdminAuthResponse(row);
}

export async function getAdminProfile(usuarioId: number) {
  const res = await query<UsuarioRow>(
    `SELECT usuarioid, usuarionombre, usuariomail, usuariorol, usuarioclave, googlesub, usuarioactivo
     FROM Usuarios
     WHERE UsuarioID = $1`,
    [usuarioId]
  );
  const row = res.rows[0];
  if (!row) {
    throw new AppError(404, 'Usuario no encontrado', 'NOT_FOUND');
  }
  return sanitizeUsuario(row);
}
