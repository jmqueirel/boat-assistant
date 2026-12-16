import { useState } from 'react';
import { useLiveQuery } from 'dexie-react-hooks';
import { useNavigate, useParams, Link } from 'react-router-dom';
import { Pencil } from 'lucide-react';
import { repo } from '../data';
import { newId, VERIFICATION_STATUSES, type BoatSystem, type VerificationStatus } from '../domain/types';
import { descendantIds, flattenTree } from '../domain/tree';
import type { FieldErrors } from '../domain/validation';
import { DeleteAction } from '../ui/DeleteAction';
import { useForm, useGoBack, useLoadOnce } from '../ui/hooks';
import { VERIFICATION_HINT, VERIFICATION_LABEL } from '../ui/labels';
import { Button, Empty, Fab, LinkButton, Loading, Page, Row, SelectField, Section, TextField, Value } from '../ui/kit';
import { ComponentRow } from './Components';

export function SystemsList() {
  const systems = useLiveQuery(() => repo.listSystems(), []);
  if (!systems) return <Page title="Sistemas" hasTabs><Loading /></Page>;
  const tree = flattenTree(systems, (s) => s.id, (s) => s.parentSystemId, (s) => s.name);
  return (
    <Page title="Sistemas" hasTabs>
      {tree.length === 0 ? (
        <Empty title="Aún no hay sistemas" text="Un sistema agrupa componentes: motor, electricidad 12 V, agua dulce…">
          <LinkButton to="/sistemas/nuevo" variant="primary">Crear el primero</LinkButton>
        </Empty>
      ) : (
        <div className="list">
          {tree.map(({ item, depth }) => (
            <Row key={item.id} to={`/sistemas/${item.id}`} title={item.name} subtitle={item.category || undefined} indent={depth} />
          ))}
        </div>
      )}
      <Fab to="/sistemas/nuevo" label="Nuevo sistema" />
    </Page>
  );
}

export function SystemDetail() {
  const { id = '' } = useParams();
  const navigate = useNavigate();
  const system = useLiveQuery(async () => (await repo.getSystem(id)) ?? null, [id]);
  const all = useLiveQuery(() => repo.listSystems(), []);
  const components = useLiveQuery(() => repo.listComponentsBySystem(id), [id]);

  if (system === undefined || !all || !components) return <Page title="Sistema" back="/sistemas"><Loading /></Page>;
  if (system === null) return <Page title="Sistema" back="/sistemas"><Empty title="Este sistema ya no existe" /></Page>;

  const parent = all.find((s) => s.id === system.parentSystemId);
  const children = all.filter((s) => s.parentSystemId === system.id);
  return (
    <Page
      title={system.name}
      back="/sistemas"
      actions={<Link to={`/sistemas/${id}/editar`} className="icon-btn on-dark" aria-label="Editar sistema"><Pencil size={20} /></Link>}
    >
      <dl className="values">
        <Value label="Categoría" value={system.category} />
        <Value label="Pertenece a" value={parent ? <Link to={`/sistemas/${parent.id}`}>{parent.name}</Link> : null} />
        <Value label="Verificación" value={<span className={`chip chip-v-${system.verificationStatus}`}>{VERIFICATION_LABEL[system.verificationStatus]}</span>} />
        <Value label="Descripción" value={system.description} />
        <Value label="Notas" value={system.notes} />
      </dl>

      {children.length > 0 && (
        <Section title={`Subsistemas (${children.length})`}>
          <div className="list">{children.map((c) => <Row key={c.id} to={`/sistemas/${c.id}`} title={c.name} subtitle={c.category || undefined} />)}</div>
        </Section>
      )}

      <Section title={`Componentes (${components.length})`} action={<Link className="link" to={`/componentes/nuevo?sistema=${id}`}>+ Añadir</Link>}>
        {components.length === 0 ? <p className="muted pad">Este sistema aún no tiene componentes.</p> : (
          <div className="list">{components.map((c) => <ComponentRow key={c.component.id} summary={c} showSystem={false} />)}</div>
        )}
      </Section>

      <div className="danger-zone">
        <DeleteAction what="sistema" name={system.name} run={() => repo.deleteSystem(id)} onDeleted={() => navigate('/sistemas', { replace: true })} />
      </div>
    </Page>
  );
}

