import { useState } from 'react';
import { repo } from '../data';
import type { Boat } from '../domain/types';
import type { FieldErrors } from '../domain/validation';
import { useForm, useGoBack, useLoadOnce } from '../ui/hooks';
import { Button, Loading, Page, TextField } from '../ui/kit';

export function BoatForm() {
  const loaded = useLoadOnce(async () => (await repo.getBoat()) ?? null, []);
  return (
    <Page title="Ficha del barco" back="/">
      {loaded.status === 'loading' ? <Loading /> : loaded.data ? <Inner boat={loaded.data} /> : <p>No hay ficha de barco.</p>}
    </Page>
  );
}

function Inner({ boat }: { boat: Boat }) {
  const back = useGoBack('/');
  const { values, set } = useForm({
    name: boat.name,
    manufacturer: boat.manufacturer ?? '',
    model: boat.model ?? '',
    year: boat.year?.toString() ?? '',
    lengthMeters: boat.lengthMeters?.toString() ?? '',
    homePort: boat.homePort ?? '',
    registration: boat.registration ?? '',
    notes: boat.notes,
  });
  const [errors, setErrors] = useState<FieldErrors>({});

  async function submit() {
    const text = (s: string) => (s.trim() === '' ? null : s.trim());
    const num = (s: string) => (s.trim() === '' ? null : Number(s.replace(',', '.')));
    const result = await repo.saveBoat({
      ...boat,
      name: values.name.trim(),
      manufacturer: text(values.manufacturer),
      model: text(values.model),
      year: num(values.year),
      lengthMeters: num(values.lengthMeters),
      homePort: text(values.homePort),
      registration: text(values.registration),
      notes: values.notes,
    });
    if (result.ok) back();
    else setErrors(result.errors);
  }

  return (
    <form className="form" onSubmit={(e) => { e.preventDefault(); void submit(); }}>
      <TextField label="Nombre" name="name" value={values.name} onChange={(v) => set('name', v)} error={errors.name} />
      <TextField label="Fabricante / astillero" name="manufacturer" value={values.manufacturer} onChange={(v) => set('manufacturer', v)} error={errors.manufacturer} />
      <TextField label="Modelo" name="model" value={values.model} onChange={(v) => set('model', v)} error={errors.model} />
      <TextField label="Año" name="year" type="number" inputMode="numeric" value={values.year} onChange={(v) => set('year', v)} error={errors.year} />
      <TextField label="Eslora (m)" name="lengthMeters" type="number" inputMode="decimal" value={values.lengthMeters} onChange={(v) => set('lengthMeters', v)} error={errors.lengthMeters} />
      <TextField label="Puerto base" name="homePort" value={values.homePort} onChange={(v) => set('homePort', v)} error={errors.homePort} />
      <TextField label="Matrícula" name="registration" value={values.registration} onChange={(v) => set('registration', v)} error={errors.registration} />
      <TextField label="Notas" name="notes" multiline value={values.notes} onChange={(v) => set('notes', v)} error={errors.notes} />
      <div className="form-actions">
        <Button variant="ghost" onClick={back}>Cancelar</Button>
        <Button type="submit">Guardar</Button>
      </div>
    </form>
  );
}
