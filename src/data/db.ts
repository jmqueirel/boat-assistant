import Dexie, { type Table } from 'dexie';
import type { Boat, BoatComponent, BoatLocation, BoatSystem } from '../domain/types';

/**
 * Base de datos local (IndexedDB) — fuente de verdad. Versión 1.
 *
 * REGLA: nunca borrar ni recrear la base de datos para "arreglar" un cambio de esquema.
 * Todo cambio = añadir `this.version(N+1).stores({...}).upgrade(...)` con su migración y su prueba.
 * Nota: IndexedDB no indexa `null`; por eso `deletedAt`/`parent*Id` se filtran en código.
 */
export class BoatDatabase extends Dexie {
  declare boats: Table<Boat, string>;
  declare systems: Table<BoatSystem, string>;
  declare locations: Table<BoatLocation, string>;
  declare components: Table<BoatComponent, string>;

  constructor(name = 'boat-assistant') {
    super(name);
    this.version(1).stores({
      boats: 'id',
      systems: 'id, boatId, parentSystemId, name',
      locations: 'id, boatId, parentLocationId, name',
      components: 'id, boatId, systemId, locationId, name, operationalStatus',
    });
  }
}
