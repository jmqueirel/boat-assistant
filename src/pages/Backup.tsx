import { useEffect, useState } from 'react';
import { Download, Upload } from 'lucide-react';
import { db } from '../data';
import { applyImport, exportBackup, parseBackup, planImport, type BackupFile, type ImportOutcome, type ImportPlan } from '../data/backup';
import { clearDemoData, seedDemoData } from '../data/demo';
import { getLastBackup, markBackupDone } from '../ui/backupStatus';
import { formatDateTime } from '../ui/labels';
import { Button, Page, Section } from '../ui/kit';

const DEMO_ENABLED = import.meta.env.DEV || import.meta.env.VITE_ENABLE_DEMO === '1';

type Pending = { backup: BackupFile; plan: ImportPlan };

export function BackupPage() {
  const [lastBackup, setLastBackup] = useState(getLastBackup());
  const [persisted, setPersisted] = useState<boolean | null>(null);
  const [pending, setPending] = useState<Pending | null>(null);
  const [message, setMessage] = useState<{ kind: 'ok' | 'error'; text: string } | null>(null);
  const [confirmReplace, setConfirmReplace] = useState(false);

  useEffect(() => {
    navigator.storage?.persisted?.().then(setPersisted).catch(() => setPersisted(null));
  }, []);

  async function doExport() {
    const backup = await exportBackup(db);
    const blob = new Blob([JSON.stringify(backup, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `copia-barco-${new Date().toISOString().slice(0, 10)}.json`;
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
    markBackupDone();
    setLastBackup(getLastBackup());
    setMessage({ kind: 'ok', text: `Copia creada: ${backup.systems.length} sistemas, ${backup.components.length} componentes, ${backup.locations.length} ubicaciones. Guárdala fuera de este dispositivo (nube, correo, ordenador).` });
  }

  async function onFile(file: File | undefined) {
    setMessage(null);
    setPending(null);
    setConfirmReplace(false);
    if (!file) return;
    const parsed = parseBackup(await file.text());
    if (!parsed.ok) return setMessage({ kind: 'error', text: parsed.message });
    const plan = await planImport(db, parsed.backup);
    if (!plan.ok) return setMessage({ kind: 'error', text: plan.message });
    setPending({ backup: parsed.backup, plan: plan.plan });
  }

  async function apply(replaceConflicts: boolean) {
    if (!pending) return;
    const outcome: ImportOutcome = await applyImport(db, pending.backup, { replaceConflicts });
    setPending(null);
    setConfirmReplace(false);
    setMessage({ kind: 'ok', text: `Importación terminada: ${outcome.added} añadidos, ${outcome.replaced} reemplazados, ${outcome.kept} conservados tal y como estaban.` });
  }

  const conflicts = pending?.plan.conflicts ?? [];

  return (
    <Page title="Copia de seguridad" back="/">
      <p className="notice info">
        Tus datos viven <strong>solo en este dispositivo</strong> (en el navegador). Si borras los datos del sitio o pierdes el móvil, se pierden. Exporta una copia de vez en cuando.
      </p>

      <Section title="Exportar">
        <p className="muted pad">{lastBackup ? `Última copia: ${formatDateTime(lastBackup.toISOString())}` : 'Todavía no has exportado ninguna copia.'}</p>
        <div className="pad"><Button name="export" onClick={doExport}><Download size={18} /> Exportar copia (.json)</Button></div>
      </Section>

      <Section title="Importar">
        <p className="muted pad">Lo nuevo se añade. Si un registro ya existe con contenido distinto, <strong>no se sobrescribe</strong> salvo que lo decidas tú.</p>
        <div className="pad">
          <label className="btn btn-secondary file-btn">
            <Upload size={18} /> Elegir archivo…
            <input type="file" name="import-file" accept="application/json,.json" onChange={(e) => { void onFile(e.target.files?.[0]); e.target.value = ''; }} />
          </label>
        </div>
        {pending && (
          <div className="plan" data-testid="import-plan">
            <p><strong>{pending.plan.added}</strong> nuevos · <strong>{pending.plan.identical}</strong> idénticos · <strong>{conflicts.length}</strong> en conflicto</p>
            {conflicts.length > 0 && (
              <ul className="conflicts">
                {conflicts.slice(0, 8).map((c) => <li key={c.id}>{c.kind}: {c.name}</li>)}
                {conflicts.length > 8 && <li>… y {conflicts.length - 8} más</li>}
              </ul>
            )}
            <div className="form-actions">
              <Button variant="ghost" onClick={() => setPending(null)}>Cancelar</Button>
              <Button name="apply-new" onClick={() => apply(false)}>{conflicts.length > 0 ? 'Importar solo lo nuevo' : 'Importar'}</Button>
            </div>
            {conflicts.length > 0 && (
              <div className="replace-box">
                {!confirmReplace ? (
                  <Button variant="danger" onClick={() => setConfirmReplace(true)}>Reemplazar también los {conflicts.length} en conflicto…</Button>
                ) : (
                  <>
                    <p className="error">Se perderán los cambios hechos aquí en esos {conflicts.length} registros. ¿Seguro?</p>
                    <Button variant="danger" name="apply-replace" onClick={() => apply(true)}>Sí, reemplazar</Button>
                  </>
                )}
              </div>
            )}
          </div>
        )}
      </Section>

      {message && <p className={message.kind === 'ok' ? 'notice ok' : 'notice err'} role="status">{message.text}</p>}

      <Section title="Almacenamiento">
        <p className="muted pad">
          {persisted === null ? 'No se puede comprobar si el navegador protege los datos.' : persisted ? 'Protegido: el navegador no los borrará automáticamente si falta espacio.' : 'Sin protección: el navegador podría borrarlos si falta espacio. Instalar la app en la pantalla de inicio ayuda.'}
        </p>
      </Section>

      {DEMO_ENABLED && (
        <Section title="Datos de ejemplo (solo desarrollo)">
          <div className="pad row-buttons">
            <Button variant="secondary" onClick={async () => { await seedDemoData(db); setMessage({ kind: 'ok', text: 'Datos de ejemplo cargados.' }); }}>Cargar ejemplo</Button>
            <Button variant="secondary" onClick={async () => { await clearDemoData(db); setMessage({ kind: 'ok', text: 'Datos de ejemplo eliminados.' }); }}>Quitar ejemplo</Button>
          </div>
        </Section>
      )}
    </Page>
  );
}

