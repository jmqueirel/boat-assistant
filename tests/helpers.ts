import { BoatDatabase } from '../src/data/db';
import { createRepo } from '../src/data/repo';
import { type BoatComponent, type BoatLocation, type BoatSystem } from '../src/domain/types';

/** Id fijo solo para las pruebas (en la app cada barco recibe uno aleatorio). */
export const TEST_BOAT_ID = '00000000-0000-4000-8000-00000000b0a7';
export const TEST_BOAT_NAME = 'Barco de prueba';

let counter = 0;
export const T0 = new Date('2026-12-14T10:00:00.000Z');

export function freshDb(name = `test-${Date.now()}-${counter++}`) {
  return new BoatDatabase(name);
}

export async function freshRepo(clock: () => Date = () => T0) {
  const db = freshDb();
  const repo = createRepo(db, clock);
  await repo.createBoat(TEST_BOAT_NAME, TEST_BOAT_ID);
  return { db, repo };
}

export const system = (id: string, over: Partial<BoatSystem> = {}): BoatSystem => ({
  id, boatId: TEST_BOAT_ID, name: `Sistema ${id}`, category: '', parentSystemId: null,
  description: '', verificationStatus: 'reported', notes: '', ...over,
});

export const location = (id: string, over: Partial<BoatLocation> = {}): BoatLocation => ({
  id, boatId: TEST_BOAT_ID, name: `Ubicación ${id}`, parentLocationId: null, description: '', notes: '', ...over,
});

export const component = (id: string, over: Partial<BoatComponent> = {}): BoatComponent => ({
  id, boatId: TEST_BOAT_ID, systemId: null, locationId: null, name: `Componente ${id}`, category: '',
  manufacturer: null, model: null, serialNumber: null, partNumber: null, installationDate: null, removalDate: null,
  operationalStatus: 'unknown', verificationStatus: 'reported', specificationsJson: '{}', notes: '',
  createdAt: '1970-01-01T00:00:00.000Z', updatedAt: '1970-01-01T00:00:00.000Z', deletedAt: null, ...over,
});
