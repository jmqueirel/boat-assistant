import { useState } from 'react';
import { useLiveQuery } from 'dexie-react-hooks';
import { Link, useNavigate, useParams, useSearchParams } from 'react-router-dom';
import { Pencil } from 'lucide-react';
import { repo } from '../data';
import {
  newId,
  OPERATIONAL_STATUSES,
  VERIFICATION_STATUSES,
  type BoatComponent,
  type BoatLocation,
  type BoatSystem,
  type ComponentSummary,
  type OperationalStatus,
  type VerificationStatus,
} from '../domain/types';
import { encodeSpecifications, decodeSpecifications, parseSpecificationLines, specificationsToLines } from '../domain/specifications';
import { flattenTree } from '../domain/tree';
import type { FieldErrors } from '../domain/validation';
import { DeleteAction } from '../ui/DeleteAction';
import { useForm, useGoBack, useLoadOnce } from '../ui/hooks';
import { formatDate, OPERATIONAL_LABEL, VERIFICATION_HINT, VERIFICATION_LABEL } from '../ui/labels';
import { Button, Empty, Fab, LinkButton, Loading, Page, Row, SelectField, Section, TextField, Value } from '../ui/kit';

export function ComponentRow({ summary, showSystem = true }: { summary: ComponentSummary; showSystem?: boolean }) {
  const c = summary.component;
  const where = [showSystem ? summary.systemName : null, summary.locationName].filter(Boolean).join(' · ');
  return (
    <Row
      to={`/componentes/${c.id}`}
      title={c.name}
      subtitle={where || [c.manufacturer, c.model].filter(Boolean).join(' ') || undefined}
      right={<span className={`chip chip-${c.operationalStatus}`}>{OPERATIONAL_LABEL[c.operationalStatus]}</span>}
    />
  );
}

export function ComponentsList() {
  const rows = useLiveQuery(() => repo.listComponents(), []);
  if (!rows) return <Page title="Componentes" hasTabs><Loading /></Page>;
  return (
    <Page title="Componentes" hasTabs>
      {rows.length === 0 ? (
        <Empty title="Aún no hay componentes" text="Anota motor, bombas, baterías, electrónica… con lo que sepas ahora.">
          <LinkButton to="/componentes/nuevo" variant="primary">Añadir el primero</LinkButton>
        </Empty>
      ) : (
        <div className="list">{rows.map((r) => <ComponentRow key={r.component.id} summary={r} />)}</div>
      )}
      <Fab to="/componentes/nuevo" label="Nuevo componente" />
    </Page>
  );
}

export function ComponentDetail() {
  const { id = '' } = useParams();
  const navigate = useNavigate();
  const summary = useLiveQuery(async () => (await repo.getComponentSummary(id)) ?? null, [id]);
  if (summary === undefined) return <Page title="Componente" back="/componentes"><Loading /></Page>;
  if (summary === null) return <Page title="Componente" back="/componentes"><Empty title="Este componente ya no existe" /></Page>;

  const c = summary.component;
  const specs = decodeSpecifications(c.specificationsJson);
  return (
    <Page
      title={c.name}
      back="/componentes"
      actions={<Link to={`/componentes/${id}/editar`} className="icon-btn on-dark" aria-label="Editar componente"><Pencil size={20} /></Link>}
    >
      <div className="chips">
        <span className={`chip chip-${c.operationalStatus}`}>{OPERATIONAL_LABEL[c.operationalStatus]}</span>
        <span className={`chip chip-v-${c.verificationStatus}`}>{VERIFICATION_LABEL[c.verificationStatus]}</span>
      </div>
      {c.verificationStatus === 'proposed' && (
        <p className="notice info">Este componente es una <strong>propuesta</strong>: no se considera instalado hasta que lo confirmes.</p>
      )}
      <dl className="values">
        <Value label="Sistema" value={c.systemId ? <Link to={`/sistemas/${c.systemId}`}>{summary.systemName}</Link> : null} />
        <Value label="Ubicación" value={summary.locationName} />
        <Value label="Categoría" value={c.category} />
        <Value label="Fabricante" value={c.manufacturer} />
        <Value label="Modelo" value={c.model} />
        <Value label="Nº de serie" value={c.serialNumber} />
        <Value label="Referencia" value={c.partNumber} />
        <Value label="Instalación" value={formatDate(c.installationDate)} />
        <Value label="Retirada" value={formatDate(c.removalDate)} />
        <Value label="Notas" value={c.notes} />
      </dl>
      {specs.length > 0 && (
        <Section title="Especificaciones">
          <dl className="values">{specs.map(([k, v]) => <Value key={k} label={k} value={v} />)}</dl>
        </Section>
      )}
      <div className="danger-zone">
        <DeleteAction
          what="componente"
          name={c.name}
          note="Se oculta de las listas pero el registro se conserva internamente (borrado lógico)."
          run={() => repo.deleteComponent(id)}
          onDeleted={() => navigate('/componentes', { replace: true })}
        />
      </div>
    </Page>
  );
}

