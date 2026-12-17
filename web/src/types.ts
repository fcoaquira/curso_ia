export type AdminRol = 'admin' | 'operador';

export interface UsuarioAdmin {
  usuarioId: number;
  nombre: string;
  mail: string;
  rol: AdminRol;
  tieneGoogle: boolean;
  activo: boolean;
}

export interface Cancha {
  canchaid: number;
  canchadescripcion: string;
  canchaestaactivo: boolean;
}

export interface Horario {
  horarioid: number;
  horarioinicio: string;
  horariofin: string;
  horarioprecio: number;
  horarioestadisponible: boolean;
  canchaid: number;
  canchadescripcion?: string;
}

export interface ReservaEstado {
  reservaestadoid: number;
  reservaestadonombre: string;
  reservaestadoactivo: boolean;
}

export interface Reserva {
  reservaid: number;
  reservafechaalta: string;
  clienteid: number;
  clientenombre: string | null;
  clientetelefono: string | null;
  clienteusuario: string | null;
  horarioid: number;
  horarioinicio: string;
  horariofin: string;
  canchaid: number;
  canchadescripcion: string | null;
  reservaestado: number;
  reservaestadonombre: string;
  reservasena: number;
  reservatotal: number;
  reservametodosena: string | null;
  reservaexpiraen: string | null;
  reservapagoinformadofecha: string | null;
  reservapagocomprobanteurl: string | null;
  reservapagonotas: string | null;
  reservaaprobadaporusuarioid: number | null;
  aprobadapornombre: string | null;
  reservaaprobadafecha: string | null;
  reservamotivorechazo: string | null;
}

export interface ConfiguracionReservas {
  minutosExpiracion: number;
  intervaloRevisionMinutos: number;
  job: {
    activo: boolean;
    intervaloRevisionMinutos: number;
    lastRunAt: string | null;
    lastLiberadasCount: number;
  };
}

export interface Categoria {
  categoriaid: number;
  categorianombre: string;
}

export interface Articulo {
  articuloid: number;
  articulonombre: string;
  articuloprecio: number;
  categoriaid: number | null;
  categorianombre?: string | null;
  articulocodigobarras: string | null;
  articulocantidad: number;
  articulocantidadminima: number;
}

export interface Caja {
  cajaid: number;
  cajaapertura: string;
  cajacierre: string | null;
  cajasaldoinicial: number;
  cajatotalventas: number;
  notas: string | null;
}

export interface Venta {
  ventaid: number;
  ventafecha: string;
  ventatotal: number;
  ventametodopago: string;
  reservaid: number | null;
  cajaid: number;
  itemscount?: number;
}

export interface Cliente {
  clienteid: number;
  clientenombre: string;
  clientemail: string | null;
  clientetelefono: string | null;
  clienteusuario: string | null;
  tienegoogle: boolean;
  clienteactivo: boolean;
  fechaalta: string;
}

export interface UsuarioRow {
  usuarioid: number;
  usuarionombre: string;
  usuariomail: string;
  usuariorol: AdminRol;
  tienegoogle: boolean;
  usuarioactivo: boolean;
  fechaalta: string;
}
