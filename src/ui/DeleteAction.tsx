import { useState } from 'react';
import { Trash2 } from 'lucide-react';
import type { DeleteResult } from '../data/repo';
import { Button, Dialog } from './kit';

const REASON: Record<Exclude<DeleteResult, { ok: true }>['reason'], string> = {
  not_found: 'Ya no existe.',
  has_children: 'No se puede eliminar: contiene elementos anidados. Muévelos o elimínalos primero.',
  has_components: 'No se puede eliminar: tiene componentes asignados. Cámbialos de sitio o elimínalos primero.',
};

/** Botón «Eliminar» con confirmación. `run` aplica la regla de negocio; si la rechaza se explica el motivo. */
export function DeleteAction(props: { what: string; name: string; note?: string; run: () => Promise<DeleteResult>; onDeleted: () => void }) {
  const [open, setOpen] = useState(false);
  const [message, setMessage] = useState<string | null>(null);

  async function confirm() {
    const result = await props.run();
    if (result.ok) {
      setOpen(false);
      props.onDeleted();
    } else setMessage(REASON[result.reason]);
  }

  return (
    <>
      <Button variant="danger" onClick={() => { setMessage(null); setOpen(true); }}>
        <Trash2 size={18} /> Eliminar {props.what}
      </Button>
      {open && (
        <Dialog title={`¿Eliminar ${props.what}?`} onClose={() => setOpen(false)}>
          <p>
            <strong>{props.name}</strong>
          </p>
          {props.note && <p className="muted">{props.note}</p>}
          {message && (
            <p className="error" role="alert">
              {message}
            </p>
          )}
          <div className="dialog-actions">
            <Button variant="ghost" onClick={() => setOpen(false)}>
              Cancelar
            </Button>
            {!message && (
              <Button variant="danger" name="confirm-delete" onClick={confirm}>
                Eliminar
              </Button>
            )}
          </div>
        </Dialog>
      )}
    </>
  );
}
