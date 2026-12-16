import {
  isOperationalStatus,
  isVerificationStatus,
  type Boat,
  type BoatComponent,
  type BoatLocation,
  type BoatSystem,
} from '../domain/types';
import { isValidSpecifications } from '../domain/specifications';
import type { BoatDatabase } from './db';

/** Copia de seguridad en JSON (contrato de datos v0.1). Incluye componentes borrados lógicamente. */
/** Identificador del formato de copia. */
export const BACKUP_APP_ID = 'boat-assistant';

export interface BackupFile {
  app: typeof BACKUP_APP_ID;
  schemaVersion: '0.1';
  exportedAt: string;
  boat: Boat;
  systems: BoatSystem[];
  locations: BoatLocation[];
  components: BoatComponent[];
}

export async function exportBackup(db: BoatDatabase, now: Date = new Date()): Promise<BackupFile> {
  const boat = await db.boats.toCollection().first();
  if (!boat) throw new Error('No hay ficha de barco que exportar');
  const [systems, locations, components] = await Promise.all([
    db.systems.toArray(),
    db.locations.toArray(),
    db.components.toArray(),
  ]);
  const byId = <T extends { id: string }>(a: T, b: T) => a.id.localeCompare(b.id);
  return {
    app: BACKUP_APP_ID,
    schemaVersion: '0.1',
    exportedAt: now.toISOString(),
    boat,
    systems: systems.sort(byId),
    locations: locations.sort(byId),
    components: components.sort(byId),
  };
}

// ───────────── Lectura y validación estricta ─────────────

class BadData extends Error {}
const bad = (msg: string): never => {
  throw new BadData(msg);
};
type Raw = Record<string, unknown>;
const isObj = (v: unknown): v is Raw => typeof v === 'object' && v !== null && !Array.isArray(v);

const reqStr = (r: Raw, k: string): string => (typeof r[k] === 'string' && r[k] !== '' ? (r[k] as string) : bad(`falta «${k}»`));
const textOrEmpty = (r: Raw, k: string): string =>
  r[k] == null ? '' : typeof r[k] === 'string' ? (r[k] as string) : bad(`«${k}» debe ser texto`);
const optStr = (r: Raw, k: string): string | null =>
  r[k] == null ? null : typeof r[k] === 'string' ? (r[k] as string) : bad(`«${k}» debe ser texto`);
const optNum = (r: Raw, k: string): number | null =>
  r[k] == null ? null : typeof r[k] === 'number' && Number.isFinite(r[k]) ? (r[k] as number) : bad(`«${k}» debe ser un número`);
const verification = (r: Raw) => (isVerificationStatus(r.verificationStatus) ? r.verificationStatus : bad('verificación no válida'));

function normBoat(r: unknown): Boat {
  if (!isObj(r)) return bad('ficha del barco no válida');
  return {
    id: reqStr(r, 'id'),
    name: reqStr(r, 'name'),
    manufacturer: optStr(r, 'manufacturer'),
    model: optStr(r, 'model'),
    year: optNum(r, 'year'),
    lengthMeters: optNum(r, 'lengthMeters'),
    homePort: optStr(r, 'homePort'),
    registration: optStr(r, 'registration'),
    notes: textOrEmpty(r, 'notes'),
  };
}

function normSystem(r: unknown): BoatSystem {
  if (!isObj(r)) return bad('sistema no válido');
  return {
    id: reqStr(r, 'id'),
    boatId: reqStr(r, 'boatId'),
    name: reqStr(r, 'name'),
    category: textOrEmpty(r, 'category'),
    parentSystemId: optStr(r, 'parentSystemId'),
    description: textOrEmpty(r, 'description'),
    verificationStatus: verification(r),
    notes: textOrEmpty(r, 'notes'),
  };
}

function normLocation(r: unknown): BoatLocation {
  if (!isObj(r)) return bad('ubicación no válida');
  return {
    id: reqStr(r, 'id'),
    boatId: reqStr(r, 'boatId'),
    name: reqStr(r, 'name'),
    parentLocationId: optStr(r, 'parentLocationId'),
    description: textOrEmpty(r, 'description'),
    notes: textOrEmpty(r, 'notes'),
  };
}

function normComponent(r: unknown): BoatComponent {
  if (!isObj(r)) return bad('componente no válido');
  const specs = typeof r.specificationsJson === 'string' ? r.specificationsJson : '{}';
  if (!isValidSpecifications(specs)) bad('especificaciones no válidas');
  return {
    id: reqStr(r, 'id'),
    boatId: reqStr(r, 'boatId'),
    systemId: optStr(r, 'systemId'),
    locationId: optStr(r, 'locationId'),
    name: reqStr(r, 'name'),
    category: textOrEmpty(r, 'category'),
    manufacturer: optStr(r, 'manufacturer'),
    model: optStr(r, 'model'),
    serialNumber: optStr(r, 'serialNumber'),
    partNumber: optStr(r, 'partNumber'),
    installationDate: optStr(r, 'installationDate'),
    removalDate: optStr(r, 'removalDate'),
    operationalStatus: isOperationalStatus(r.operationalStatus) ? r.operationalStatus : bad('estado operativo no válido'),
    verificationStatus: verification(r),
    specificationsJson: specs,
    notes: textOrEmpty(r, 'notes'),
    createdAt: reqStr(r, 'createdAt'),
    updatedAt: reqStr(r, 'updatedAt'),
    deletedAt: optStr(r, 'deletedAt'),
  };
}

export type ParseResult = { ok: true; backup: BackupFile } | { ok: false; message: string };