export function SystemForm() {
  const { id } = useParams();
  const loaded = useLoadOnce(async () => {
    const [existing, all] = await Promise.all([id ? repo.getSystem(id) : Promise.resolve(undefined), repo.listSystems()]);
    return { existing: existing ?? null, all };
  }, [id]);
  const title = id ? 'Editar sistema' : 'Nuevo sistema';
  return (
    <Page title={title} back={id ? `/sistemas/${id}` : '/sistemas'}>
      {loaded.status === 'loading' ? <Loading /> : id && !loaded.data.existing ? <Empty title="Este sistema ya no existe" /> : <Inner existing={loaded.data.existing} all={loaded.data.all} />}
    </Page>
  );
}

function Inner({ existing, all }: { existing: BoatSystem | null; all: BoatSystem[] }) {
  const navigate = useNavigate();
  const back = useGoBack(existing ? `/sistemas/${existing.id}` : '/sistemas');
  const { values, set } = useForm({
    name: existing?.name ?? '',
    category: existing?.category ?? '',
    parentSystemId: existing?.parentSystemId ?? '',
    description: existing?.description ?? '',
    verificationStatus: (existing?.verificationStatus ?? 'reported') as VerificationStatus,
    notes: existing?.notes ?? '',
  });
  const [errors, setErrors] = useState<FieldErrors>({});

  const blocked = existing ? descendantIds(all, existing.id, (s) => s.id, (s) => s.parentSystemId) : new Set<string>();
  const parents = flattenTree(all.filter((s) => s.id !== existing?.id && !blocked.has(s.id)), (s) => s.id, (s) => s.parentSystemId, (s) => s.name);

  async function submit() {
    const id = existing?.id ?? newId();
    const result = await repo.saveSystem({
      id,
      boatId: existing?.boatId ?? (await repo.getBoat())!.id,
      name: values.name.trim(),
      category: values.category.trim(),
      parentSystemId: values.parentSystemId || null,
      description: values.description,
      verificationStatus: values.verificationStatus,
      notes: values.notes,
    });
    if (result.ok) navigate(`/sistemas/${result.id}`, { replace: true });
    else setErrors(result.errors);
  }

  return (
    <form className="form" onSubmit={(e) => { e.preventDefault(); void submit(); }}>
      <TextField label="Nombre" name="name" value={values.name} onChange={(v) => set('name', v)} error={errors.name} autoFocus={!existing} />
      <TextField label="Categoría" name="category" value={values.category} onChange={(v) => set('category', v)} error={errors.category} hint="Opcional: Mecánica, Electricidad, Fontanería…" />
      <SelectField
        label="Pertenece a"
        name="parentSystemId"
        value={values.parentSystemId}
        onChange={(v) => set('parentSystemId', v)}
        error={errors.parentId}
        options={[{ value: '', label: '— Ninguno (sistema principal) —' }, ...parents.map(({ item, depth }) => ({ value: item.id, label: '  '.repeat(depth) + item.name }))]}
      />
      <SelectField
        label="Verificación del dato"
        name="verificationStatus"
        value={values.verificationStatus}
        onChange={(v) => set('verificationStatus', v as VerificationStatus)}
        hint={VERIFICATION_HINT}
        options={VERIFICATION_STATUSES.map((s) => ({ value: s, label: VERIFICATION_LABEL[s] }))}
      />
      <TextField label="Descripción" name="description" multiline value={values.description} onChange={(v) => set('description', v)} error={errors.description} />
      <TextField label="Notas" name="notes" multiline value={values.notes} onChange={(v) => set('notes', v)} error={errors.notes} />
      <div className="form-actions">
        <Button variant="ghost" onClick={back}>Cancelar</Button>
        <Button type="submit">Guardar</Button>
      </div>
    </form>
  );
}
