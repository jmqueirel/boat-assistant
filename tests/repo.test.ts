import { describe, expect, it } from 'vitest';
import { createRepo } from '../src/data/repo';
import { component, freshDb, freshRepo, location, system, T0, TEST_BOAT_ID, TEST_BOAT_NAME } from './helpers';

describe('barco', () => {
  it('se crea solo con el nombre que se le da y no inventa nada más', async () => {
    const { repo, db } = await freshRepo();
    expect(await db.boats.count()).toBe(1);
    expect(await repo.getBoat()).toMatchObject({ name: TEST_BOAT_NAME, manufacturer: null, model: null, year: null, lengthMeters: null, homePort: null });
  });
  it('sin id explícito recibe un UUID propio distinto en cada instalación', async () => {
    const a = await freshRepo();
    const b = { db: freshDb() };
    const r1 = await createRepo(b.db).createBoat('  Otro barco  ');
    expect(r1.ok && r1.id).toMatch(/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/);
    expect((await createRepo(b.db).getBoat())!.name).toBe('Otro barco');
    expect((await createRepo(b.db).getBoat())!.id).not.toBe((await a.repo.getBoat())!.id);
  });
  it('exige nombre y no crea nada si falta', async () => {
    const db = freshDb();
    const repo = createRepo(db);
    expect(await repo.createBoat('   ')).toMatchObject({ ok: false, errors: { name: 'required' } });
    expect(await db.boats.count()).toBe(0);
    expect(await repo.getBoat()).toBeUndefined();
  });
  it('crearlo dos veces no duplica ni cambia el barco existente', async () => {
    const { repo, db } = await freshRepo();
    const again = await repo.createBoat('Nombre distinto');
    expect(again).toEqual({ ok: true, id: TEST_BOAT_ID });
    expect(await db.boats.count()).toBe(1);
    expect((await repo.getBoat())!.name).toBe(TEST_BOAT_NAME);
  });
  it('se puede editar y valida', async () => {
    const { repo } = await freshRepo();
    const boat = (await repo.getBoat())!;
    expect(await repo.saveBoat({ ...boat, name: '' })).toMatchObject({ ok: false, errors: { name: 'required' } });
    expect(await repo.saveBoat({ ...boat, homePort: 'Port X', year: 2000 })).toMatchObject({ ok: true });
    expect((await repo.getBoat())!.homePort).toBe('Port X');
  });
});

describe('sistemas', () => {
  it('crea y luego actualiza el mismo registro', async () => {
    const { repo } = await freshRepo();
    expect((await repo.saveSystem(system('s1', { name: 'Motor' }))).ok).toBe(true);
    expect((await repo.saveSystem(system('s1', { name: 'Motor principal' }))).ok).toBe(true);
    expect(await repo.listSystems()).toHaveLength(1);
    expect((await repo.getSystem('s1'))!.name).toBe('Motor principal');
  });
  it('rechaza nombre vacío y padre inexistente', async () => {
    const { repo } = await freshRepo();
    expect(await repo.saveSystem(system('s1', { name: '  ' }))).toMatchObject({ ok: false, errors: { name: 'required' } });
    expect(await repo.saveSystem(system('s1', { parentSystemId: 'fantasma' }))).toMatchObject({ ok: false, errors: { parentId: 'not_found' } });
  });
  it('impide ciclos (propio padre o colgar de un descendiente)', async () => {
    const { repo } = await freshRepo();
    await repo.saveSystem(system('a'));
    await repo.saveSystem(system('b', { parentSystemId: 'a' }));
    await repo.saveSystem(system('c', { parentSystemId: 'b' }));
    expect(await repo.saveSystem(system('a', { parentSystemId: 'a' }))).toMatchObject({ ok: false, errors: { parentId: 'cycle' } });
    expect(await repo.saveSystem(system('a', { parentSystemId: 'c' }))).toMatchObject({ ok: false, errors: { parentId: 'cycle' } });
    expect((await repo.getSystem('a'))!.parentSystemId).toBeNull();
  });
  it('no se borra con subsistemas o componentes activos', async () => {
    const { repo } = await freshRepo();
    await repo.saveSystem(system('s1'));
    await repo.saveSystem(system('s2', { parentSystemId: 's1' }));
    await repo.saveComponent(component('c1', { systemId: 's2' }));
    expect(await repo.deleteSystem('s1')).toEqual({ ok: false, reason: 'has_children' });
    expect(await repo.deleteSystem('s2')).toEqual({ ok: false, reason: 'has_components' });
    expect(await repo.deleteSystem('nada')).toEqual({ ok: false, reason: 'not_found' });
    expect(await repo.getSystem('s2')).toBeDefined();
  });
});

describe('ubicaciones', () => {
  it('ciclos rechazados y borrado protegido', async () => {
    const { repo } = await freshRepo();
    await repo.saveLocation(location('l1', { name: 'Sala de máquinas' }));
    await repo.saveLocation(location('l2', { parentLocationId: 'l1' }));
    expect(await repo.saveLocation(location('l1', { parentLocationId: 'l2' }))).toMatchObject({ ok: false, errors: { parentId: 'cycle' } });
    await repo.saveComponent(component('c1', { locationId: 'l2' }));
    expect(await repo.deleteLocation('l1')).toEqual({ ok: false, reason: 'has_children' });
    expect(await repo.deleteLocation('l2')).toEqual({ ok: false, reason: 'has_components' });
  });
});

