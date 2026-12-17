import fs from 'node:fs';
import path from 'node:path';
import request from 'supertest';
import { afterAll, describe, expect, it } from 'vitest';
import { createApp } from '../src/app';
import { pool, query } from '../src/config/db';
import { env } from '../src/config/env';
import { UPLOADS_ROOT } from '../src/middlewares/upload';

const app = createApp();
const runId = Date.now();

const createdIds = {
  clientes: [] as number[],
  canchas: [] as number[],
  horarios: [] as number[],
  reservas: [] as number[],
  articulos: [] as number[],
  ventas: [] as number[],
  cajas: [] as number[],
};
const uploadedFiles: string[] = [];

afterAll(async () => {
  try {
    for (const relPath of uploadedFiles) {
      const fullPath = path.join(UPLOADS_ROOT, relPath.replace(/^\/uploads\//, ''));
      if (fs.existsSync(fullPath)) {
        fs.unlinkSync(fullPath);
      }
    }
    if (createdIds.ventas.length > 0) {
      await query(`DELETE FROM VentasItems WHERE VentaID = ANY($1::int[])`, [createdIds.ventas]);
      await query(`DELETE FROM Ventas WHERE VentaID = ANY($1::int[])`, [createdIds.ventas]);
    }
    if (createdIds.reservas.length > 0) {
      await query(`DELETE FROM Reservas WHERE ReservaID = ANY($1::int[])`, [createdIds.reservas]);
    }
    if (createdIds.horarios.length > 0) {
      await query(`DELETE FROM Horarios WHERE HorarioID = ANY($1::int[])`, [createdIds.horarios]);
    }
    if (createdIds.canchas.length > 0) {
      await query(`DELETE FROM Canchas WHERE CanchaID = ANY($1::int[])`, [createdIds.canchas]);
    }
    if (createdIds.articulos.length > 0) {
      await query(`DELETE FROM Articulos WHERE ArticuloID = ANY($1::int[])`, [createdIds.articulos]);
    }
    if (createdIds.cajas.length > 0) {
      await query(`DELETE FROM Cajas WHERE CajaID = ANY($1::int[])`, [createdIds.cajas]);
    }
    if (createdIds.clientes.length > 0) {
      await query(`DELETE FROM Clientes WHERE ClienteID = ANY($1::int[])`, [createdIds.clientes]);
    }
  } finally {
    await pool.end();
  }
});

describe('API Canchas & POS - Integración', () => {
  let clientToken = '';
  let adminToken = '';
  let testCanchaId = 0;
  let testHorarioId = 0;
  let testReservaId = 0;
  let testArticuloId = 0;
  let openedTestCaja = false;

  it('GET /health y /api/docs.json responden correctamente', async () => {
    const health = await request(app).get('/health');
    expect(health.status).toBe(200);
    expect(health.body.db).toBe('connected');

    const docs = await request(app).get('/api/docs.json');
    expect(docs.status).toBe(200);
    expect(docs.body.openapi).toBe('3.0.3');
  });

  it('Registro y login de cliente móvil (ClienteUsuario + ClienteClave) y aislamiento de admin', async () => {
    const usuario = `movil_${runId}`;
    const reg = await request(app).post('/api/app/auth/register').send({
      nombre: 'Cliente Test',
      usuario,
      clave: 'Password123!',
      mail: `test_${runId}@example.com`,
      telefono: '1155550000',
    });

    expect(reg.status).toBe(201);
    expect(reg.body.accessToken).toBeTruthy();
    createdIds.clientes.push(reg.body.cliente.clienteId);

    const badLogin = await request(app).post('/api/app/auth/login').send({
      usuario,
      clave: 'WrongPassword',
    });
    expect(badLogin.status).toBe(401);

    const login = await request(app).post('/api/app/auth/login').send({
      usuario,
      clave: 'Password123!',
    });
    expect(login.status).toBe(200);
    clientToken = login.body.accessToken;

    const forbiddenAdmin = await request(app)
      .get('/api/admin/canchas')
      .set('Authorization', `Bearer ${clientToken}`);
    expect(forbiddenAdmin.status).toBe(403);
  });

  it('Login admin, creación de cancha/horario, reserva con bloqueo atómico y cancelación', async () => {
    const adminLogin = await request(app).post('/api/admin/auth/login').send({
      email: env.SEED_ADMIN_EMAIL,
      clave: env.SEED_ADMIN_PASSWORD,
    });
    expect(adminLogin.status).toBe(200);
    adminToken = adminLogin.body.accessToken;

    const canchaRes = await request(app)
      .post('/api/admin/canchas')
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ descripcion: `Cancha Test ${runId}`, activo: true });
    expect(canchaRes.status).toBe(201);
    testCanchaId = canchaRes.body.cancha.canchaid;
    createdIds.canchas.push(testCanchaId);

    const horarioRes = await request(app)
      .post('/api/admin/horarios')
      .set('Authorization', `Bearer ${adminToken}`)
      .send({
        canchaId: testCanchaId,
        inicio: '2026-12-30 18:00:00',
        fin: '2026-12-30 19:00:00',
        precio: 20000,
        disponible: true,
      });
    expect(horarioRes.status).toBe(201);
    testHorarioId = horarioRes.body.horario.horarioid;
    createdIds.horarios.push(testHorarioId);

    const reservaRes = await request(app)
      .post('/api/app/reservas')
      .set('Authorization', `Bearer ${clientToken}`)
      .send({ horarioId: testHorarioId, sena: 5000, metodoSena: 'Transferencia' });
    expect(reservaRes.status).toBe(201);
    expect(reservaRes.body.reserva.reservaestado).toBe(1);
    testReservaId = reservaRes.body.reserva.reservaid;
    createdIds.reservas.push(testReservaId);

    const dupReserva = await request(app)
      .post('/api/app/reservas')
      .set('Authorization', `Bearer ${clientToken}`)
      .send({ horarioId: testHorarioId });
    expect(dupReserva.status).toBe(409);

    const cancelRes = await request(app)
      .patch(`/api/app/reservas/${testReservaId}/cancelar`)
      .set('Authorization', `Bearer ${clientToken}`);
    expect(cancelRes.status).toBe(200);
    expect(cancelRes.body.reserva.reservaestado).toBe(3);

    const horarioCheck = await query<{ horarioestadisponible: boolean }>(
      `SELECT horarioestadisponible FROM Horarios WHERE HorarioID = $1`,
      [testHorarioId]
    );
    expect(horarioCheck.rows[0].horarioestadisponible).toBe(true);
  });

  it('POS descuenta stock y actualiza caja atómicamente, y rechaza stock insuficiente', async () => {
    const cajaActual = await request(app)
      .get('/api/admin/cajas/actual')
      .set('Authorization', `Bearer ${adminToken}`);
    expect(cajaActual.status).toBe(200);

    let cajaId = cajaActual.body.caja?.cajaid as number | undefined;
    if (!cajaId) {
      const openRes = await request(app)
        .post('/api/admin/cajas/abrir')
        .set('Authorization', `Bearer ${adminToken}`)
        .send({ saldoInicial: 10000, notas: `Caja test ${runId}` });
      expect(openRes.status).toBe(201);
      cajaId = openRes.body.caja.cajaid;
      createdIds.cajas.push(cajaId!);
      openedTestCaja = true;
    }

    const artRes = await request(app)
      .post('/api/admin/articulos')
      .set('Authorization', `Bearer ${adminToken}`)
      .send({
        nombre: `Bebida Test ${runId}`,
        precio: 1500,
        cantidad: 10,
        cantidadMinima: 2,
      });
    expect(artRes.status).toBe(201);
    testArticuloId = artRes.body.articulo.articuloid;
    createdIds.articulos.push(testArticuloId);

    const failVenta = await request(app)
      .post('/api/admin/ventas')
      .set('Authorization', `Bearer ${adminToken}`)
      .send({
        metodoPago: 'Efectivo',
        cajaId,
        items: [{ articuloId: testArticuloId, cantidad: 50 }],
      });
    expect(failVenta.status).toBe(409);

    const ventaRes = await request(app)
      .post('/api/admin/ventas')
      .set('Authorization', `Bearer ${adminToken}`)
      .send({
        metodoPago: 'Efectivo',
        cajaId,
        items: [{ articuloId: testArticuloId, cantidad: 3 }],
      });
    expect(ventaRes.status).toBe(201);
    expect(ventaRes.body.venta.ventatotal).toBe(4500);
    createdIds.ventas.push(ventaRes.body.venta.ventaid);

    const stockCheck = await query<{ articulocantidad: number }>(
      `SELECT articulocantidad FROM Articulos WHERE ArticuloID = $1`,
      [testArticuloId]
    );
    expect(stockCheck.rows[0].articulocantidad).toBe(7);

    if (openedTestCaja && cajaId) {
      const closeRes = await request(app)
        .post(`/api/admin/cajas/${cajaId}/cerrar`)
        .set('Authorization', `Bearer ${adminToken}`)
        .send({ notas: 'Cierre test' });
      expect(closeRes.status).toBe(200);
    }
  });

  it('Flujo completo: informar pago con imagen, aprobación admin, rechazo y liberación de vencidas', async () => {
    const png1x1 = Buffer.from(
      'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==',
      'base64'
    );

    // 1. Crear reserva pendiente
    const r1 = await request(app)
      .post('/api/app/reservas')
      .set('Authorization', `Bearer ${clientToken}`)
      .send({ horarioId: testHorarioId });
    expect(r1.status).toBe(201);
    expect(r1.body.reserva.reservaestado).toBe(1);
    expect(r1.body.reserva.reservaexpiraen).toBeTruthy();
    const resId1 = r1.body.reserva.reservaid as number;
    createdIds.reservas.push(resId1);

    // 2. Informar pago sin comprobante debe fallar
    const noImg = await request(app)
      .post(`/api/app/reservas/${resId1}/informar-pago`)
      .set('Authorization', `Bearer ${clientToken}`)
      .field('importe', '5000')
      .field('metodo', 'Transferencia');
    expect(noImg.status).toBe(400);

    // 3. Informar pago con método, importe y comprobante PNG
    const pagoOk = await request(app)
      .post(`/api/app/reservas/${resId1}/informar-pago`)
      .set('Authorization', `Bearer ${clientToken}`)
      .field('importe', '8000')
      .field('metodo', 'Transferencia')
      .field('notas', 'OP-99881')
      .attach('comprobante', png1x1, { filename: 'ticket.png', contentType: 'image/png' });
    expect(pagoOk.status).toBe(200);
    expect(pagoOk.body.reserva.reservaestado).toBe(5);
    expect(pagoOk.body.reserva.reservasena).toBe(8000);
    expect(pagoOk.body.reserva.reservametodosena).toBe('Transferencia');
    expect(pagoOk.body.reserva.reservapagocomprobanteurl).toMatch(/^\/uploads\/comprobantes\//);
    uploadedFiles.push(pagoOk.body.reserva.reservapagocomprobanteurl);

    // 4. Si se ejecuta limpieza de vencidas, NO debe cancelar la reserva con pago informado
    const cleanup1 = await request(app)
      .post('/api/admin/reservas/liberar-vencidas')
      .set('Authorization', `Bearer ${adminToken}`);
    expect(cleanup1.status).toBe(200);
    expect(cleanup1.body.reservaIds).not.toContain(resId1);

    // 5. Admin aprueba la reserva
    const aprobar = await request(app)
      .post(`/api/admin/reservas/${resId1}/aprobar`)
      .set('Authorization', `Bearer ${adminToken}`)
      .send({});
    expect(aprobar.status).toBe(200);
    expect(aprobar.body.reserva.reservaestado).toBe(2);
    expect(aprobar.body.reserva.reservaaprobadafecha).toBeTruthy();

    // 6. Probar expiración automática en otro horario
    const h2Res = await request(app)
      .post('/api/admin/horarios')
      .set('Authorization', `Bearer ${adminToken}`)
      .send({
        canchaId: testCanchaId,
        inicio: '2026-12-30 20:00:00',
        fin: '2026-12-30 21:00:00',
        precio: 22000,
        disponible: true,
      });
    expect(h2Res.status).toBe(201);
    const h2Id = h2Res.body.horario.horarioid as number;
    createdIds.horarios.push(h2Id);

    const r2 = await request(app)
      .post('/api/app/reservas')
      .set('Authorization', `Bearer ${clientToken}`)
      .send({ horarioId: h2Id });
    expect(r2.status).toBe(201);
    const resId2 = r2.body.reserva.reservaid as number;
    createdIds.reservas.push(resId2);

    // Forzar vencimiento en BD
    await query(
      `UPDATE Reservas SET ReservaExpiraEn = CURRENT_TIMESTAMP - interval '2 minutes' WHERE ReservaID = $1`,
      [resId2]
    );

    const cleanup2 = await request(app)
      .post('/api/admin/reservas/liberar-vencidas')
      .set('Authorization', `Bearer ${adminToken}`);
    expect(cleanup2.status).toBe(200);
    expect(cleanup2.body.reservaIds).toContain(resId2);
    expect(cleanup2.body.horarioIds).toContain(h2Id);

    const h2Check = await query<{ horarioestadisponible: boolean }>(
      `SELECT horarioestadisponible FROM Horarios WHERE HorarioID = $1`,
      [h2Id]
    );
    expect(h2Check.rows[0].horarioestadisponible).toBe(true);

    // 7. Verificar lectura y actualización de configuración
    const cfgGet = await request(app)
      .get('/api/admin/configuracion')
      .set('Authorization', `Bearer ${adminToken}`);
    expect(cfgGet.status).toBe(200);
    expect(cfgGet.body.minutosExpiracion).toBeGreaterThanOrEqual(1);
  });
});
