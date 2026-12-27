export interface Campo {
  clave: string;
  etiqueta: string;
  tipo: 'texto' | 'largo' | 'numero' | 'dinero' | 'fecha' | 'hora' | 'periodo' | 'lista' | 'empleado' | 'equipo';
  calculado: boolean;
  obligatorio?: boolean;
  tabla?: boolean;
  opciones?: string[];
  ayuda?: string;
  alerta?: string;
}

export interface Modulo {
  clave: string;
  nombre: string;
  grupo: string;
  singular: string;
  icono: string;
  descripcion: string;
  titulo: string;
  archivos: boolean;
  escribir: boolean;
  /** campo calculado -> [campos que suman, campos que restan] */
  calculo: Record<string, [string[], string[]]>;
  campos: Campo[];
}

export interface Archivo {
  id: number;
  nombre: string;
  tamano: number;
}

export interface Fila {
  id: number;
  version: number;
  archivos?: Archivo[];
  [campo: string]: string | number | null | undefined | Archivo[];
}

export interface Opciones {
  empleados: Array<{ id: number; nombre: string; estado: string }>;
  equipos: Array<{ codigo: string; detalle: string }>;
}

export interface MesReporte {
  mes: string;
  ventas: number;
  otrosIngresos: number;
  compras: number;
  nomina: number;
  otrosEgresos: number;
}

export interface Reporte {
  anio: number;
  meses: MesReporte[];
  porCobrar: number;
  porPagar: number;
  gastosPorCategoria: Array<{ nombre: string; valor: number }>;
  gastosPorEquipo: Array<{ nombre: string; valor: number }>;
  empleadosPorEstado: Array<{ nombre: string; valor: number }>;
}

export interface Usuario {
  id: number;
  correo: string;
  nombre: string;
  rol: string;
  activo: boolean;
}