export function parseBackup(text: string): ParseResult {
  let raw: unknown;
  try {
    raw = JSON.parse(text);
  } catch {
    return { ok: false, message: 'El archivo no es un JSON válido.' };
  }
  try {
    if (!isObj(raw) || raw.app !== BACKUP_APP_ID) return { ok: false, message: 'Este archivo no es una copia de esta aplicación.' };
    if (typeof raw.schemaVersion !== 'string' || raw.schemaVersion.split('.')[0] !== '0') {
      return { ok: false, message: `Versión de copia no compatible (${String(raw.schemaVersion)}).` };
    }
    const list = (key: string): unknown[] =>
      raw[key] == null ? [] : Array.isArray(raw[key]) ? (raw[key] as unknown[]) : bad(`«${key}» debe ser una lista`);
    const backup: BackupFile = {
      app: BACKUP_APP_ID,
      schemaVersion: '0.1',
      exportedAt: typeof raw.exportedAt === 'string' ? raw.exportedAt : '',
      boat: normBoat(raw.boat),
      systems: list('systems').map(normSystem),
      locations: list('locations').map(normLocation),
      components: list('components').map(normComponent),
    };
    return { ok: true, backup };
  } catch (e) {
    if (e instanceof BadData) return { ok: false, message: `Copia dañada: ${e.message}.` };
    throw e;
  }
}

// ───────────── Importación sin sobrescribir en silencio ─────────────

export interface Conflict {
  kind: 'barco' | 'sistema' | 'ubicación' | 'componente';
  id: string;
  name: string;
}

export interface ImportPlan {
  /** Registros que no existen aún y se añadirían. */
  added: number;
  /** Registros idénticos a los que ya hay (no hacen nada). */
  identical: number;
  /** Registros con el mismo id pero contenido distinto: NO se tocan salvo que el usuario lo pida. */
  conflicts: Conflict[];
}

export type PlanResult = { ok: true; plan: ImportPlan } | { ok: false; message: string };

/** JSON con claves ordenadas, para comparar registros por contenido. */
function stable(v: unknown): string {
  if (Array.isArray(v)) return `[${v.map(stable).join(',')}]`;
  if (isObj(v)) return `{${Object.keys(v).sort().map((k) => `${JSON.stringify(k)}:${stable(v[k])}`).join(',')}}`;
  return JSON.stringify(v);
}

type Table = 'boats' | 'systems' | 'locations' | 'components';
interface Entry {
  table: Table;
  kind: Conflict['kind'];
  record: { id: string; name: string };
}

function entriesOf(b: BackupFile): Entry[] {
  return [
    { table: 'boats', kind: 'barco', record: b.boat },
    ...b.systems.map((record) => ({ table: 'systems' as const, kind: 'sistema' as const, record })),
    ...b.locations.map((record) => ({ table: 'locations' as const, kind: 'ubicación' as const, record })),
    ...b.components.map((record) => ({ table: 'components' as const, kind: 'componente' as const, record })),
  ];
}

export async function planImport(db: BoatDatabase, backup: BackupFile): Promise<PlanResult> {
  const local = await db.boats.toCollection().first();
  if (local && local.id !== backup.boat.id) {
    return { ok: false, message: 'Esta copia pertenece a otra ficha de barco; no se mezcla para no corromper tus datos.' };
  }
  const wrongBoat = [...backup.systems, ...backup.locations, ...backup.components].some((r) => r.boatId !== backup.boat.id);
  if (wrongBoat) return { ok: false, message: 'Copia dañada: hay registros de otro barco.' };

  // Integridad referencial: todo lo referenciado debe existir en el archivo o ya en local.
  const sysIds = new Set([...(await db.systems.toCollection().primaryKeys()), ...backup.systems.map((s) => s.id)]);
  const locIds = new Set([...(await db.locations.toCollection().primaryKeys()), ...backup.locations.map((l) => l.id)]);
  const broken =
    backup.systems.some((s) => s.parentSystemId !== null && !sysIds.has(s.parentSystemId)) ||
    backup.locations.some((l) => l.parentLocationId !== null && !locIds.has(l.parentLocationId)) ||
    backup.components.some(
      (c) => (c.systemId !== null && !sysIds.has(c.systemId)) || (c.locationId !== null && !locIds.has(c.locationId)),
    );
  if (broken) return { ok: false, message: 'Copia dañada: hay referencias a elementos que no existen.' };

  const plan: ImportPlan = { added: 0, identical: 0, conflicts: [] };
  for (const e of entriesOf(backup)) {
    const existing = await (db[e.table] as { get(id: string): Promise<unknown> }).get(e.record.id);
    if (!existing) plan.added++;
    else if (stable(existing) === stable(e.record)) plan.identical++;
    else plan.conflicts.push({ kind: e.kind, id: e.record.id, name: e.record.name });
  }
  return { ok: true, plan };
}

export interface ImportOutcome {
  added: number;
  replaced: number;
  /** Conflictos que se dejaron como estaban. */
  kept: number;
}

/** Añade lo nuevo. Los conflictos solo se reemplazan si `replaceConflicts` es true (decisión explícita). */
export async function applyImport(
  db: BoatDatabase,
  backup: BackupFile,
  options: { replaceConflicts: boolean },
): Promise<ImportOutcome> {
  const outcome: ImportOutcome = { added: 0, replaced: 0, kept: 0 };
  await db.transaction('rw', db.boats, db.systems, db.locations, db.components, async () => {
    for (const e of entriesOf(backup)) {
      const table = db[e.table] as unknown as { get(id: string): Promise<unknown>; put(r: unknown): Promise<unknown> };
      const existing = await table.get(e.record.id);
      if (!existing) {
        await table.put(e.record);
        outcome.added++;
      } else if (stable(existing) !== stable(e.record)) {
        if (options.replaceConflicts) {
          await table.put(e.record);
          outcome.replaced++;
        } else outcome.kept++;
      }
    }
  });
  return outcome;
}
