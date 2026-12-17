import path from 'node:path';
import cors from 'cors';
import express from 'express';
import helmet from 'helmet';
import swaggerUi from 'swagger-ui-express';
import { query } from './config/db';
import { env } from './config/env';
import { openApiSpec } from './config/swagger';
import { errorHandler } from './middlewares/errorHandler';
import { UPLOADS_ROOT } from './middlewares/upload';
import { cajasVentasRouter } from './modules/admin/cajasVentas.routes';
import { canchasHorariosRouter } from './modules/admin/canchasHorarios.routes';
import { clientesUsuariosRouter } from './modules/admin/clientesUsuarios.routes';
import { dashboardRouter } from './modules/admin/dashboard.routes';
import { inventarioRouter } from './modules/admin/inventario.routes';
import { reservasAdminRouter } from './modules/admin/reservasAdmin.routes';
import { appRouter } from './modules/app/app.routes';
import { adminAuthRouter, appAuthRouter } from './modules/auth/auth.routes';

export function createApp() {
  const app = express();

  app.use(
    helmet({
      crossOriginResourcePolicy: { policy: 'cross-origin' },
      contentSecurityPolicy: false,
    })
  );
  app.use(
    cors({
      origin: env.CORS_ORIGIN.split(',').map((s) => s.trim()),
      credentials: true,
    })
  );
  app.use(express.json({ limit: '1mb' }));
  app.use('/uploads', express.static(path.resolve(UPLOADS_ROOT)));

  app.get('/health', async (_req, res) => {
    try {
      await query('SELECT 1');
      res.json({ status: 'ok', db: 'connected' });
    } catch {
      res.status(503).json({ status: 'error', db: 'disconnected' });
    }
  });

  app.get('/api/docs.json', (_req, res) => {
    res.json(openApiSpec);
  });
  app.use('/api/docs', swaggerUi.serve, swaggerUi.setup(openApiSpec));

  // Canal App Móvil
  app.use('/api/app/auth', appAuthRouter);
  app.use('/api/app', appRouter);

  // Canal Web Administrativa
  app.use('/api/admin/auth', adminAuthRouter);
  app.use('/api/admin', dashboardRouter);
  app.use('/api/admin', canchasHorariosRouter);
  app.use('/api/admin', inventarioRouter);
  app.use('/api/admin', reservasAdminRouter);
  app.use('/api/admin', cajasVentasRouter);
  app.use('/api/admin', clientesUsuariosRouter);

  app.use((_req, res) => {
    res.status(404).json({ error: 'NOT_FOUND', message: 'Endpoint no encontrado' });
  });

  app.use(errorHandler);
  return app;
}
