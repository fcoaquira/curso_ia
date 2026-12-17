import bcrypt from 'bcryptjs';
import { Router } from 'express';
import { z } from 'zod';
import { query } from '../../config/db';
import { requireAdminAuth } from '../../middlewares/auth';
import { parsePositiveIntParam, validateBody } from '../../middlewares/validate';
import { asyncHandler } from '../../utils/asyncHandler';
import { AppError } from '../../utils/errors';

export const clientesUsuariosRouter = Router();

const clienteBodySchema = z.object({
  nombre: z.string().min(1).max(60),
  mail: z.string().email().max(100).nullable().optional(),
  telefono: z.string().max(30).nullable().optional(),
  usuario: z.string().min(3).max(60).nullable().optional(),
  clave: z.string().min(6).max(100).nullable().optional(),
  activo: z.boolean().default(true),
});

const estadoBodySchema = z.object({
  activo: z.boolean(),
});

const usuarioCreateSchema = z.object({
  nombre: z.string().min(2).max(60),
  mail: z.string().email().max(100),
  rol: z.enum(['admin', 'operador']).default('operador'),
  clave: z.string().min(6).max(100).optional(),
  activo: z.boolean().default(true),
});

const usuarioUpdateSchema = z.object({
  nombre: z.string().min(2).max(60),
  mail: z.string().email().max(100),
  rol: z.enum(['admin', 'operador']),
  clave: z.string().min(6).max(100).optional(),
  activo: z.boolean(),
});

clientesUsuariosRouter.get(
  '/clientes',
  requireAdminAuth(),
  asyncHandler(async (req, res) => {
    const search = typeof req.query.search === 'string' ? req.query.search.trim() : '';
    const params: unknown[] = [];
    let where = '';
    if (search) {
      params.push(`%${search}%`);
      where = `WHERE ClienteNombre ILIKE $1 OR ClienteMail ILIKE $1 OR ClienteUsuario ILIKE $1 OR ClienteTelefono ILIKE $1`;
    }
    const result = await query(
      `SELECT clienteid, clientenombre, clientemail, clientetelefono, clienteusuario,
              (googlesub IS NOT NULL) AS tienegoogle, clienteactivo, fechaalta
       FROM Clientes
       ${where}
       ORDER BY ClienteID DESC`,
      params
    );
    res.json({ clientes: result.rows });
  })
);

clientesUsuariosRouter.post(
  '/clientes',
  requireAdminAuth(),
  validateBody(clienteBodySchema),
  asyncHandler(async (req, res) => {
    const claveHash = req.body.clave ? await bcrypt.hash(req.body.clave, 10) : null;
    const result = await query(
      `INSERT INTO Clientes
         (ClienteNombre, ClienteMail, ClienteTelefono, ClienteUsuario, ClienteClave, ClienteActivo)
       VALUES ($1, $2, $3, $4, $5, $6)
       RETURNING clienteid, clientenombre, clientemail, clientetelefono, clienteusuario,
                 (googlesub IS NOT NULL) AS tienegoogle, clienteactivo, fechaalta`,
      [
        req.body.nombre.trim(),
        req.body.mail?.trim().toLowerCase() || null,
        req.body.telefono?.trim() || null,
        req.body.usuario?.trim() || null,
        claveHash,
        req.body.activo,
      ]
    );
    res.status(201).json({ cliente: result.rows[0] });
  })
);

clientesUsuariosRouter.put(
  '/clientes/:id',
  requireAdminAuth(),
  validateBody(clienteBodySchema),
  asyncHandler(async (req, res) => {
    const id = parsePositiveIntParam(req.params.id, 'id');
    const claveHash = req.body.clave ? await bcrypt.hash(req.body.clave, 10) : null;
    const result = await query(
      `UPDATE Clientes
       SET ClienteNombre = $1,
           ClienteMail = $2,
           ClienteTelefono = $3,
           ClienteUsuario = $4,
           ClienteClave = COALESCE($5, ClienteClave),
           ClienteActivo = $6,
           FechaModificacion = CURRENT_TIMESTAMP
       WHERE ClienteID = $7
       RETURNING clienteid, clientenombre, clientemail, clientetelefono, clienteusuario,
                 (googlesub IS NOT NULL) AS tienegoogle, clienteactivo, fechaalta`,
      [
        req.body.nombre.trim(),
        req.body.mail?.trim().toLowerCase() || null,
        req.body.telefono?.trim() || null,
        req.body.usuario?.trim() || null,
        claveHash,
        req.body.activo,
        id,
      ]
    );
    if (!result.rows[0]) {
      throw new AppError(404, 'Cliente no encontrado', 'NOT_FOUND');
    }
    res.json({ cliente: result.rows[0] });
  })
);

