# Sistema de Gestión de Canchas, Reservas y Punto de Venta

Arquitectura desacoplada sobre **PostgreSQL 17** (`canchas_db`) con una única API REST en **Node.js + TypeScript** que atiende:
- **App Móvil (`/api/app/*`):** registro y login de clientes con usuario/clave y/o Google Sign-In, consulta de canchas/horarios y gestión de reservas.
- **Web Administrativa (`/api/admin/*` + `web/`):** panel en **React + Vite + TypeScript + Tailwind CSS** para gestionar canchas, grillas de horarios, reservas, punto de venta (`Ventas` + `VentasItems`), apertura/cierre de `Cajas`, stock de `Articulos`, `Clientes` y `Usuarios`.

## Estructura

- `db/`: script completo ([script_postgres.sql](db/script_postgres.sql)) y migraciones incrementales (`002_*`, `003_*`, `004_*`, `005_*`).
- `backend/`: API REST en Express + PostgreSQL (`pg`) + Zod + JWT + Google OAuth + Multer (comprobantes) + job automático de liberación de reservas vencidas + Swagger (`/api/docs`).
- `web/`: interfaz web administrativa en React + Vite (incluye aprobación/rechazo de pagos y configuración de tiempos de bloqueo).
- `mobile/`: app de clientes finales en **React Native + Expo + PWA mobile-first** (login/registro, reserva de turnos, cuenta regresiva de bloqueo e informe de pago con método, importe e imagen).

## Arranque local

### Arranque rápido (los 3 servicios juntos)
Desde la raíz del proyecto podés levantar **API + Web Admin + App Móvil (PWA)** en una sola terminal:
```powershell
npm.cmd run dev
# o en PowerShell:
.\start-dev.ps1
```
Para abrir la app móvil en modo **Expo Go (QR para celular físico)** junto con API y Web:
```powershell
npm.cmd run dev:expo
# o en PowerShell:
.\start-dev.ps1 -Expo
```

### 1. Base de datos PostgreSQL
La base `canchas_db` ya está creada y migrada en `localhost:5432` (usuario `postgres` / clave `postgres`). Para aplicar la migración incremental 005 y el seed inicial:

```powershell
npm.cmd --prefix backend run migrate
npm.cmd --prefix backend run seed
```

Credenciales administrativas iniciales del seed (`backend/.env`):
- **Email:** `admin@canchas.local`
- **Contraseña:** `Admin1234!`

### 2. Backend (API + Swagger)
```powershell
npm.cmd --prefix backend run dev
```
- API: `http://localhost:3000`
- Documentación Swagger: `http://localhost:3000/api/docs`

### 3. Web Administrativa
```powershell
npm.cmd --prefix web run dev
```
- Interfaz web: `http://localhost:5173`

### 4. App Móvil / PWA Clientes (`mobile/`)
```powershell
# Como PWA mobile-first en navegador (puerto 8081)
npm.cmd --prefix mobile run web

# O para abrir en dispositivo físico con Expo Go
npm.cmd --prefix mobile run start
```
- Configurá `EXPO_PUBLIC_API_URL` en `mobile/.env` (por ejemplo `http://TU_IP_LOCAL:3000` para probar desde el teléfono físico en la misma red Wi-Fi).

### 5. Google Sign-In (Opcional / Producción)
Para habilitar el inicio de sesión con Google tanto en la web como en la app móvil:
1. Creá un **OAuth Client ID** en Google Cloud Console.
2. Configurá `GOOGLE_CLIENT_ID` en `backend/.env` y `VITE_GOOGLE_CLIENT_ID` en `web/.env`.

### 6. Tests y Compilación
```powershell
npm.cmd --prefix backend run build
npm.cmd --prefix backend test
npm.cmd --prefix web run build
npm.cmd --prefix mobile run typecheck
npm.cmd --prefix mobile run build:web
```
