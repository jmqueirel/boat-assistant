import { newId, type Boat, type BoatComponent, type BoatLocation, type BoatSystem, type ComponentSummary } from '../domain/types';
import { decodeSpecifications } from '../domain/specifications';
import {
  hasErrors,
  validateBoat,
  validateComponentFields,
  validateLocationFields,
  validateSystemFields,
  type FieldErrors,
} from '../domain/validation';
import type { BoatDatabase } from './db';

export type SaveResult = { ok: true; id: string } | { ok: false; errors: FieldErrors };
export type DeleteResult = { ok: true } | { ok: false; reason: 'not_found' | 'has_children' | 'has_components' };

export interface SearchResults {
  components: ComponentSummary[];
  systems: BoatSystem[];
  locations: BoatLocation[];
}

const collator = new Intl.Collator('es', { sensitivity: 'base' });
const byName = <T extends { name: string }>(a: T, b: T) => collator.compare(a.name, b.name);

/** Minúsculas y sin acentos, para buscar "maquinas" y encontrar "Sala de máquinas". */
export function normalizeText(s: string): string {
  return s.normalize('NFD').replace(/\p{Diacritic}/gu, '').toLowerCase().trim();
}

/** Reglas de negocio sobre la base de datos. `clock` se inyecta para poder probar las marcas de tiempo. */
export function createRepo(db: BoatDatabase, clock: () => Date = () => new Date()) {
  // ───────────── Barco ─────────────
  /**
   * Crea la ficha del barco la primera vez, solo con el nombre que da la persona (no se inventa nada más).
   * Si ya hay un barco no hace nada y devuelve el existente. `id` solo se fija desde las pruebas.
   */
  async function createBoat(name: string, id: string = newId()): Promise<SaveResult> {
    const boat: Boat = {
      id,
      name: name.trim(),
      manufacturer: null,
      model: null,
      year: null,
      lengthMeters: null,
      homePort: null,
      registration: null,
      notes: '',
    };
    const errors = validateBoat(boat, clock());
    if (hasErrors(errors)) return { ok: false, errors };
    return db.transaction('rw', db.boats, async (): Promise<SaveResult> => {
      const existing = await db.boats.toCollection().first();
      if (existing) return { ok: true, id: existing.id };
      await db.boats.add(boat);
      return { ok: true, id };
    });
  }

  const getBoat = () => db.boats.toCollection().first();

  async function saveBoat(boat: Boat): Promise<SaveResult> {
    const errors = validateBoat(boat, clock());
    if (hasErrors(errors)) return { ok: false, errors };
    if (!(await db.boats.get(boat.id))) return { ok: false, errors: { name: 'not_found' } };
    await db.boats.put(boat);
    return { ok: true, id: boat.id };
  }

  // ───────────── Sistemas ─────────────
  const listSystems = async () => (await db.systems.toArray()).sort(byName);
  const getSystem = (id: string) => db.systems.get(id);

  async function saveSystem(system: BoatSystem): Promise<SaveResult> {
    const errors = validateSystemFields(system);
    return db.transaction('rw', db.systems, async (): Promise<SaveResult> => {
      if (system.parentSystemId !== null) {
        const parent = await db.systems.get(system.parentSystemId);
        if (!parent || parent.boatId !== system.boatId) errors.parentId = 'not_found';
        else if (await createsCycle(system.id, parent, (id) => db.systems.get(id), (s) => s.parentSystemId)) {
          errors.parentId = 'cycle';
        }
      }
      if (hasErrors(errors)) return { ok: false, errors };
      await db.systems.put(system);
      return { ok: true, id: system.id };
    });
  }

  /** Un sistema solo se elimina si no tiene subsistemas ni componentes activos. */
  async function deleteSystem(id: string): Promise<DeleteResult> {
    return db.transaction('rw', db.systems, db.components, async (): Promise<DeleteResult> => {
      if (!(await db.systems.get(id))) return { ok: false, reason: 'not_found' };
      if ((await db.systems.where('parentSystemId').equals(id).count()) > 0) return { ok: false, reason: 'has_children' };
      const linked = await db.components.where('systemId').equals(id).toArray();
      if (linked.some((c) => c.deletedAt === null)) return { ok: false, reason: 'has_components' };
      // Componentes ya borrados (lógicamente): se conservan, sin referencia al sistema.
      await db.components.where('systemId').equals(id).modify({ systemId: null });
      await db.systems.delete(id);
      return { ok: true };
    });
  }

  // ───────────── Ubicaciones ─────────────
  const listLocations = async () => (await db.locations.toArray()).sort(byName);
  const getLocation = (id: string) => db.locations.get(id);

  async function saveLocation(location: BoatLocation): Promise<SaveResult> {
    const errors = validateLocationFields(location);
    return db.transaction('rw', db.locations, async (): Promise<SaveResult> => {
      if (location.parentLocationId !== null) {
        const parent = await db.locations.get(location.parentLocationId);
        if (!parent || parent.boatId !== location.boatId) errors.parentId = 'not_found';
        else if (await createsCycle(location.id, parent, (id) => db.locations.get(id), (l) => l.parentLocationId)) {
          errors.parentId = 'cycle';
        }
      }
      if (hasErrors(errors)) return { ok: false, errors };
      await db.locations.put(location);
      return { ok: true, id: location.id };
    });
  }

  async function deleteLocation(id: string): Promise<DeleteResult> {
    return db.transaction('rw', db.locations, db.components, async (): Promise<DeleteResult> => {
      if (!(await db.locations.get(id))) return { ok: false, reason: 'not_found' };
      if ((await db.locations.where('parentLocationId').equals(id).count()) > 0) return { ok: false, reason: 'has_children' };
      const linked = await db.components.where('locationId').equals(id).toArray();
      if (linked.some((c) => c.deletedAt === null)) return { ok: false, reason: 'has_components' };
      await db.components.where('locationId').equals(id).modify({ locationId: null });
      await db.locations.delete(id);
      return { ok: true };
    });
  }

  // ───────────── Componentes ─────────────
  async function summarize(components: BoatComponent[]): Promise<ComponentSummary[]> {
    const [systems, locations] = await Promise.all([db.systems.toArray(), db.locations.toArray()]);
    const systemName = new Map(systems.map((s) => [s.id, s.name]));
    const locationName = new Map(locations.map((l) => [l.id, l.name]));
    return components.sort(byName).map((component) => ({
      component,
      systemName: component.systemId ? (systemName.get(component.systemId) ?? null) : null,
      locationName: component.locationId ? (locationName.get(component.locationId) ?? null) : null,
    }));
  }

  const activeComponents = async () => (await db.components.toArray()).filter((c) => c.deletedAt === null);

  const listComponents = async () => summarize(await activeComponents());

  async function listComponentsBySystem(systemId: string) {
    const rows = await db.components.where('systemId').equals(systemId).toArray();
    return summarize(rows.filter((c) => c.deletedAt === null));
  }

  /** Incluye borrados (uso interno de edición); la interfaz solo llega a componentes activos. */
  const getComponent = (id: string) => db.components.get(id);

  async function getComponentSummary(id: string): Promise<ComponentSummary | undefined> {
    const c = await db.components.get(id);
    if (!c || c.deletedAt !== null) return undefined;
    return (await summarize([c]))[0];
  }

  /**
   * Crea o actualiza. Gestiona createdAt/updatedAt (el llamante no los controla), valida campos,
   * fechas, especificaciones y que sistema/ubicación existan en el mismo barco.
   * Nunca cambia por su cuenta el estado de verificación.
   */
  async function saveComponent(component: BoatComponent): Promise<SaveResult> {
    const errors = validateComponentFields(component);
    return db.transaction('rw', db.components, db.systems, db.locations, async (): Promise<SaveResult> => {
      if (component.systemId !== null) {
        const s = await db.systems.get(component.systemId);
        if (!s || s.boatId !== component.boatId) errors.systemId = 'not_found';
      }
      if (component.locationId !== null) {
        const l = await db.locations.get(component.locationId);
        if (!l || l.boatId !== component.boatId) errors.locationId = 'not_found';
      }
      if (hasErrors(errors)) return { ok: false, errors };
      const now = clock().toISOString();
      const existing = await db.components.get(component.id);
      await db.components.put({
        ...component,
        createdAt: existing?.createdAt ?? now,
        updatedAt: now,
        deletedAt: existing?.deletedAt ?? null,
      });
      return { ok: true, id: component.id };
    });
  }

  /** Borrado lógico (rellena deletedAt). */
  async function deleteComponent(id: string): Promise<DeleteResult> {
    const existing = await db.components.get(id);
    if (!existing || existing.deletedAt !== null) return { ok: false, reason: 'not_found' };
    const now = clock().toISOString();
    await db.components.update(id, { deletedAt: now, updatedAt: now });
    return { ok: true };
  }

  // ───────────── Resumen y búsqueda ─────────────
  async function counts() {
    const [systems, locations, components] = await Promise.all([
      db.systems.count(),
      db.locations.count(),
      activeComponents().then((c) => c.length),
    ]);
    return { systems, locations, components };
  }

  /** Búsqueda local sin red; ignora mayúsculas y acentos. */
  async function search(query: string): Promise<SearchResults> {
    const q = normalizeText(query);
    if (q === '') return { components: [], systems: [], locations: [] };
    const has = (...fields: Array<string | null | undefined>) => fields.some((f) => f && normalizeText(f).includes(q));
    const [summaries, systems, locations] = await Promise.all([listComponents(), listSystems(), listLocations()]);
    return {
      components: summaries.filter(({ component: c, systemName, locationName }) =>
        has(
          c.name, c.category, c.manufacturer, c.model, c.serialNumber, c.partNumber, c.notes,
          systemName, locationName, ...decodeSpecifications(c.specificationsJson).flat(),
        ),
      ),
      systems: systems.filter((s) => has(s.name, s.category, s.description)),
      locations: locations.filter((l) => has(l.name, l.description)),
    };
  }

  return {
    createBoat, getBoat, saveBoat,
    listSystems, getSystem, saveSystem, deleteSystem,
    listLocations, getLocation, saveLocation, deleteLocation,
    listComponents, listComponentsBySystem, getComponent, getComponentSummary, saveComponent, deleteComponent,
    counts, search,
  };
}

export type Repo = ReturnType<typeof createRepo>;

/** true si `selfId` aparece subiendo por la cadena de padres desde `parent` (o es el propio padre). */
async function createsCycle<T extends { id: string }>(
  selfId: string,
  parent: T,
  get: (id: string) => Promise<T | undefined>,
  parentOf: (t: T) => string | null,
): Promise<boolean> {
  const visited = new Set<string>();
  let current: T | undefined = parent;
  while (current && !visited.has(current.id)) {
    if (current.id === selfId) return true;
    visited.add(current.id);
    const next = parentOf(current);
    current = next === null ? undefined : await get(next);
  }
  return false;
}
