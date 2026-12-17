export const openApiSpec = {
  openapi: '3.0.3',
  info: {
    title: 'API Gestión de Canchas y Punto de Venta',
    version: '1.0.0',
    description:
      'API REST compartida para la app móvil de clientes (/api/app/*) y la web administrativa (/api/admin/*).',
  },
  servers: [{ url: '/', description: 'Servidor actual' }],
  components: {
    securitySchemes: {
      bearerAuth: {
        type: 'http',
        scheme: 'bearer',
        bearerFormat: 'JWT',
      },
    },
  },
  tags: [
    { name: 'App Móvil - Auth', description: 'Registro, login con usuario/clave y Google Sign-In para clientes' },
    { name: 'App Móvil - Reservas', description: 'Consulta de canchas/horarios y reservas de clientes' },
    { name: 'Admin Web - Auth', description: 'Autenticación de usuarios administrativos (email/clave y Google)' },
    { name: 'Admin Web - Gestión', description: 'Operación completa de canchas, horarios, reservas, POS, caja e inventario' },
  ],
  paths: {
    '/health': {
      get: { summary: 'Estado del servicio', responses: { '200': { description: 'OK' } } },
    },
    '/api/app/auth/register': {
      post: {
        tags: ['App Móvil - Auth'],
        summary: 'Registro de cliente con usuario y clave',
        requestBody: {
          required: true,
          content: {
            'application/json': {
              schema: {
                type: 'object',
                required: ['nombre', 'usuario', 'clave'],
                properties: {
                  nombre: { type: 'string' },
                  usuario: { type: 'string' },
                  clave: { type: 'string' },
                  mail: { type: 'string' },
                  telefono: { type: 'string' },
                },
              },
            },
          },
        },
        responses: { '201': { description: 'Cliente registrado + tokens JWT' } },
      },
    },
    '/api/app/auth/login': {
      post: {
        tags: ['App Móvil - Auth'],
        summary: 'Login móvil con ClienteUsuario y ClienteClave',
        requestBody: {
          required: true,
          content: {
            'application/json': {
              schema: {
                type: 'object',
                required: ['usuario', 'clave'],
                properties: {
                  usuario: { type: 'string' },
                  clave: { type: 'string' },
                },
              },
            },
          },
        },
        responses: { '200': { description: 'Tokens JWT y perfil del cliente' } },
      },
    },
    '/api/app/auth/google': {
      post: {
        tags: ['App Móvil - Auth'],
        summary: 'Login / Registro móvil con Google idToken',
        requestBody: {
          required: true,
          content: {
            'application/json': {
              schema: {
                type: 'object',
                required: ['idToken'],
                properties: { idToken: { type: 'string' } },
              },
            },
          },
        },
        responses: { '200': { description: 'Tokens JWT y perfil del cliente' } },
      },
    },
    '/api/app/auth/me': {
      get: {
        tags: ['App Móvil - Auth'],
        security: [{ bearerAuth: [] }],
        summary: 'Perfil del cliente autenticado',
        responses: { '200': { description: 'OK' } },
      },
    },
    '/api/app/canchas': {
      get: {
        tags: ['App Móvil - Reservas'],
        summary: 'Listar canchas activas',
        responses: { '200': { description: 'OK' } },
      },
    },
    '/api/app/horarios': {
      get: {
        tags: ['App Móvil - Reservas'],
        summary: 'Listar horarios disponibles por cancha y fecha',
        parameters: [
          { name: 'canchaId', in: 'query', schema: { type: 'integer' } },
          { name: 'fecha', in: 'query', schema: { type: 'string', example: '2026-12-15' } },
        ],
        responses: { '200': { description: 'OK' } },
      },
    },
    '/api/app/reservas': {
      get: {
        tags: ['App Móvil - Reservas'],
        security: [{ bearerAuth: [] }],
        summary: 'Mis reservas',
        responses: { '200': { description: 'OK' } },
      },
      post: {
        tags: ['App Móvil - Reservas'],
        security: [{ bearerAuth: [] }],
        summary: 'Crear una reserva',
        requestBody: {
          required: true,
          content: {
            'application/json': {
              schema: {
                type: 'object',
                required: ['horarioId'],
                properties: {
                  horarioId: { type: 'integer' },
                  sena: { type: 'number' },
                  metodoSena: { type: 'string' },
                },
              },
            },
          },
        },
        responses: { '201': { description: 'Reserva creada' } },
      },
    },
    '/api/app/reservas/{id}/informar-pago': {
      post: {
        tags: ['App Móvil - Reservas'],
        security: [{ bearerAuth: [] }],
        summary: 'Informar pago (método, importe y comprobante en imagen) para revisión del admin',
        parameters: [{ name: 'id', in: 'path', required: true, schema: { type: 'integer' } }],
        responses: { '200': { description: 'Pago informado (estado 5)' } },
      },
    },
    '/api/app/configuracion-reservas': {
      get: {
        tags: ['App Móvil - Reservas'],
        summary: 'Consultar minutos de expiración de reserva pendiente',
        responses: { '200': { description: 'OK' } },
      },
    },
    '/api/app/reservas/{id}/cancelar': {
      patch: {
        tags: ['App Móvil - Reservas'],
        security: [{ bearerAuth: [] }],
        summary: 'Cancelar reserva propia y liberar horario',
        parameters: [{ name: 'id', in: 'path', required: true, schema: { type: 'integer' } }],
        responses: { '200': { description: 'OK' } },
      },
    },
    '/api/admin/auth/login': {
      post: {
        tags: ['Admin Web - Auth'],
        summary: 'Login administrativo con email y clave',
        responses: { '200': { description: 'Tokens JWT y perfil de usuario' } },
      },
    },
    '/api/admin/auth/google': {
      post: {
        tags: ['Admin Web - Auth'],
        summary: 'Login administrativo con Google idToken',
        responses: { '200': { description: 'Tokens JWT y perfil de usuario' } },
      },
    },
    '/api/admin/dashboard': {
      get: {
        tags: ['Admin Web - Gestión'],
        security: [{ bearerAuth: [] }],
        summary: 'Métricas del día para el panel administrativo',
        responses: { '200': { description: 'OK' } },
      },
    },
    '/api/admin/canchas': {
      get: { tags: ['Admin Web - Gestión'], security: [{ bearerAuth: [] }], summary: 'Listar canchas', responses: { '200': { description: 'OK' } } },
      post: { tags: ['Admin Web - Gestión'], security: [{ bearerAuth: [] }], summary: 'Crear cancha', responses: { '201': { description: 'Creada' } } },
    },
    '/api/admin/horarios/generar': {
      post: { tags: ['Admin Web - Gestión'], security: [{ bearerAuth: [] }], summary: 'Generar grilla de horarios por rango de fechas', responses: { '201': { description: 'Horarios generados' } } },
    },
    '/api/admin/reservas': {
      get: { tags: ['Admin Web - Gestión'], security: [{ bearerAuth: [] }], summary: 'Listar reservas', responses: { '200': { description: 'OK' } } },
      post: { tags: ['Admin Web - Gestión'], security: [{ bearerAuth: [] }], summary: 'Crear reserva desde administración', responses: { '201': { description: 'Creada' } } },
    },
    '/api/admin/reservas/{id}/aprobar': {
      post: { tags: ['Admin Web - Gestión'], security: [{ bearerAuth: [] }], summary: 'Aprobar pago informado y confirmar reserva', responses: { '200': { description: 'Confirmada' } } },
    },
    '/api/admin/reservas/{id}/rechazar': {
      post: { tags: ['Admin Web - Gestión'], security: [{ bearerAuth: [] }], summary: 'Rechazar pago informado (libera o reabre para reintento)', responses: { '200': { description: 'Rechazada' } } },
    },
    '/api/admin/reservas/liberar-vencidas': {
      post: { tags: ['Admin Web - Gestión'], security: [{ bearerAuth: [] }], summary: 'Revisar y liberar manualmente reservas pendientes vencidas', responses: { '200': { description: 'OK' } } },
    },
    '/api/admin/configuracion': {
      get: { tags: ['Admin Web - Gestión'], security: [{ bearerAuth: [] }], summary: 'Obtener configuración de vencimiento y job', responses: { '200': { description: 'OK' } } },
      put: { tags: ['Admin Web - Gestión'], security: [{ bearerAuth: [] }], summary: 'Actualizar tiempos de vencimiento y revisión (solo admin)', responses: { '200': { description: 'Actualizada' } } },
    },
    '/api/admin/cajas/abrir': {
      post: { tags: ['Admin Web - Gestión'], security: [{ bearerAuth: [] }], summary: 'Abrir caja', responses: { '201': { description: 'Caja abierta' } } },
    },
    '/api/admin/ventas': {
      post: { tags: ['Admin Web - Gestión'], security: [{ bearerAuth: [] }], summary: 'Registrar venta POS con descuento de stock', responses: { '201': { description: 'Venta registrada' } } },
    },
  },
};
