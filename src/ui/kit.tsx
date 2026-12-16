import { type ReactNode, useEffect, useId } from 'react';
import { Link, NavLink } from 'react-router-dom';
import { ChevronLeft, Compass, Home, Layers, Plus, Search, Cpu } from 'lucide-react';
import { useGoBack } from './hooks';
import { ERROR_LABEL } from './labels';
import type { ValidationError } from '../domain/validation';

export function Page(props: { title: string; back?: string; actions?: ReactNode; children: ReactNode; hasTabs?: boolean }) {
  const goBack = useGoBack(props.back ?? '/');
  return (
    <div className={props.hasTabs ? 'page has-tabs' : 'page'}>
      <header className="appbar">
        {props.back !== undefined && (
          <button type="button" className="icon-btn" onClick={goBack} aria-label="Volver">
            <ChevronLeft size={24} />
          </button>
        )}
        <h1>{props.title}</h1>
        <div className="appbar-actions">{props.actions}</div>
      </header>
      <main className="content">{props.children}</main>
    </div>
  );
}

export function TabBar() {
  const item = (to: string, label: string, icon: ReactNode, end = false) => (
    <NavLink to={to} end={end} className={({ isActive }) => (isActive ? 'tab active' : 'tab')}>
      {icon}
      <span>{label}</span>
    </NavLink>
  );
  return (
    <nav className="tabbar" aria-label="Secciones">
      {item('/', 'Inicio', <Home size={22} />, true)}
      {item('/sistemas', 'Sistemas', <Layers size={22} />)}
      {item('/componentes', 'Componentes', <Cpu size={22} />)}
      {item('/buscar', 'Buscar', <Search size={22} />)}
    </nav>
  );
}

export function Fab(props: { to: string; label: string }) {
  return (
    <Link to={props.to} className="fab" aria-label={props.label}>
      <Plus size={26} />
    </Link>
  );
}

export function Loading() {
  return (
    <div className="center muted" role="status">
      <Compass className="spin" size={28} />
      <p>Cargando…</p>
    </div>
  );
}

export function Empty(props: { title: string; text?: string; children?: ReactNode }) {
  return (
    <div className="empty">
      <h2>{props.title}</h2>
      {props.text && <p className="muted">{props.text}</p>}
      {props.children}
    </div>
  );
}

export function Section(props: { title: string; children: ReactNode; action?: ReactNode }) {
  return (
    <section className="section">
      <div className="section-head">
        <h2>{props.title}</h2>
        {props.action}
      </div>
      {props.children}
    </section>
  );
}

export function Value(props: { label: string; value: ReactNode }) {
  const empty = props.value === null || props.value === undefined || props.value === '' || props.value === '—';
  return (
    <div className="value">
      <dt>{props.label}</dt>
      <dd className={empty ? 'muted' : undefined}>{empty ? '—' : props.value}</dd>
    </div>
  );
}

export function Row(props: { to: string; title: ReactNode; subtitle?: ReactNode; right?: ReactNode; indent?: number }) {
  return (
    <Link to={props.to} className="row" style={{ paddingLeft: 16 + (props.indent ?? 0) * 18 }}>
      <div className="row-main">
        <div className="row-title">{props.title}</div>
        {props.subtitle && <div className="row-sub muted">{props.subtitle}</div>}
      </div>
      {props.right}
    </Link>
  );
}

function FieldShell(props: { label: string; error?: ValidationError; hint?: string; id: string; children: ReactNode }) {
  return (
    <div className={props.error ? 'field has-error' : 'field'}>
      <label htmlFor={props.id}>{props.label}</label>
      {props.children}
      {props.hint && <small className="muted">{props.hint}</small>}
      {props.error && (
        <small className="error" role="alert">
          {ERROR_LABEL[props.error]}
        </small>
      )}
    </div>
  );
}

export function TextField(props: {
  label: string;
  name: string;
  value: string;
  onChange: (v: string) => void;
  error?: ValidationError;
  hint?: string;
  type?: 'text' | 'date' | 'number';
  multiline?: boolean;
  rows?: number;
  inputMode?: 'text' | 'decimal' | 'numeric';
  autoFocus?: boolean;
}) {
  const id = useId();
  return (
    <FieldShell id={id} label={props.label} error={props.error} hint={props.hint}>
      {props.multiline ? (
        <textarea id={id} name={props.name} rows={props.rows ?? 3} value={props.value} onChange={(e) => props.onChange(e.target.value)} />
      ) : (
        <input
          id={id}
          name={props.name}
          type={props.type ?? 'text'}
          inputMode={props.inputMode}
          value={props.value}
          autoFocus={props.autoFocus}
          step={props.type === 'number' ? 'any' : undefined}
          onChange={(e) => props.onChange(e.target.value)}
        />
      )}
    </FieldShell>
  );
}

export function SelectField(props: {
  label: string;
  name: string;
  value: string;
  onChange: (v: string) => void;
  options: Array<{ value: string; label: string }>;
  error?: ValidationError;
  hint?: string;
}) {
  const id = useId();
  return (
    <FieldShell id={id} label={props.label} error={props.error} hint={props.hint}>
      <select id={id} name={props.name} value={props.value} onChange={(e) => props.onChange(e.target.value)}>
        {props.options.map((o) => (
          <option key={o.value} value={o.value}>
            {o.label}
          </option>
        ))}
      </select>
    </FieldShell>
  );
}

export function Button(props: {
  children: ReactNode;
  onClick?: () => void;
  type?: 'button' | 'submit';
  variant?: 'primary' | 'secondary' | 'danger' | 'ghost';
  disabled?: boolean;
  name?: string;
}) {
  return (
    <button
      type={props.type ?? 'button'}
      name={props.name}
      className={`btn btn-${props.variant ?? 'primary'}`}
      onClick={props.onClick}
      disabled={props.disabled}
    >
      {props.children}
    </button>
  );
}

export function LinkButton(props: { to: string; children: ReactNode; variant?: 'primary' | 'secondary' }) {
  return (
    <Link to={props.to} className={`btn btn-${props.variant ?? 'secondary'}`}>
      {props.children}
    </Link>
  );
}

export function Dialog(props: { title: string; children: ReactNode; onClose: () => void }) {
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && props.onClose();
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [props]);
  return (
    <div className="overlay" onClick={props.onClose}>
      <div className="dialog" role="dialog" aria-modal="true" aria-label={props.title} onClick={(e) => e.stopPropagation()}>
        <h2>{props.title}</h2>
        {props.children}
      </div>
    </div>
  );
}
