import { describe, expect, it } from 'vitest';
import { BoatDatabase } from '../src/data/db';
import { createRepo } from '../src/data/repo';
import { clearDemoData, seedDemoData } from '../src/data/demo';
import { component, location, system, T0, TEST_BOAT_ID, TEST_BOAT_NAME } from './helpers';

/** Criterio de aceptación del Hito 1: los datos se conservan al cerrar y reabrir. */
describe('persistencia', () => {
  it('los datos sobreviven a cerrar y reabrir la base de datos', async () => {
    const name = `persist-${Date.now()}`;
    const first = new BoatDatabase(name);
    const repo1 = createRepo(first, () => T0);
    await repo1.createBoat(TEST_BOAT_NAME, TEST_BOAT_ID);
    await repo1.saveSystem(system('s1', { name: 'Propulsión' }));
    await repo1.saveLocation(location('l1', { name: 'Sala de máquinas' }));
    await repo1.saveComponent(component('c1', { name: 'Motor', systemId: 's1', locationId: 'l1' }));
    first.close();

    const second = new BoatDatabase(name);
    const repo2 = createRepo(second, () => T0);
    expect((await repo2.getSystem('s1'))!.name).toBe('Propulsión');
    expect((await repo2.getLocation('l1'))!.name).toBe('Sala de máquinas');
    const [row] = await repo2.listComponents();
    expect(row.component.name).toBe('Motor');
    expect(row.systemName).toBe('Propulsión');
    second.close();
  });
  it('las ediciones también persisten y el barco no se duplica al reabrir', async () => {
    const name = `persist2-${Date.now()}`;
    const a = new BoatDatabase(name);
    const ra = createRepo(a);
    await ra.createBoat(TEST_BOAT_NAME, TEST_BOAT_ID);
    const boat = (await ra.getBoat())!;
    await ra.saveComponent(component('c1', { name: 'Inicial' }));
    await ra.saveComponent(component('c1', { name: 'Editado' }));
    a.close();
    const b = new BoatDatabase(name);
    const rb = createRepo(b);
    expect((await rb.createBoat('Otro nombre')).ok).toBe(true); // reabrir no crea un barco nuevo
    expect((await rb.getBoat())!.id).toBe(boat.id);
    expect(await b.boats.count()).toBe(1);
    expect((await rb.getComponent('c1'))!.name).toBe('Editado');
    b.close();
  });
});

describe('datos de ejemplo', () => {
  it('se cargan sin duplicarse y se quitan sin tocar datos reales', async () => {
    const db = new BoatDatabase(`demo-${Date.now()}`);
    const repo = createRepo(db);
    await repo.createBoat(TEST_BOAT_NAME, TEST_BOAT_ID);
    await repo.saveSystem(system('real', { name: 'Mi sistema real' }));
    await repo.saveComponent(component('creal', { name: 'Mi componente real' }));
    await seedDemoData(db);
    await seedDemoData(db);
    expect(await repo.counts()).toEqual({ systems: 4, locations: 2, components: 4 });
    // un componente real colgado de un sistema de ejemplo
    await repo.saveComponent(component('creal2', { name: 'Real en sistema ejemplo', systemId: '00000000-0000-4000-8000-0000000d0001' }));
    await clearDemoData(db);
    expect(await repo.counts()).toEqual({ systems: 1, locations: 0, components: 2 });
    expect((await repo.getComponent('creal2'))!.systemId).toBeNull();
    db.close();
  });
  it('no se pueden cargar sin haber creado antes el barco', async () => {
    const db = new BoatDatabase(`demo-sin-barco-${Date.now()}`);
    await expect(seedDemoData(db)).rejects.toThrow();
    db.close();
  });
});
