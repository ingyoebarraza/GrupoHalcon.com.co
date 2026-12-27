import { useCallback, useEffect, useRef, useState } from 'react';
import type { OperationsDataset } from '../types/operations';
import { fetchState, putDataset, ServerError } from './server';
import { getEmptyDataset } from './storage';

export type SaveStatus = 'guardado' | 'guardando' | 'error';

/** Mantiene los datos en memoria y guarda cada cambio en el servidor, en orden. */
export function useServerDataset() {
  const [loaded, setLoaded] = useState(false);
  const [email, setEmail] = useState('');
  const [dataset, setDataset] = useState<OperationsDataset>(getEmptyDataset);
  const [status, setStatus] = useState<SaveStatus>('guardado');
  const [error, setError] = useState<ServerError | null>(null);

  const csrf = useRef('');
  const revision = useRef(0);
  const latest = useRef(dataset);
  const saved = useRef(dataset);
  const running = useRef(false);

  const fail = (e: unknown) => {
    setError(e instanceof ServerError ? e : new ServerError(0, 'Error inesperado al guardar.'));
    setStatus('error');
  };

  const load = useCallback(async () => {
    setError(null);
    try {
      const state = await fetchState();
      const next = state.dataset ?? getEmptyDataset();
      csrf.current = state.csrf;
      revision.current = state.revision;
      latest.current = next;
      saved.current = next;
      setEmail(state.correo);
      setDataset(next);
      setStatus('guardado');
      setLoaded(true);
    } catch (e) {
      if (e instanceof ServerError && e.status === 401) {
        window.location.reload(); // Sin sesión, el servidor muestra el ingreso.
        return;
      }
      fail(e);
    }
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  const flush = useCallback(async () => {
    if (running.current) return;
    running.current = true;
    setStatus('guardando');
    setError(null);
    try {
      while (saved.current !== latest.current) {
        const sending = latest.current;
        const res = await putDataset(csrf.current, revision.current, sending);
        revision.current = res.revision;
        saved.current = sending;
      }
      setStatus('guardado');
    } catch (e) {
      fail(e);
    } finally {
      running.current = false;
    }
  }, []);

  const update = useCallback(
    (updater: (prev: OperationsDataset) => OperationsDataset) => {
      const next = { ...updater(latest.current), updatedAt: new Date().toISOString() };
      latest.current = next;
      setDataset(next);
      void flush();
    },
    [flush]
  );

  /** Reintenta sin perder lo escrito, incluso si hubo que ingresar de nuevo en otra pestaña. */
  const retry = useCallback(async () => {
    try {
      csrf.current = (await fetchState()).csrf;
    } catch (e) {
      fail(e);
      return;
    }
    await flush();
  }, [flush]);

  useEffect(() => {
    if (status === 'guardado') return;
    const warn = (e: BeforeUnloadEvent) => e.preventDefault();
    window.addEventListener('beforeunload', warn);
    return () => window.removeEventListener('beforeunload', warn);
  }, [status]);

  return { loaded, email, dataset, status, error, update, retry, reload: load, csrf };
}
