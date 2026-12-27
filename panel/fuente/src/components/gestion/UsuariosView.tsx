import React, { useEffect, useState } from 'react';
import type { Usuario } from '../../types/gestion';
import { cambiarClave, fetchUsuarios, guardarUsuario } from '../../utils/server';
import { Drawer, Field, inputCls, selectCls, StatusText } from '../shared/UiPrimitives';

const PERMISOS: Record<string, string> = {
  administrador: 'Ve y cambia todo, y crea usuarios.',
  operaciones: 'Flota, mantenimiento, capacitaciones, preoperacionales, fichas y vencimientos. Ve empleados sin salario.',
  talento: 'Empleados, control, nómina, capacitaciones y candidatos.',
  contable: 'Ventas, compras, productos, contabilidad, nómina, alianzas y reportes. Ve empleados.',
  operador: 'Registra preoperacionales, ve los suyos y descarga fichas técnicas.',
};

const boton = 'rounded-md bg-[#c1963c] px-4 py-2 text-sm font-bold text-[#0f203d] hover:bg-[#b08630] disabled:opacity-60';
const aviso = 'rounded-md border border-red-200 bg-red-50 px-3.5 py-2.5 text-sm text-red-800';

interface Borrador {
  id?: number;
  correo: string;
  nombre: string;
  rol: string;
  clave: string;
  activo: boolean;
}

