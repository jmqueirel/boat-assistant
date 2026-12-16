import type { OperationalStatus, VerificationStatus } from '../domain/types';
import type { ValidationError } from '../domain/validation';

export const VERIFICATION_LABEL: Record<VerificationStatus, string> = {
  confirmed: 'Confirmado',
  reported: 'Referido',
  proposed: 'Propuesto',
  unknown: 'Sin verificar',
};

export const VERIFICATION_HINT =
  'Confirmado: lo has comprobado a bordo. Referido: lo dice un documento o alguien. Propuesto: sugerencia, no está instalado. Sin verificar: no se sabe.';

export const OPERATIONAL_LABEL: Record<OperationalStatus, string> = {
  operational: 'Operativo',
  faulty: 'Averiado',
  removed: 'Retirado',
  stored: 'Almacenado',
  unknown: 'Desconocido',
};

export const ERROR_LABEL: Record<ValidationError, string> = {
  required: 'Obligatorio',
  too_long: 'Demasiado largo',
  out_of_range: 'Valor fuera de rango',
  invalid_format: 'Formato no válido',
  date_order: 'La retirada no puede ser anterior a la instalación',
  not_found: 'No existe',
  cycle: 'Crearía un bucle en la jerarquía',
};

export function formatDate(iso: string | null): string {
  if (!iso) return '—';
  const [y, m, d] = iso.split('-');
  return `${d}/${m}/${y}`;
}

export function formatDateTime(iso: string): string {
  return new Date(iso).toLocaleString('es-ES', { dateStyle: 'medium', timeStyle: 'short' });
}
