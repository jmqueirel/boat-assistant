import type { BoatComponent, BoatLocation, BoatSystem } from '../domain/types';
import type { BoatDatabase } from './db';

/*
 * Datos de EJEMPLO para desarrollo. Son genéricos y ficticios (no representan equipos reales del barco),
 * llevan «(ejemplo)» en el nombre y ids fijos, de modo que `clearDemoData` elimina solo estos registros.
 */
const ID = {
  sysMotor: '00000000-0000-4000-8000-0000000d0001',
  sysElec: '00000000-0000-4000-8000-0000000d0002',
  sysAgua: '00000000-0000-4000-8000-0000000d0003',
  locMaq: '00000000-0000-4000-8000-0000000d0011',
  locPanol: '00000000-0000-4000-8000-0000000d0012',
  cmpMotor: '00000000-0000-4000-8000-0000000d0021',
  cmpBateria: '00000000-0000-4000-8000-0000000d0022',
  cmpBomba: '00000000-0000-4000-8000-0000000d0023',
} as const;

const system = (boatId: string, id: string, name: string, category: string): BoatSystem => ({
  id, boatId, name, category, parentSystemId: null, description: '',
  verificationStatus: 'unknown', notes: 'Dato de ejemplo',
});
const location = (boatId: string, id: string, name: string): BoatLocation => ({
  id, boatId, name, parentLocationId: null, description: '', notes: 'Dato de ejemplo',
});
const component = (boatId: string, id: string, name: string, systemId: string, locationId: string, now: string): BoatComponent => ({
  id, boatId, systemId, locationId, name, category: '',
  manufacturer: null, model: null, serialNumber: null, partNumber: null,
  installationDate: null, removalDate: null, operationalStatus: 'unknown', verificationStatus: 'unknown',
  specificationsJson: '{}', notes: 'Dato de ejemplo', createdAt: now, updatedAt: now, deletedAt: null,
});

export async function seedDemoData(db: BoatDatabase, now: Date = new Date()): Promise<void> {
  const boat = await db.boats.toCollection().first();
  if (!boat) throw new Error('Primero hay que crear la ficha del barco');
  const boatId = boat.id;
  const iso = now.toISOString();
  await db.transaction('rw', db.systems, db.locations, db.components, async () => {
    const add = async <T extends { id: string }>(table: { get(id: string): Promise<unknown>; add(r: T): Promise<unknown> }, r: T) => {
      if (!(await table.get(r.id))) await table.add(r);
    };
    await add(db.systems, system(boatId, ID.sysAgua, 'Agua dulce (ejemplo)', 'Fontanería'));
    await add(db.systems, system(boatId, ID.sysElec, 'Electricidad 12 V (ejemplo)', 'Electricidad'));
    await add(db.systems, system(boatId, ID.sysMotor, 'Propulsión (ejemplo)', 'Mecánica'));
    await add(db.locations, location(boatId, ID.locMaq, 'Sala de máquinas (ejemplo)'));
    await add(db.locations, location(boatId, ID.locPanol, 'Pañol de proa (ejemplo)'));
    await add(db.components, component(boatId, ID.cmpMotor, 'Motor principal (ejemplo)', ID.sysMotor, ID.locMaq, iso));
    await add(db.components, component(boatId, ID.cmpBateria, 'Batería de servicios (ejemplo)', ID.sysElec, ID.locMaq, iso));
    await add(db.components, component(boatId, ID.cmpBomba, 'Bomba de agua (ejemplo)', ID.sysAgua, ID.locPanol, iso));
  });
}

/** Elimina solo los registros de ejemplo; nunca datos reales. */
export async function clearDemoData(db: BoatDatabase): Promise<void> {
  await db.transaction('rw', db.systems, db.locations, db.components, async () => {
    const compIds = [ID.cmpMotor, ID.cmpBateria, ID.cmpBomba];
    const sysIds = [ID.sysMotor, ID.sysElec, ID.sysAgua];
    const locIds = [ID.locMaq, ID.locPanol];
    await db.components.bulkDelete(compIds);
    // Componentes reales que apuntaran a un sistema/ubicación de ejemplo: se conservan sin referencia.
    await db.components.where('systemId').anyOf(sysIds).modify({ systemId: null });
    await db.components.where('locationId').anyOf(locIds).modify({ locationId: null });
    await db.systems.where('parentSystemId').anyOf(sysIds).modify({ parentSystemId: null });
    await db.locations.where('parentLocationId').anyOf(locIds).modify({ parentLocationId: null });
    await db.systems.bulkDelete(sysIds);
    await db.locations.bulkDelete(locIds);
  });
}
