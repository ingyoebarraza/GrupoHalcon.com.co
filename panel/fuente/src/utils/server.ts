import type { AppSection, OperationalAlert, OperationsDataset } from '../types/operations';
import type { Fila, Modulo, Opciones, Reporte, Usuario } from '../types/gestion';

export interface ServerState {
  correo: string;
  rol: string;
  csrf: string;
  revision: number;
  dataset: OperationsDataset;
  secciones: AppSection[];
  modulos: Modulo[];
  roles: Record<string, string>;
  diasAviso: number;
}

export class ServerError extends Error {
  constructor(
    readonly status: number,
    message: string
  ) {
    super(message);
  }
}

let csrf = '';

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

/** PUT y DELETE viajan como POST, porque algunos hostings los bloquean. */
const send = <T>(method: 'POST' | 'PUT' | 'DELETE', path: string, body?: unknown) =>
  request<T>(path, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', 'X-CSRF-Token': csrf, 'X-Metodo': method },
    body: JSON.stringify(body ?? {}),
  });

export async function fetchState(): Promise<ServerState> {
  const state = await request<ServerState>('./api/datos');
  csrf = state.csrf;
  return state;
}

export const putDataset = (revision: number, dataset: OperationsDataset) =>
  send<{ revision: number }>('PUT', './api/datos', { revision, dataset });

export const logout = () => send<{ ok: boolean }>('POST', './salir');

export const fetchAlerts = () =>
  request<{ alertas: OperationalAlert[] }>('./api/alertas').then((r) => r.alertas);

export const fetchOpciones = () => request<Opciones>('./api/opciones');
export const fetchReporte = (anio: number) => request<Reporte>(`./api/reportes?anio=${anio}`);

export const fetchFilas = (modulo: string) =>
  request<{ filas: Fila[]; total: number }>(`./api/m/${modulo}`);

export const guardarFila = (modulo: string, fila: Fila | null, datos: Record<string, string>) =>
  (fila
    ? send<{ fila: Fila }>('PUT', `./api/m/${modulo}/${fila.id}`, { version: fila.version, datos })
    : send<{ fila: Fila }>('POST', `./api/m/${modulo}`, { datos })
  ).then((r) => r.fila);

export const borrarFila = (modulo: string, id: number) =>
  send<{ ok: boolean }>('DELETE', `./api/m/${modulo}/${id}`);

export const subirArchivo = (modulo: string, id: number, archivo: File) =>
  request<{ fila: Fila }>(`./api/m/${modulo}/${id}/archivos`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/octet-stream',
      'X-CSRF-Token': csrf,
      'X-Nombre': encodeURIComponent(archivo.name),
    },
    body: archivo,
  }).then((r) => r.fila);

export const borrarArchivo = (id: number) =>
  send<{ fila: Fila }>('DELETE', `./api/archivos/${id}`).then((r) => r.fila);

export const urlArchivo = (id: number) => `./api/archivos/${id}`;

export const fetchUsuarios = () =>
  request<{ usuarios: Usuario[] }>('./api/usuarios').then((r) => r.usuarios);

export const guardarUsuario = (nuevo: boolean, datos: Record<string, unknown>) =>
  send<{ usuarios: Usuario[] }>(nuevo ? 'POST' : 'PUT', './api/usuarios', datos).then(
    (r) => r.usuarios
  );

export const cambiarClave = (actual: string, nueva: string) =>
  send<{ ok: boolean }>('POST', './api/clave', { actual, nueva });
