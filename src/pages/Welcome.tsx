import { useState } from 'react';
import { Anchor, Upload } from 'lucide-react';
import { db, repo } from '../data';
import { applyImport, parseBackup, planImport } from '../data/backup';
import type { ValidationError } from '../domain/validation';
import { APP_NAME } from '../appInfo';
import { Button, Page, TextField } from '../ui/kit';

/** Primera vez en este dispositivo: se pone nombre al barco o se restaura una copia de seguridad. */
export function Welcome() {
  const [name, setName] = useState('');
  const [error, setError] = useState<ValidationError | undefined>();
  const [restoreError, setRestoreError] = useState<string | null>(null);

  async function create() {
    const result = await repo.createBoat(name);
    // Al crearse el barco, la pantalla cambia sola (consulta en vivo a la base de datos).
    if (!result.ok) setError(result.errors.name);
  }

  async function restore(file: File | undefined) {
    setRestoreError(null);
    if (!file) return;
    const parsed = parseBackup(await file.text());
    if (!parsed.ok) return setRestoreError(parsed.message);
    const plan = await planImport(db, parsed.backup);
    if (!plan.ok) return setRestoreError(plan.message);
    await applyImport(db, parsed.backup, { replaceConflicts: false });
  }

  return (
    <Page title={APP_NAME}>
      <section className="hero">
        <Anchor size={30} aria-hidden />
        <div>
          <h2>Bienvenido a bordo</h2>
          <p>Sistemas, componentes y mantenimiento de tu barco, sin conexión.</p>
        </div>
      </section>

      <form className="form" onSubmit={(e) => { e.preventDefault(); void create(); }}>
        <TextField label="Nombre de tu barco" name="name" value={name} onChange={(v) => { setName(v); setError(undefined); }} error={error} autoFocus />
        <Button type="submit">Empezar</Button>
      </form>

      <p className="notice info">
        Tus datos se guardan <strong>solo en este dispositivo</strong>. No se envían a ningún servidor. Más adelante podrás exportar copias de seguridad.
      </p>

      <div className="section">
        <div className="section-head"><h2>¿Ya tienes una copia?</h2></div>
        <p className="muted pad">Si usas la app en otro dispositivo, restaura aquí tu copia de seguridad en lugar de crear el barco de nuevo.</p>
        <div className="pad">
          <label className="btn btn-secondary file-btn">
            <Upload size={18} /> Restaurar copia…
            <input type="file" name="restore-file" accept="application/json,.json" onChange={(e) => { void restore(e.target.files?.[0]); e.target.value = ''; }} />
          </label>
        </div>
        {restoreError && <p className="error pad" role="alert">{restoreError}</p>}
      </div>
    </Page>
  );
}