export function ComponentForm() {
  const { id } = useParams();
  const loaded = useLoadOnce(async () => {
    const [existing, systems, locations] = await Promise.all([
      id ? repo.getComponent(id) : Promise.resolve(undefined),
      repo.listSystems(),
      repo.listLocations(),
    ]);
    return { existing: existing && !existing.deletedAt ? existing : null, systems, locations };
  }, [id]);
  return (
    <Page title={id ? 'Editar componente' : 'Nuevo componente'} back={id ? `/componentes/${id}` : '/componentes'}>
      {loaded.status === 'loading' ? <Loading /> : id && !loaded.data.existing ? <Empty title="Este componente ya no existe" /> : (
        <Inner existing={loaded.data.existing} systems={loaded.data.systems} locations={loaded.data.locations} />
      )}
    </Page>
  );
}

function Inner({ existing, systems, locations }: { existing: BoatComponent | null; systems: BoatSystem[]; locations: BoatLocation[] }) {
  const navigate = useNavigate();
  const [params] = useSearchParams();
  const back = useGoBack(existing ? `/componentes/${existing.id}` : '/componentes');
  const presetSystem = params.get('sistema');
  const { values, set } = useForm({
    name: existing?.name ?? '',
    category: existing?.category ?? '',
    systemId: existing?.systemId ?? (presetSystem && systems.some((s) => s.id === presetSystem) ? presetSystem : ''),
    locationId: existing?.locationId ?? '',
    manufacturer: existing?.manufacturer ?? '',
    model: existing?.model ?? '',
    serialNumber: existing?.serialNumber ?? '',
    partNumber: existing?.partNumber ?? '',
    installationDate: existing?.installationDate ?? '',
    removalDate: existing?.removalDate ?? '',
    operationalStatus: (existing?.operationalStatus ?? 'unknown') as OperationalStatus,
    verificationStatus: (existing?.verificationStatus ?? 'reported') as VerificationStatus,
    specifications: existing ? specificationsToLines(existing.specificationsJson) : '',
    notes: existing?.notes ?? '',
  });
  const [errors, setErrors] = useState<FieldErrors>({});

  const sysTree = flattenTree(systems, (s) => s.id, (s) => s.parentSystemId, (s) => s.name);
  const locTree = flattenTree(locations, (l) => l.id, (l) => l.parentLocationId, (l) => l.name);

  async function submit() {
    const specs = parseSpecificationLines(values.specifications);
    if (specs === null) return setErrors({ specifications: 'invalid_format' });
    const text = (s: string) => (s.trim() === '' ? null : s.trim());
    const now = new Date().toISOString();
    const result = await repo.saveComponent({
      id: existing?.id ?? newId(),
      boatId: existing?.boatId ?? (await repo.getBoat())!.id,
      systemId: values.systemId || null,
      locationId: values.locationId || null,
      name: values.name.trim(),
      category: values.category.trim(),
      manufacturer: text(values.manufacturer),
      model: text(values.model),
      serialNumber: text(values.serialNumber),
      partNumber: text(values.partNumber),
      installationDate: text(values.installationDate),
      removalDate: text(values.removalDate),
      operationalStatus: values.operationalStatus,
      verificationStatus: values.verificationStatus,
      specificationsJson: encodeSpecifications(specs),
      notes: values.notes,
      createdAt: existing?.createdAt ?? now,
      updatedAt: now,
      deletedAt: null,
    });
    if (result.ok) navigate(`/componentes/${result.id}`, { replace: true });
    else setErrors(result.errors);
  }

  return (
    <form className="form" onSubmit={(e) => { e.preventDefault(); void submit(); }}>
      <TextField label="Nombre" name="name" value={values.name} onChange={(v) => set('name', v)} error={errors.name} autoFocus={!existing} />
      <SelectField
        label="Sistema"
        name="systemId"
        value={values.systemId}
        onChange={(v) => set('systemId', v)}
        error={errors.systemId}
        options={[{ value: '', label: '— Sin asignar —' }, ...sysTree.map(({ item, depth }) => ({ value: item.id, label: '  '.repeat(depth) + item.name }))]}
      />
      <SelectField
        label="Ubicación a bordo"
        name="locationId"
        value={values.locationId}
        onChange={(v) => set('locationId', v)}
        error={errors.locationId}
        options={[{ value: '', label: '— Sin asignar —' }, ...locTree.map(({ item, depth }) => ({ value: item.id, label: '  '.repeat(depth) + item.name }))]}
      />
      <SelectField
        label="Estado operativo"
        name="operationalStatus"
        value={values.operationalStatus}
        onChange={(v) => set('operationalStatus', v as OperationalStatus)}
        options={OPERATIONAL_STATUSES.map((s) => ({ value: s, label: OPERATIONAL_LABEL[s] }))}
      />
      <SelectField
        label="Verificación del dato"
        name="verificationStatus"
        value={values.verificationStatus}
        onChange={(v) => set('verificationStatus', v as VerificationStatus)}
        hint={VERIFICATION_HINT}
        options={VERIFICATION_STATUSES.map((s) => ({ value: s, label: VERIFICATION_LABEL[s] }))}
      />
      <TextField label="Categoría" name="category" value={values.category} onChange={(v) => set('category', v)} error={errors.category} />
      <TextField label="Fabricante" name="manufacturer" value={values.manufacturer} onChange={(v) => set('manufacturer', v)} error={errors.manufacturer} />
      <TextField label="Modelo" name="model" value={values.model} onChange={(v) => set('model', v)} error={errors.model} />
      <TextField label="Nº de serie" name="serialNumber" value={values.serialNumber} onChange={(v) => set('serialNumber', v)} error={errors.serialNumber} />
      <TextField label="Referencia / part number" name="partNumber" value={values.partNumber} onChange={(v) => set('partNumber', v)} error={errors.partNumber} />
      <TextField label="Fecha de instalación" name="installationDate" type="date" value={values.installationDate} onChange={(v) => set('installationDate', v)} error={errors.installationDate} />
      <TextField label="Fecha de retirada" name="removalDate" type="date" value={values.removalDate} onChange={(v) => set('removalDate', v)} error={errors.removalDate} />
      <TextField
        label="Especificaciones"
        name="specifications"
        multiline
        rows={4}
        value={values.specifications}
        onChange={(v) => set('specifications', v)}
        error={errors.specifications}
        hint="Una por línea, con el formato «clave: valor». Ej.: Potencia: 30 CV"
      />
      <TextField label="Notas" name="notes" multiline value={values.notes} onChange={(v) => set('notes', v)} error={errors.notes} />
      <div className="form-actions">
        <Button variant="ghost" onClick={back}>Cancelar</Button>
        <Button type="submit">Guardar</Button>
      </div>
    </form>
  );
}
