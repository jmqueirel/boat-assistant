import { useState } from 'react';
import { useLiveQuery } from 'dexie-react-hooks';
import { useNavigate, useParams } from 'react-router-dom';
import { repo } from '../data';
import { newId, type BoatLocation } from '../domain/types';
import { descendantIds, flattenTree } from '../domain/tree';
import type { FieldErrors } from '../domain/validation';
import { DeleteAction } from '../ui/DeleteAction';
import { useForm, useGoBack, useLoadOnce } from '../ui/hooks';
import { Button, Empty, Fab, LinkButton, Loading, Page, Row, SelectField, Section, TextField } from '../ui/kit';
import { ComponentRow } from './Components';

export function LocationsList() {
  const locations = useLiveQuery(() => repo.listLocations(), []);
  if (!locations) return <Page title="Ubicaciones" back="/"><Loading /></Page>;
  const tree = flattenTree(locations, (l) => l.id, (l) => l.parentLocationId, (l) => l.name);
  return (
    <Page title="Ubicaciones" back="/">
      {tree.length === 0 ? (
        <Empty title="Aún no hay ubicaciones" text="Dónde está cada cosa: sala de máquinas, pañol de proa, bajo la litera…">
          <LinkButton to="/ubicaciones/nueva" variant="primary">Añadir la primera</LinkButton>
        </Empty>
      ) : (
        <div className="list">{tree.map(({ item, depth }) => <Row key={item.id} to={`/ubicaciones/${item.id}`} title={item.name} subtitle={item.description || undefined} indent={depth} />)}</div>
      )}
      <Fab to="/ubicaciones/nueva" label="Nueva ubicación" />
    </Page>
  );
}

export function LocationForm() {
  const { id } = useParams();
  const loaded = useLoadOnce(async () => {
    const [existing, all] = await Promise.all([id ? repo.getLocation(id) : Promise.resolve(undefined), repo.listLocations()]);
    return { existing: existing ?? null, all };
  }, [id]);
  return (
    <Page title={id ? 'Ubicación' : 'Nueva ubicación'} back="/ubicaciones">
      {loaded.status === 'loading' ? <Loading /> : id && !loaded.data.existing ? <Empty title="Esta ubicación ya no existe" /> : <Inner existing={loaded.data.existing} all={loaded.data.all} />}
    </Page>
  );
}

function Inner({ existing, all }: { existing: BoatLocation | null; all: BoatLocation[] }) {
  const navigate = useNavigate();
  const back = useGoBack('/ubicaciones');
  const here = useLiveQuery(() => (existing ? repo.listComponents().then((rows) => rows.filter((r) => r.component.locationId === existing.id)) : Promise.resolve([])), [existing?.id]);
  const { values, set } = useForm({
    name: existing?.name ?? '',
    parentLocationId: existing?.parentLocationId ?? '',
    description: existing?.description ?? '',
    notes: existing?.notes ?? '',
  });
  const [errors, setErrors] = useState<FieldErrors>({});

  const blocked = existing ? descendantIds(all, existing.id, (l) => l.id, (l) => l.parentLocationId) : new Set<string>();
  const parents = flattenTree(all.filter((l) => l.id !== existing?.id && !blocked.has(l.id)), (l) => l.id, (l) => l.parentLocationId, (l) => l.name);

  async function submit() {
    const result = await repo.saveLocation({
      id: existing?.id ?? newId(),
      boatId: existing?.boatId ?? (await repo.getBoat())!.id,
      name: values.name.trim(),
      parentLocationId: values.parentLocationId || null,
      description: values.description,
      notes: values.notes,
    });
    if (result.ok) back();
    else setErrors(result.errors);
  }

  return (
    <>
      <form className="form" onSubmit={(e) => { e.preventDefault(); void submit(); }}>
        <TextField label="Nombre" name="name" value={values.name} onChange={(v) => set('name', v)} error={errors.name} autoFocus={!existing} />
        <SelectField
          label="Dentro de"
          name="parentLocationId"
          value={values.parentLocationId}
          onChange={(v) => set('parentLocationId', v)}
          error={errors.parentId}
          options={[{ value: '', label: '— Ninguna (ubicación principal) —' }, ...parents.map(({ item, depth }) => ({ value: item.id, label: '  '.repeat(depth) + item.name }))]}
        />
        <TextField label="Descripción" name="description" multiline value={values.description} onChange={(v) => set('description', v)} error={errors.description} />
        <TextField label="Notas" name="notes" multiline value={values.notes} onChange={(v) => set('notes', v)} error={errors.notes} />
        <div className="form-actions">
          <Button variant="ghost" onClick={back}>Cancelar</Button>
          <Button type="submit">Guardar</Button>
        </div>
      </form>
      {existing && (
        <>
          <Section title={`Guardado aquí (${here?.length ?? 0})`}>
            {here && here.length > 0 ? <div className="list">{here.map((r) => <ComponentRow key={r.component.id} summary={r} />)}</div> : <p className="muted pad">Nada asignado a esta ubicación.</p>}
          </Section>
          <div className="danger-zone">
            <DeleteAction what="ubicación" name={existing.name} run={() => repo.deleteLocation(existing.id)} onDeleted={() => navigate('/ubicaciones', { replace: true })} />
          </div>
        </>
      )}
    </>
  );
}
