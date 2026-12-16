import { useLiveQuery } from 'dexie-react-hooks';
import { Link } from 'react-router-dom';
import { Anchor, ArchiveRestore, MapPin, Pencil, Plus } from 'lucide-react';
import { repo } from '../data';
import { backupReminder } from '../ui/backupStatus';
import { APP_NAME } from '../appInfo';
import { LinkButton, Loading, Page } from '../ui/kit';

export function Home() {
  const boat = useLiveQuery(async () => (await repo.getBoat()) ?? null, []);
  const counts = useLiveQuery(() => repo.counts(), []);
  if (boat === undefined || counts === undefined) return <Page title={APP_NAME} hasTabs><Loading /></Page>;

  const hasData = counts.systems + counts.components + counts.locations > 0;
  const reminder = backupReminder(hasData);
  const details = [boat?.manufacturer, boat?.model, boat?.year ? String(boat.year) : null].filter(Boolean).join(' · ');
  const extra = [boat?.lengthMeters ? `${boat.lengthMeters} m` : null, boat?.homePort].filter(Boolean).join(' · ');

  return (
    <Page title={APP_NAME} hasTabs>
      <section className="hero">
        <Anchor size={30} aria-hidden />
        <div>
          <h2>{boat?.name}</h2>
          <p>{details || 'Ficha del barco sin completar'}</p>
          {extra && <p>{extra}</p>}
        </div>
        <Link to="/barco/editar" className="icon-btn on-dark" aria-label="Editar ficha del barco">
          <Pencil size={20} />
        </Link>
      </section>

      {reminder && (
        <Link to="/copia" className="notice warn">
          <ArchiveRestore size={20} />
          <span>
            {reminder.kind === 'never'
              ? 'Tus datos solo están en este dispositivo. Haz una copia de seguridad.'
              : `Hace ${reminder.days} días de tu última copia de seguridad.`}
          </span>
        </Link>
      )}

      <div className="stats">
        <Link to="/sistemas" className="stat"><strong>{counts.systems}</strong><span>Sistemas</span></Link>
        <Link to="/componentes" className="stat"><strong>{counts.components}</strong><span>Componentes</span></Link>
        <Link to="/ubicaciones" className="stat"><strong>{counts.locations}</strong><span>Ubicaciones</span></Link>
      </div>

      {!hasData && (
        <div className="empty">
          <h2>Empieza por lo que sabes</h2>
          <p className="muted">Añade un sistema (p. ej. «Motor») y luego sus componentes. Podrás completar o corregir los datos cuando quieras.</p>
        </div>
      )}

      <div className="actions-grid">
        <LinkButton to="/componentes/nuevo" variant="primary"><Plus size={18} /> Nuevo componente</LinkButton>
        <LinkButton to="/sistemas/nuevo"><Plus size={18} /> Nuevo sistema</LinkButton>
        <LinkButton to="/ubicaciones/nueva"><MapPin size={18} /> Nueva ubicación</LinkButton>
        <LinkButton to="/copia"><ArchiveRestore size={18} /> Copia de seguridad</LinkButton>
      </div>
    </Page>
  );
}
