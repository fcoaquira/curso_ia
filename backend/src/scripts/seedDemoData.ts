import bcrypt from 'bcryptjs';
import { pool, withTransaction } from '../config/db';

const DEMO_CLIENTES = [
  { nombre: 'Lucas Fernández', mail: 'lucas.fernandez@demo.local', telefono: '11-4101-1001', usuario: 'lucas.f' },
  { nombre: 'Sofía Martínez', mail: 'sofia.martinez@demo.local', telefono: '11-4101-1002', usuario: 'sofia.m' },
  { nombre: 'Mateo González', mail: 'mateo.gonzalez@demo.local', telefono: '11-4101-1003', usuario: 'mateo.g' },
  { nombre: 'Valentina López', mail: 'valentina.lopez@demo.local', telefono: '11-4101-1004', usuario: 'valen.l' },
  { nombre: 'Julián Rodríguez', mail: 'julian.rodriguez@demo.local', telefono: '11-4101-1005', usuario: 'julian.r' },
  { nombre: 'Camila Díaz', mail: 'camila.diaz@demo.local', telefono: '11-4101-1006', usuario: 'camila.d' },
  { nombre: 'Tomás Sánchez', mail: 'tomas.sanchez@demo.local', telefono: '11-4101-1007', usuario: 'tomas.s' },
  { nombre: 'Martina Romero', mail: 'martina.romero@demo.local', telefono: '11-4101-1008', usuario: 'martina.r' },
  { nombre: 'Nicolás Álvarez', mail: 'nicolas.alvarez@demo.local', telefono: '11-4101-1009', usuario: 'nico.a' },
  { nombre: 'Agustina Torres', mail: 'agustina.torres@demo.local', telefono: '11-4101-1010', usuario: 'agus.t' },
];

