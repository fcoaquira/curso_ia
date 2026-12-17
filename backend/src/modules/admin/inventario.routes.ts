import { Router } from 'express';
import { z } from 'zod';
import { query } from '../../config/db';
import { requireAdminAuth } from '../../middlewares/auth';
import { parsePositiveIntParam, validateBody, validateQuery } from '../../middlewares/validate';
import { asyncHandler } from '../../utils/asyncHandler';
import { AppError } from '../../utils/errors';

export const inventarioRouter = Router();
inventarioRouter.use(requireAdminAuth());

const categoriaSchema = z.object({
  nombre: z.string().min(1).max(30),
});

const articuloSchema = z.object({
  nombre: z.string().min(1).max(60),
  precio: z.number().min(0),
  categoriaId: z.number().int().positive().nullable().optional(),
  codigoBarras: z.string().max(30).nullable().optional(),
  cantidad: z.number().min(0).default(0),
  cantidadMinima: z.number().min(0).default(0),
});

const articuloQuerySchema = z.object({
  search: z.string().optional(),
  categoriaId: z.coerce.number().int().positive().optional(),
  stockBajo: z.enum(['true', 'false']).optional(),
});

inventarioRouter.get(
  '/categorias',
  asyncHandler(async (_req, res) => {
    const result = await query(
      `SELECT categoriaid, categorianombre FROM Categorias ORDER BY CategoriaNombre`
    );
    res.json({ categorias: result.rows });
  })
);

inventarioRouter.post(
  '/categorias',
  validateBody(categoriaSchema),
  asyncHandler(async (req, res) => {
    const result = await query(
      `INSERT INTO Categorias (CategoriaNombre) VALUES ($1) RETURNING categoriaid, categorianombre`,
      [req.body.nombre.trim()]
    );
    res.status(201).json({ categoria: result.rows[0] });
  })
);

inventarioRouter.put(
  '/categorias/:id',
  validateBody(categoriaSchema),
  asyncHandler(async (req, res) => {
    const id = parsePositiveIntParam(req.params.id, 'id');
    const result = await query(
      `UPDATE Categorias SET CategoriaNombre = $1 WHERE CategoriaID = $2
       RETURNING categoriaid, categorianombre`,
      [req.body.nombre.trim(), id]
    );
    if (!result.rows[0]) {
      throw new AppError(404, 'Categoría no encontrada', 'NOT_FOUND');
    }
    res.json({ categoria: result.rows[0] });
  })
);

inventarioRouter.delete(
  '/categorias/:id',
  asyncHandler(async (req, res) => {
    const id = parsePositiveIntParam(req.params.id, 'id');
    const result = await query(
      `DELETE FROM Categorias WHERE CategoriaID = $1 RETURNING categoriaid`,
      [id]
    );
    if (!result.rows[0]) {
      throw new AppError(404, 'Categoría no encontrada', 'NOT_FOUND');
    }
    res.json({ deleted: true });
  })
);

inventarioRouter.get(
  '/articulos',
  validateQuery(articuloQuerySchema),
  asyncHandler(async (req, res) => {
    const q = req.query as unknown as z.infer<typeof articuloQuerySchema>;
    const conditions: string[] = [];
    const params: unknown[] = [];

    if (q.search) {
      params.push(`%${q.search.trim()}%`);
      conditions.push(
        `(a.ArticuloNombre ILIKE $${params.length} OR a.ArticuloCodigoBarras ILIKE $${params.length})`
      );
    }
    if (q.categoriaId !== undefined) {
      params.push(q.categoriaId);
      conditions.push(`a.CategoriaID = $${params.length}`);
    }
    if (q.stockBajo === 'true') {
      conditions.push(`COALESCE(a.ArticuloCantidad, 0) <= COALESCE(a.ArticuloCantidadMinima, 0)`);
    }

    const where = conditions.length > 0 ? `WHERE ${conditions.join(' AND ')}` : '';
    const result = await query(
      `SELECT a.articuloid, a.articulonombre, a.articuloprecio, a.categoriaid,
              c.categorianombre, a.articulocodigobarras, a.articulocantidad, a.articulocantidadminima
       FROM Articulos a
       LEFT JOIN Categorias c ON c.categoriaid = a.categoriaid
       ${where}
       ORDER BY a.ArticuloNombre ASC`,
      params
    );
    res.json({ articulos: result.rows });
  })
);

inventarioRouter.post(
  '/articulos',
  validateBody(articuloSchema),
  asyncHandler(async (req, res) => {
    const result = await query(
      `INSERT INTO Articulos
         (ArticuloNombre, ArticuloPrecio, CategoriaID, ArticuloCodigoBarras, ArticuloCantidad, ArticuloCantidadMinima)
       VALUES ($1, $2, $3, $4, $5, $6)
       RETURNING articuloid, articulonombre, articuloprecio, categoriaid, articulocodigobarras, articulocantidad, articulocantidadminima`,
      [
        req.body.nombre.trim(),
        req.body.precio,
        req.body.categoriaId ?? null,
        req.body.codigoBarras?.trim() || null,
        req.body.cantidad,
        req.body.cantidadMinima,
      ]
    );
    res.status(201).json({ articulo: result.rows[0] });
  })
);

inventarioRouter.put(
  '/articulos/:id',
  validateBody(articuloSchema),
  asyncHandler(async (req, res) => {
    const id = parsePositiveIntParam(req.params.id, 'id');
    const result = await query(
      `UPDATE Articulos
       SET ArticuloNombre = $1,
           ArticuloPrecio = $2,
           CategoriaID = $3,
           ArticuloCodigoBarras = $4,
           ArticuloCantidad = $5,
           ArticuloCantidadMinima = $6
       WHERE ArticuloID = $7
       RETURNING articuloid, articulonombre, articuloprecio, categoriaid, articulocodigobarras, articulocantidad, articulocantidadminima`,
      [
        req.body.nombre.trim(),
        req.body.precio,
        req.body.categoriaId ?? null,
        req.body.codigoBarras?.trim() || null,
        req.body.cantidad,
        req.body.cantidadMinima,
        id,
      ]
    );
    if (!result.rows[0]) {
      throw new AppError(404, 'Artículo no encontrado', 'NOT_FOUND');
    }
    res.json({ articulo: result.rows[0] });
  })
);

inventarioRouter.delete(
  '/articulos/:id',
  asyncHandler(async (req, res) => {
    const id = parsePositiveIntParam(req.params.id, 'id');
    const result = await query(`DELETE FROM Articulos WHERE ArticuloID = $1 RETURNING articuloid`, [id]);
    if (!result.rows[0]) {
      throw new AppError(404, 'Artículo no encontrado', 'NOT_FOUND');
    }
    res.json({ deleted: true });
  })
);