describe('componentes', () => {
  it('al crear fija createdAt/updatedAt y respeta la verificación recibida', async () => {
    const { repo } = await freshRepo();
    await repo.saveComponent(component('c1', { verificationStatus: 'proposed' }));
    const saved = (await repo.getComponent('c1'))!;
    expect(saved.createdAt).toBe(T0.toISOString());
    expect(saved.updatedAt).toBe(T0.toISOString());
    // Una propuesta NUNCA se convierte sola en dato confirmado ni en componente operativo.
    expect(saved.verificationStatus).toBe('proposed');
    expect(saved.operationalStatus).toBe('unknown');
  });
  it('al editar conserva createdAt y actualiza updatedAt', async () => {
    let now = T0;
    const { repo } = await freshRepo(() => now);
    await repo.saveComponent(component('c1'));
    now = new Date(T0.getTime() + 3_600_000);
    await repo.saveComponent(component('c1', { name: 'Renombrado' }));
    const saved = (await repo.getComponent('c1'))!;
    expect(saved.createdAt).toBe(T0.toISOString());
    expect(saved.updatedAt).toBe(now.toISOString());
    expect(saved.name).toBe('Renombrado');
  });
  it('valida campos y referencias; no guarda nada si hay errores', async () => {
    const { repo, db } = await freshRepo();
    const r = await repo.saveComponent(component('c1', {
      name: '', systemId: 'no-existe', locationId: 'tampoco', installationDate: '2024-05-01',
      removalDate: '2023-01-01', specificationsJson: '[no]',
    }));
    expect(r).toMatchObject({ ok: false, errors: {
      name: 'required', systemId: 'not_found', locationId: 'not_found', removalDate: 'date_order', specifications: 'invalid_format',
    } });
    expect(await db.components.count()).toBe(0);
  });
  it('borrado lógico: desaparece de las listas pero el registro sigue existiendo', async () => {
    const { repo, db } = await freshRepo();
    await repo.saveSystem(system('s1'));
    await repo.saveComponent(component('c1', { systemId: 's1' }));
    expect(await repo.deleteComponent('c1')).toEqual({ ok: true });
    expect(await repo.listComponents()).toHaveLength(0);
    expect(await repo.getComponentSummary('c1')).toBeUndefined();
    expect((await db.components.get('c1'))!.deletedAt).toBe(T0.toISOString());
    expect(await repo.deleteComponent('c1')).toEqual({ ok: false, reason: 'not_found' });
    // un componente borrado ya no bloquea el borrado de su sistema, y no se pierde
    expect(await repo.deleteSystem('s1')).toEqual({ ok: true });
    expect((await db.components.get('c1'))!.systemId).toBeNull();
  });
  it('editar un componente borrado no lo resucita', async () => {
    const { repo } = await freshRepo();
    await repo.saveComponent(component('c1'));
    await repo.deleteComponent('c1');
    await repo.saveComponent(component('c1', { name: 'x' }));
    expect((await repo.getComponent('c1'))!.deletedAt).not.toBeNull();
  });
  it('la lista trae los nombres de sistema y ubicación', async () => {
    const { repo } = await freshRepo();
    await repo.saveSystem(system('s1', { name: 'Electricidad' }));
    await repo.saveLocation(location('l1', { name: 'Pañol de proa' }));
    await repo.saveComponent(component('c1', { name: 'Cargador', systemId: 's1', locationId: 'l1' }));
    const [row] = await repo.listComponents();
    expect(row).toMatchObject({ systemName: 'Electricidad', locationName: 'Pañol de proa' });
    expect(await repo.listComponentsBySystem('s1')).toHaveLength(1);
    expect(await repo.counts()).toEqual({ systems: 1, locations: 1, components: 1 });
  });
});

describe('búsqueda', () => {
  it('encuentra por nombre, ubicación, especificaciones, ignorando acentos y mayúsculas', async () => {
    const { repo } = await freshRepo();
    await repo.saveLocation(location('l1', { name: 'Sala de máquinas' }));
    await repo.saveComponent(component('c1', { name: 'Alternador', locationId: 'l1', specificationsJson: '{"Salida":"90 A"}' }));
    await repo.saveComponent(component('c2', { name: 'Ancla 100% galvanizada' }));
    const names = async (q: string) => (await repo.search(q)).components.map((c) => c.component.name);
    expect(await names('ALTERNA')).toEqual(['Alternador']);
    expect(await names('maquinas')).toEqual(['Alternador']);
    expect(await names('90 a')).toEqual(['Alternador']);
    expect(await names('100%')).toEqual(['Ancla 100% galvanizada']);
    expect((await repo.search('   ')).components).toEqual([]);
    expect((await repo.search('sala')).locations).toHaveLength(1);
  });
  it('un componente borrado no aparece en la búsqueda', async () => {
    const { repo } = await freshRepo();
    await repo.saveComponent(component('c1', { name: 'Fantasma' }));
    await repo.deleteComponent('c1');
    expect((await repo.search('fantasma')).components).toEqual([]);
  });
});
