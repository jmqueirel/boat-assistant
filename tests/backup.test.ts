import { describe, expect, it } from 'vitest';
import { applyImport, exportBackup, parseBackup, planImport, type BackupFile } from '../src/data/backup';
import { seedDemoData } from '../src/data/demo';
import { component, freshDb, freshRepo, location, system, T0, TEST_BOAT_ID, TEST_BOAT_NAME } from './helpers';

async function populated() {
  const ctx = await freshRepo();
  await ctx.repo.saveSystem(system('s1', { name: 'Electricidad' }));
  await ctx.repo.saveLocation(location('l1', { name: 'Pañol' }));
  await ctx.repo.saveComponent(component('c1', { name: 'Cargador', systemId: 's1', locationId: 'l1', specificationsJson: '{"V":"12"}' }));
  await ctx.repo.saveComponent(component('c2', { name: 'Borrado' }));
  await ctx.repo.deleteComponent('c2');
  return ctx;
}

const parseOk = (text: string): BackupFile => {
  const p = parseBackup(text);
  if (!p.ok) throw new Error(p.message);
  return p.backup;
};

describe('copia de seguridad', () => {
  it('exporta, valida y restaura en una base vacía (otro dispositivo)', async () => {
    const a = await populated();
    const backup = parseOk(JSON.stringify(await exportBackup(a.db, T0)));
    expect(backup).toMatchObject({ app: 'boat-assistant', schemaVersion: '0.1', exportedAt: T0.toISOString() });

    const b = await freshRepo(); // instalación nueva: solo el barco por defecto
    const plan = await planImport(b.db, backup);
    expect(plan).toMatchObject({ ok: true });
    if (!plan.ok) return;
    expect(plan.plan.conflicts).toEqual([]);
    const outcome = await applyImport(b.db, backup, { replaceConflicts: false });
    expect(outcome.kept).toBe(0);
    expect(await exportBackup(b.db, T0)).toEqual(await exportBackup(a.db, T0));
    // el componente borrado lógicamente también viaja en la copia
    expect((await b.db.components.get('c2'))!.deletedAt).not.toBeNull();
  });

  it('restaura en una instalación nueva SIN barco: la copia aporta el barco con su mismo id y nombre', async () => {
    const a = await populated();
    const backup = parseOk(JSON.stringify(await exportBackup(a.db, T0)));
    const db = freshDb(); // primera vez en este dispositivo: aún no hay ficha de barco
    const plan = await planImport(db, backup);
    expect(plan).toMatchObject({ ok: true, plan: { conflicts: [] } });
    await applyImport(db, backup, { replaceConflicts: false });
    const boat = await db.boats.toCollection().first();
    expect(boat).toMatchObject({ id: TEST_BOAT_ID, name: TEST_BOAT_NAME });
    expect(await exportBackup(db, T0)).toEqual(await exportBackup(a.db, T0));
  });

  it('NO sobrescribe en silencio: los conflictos se conservan salvo petición explícita', async () => {
    const a = await populated();
    const backup = parseOk(JSON.stringify(await exportBackup(a.db, T0)));
    // El usuario edita el sistema después de la copia
    await a.repo.saveSystem(system('s1', { name: 'Electricidad (editado hoy)' }));
    const plan = await planImport(a.db, backup);
    expect(plan.ok && plan.plan.conflicts).toEqual([{ kind: 'sistema', id: 's1', name: 'Electricidad' }]);
    const kept = await applyImport(a.db, backup, { replaceConflicts: false });
    expect(kept).toMatchObject({ added: 0, replaced: 0, kept: 1 });
    expect((await a.repo.getSystem('s1'))!.name).toBe('Electricidad (editado hoy)');
    const replaced = await applyImport(a.db, backup, { replaceConflicts: true });
    expect(replaced.replaced).toBe(1);
    expect((await a.repo.getSystem('s1'))!.name).toBe('Electricidad');
  });

  it('importar dos veces la misma copia no cambia nada', async () => {
    const a = await populated();
    const backup = parseOk(JSON.stringify(await exportBackup(a.db, T0)));
    expect(await planImport(a.db, backup)).toMatchObject({ ok: true, plan: { added: 0, conflicts: [] } });
  });

  it('rechaza archivos que no son una copia, dañados o de otro barco', async () => {
    expect(parseBackup('no json')).toMatchObject({ ok: false });
    expect(parseBackup('{"app":"Otra cosa"}')).toMatchObject({ ok: false });
    expect(parseBackup('{"app":"boat-assistant","schemaVersion":"9.0"}')).toMatchObject({ ok: false });
    const a = await populated();
    const good = await exportBackup(a.db, T0);
    const broken = { ...good, components: [{ ...good.components[0], operationalStatus: 'inventado' }] };
    expect(parseBackup(JSON.stringify(broken))).toMatchObject({ ok: false });

    const dangling = { ...good, components: [{ ...good.components[0], systemId: 'no-existe' }] };
    expect(await planImport(a.db, parseOk(JSON.stringify(dangling)))).toMatchObject({ ok: false });

    const otherBoat = { ...good, boat: { ...good.boat, id: 'otro-barco' } };
    expect(await planImport(a.db, parseOk(JSON.stringify(otherBoat)))).toMatchObject({ ok: false });
  });

  it('los datos de ejemplo se pueden exportar como cualquier otro dato', async () => {
    const { db } = await freshRepo();
    await seedDemoData(db, T0);
    const backup = await exportBackup(db, T0);
    expect(backup.components).toHaveLength(3);
    expect(parseBackup(JSON.stringify(backup)).ok).toBe(true);
  });
});
