import type { OperationsDataset } from '../types/operations';

export interface ServerState {
  correo: string;
  csrf: string;
  revision: number;
  dataset: OperationsDataset | null;
}

export class ServerError extends Error {
  constructor(
    readonly status: number,
    message: string
  ) {
    super(message);
  }
}

async function request<T>(path: string, init?: RequestInit): Promise<T> {
  let res: Response;
  try {
    res = await fetch(path, { credentials: 'same-origin', cache: 'no-store', ...init });
  } catch {
    throw new ServerError(0, 'No hay conexión con el servidor.');
  }
  const body = await res.json().catch(() => null);
  if (!res.ok || body === null) {
    throw new ServerError(res.status, body?.error ?? 'El servidor no respondió correctamente.');
  }
  return body as T;
}

export const fetchState = () => request<ServerState>('./api/datos');

export const putDataset = (csrf: string, revision: number, dataset: OperationsDataset) =>
  request<{ revision: number }>('./api/datos', {
    method: 'PUT',
    headers: { 'Content-Type': 'application/json', 'X-CSRF-Token': csrf },
    body: JSON.stringify({ revision, dataset }),
  });

export const logout = (csrf: string) =>
  request<{ ok: boolean }>('./salir', { method: 'POST', headers: { 'X-CSRF-Token': csrf } });