export function UsuariosView({ roles, onNotify }: { roles: Record<string, string>; onNotify: (m: string) => void }) {
  const [usuarios, setUsuarios] = useState<Usuario[]>([]);
  const [borrador, setBorrador] = useState<Borrador | null>(null);
  const [error, setError] = useState('');
  const [guardando, setGuardando] = useState(false);

  useEffect(() => {
    fetchUsuarios().then(setUsuarios, (e: Error) => setError(e.message));
  }, []);

  const abrir = (b: Borrador) => {
    setError('');
    setBorrador(b);
  };

  const guardar = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!borrador) return;
    setGuardando(true);
    try {
      setUsuarios(await guardarUsuario(borrador.id === undefined, { ...borrador }));
      setBorrador(null);
      onNotify('Usuario guardado.');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Error inesperado.');
    } finally {
      setGuardando(false);
    }
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="font-display text-3xl font-bold tracking-tight text-slate-900 sm:text-4xl">Usuarios</h1>
          <p className="mt-1 max-w-2xl text-sm text-slate-600">
            Quién entra al panel y qué puede ver. Desactive el acceso de quien se retire.
          </p>
        </div>
        <button type="button" className={boton} onClick={() => abrir({ correo: '', nombre: '', rol: 'operador', clave: '', activo: true })}>
          Agregar usuario
        </button>
      </div>
      {error && !borrador && <p role="alert" className={aviso}>{error}</p>}
      <div className="data-scroll overflow-x-auto rounded-lg border border-slate-200 bg-white">
        <table className="w-full text-left text-sm">
          <thead className="border-b border-slate-200 bg-slate-50 text-xs font-semibold text-slate-600">
            <tr>
              {['Nombre', 'Correo', 'Rol', 'Acceso', ''].map((t) => <th key={t} className="px-4 py-3">{t}</th>)}
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100">
            {usuarios.map((u) => (
              <tr key={u.id}>
                <td className="px-4 py-3 font-semibold text-slate-900">{u.nombre}</td>
                <td className="px-4 py-3 text-slate-700">{u.correo}</td>
                <td className="px-4 py-3 text-slate-700">{roles[u.rol] ?? u.rol}</td>
                <td className="px-4 py-3"><StatusText label={u.activo ? 'Activo' : 'Desactivado'} tone={u.activo ? 'ok' : 'neutral'} /></td>
                <td className="px-4 py-3 text-right">
                  <button type="button" className="font-semibold text-amber-800 hover:underline" onClick={() => abrir({ ...u, clave: '' })}>
                    Editar
                  </button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      <Drawer
        open={borrador !== null}
        onClose={() => setBorrador(null)}
        title={borrador?.id === undefined ? 'Agregar usuario' : 'Editar usuario'}
        widthClass="max-w-md"
        footer={<button type="submit" form="form-usuario" disabled={guardando} className={boton}>Guardar</button>}
      >
        {borrador && (
          <form id="form-usuario" onSubmit={(e) => void guardar(e)} className="space-y-4">
            {error && <p role="alert" className={aviso}>{error}</p>}
            <Field label="Nombre" required>
              <input className={inputCls} required maxLength={190} value={borrador.nombre} onChange={(e) => setBorrador({ ...borrador, nombre: e.target.value })} />
            </Field>
            <Field label="Correo de ingreso" required>
              <input type="email" autoComplete="off" className={inputCls} required disabled={borrador.id !== undefined} value={borrador.correo} onChange={(e) => setBorrador({ ...borrador, correo: e.target.value })} />
            </Field>
            <Field label="Rol" required hint={PERMISOS[borrador.rol]}>
              <select className={selectCls} value={borrador.rol} onChange={(e) => setBorrador({ ...borrador, rol: e.target.value })}>
                {Object.entries(roles).map(([clave, nombre]) => <option key={clave} value={clave}>{nombre}</option>)}
              </select>
            </Field>
            <Field
              label={borrador.id === undefined ? 'Contraseña inicial' : 'Contraseña nueva (opcional)'}
              required={borrador.id === undefined}
              hint="Mínimo 12 caracteres. La persona puede cambiarla en Mi contraseña."
            >
              <input type="password" autoComplete="new-password" className={inputCls} minLength={12} maxLength={72} required={borrador.id === undefined} value={borrador.clave} onChange={(e) => setBorrador({ ...borrador, clave: e.target.value })} />
            </Field>
            {borrador.id !== undefined && (
              <label className="flex items-center gap-2 text-sm text-slate-800">
                <input type="checkbox" checked={borrador.activo} onChange={(e) => setBorrador({ ...borrador, activo: e.target.checked })} />
                Puede entrar al panel
              </label>
            )}
          </form>
        )}
      </Drawer>
    </div>
  );
}

export function ClaveView({ onNotify }: { onNotify: (m: string) => void }) {
  const [actual, setActual] = useState('');
  const [nueva, setNueva] = useState('');
  const [repetida, setRepetida] = useState('');
  const [error, setError] = useState('');

  const guardar = async (e: React.FormEvent) => {
    e.preventDefault();
    if (nueva !== repetida) {
      setError('Las contraseñas nuevas no coinciden.');
      return;
    }
    try {
      await cambiarClave(actual, nueva);
      setError('');
      setActual('');
      setNueva('');
      setRepetida('');
      onNotify('Contraseña cambiada.');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Error inesperado.');
    }
  };

  const campo = (label: string, valor: string, cambiar: (v: string) => void, auto: string) => (
    <Field label={label} required>
      <input type="password" autoComplete={auto} required maxLength={72} className={inputCls} value={valor} onChange={(e) => cambiar(e.target.value)} />
    </Field>
  );

  return (
    <div className="max-w-md space-y-5">
      <h1 className="font-display text-3xl font-bold tracking-tight text-slate-900 sm:text-4xl">Mi contraseña</h1>
      <form onSubmit={(e) => void guardar(e)} className="space-y-4 rounded-lg border border-slate-200 bg-white p-5">
        {error && <p role="alert" className={aviso}>{error}</p>}
        {campo('Contraseña actual', actual, setActual, 'current-password')}
        {campo('Contraseña nueva (mínimo 12 caracteres)', nueva, setNueva, 'new-password')}
        {campo('Repita la contraseña nueva', repetida, setRepetida, 'new-password')}
        <button type="submit" className={boton}>Cambiar contraseña</button>
      </form>
    </div>
  );
}
