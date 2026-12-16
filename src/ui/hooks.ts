import { useCallback, useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';

/** Vuelve a la pantalla anterior; si se entró directamente a esta ruta, va a `fallback`. */
export function useGoBack(fallback: string) {
  const navigate = useNavigate();
  return useCallback(() => {
    const idx = (window.history.state as { idx?: number } | null)?.idx;
    if (typeof idx === 'number' && idx > 0) navigate(-1);
    else navigate(fallback, { replace: true });
  }, [navigate, fallback]);
}

export type Loaded<T> = { status: 'loading' } | { status: 'ready'; data: T };

/** Carga un dato una sola vez (para formularios de edición, que no deben cambiar mientras se escribe). */
export function useLoadOnce<T>(load: () => Promise<T>, deps: unknown[]): Loaded<T> {
  const [state, setState] = useState<Loaded<T>>({ status: 'loading' });
  useEffect(() => {
    let alive = true;
    setState({ status: 'loading' });
    load().then((data) => alive && setState({ status: 'ready', data }));
    return () => {
      alive = false;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, deps);
  return state;
}

export function useForm<T extends object>(initial: T) {
  const [values, setValues] = useState<T>(initial);
  const set = <K extends keyof T>(key: K, value: T[K]) => setValues((v) => ({ ...v, [key]: value }));
  return { values, set };
}
