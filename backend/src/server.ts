import { createApp } from './app';
import { pool } from './config/db';
import { env } from './config/env';
import { startExpiracionJob, stopExpiracionJob } from './modules/reservas/expiracion.job';

const app = createApp();

const server = app.listen(env.PORT, env.HOST, () => {
  console.log(`API escuchando en http://${env.HOST}:${env.PORT} (http://194.1.1.120:${env.PORT})`);
  console.log(`Swagger Docs en http://194.1.1.120:${env.PORT}/api/docs`);
  void startExpiracionJob();
});

async function shutdown() {
  stopExpiracionJob();
  server.close(async () => {
    await pool.end();
    process.exit(0);
  });
}

process.on('SIGINT', shutdown);
process.on('SIGTERM', shutdown);
