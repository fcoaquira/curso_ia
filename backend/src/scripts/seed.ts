import bcrypt from 'bcryptjs';
import { pool, withTransaction } from '../config/db';
import { env } from '../config/env';

async function runSeed() {
  await withTransaction(async (client) => {
    const hash = await bcrypt.hash(env.SEED_ADMIN_PASSWORD, 10);
    await client.query(
      `INSERT INTO Usuarios (UsuarioNombre, UsuarioMail, UsuarioRol, UsuarioClave, UsuarioActivo)
       VALUES ($1, $2, 'admin', $3, true)
       ON CONFLICT (UsuarioMail) DO NOTHING`,
      [env.SEED_ADMIN_NAME, env.SEED_ADMIN_EMAIL.toLowerCase(), hash]
    );

    const canchasCount = await client.query<{ count: string }>(`SELECT COUNT(*) FROM Canchas`);
    if (Number(canchasCount.rows[0].count) === 0) {
      await client.query(
        `INSERT INTO Canchas (CanchaDescripcion, CanchaEstaActivo)
         VALUES ('Cancha 1 - Fútbol 5', true), ('Cancha 2 - Pádel Cristal', true)`
      );
    }

    const catCount = await client.query<{ count: string }>(`SELECT COUNT(*) FROM Categorias`);
    if (Number(catCount.rows[0].count) === 0) {
      const cats = await client.query<{ categoriaid: number; categorianombre: string }>(
        `INSERT INTO Categorias (CategoriaNombre)
         VALUES ('Bebidas'), ('Alquiler de Equipo')
         RETURNING categoriaid, categorianombre`
      );
      const bebidas = cats.rows.find((c) => c.categorianombre === 'Bebidas');
      const equipo = cats.rows.find((c) => c.categorianombre === 'Alquiler de Equipo');
      await client.query(
        `INSERT INTO Articulos (ArticuloNombre, ArticuloPrecio, CategoriaID, ArticuloCodigoBarras, ArticuloCantidad, ArticuloCantidadMinima)
         VALUES
           ('Agua Mineral 500ml', 1500.00, $1, '779000100001', 30, 6),
           ('Gatorade 500ml', 2500.00, $1, '779000100002', 20, 5),
           ('Alquiler Paleta Pádel', 3500.00, $2, '779000200001', 8, 2)`,
        [bebidas?.categoriaid ?? null, equipo?.categoriaid ?? null]
      );
    }
  });

  console.log(`Seed completado. Admin inicial: ${env.SEED_ADMIN_EMAIL} / ${env.SEED_ADMIN_PASSWORD}`);
}

runSeed()
  .catch((err) => {
    console.error('Error ejecutando seed:', err);
    process.exitCode = 1;
  })
  .finally(async () => {
    await pool.end();
  });