const DEMO_CATALOGO: Array<{
  categoria: string;
  articulos: Array<{
    nombre: string;
    precio: number;
    codigo: string;
    cantidad: number;
    minimo: number;
  }>;
}> = [
  {
    categoria: 'Bebidas',
    articulos: [
      { nombre: 'Agua Mineral sin Gas 500ml', precio: 1400, codigo: '779100100001', cantidad: 48, minimo: 10 },
      { nombre: 'Agua Mineral con Gas 500ml', precio: 1500, codigo: '779100100002', cantidad: 30, minimo: 8 },
      { nombre: 'Agua Saborizada Pomelo 500ml', precio: 1800, codigo: '779100100003', cantidad: 24, minimo: 6 },
      { nombre: 'Gatorade Manzana 500ml', precio: 2600, codigo: '779100100004', cantidad: 36, minimo: 8 },
      { nombre: 'Gatorade Frutas Tropicales 500ml', precio: 2600, codigo: '779100100005', cantidad: 28, minimo: 8 },
      { nombre: 'Powerade Mountain Blast 500ml', precio: 2500, codigo: '779100100006', cantidad: 20, minimo: 6 },
      { nombre: 'Coca-Cola Lata 354ml', precio: 2200, codigo: '779100100007', cantidad: 40, minimo: 10 },
      { nombre: 'Sprite Lata 354ml', precio: 2200, codigo: '779100100008', cantidad: 22, minimo: 8 },
      { nombre: 'Cerveza Rubia Lata 473ml', precio: 3400, codigo: '779100100009', cantidad: 32, minimo: 10 },
      { nombre: 'Energizante Speed 250ml', precio: 2400, codigo: '779100100010', cantidad: 4, minimo: 6 },
    ],
  },
  {
    categoria: 'Snacks y Comidas',
    articulos: [
      { nombre: 'Barrita de Cereal Frutos Rojos', precio: 1300, codigo: '779100200001', cantidad: 35, minimo: 10 },
      { nombre: 'Barrita Proteica Chocolate', precio: 2800, codigo: '779100200002', cantidad: 18, minimo: 5 },
      { nombre: 'Papas Fritas Clásicas 80g', precio: 2400, codigo: '779100200003', cantidad: 25, minimo: 6 },
      { nombre: 'Maní Salado Paquete 100g', precio: 1700, codigo: '779100200004', cantidad: 20, minimo: 5 },
      { nombre: 'Alfajor Triple Chocolate', precio: 1900, codigo: '779100200005', cantidad: 30, minimo: 8 },
      { nombre: 'Tostado Jamón y Queso', precio: 4500, codigo: '779100200006', cantidad: 12, minimo: 4 },
      { nombre: 'Hamburguesa Completa', precio: 7200, codigo: '779100200007', cantidad: 15, minimo: 4 },
      { nombre: 'Super Pancho con Papas', precio: 3800, codigo: '779100200008', cantidad: 16, minimo: 5 },
      { nombre: 'Pizza Muzzarella Individual', precio: 6500, codigo: '779100200009', cantidad: 10, minimo: 3 },
      { nombre: 'Mix Frutos Secos 120g', precio: 3100, codigo: '779100200010', cantidad: 3, minimo: 5 },
    ],
  },
  {
    categoria: 'Alquiler de Equipo',
    articulos: [
      { nombre: 'Alquiler Paleta Fibra Carbono', precio: 4500, codigo: '779100300001', cantidad: 10, minimo: 2 },
      { nombre: 'Alquiler Paleta Principiante', precio: 3000, codigo: '779100300002', cantidad: 14, minimo: 3 },
      { nombre: 'Alquiler Tubo x3 Pelotas Pádel', precio: 2500, codigo: '779100300003', cantidad: 16, minimo: 4 },
      { nombre: 'Alquiler Pelota Fútbol 5 Pro', precio: 3500, codigo: '779100300004', cantidad: 8, minimo: 2 },
      { nombre: 'Alquiler Juego Pecheras x5', precio: 2000, codigo: '779100300005', cantidad: 10, minimo: 2 },
      { nombre: 'Alquiler Guantes Arquero', precio: 2500, codigo: '779100300006', cantidad: 6, minimo: 2 },
      { nombre: 'Alquiler Canilleras Par', precio: 1500, codigo: '779100300007', cantidad: 12, minimo: 3 },
      { nombre: 'Alquiler Toalla Deportiva', precio: 1800, codigo: '779100300008', cantidad: 20, minimo: 5 },
      { nombre: 'Alquiler Botines Fútbol 5', precio: 4000, codigo: '779100300009', cantidad: 10, minimo: 2 },
      { nombre: 'Alquiler Raqueta Tenis', precio: 5000, codigo: '779100300010', cantidad: 5, minimo: 2 },
    ],
  },
  {
    categoria: 'Accesorios Deportivos',
    articulos: [
      { nombre: 'Tubo x3 Pelotas Pádel Nuevo', precio: 11500, codigo: '779100400001', cantidad: 24, minimo: 6 },
      { nombre: 'Overgrip Pádel Unidad', precio: 2200, codigo: '779100400002', cantidad: 45, minimo: 10 },
      { nombre: 'Pack x3 Overgrips Pro', precio: 5900, codigo: '779100400003', cantidad: 18, minimo: 5 },
      { nombre: 'Protector Marco Paleta', precio: 2600, codigo: '779100400004', cantidad: 25, minimo: 5 },
      { nombre: 'Muñequera Absorción Par', precio: 4200, codigo: '779100400005', cantidad: 14, minimo: 4 },
      { nombre: 'Vinchas Deportivas Pack x2', precio: 3500, codigo: '779100400006', cantidad: 12, minimo: 3 },
      { nombre: 'Inflador Portátil con Picos', precio: 6800, codigo: '779100400007', cantidad: 7, minimo: 2 },
      { nombre: 'Cinta Kinesiológica 5m', precio: 5400, codigo: '779100400008', cantidad: 9, minimo: 3 },
      { nombre: 'Botella Deportiva 750ml', precio: 5900, codigo: '779100400009', cantidad: 15, minimo: 4 },
      { nombre: 'Gel Frío Muscular 120g', precio: 4900, codigo: '779100400010', cantidad: 2, minimo: 4 },
    ],
  },
  {
    categoria: 'Indumentaria',
    articulos: [
      { nombre: 'Medias Antideslizantes Talle M', precio: 6500, codigo: '779100500001', cantidad: 18, minimo: 5 },
      { nombre: 'Medias Antideslizantes Talle L', precio: 6500, codigo: '779100500002', cantidad: 16, minimo: 5 },
      { nombre: 'Medias Fútbol Largas Negras', precio: 4800, codigo: '779100500003', cantidad: 20, minimo: 5 },
      { nombre: 'Remera Técnica Dry-Fit M', precio: 16500, codigo: '779100500004', cantidad: 12, minimo: 3 },
      { nombre: 'Remera Técnica Dry-Fit L', precio: 16500, codigo: '779100500005', cantidad: 10, minimo: 3 },
      { nombre: 'Short Deportivo Negro M', precio: 14200, codigo: '779100500006', cantidad: 11, minimo: 3 },
      { nombre: 'Short Deportivo Negro L', precio: 14200, codigo: '779100500007', cantidad: 9, minimo: 3 },
      { nombre: 'Gorra Deportiva Visera Curva', precio: 9800, codigo: '779100500008', cantidad: 14, minimo: 3 },
      { nombre: 'Campera Rompeviento L', precio: 32000, codigo: '779100500009', cantidad: 6, minimo: 2 },
      { nombre: 'Bolso Deportivo Mediano', precio: 28500, codigo: '779100500010', cantidad: 4, minimo: 2 },
    ],
  },
];