clientesUsuariosRouter.patch(
  '/clientes/:id/estado',
  requireAdminAuth(),
  validateBody(estadoBodySchema),
  asyncHandler(async (req, res) => {
    const id = parsePositiveIntParam(req.params.id, 'id');
    const result = await query(
      `UPDATE Clientes
       SET ClienteActivo = $1, FechaModificacion = CURRENT_TIMESTAMP
       WHERE ClienteID = $2
       RETURNING clienteid, clientenombre, clienteactivo`,
      [req.body.activo, id]
    );
    if (!result.rows[0]) {
      throw new AppError(404, 'Cliente no encontrado', 'NOT_FOUND');
    }
    res.json({ cliente: result.rows[0] });
  })
);

clientesUsuariosRouter.get(
  '/usuarios',
  requireAdminAuth('admin'),
  asyncHandler(async (_req, res) => {
    const result = await query(
      `SELECT usuarioid, usuarionombre, usuariomail, usuariorol,
              (googlesub IS NOT NULL) AS tienegoogle, usuarioactivo, fechaalta
       FROM Usuarios
       ORDER BY UsuarioID ASC`
    );
    res.json({ usuarios: result.rows });
  })
);

clientesUsuariosRouter.post(
  '/usuarios',
  requireAdminAuth('admin'),
  validateBody(usuarioCreateSchema),
  asyncHandler(async (req, res) => {
    const claveHash = req.body.clave ? await bcrypt.hash(req.body.clave, 10) : null;
    const result = await query(
      `INSERT INTO Usuarios (UsuarioNombre, UsuarioMail, UsuarioRol, UsuarioClave, UsuarioActivo)
       VALUES ($1, $2, $3, $4, $5)
       RETURNING usuarioid, usuarionombre, usuariomail, usuariorol,
                 (googlesub IS NOT NULL) AS tienegoogle, usuarioactivo, fechaalta`,
      [
        req.body.nombre.trim(),
        req.body.mail.trim().toLowerCase(),
        req.body.rol,
        claveHash,
        req.body.activo,
      ]
    );
    res.status(201).json({ usuario: result.rows[0] });
  })
);

clientesUsuariosRouter.put(
  '/usuarios/:id',
  requireAdminAuth('admin'),
  validateBody(usuarioUpdateSchema),
  asyncHandler(async (req, res) => {
    const id = parsePositiveIntParam(req.params.id, 'id');
    const claveHash = req.body.clave ? await bcrypt.hash(req.body.clave, 10) : null;
    const result = await query(
      `UPDATE Usuarios
       SET UsuarioNombre = $1,
           UsuarioMail = $2,
           UsuarioRol = $3,
           UsuarioClave = COALESCE($4, UsuarioClave),
           UsuarioActivo = $5,
           FechaModificacion = CURRENT_TIMESTAMP
       WHERE UsuarioID = $6
       RETURNING usuarioid, usuarionombre, usuariomail, usuariorol,
                 (googlesub IS NOT NULL) AS tienegoogle, usuarioactivo, fechaalta`,
      [
        req.body.nombre.trim(),
        req.body.mail.trim().toLowerCase(),
        req.body.rol,
        claveHash,
        req.body.activo,
        id,
      ]
    );
    if (!result.rows[0]) {
      throw new AppError(404, 'Usuario no encontrado', 'NOT_FOUND');
    }
    res.json({ usuario: result.rows[0] });
  })
);

clientesUsuariosRouter.patch(
  '/usuarios/:id/estado',
  requireAdminAuth('admin'),
  validateBody(estadoBodySchema),
  asyncHandler(async (req, res) => {
    const id = parsePositiveIntParam(req.params.id, 'id');
    if (id === req.adminUser!.sub && !req.body.activo) {
      throw new AppError(400, 'No podés desactivar tu propio usuario administrador', 'CANNOT_DEACTIVATE_SELF');
    }
    const result = await query(
      `UPDATE Usuarios
       SET UsuarioActivo = $1, FechaModificacion = CURRENT_TIMESTAMP
       WHERE UsuarioID = $2
       RETURNING usuarioid, usuarionombre, usuariomail, usuariorol, usuarioactivo`,
      [req.body.activo, id]
    );
    if (!result.rows[0]) {
      throw new AppError(404, 'Usuario no encontrado', 'NOT_FOUND');
    }
    res.json({ usuario: result.rows[0] });
  })
);
