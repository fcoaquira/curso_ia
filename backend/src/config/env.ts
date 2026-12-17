import dotenv from 'dotenv';
import { z } from 'zod';

dotenv.config();

const envSchema = z.object({
  HOST: z.string().default('0.0.0.0'),
  PORT: z.coerce.number().int().positive().default(3000),
  NODE_ENV: z.enum(['development', 'test', 'production']).default('development'),
  DATABASE_URL: z
    .string()
    .min(1)
    .default('postgresql://postgres:postgres@localhost:5432/canchas_db'),
  JWT_ACCESS_SECRET: z.string().min(16),
  JWT_REFRESH_SECRET: z.string().min(16),
  JWT_ACCESS_EXPIRES_IN: z.string().default('15m'),
  JWT_REFRESH_EXPIRES_IN: z.string().default('7d'),
  GOOGLE_CLIENT_ID: z.string().optional().default(''),
  CORS_ORIGIN: z
    .string()
    .default(
      'http://194.1.1.120:5173,http://194.1.1.120:8081,http://194.1.1.120:19006,https://194.1.1.120:5173,https://194.1.1.120:8081,https://194.1.1.120,http://localhost:5173,http://localhost:8081,http://localhost:19006'
    ),
  RESERVA_MINUTOS_EXPIRACION: z.coerce.number().int().min(1).max(1440).default(15),
  RESERVA_INTERVALO_REVISION_MINUTOS: z.coerce.number().int().min(1).max(1440).default(5),
  SEED_ADMIN_EMAIL: z.string().email().default('admin@canchas.local'),
  SEED_ADMIN_PASSWORD: z.string().min(6).default('Admin1234!'),
  SEED_ADMIN_NAME: z.string().min(1).default('Administrador'),
});

const parsed = envSchema.safeParse(process.env);
if (!parsed.success) {
  console.error('Variables de entorno inválidas:', parsed.error.flatten().fieldErrors);
  process.exit(1);
}

export const env = parsed.data;