async function runDemoSeed() {
  const claveHash = await bcrypt.hash('Cliente123!', 10);

  const stats = await withTransaction(async (client) => {
    let clientesInsertados = 0;
    let categoriasInsertadas = 0;
    let articulosInsertados = 0;

    for (const c of DEMO_CLIENTES) {
      const exists = await client.query(
        `SELECT 1 FROM Clientes WHERE ClienteUsuario = $1 OR LOWER(ClienteMail) = LOWER($2) LIMIT 1`,
        [c.usuario, c.mail]
      );
      if (exists.rows.length > 0) continue;

      await client.query(
        `INSERT INTO Clientes
           (ClienteNombre, ClienteMail, ClienteTelefono, ClienteUsuario, ClienteClave, ClienteActivo)
         VALUES ($1, $2, $3, $4, $5, true)`,
        [c.nombre, c.mail, c.telefono, c.usuario, claveHash]
      );
      clientesInsertados++;
    }

    for (const grupo of DEMO_CATALOGO) {
      const catRes = await client.query<{ categoriaid: number }>(
        `SELECT categoriaid FROM Categorias WHERE LOWER(CategoriaNombre) = LOWER($1) LIMIT 1`,
        [grupo.categoria]
      );

      let categoriaId: number;
      if (catRes.rows[0]) {
        categoriaId = catRes.rows[0].categoriaid;
      } else {
        const insCat = await client.query<{ categoriaid: number }>(
          `INSERT INTO Categorias (CategoriaNombre) VALUES ($1) RETURNING categoriaid`,
          [grupo.categoria]
        );
        categoriaId = insCat.rows[0].categoriaid;
        categoriasInsertadas++;
      }

      for (const art of grupo.articulos) {
        const artExists = await client.query(
          `SELECT 1 FROM Articulos WHERE ArticuloCodigoBarras = $1 OR LOWER(ArticuloNombre) = LOWER($2) LIMIT 1`,
          [art.codigo, art.nombre]
        );
        if (artExists.rows.length > 0) continue;

        await client.query(
          `INSERT INTO Articulos
             (ArticuloNombre, ArticuloPrecio, CategoriaID, ArticuloCodigoBarras, ArticuloCantidad, ArticuloCantidadMinima)
           VALUES ($1, $2, $3, $4, $5, $6)`,
          [art.nombre, art.precio, categoriaId, art.codigo, art.cantidad, art.minimo]
        );
        articulosInsertados++;
      }
    }

    return { clientesInsertados, categoriasInsertadas, articulosInsertados };
  });

  console.log(
    `Datos de prueba cargados -> Clientes nuevos: ${stats.clientesInsertados}, Categorías nuevas: ${stats.categoriasInsertadas}, Artículos nuevos: ${stats.articulosInsertados}`
  );
  console.log('Clave de prueba para todos los clientes demo: Cliente123!');
}

runDemoSeed()
  .catch((err) => {
    console.error('Error cargando datos de prueba:', err);
    process.exitCode = 1;
  })
  .finally(async () => {
    await pool.end();
  });
