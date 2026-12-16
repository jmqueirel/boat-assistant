/*
 * Modelo de datos — contrato v0.1 (esquema_datos_v0_1.json).
 * Ids: UUID en texto. Marcas de tiempo: ISO-8601 UTC. Fechas de calendario: "yyyy-mm-dd".
 * Regla: la verificación del dato NO es el estado operativo. Una "propuesta" nunca es "instalado".
 */

export const VERIFICATION_STATUSES = ['confirmed', 'reported', 'proposed', 'unknown'] as const;
export type VerificationStatus = (typeof VERIFICATION_STATUSES)[number];

export const OPERATIONAL_STATUSES = ['operational', 'faulty', 'removed', 'stored', 'unknown'] as const;
export type OperationalStatus = (typeof OPERATIONAL_STATUSES)[number];

export function isVerificationStatus(v: unknown): v is VerificationStatus {
  return (VERIFICATION_STATUSES as readonly unknown[]).includes(v);
}
export function isOperationalStatus(v: unknown): v is OperationalStatus {
  return (OPERATIONAL_STATUSES as readonly unknown[]).includes(v);
}

export interface Boat {
  id: string;
  name: string;
  manufacturer: string | null;
  model: string | null;
  year: number | null;
  lengthMeters: number | null;
  homePort: string | null;
  registration: string | null;
  notes: string;
}

/** Sistema del barco (motor, electricidad, agua dulce...). Puede anidarse con parentSystemId. */
export interface BoatSystem {
  id: string;
  boatId: string;
  name: string;
  category: string;
  parentSystemId: string | null;
  description: string;
  verificationStatus: VerificationStatus;
  notes: string;
}

/** Lugar físico a bordo (sala de máquinas, pañol de proa...). Puede anidarse. */
export interface BoatLocation {
  id: string;
  boatId: string;
  name: string;
  parentLocationId: string | null;
  description: string;
  notes: string;
}

export interface BoatComponent {
  id: string;
  boatId: string;
  systemId: string | null;
  locationId: string | null;
  name: string;
  category: string;
  manufacturer: string | null;
  model: string | null;
  serialNumber: string | null;
  partNumber: string | null;
  installationDate: string | null;
  removalDate: string | null;
  operationalStatus: OperationalStatus;
  verificationStatus: VerificationStatus;
  /** Objeto JSON serializado con atributos variables ("{}" si no hay). */
  specificationsJson: string;
  notes: string;
  createdAt: string;
  updatedAt: string;
  /** Borrado lógico: los componentes nunca se eliminan físicamente. */
  deletedAt: string | null;
}

export interface ComponentSummary {
  component: BoatComponent;
  systemName: string | null;
  locationName: string | null;
}

export function newId(): string {
  return crypto.randomUUID();
}
