export type EstadoInspeccion = 'CONFORME' | 'NO_CONFORME';
export type Severidad = 'BAJA' | 'MEDIA' | 'ALTA' | 'CRITICA';

export const ESTADOS: { valor: EstadoInspeccion; etiqueta: string; color: string }[] = [
  { valor: 'CONFORME', etiqueta: 'Conforme', color: 'success' },
  { valor: 'NO_CONFORME', etiqueta: 'No conforme', color: 'danger' },
];

export const SEVERIDADES: { valor: Severidad; etiqueta: string; color: string }[] = [
  { valor: 'BAJA', etiqueta: 'Baja', color: 'medium' },
  { valor: 'MEDIA', etiqueta: 'Media', color: 'warning' },
  { valor: 'ALTA', etiqueta: 'Alta', color: 'alta' },
  { valor: 'CRITICA', etiqueta: 'Crítica', color: 'danger' },
];

export interface TipoInspeccion {
  id: number;
  nombre: string;
  descripcion: string | null;
}

export interface Fotografia {
  id: number;
  orden: number;
  url: string;
}

export interface Inspeccion {
  id: number;
  codigo: string;
  sitio: string;
  tipo: { id: number; nombre: string };
  fecha: string;
  estado: EstadoInspeccion;
  severidad: Severidad | null;
  observaciones: string;
  requiereSeguimiento: boolean;
  fechaSeguimiento: string | null;
  creadoEn: string;
  totalFotos: number;
  miniaturaUrl: string | null;
  /** Solo viene en el detalle (GET /inspecciones/:id) y al crear. */
  fotos?: Fotografia[];
}

/** Fotografía capturada con la cámara, pendiente de enviar al backend. */
export interface FotoEvidencia {
  /** URL local para la vista previa (<img src>). */
  webPath: string;
  formato: 'jpeg' | 'png';
}

export interface NuevaInspeccion {
  sitio: string;
  tipoId: number;
  fecha: string;
  estado: EstadoInspeccion;
  severidad: Severidad | null;
  observaciones: string;
  requiereSeguimiento: boolean;
  fechaSeguimiento: string | null;
  fotos: FotoEvidencia[];
}

export function etiquetaEstado(valor: EstadoInspeccion): string {
  return ESTADOS.find((e) => e.valor === valor)?.etiqueta ?? valor;
}

export function colorEstado(valor: EstadoInspeccion): string {
  return ESTADOS.find((e) => e.valor === valor)?.color ?? 'medium';
}

export function etiquetaSeveridad(valor: Severidad | null): string {
  return SEVERIDADES.find((s) => s.valor === valor)?.etiqueta ?? '';
}

export function colorSeveridad(valor: Severidad | null): string {
  return SEVERIDADES.find((s) => s.valor === valor)?.color ?? 'medium';
}
