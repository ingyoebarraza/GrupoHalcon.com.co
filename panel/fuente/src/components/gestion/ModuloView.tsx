import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { Download, FileDown, Pencil, Plus, Search, Trash2, Upload } from 'lucide-react';
import type { Campo, Fila, Modulo, Opciones } from '../../types/gestion';
import { downloadCsv } from '../../utils/exportUtils';
import { evaluateExpiry, formatCop, getLocalTodayIso } from '../../utils/operationsLogic';
import {
  borrarArchivo,
  borrarFila,
  fetchFilas,
  fetchOpciones,
  guardarFila,
  subirArchivo,
  urlArchivo,
} from '../../utils/server';
import {
  ConfirmDeleteButton,
  Drawer,
  EmptyState,
  Field,
  inputCls,
  selectCls,
  StatusText,
} from '../shared/UiPrimitives';

interface ModuloViewProps {
  modulo: Modulo;
  diasAviso: number;
  onChanged: () => void;
  onNotify: (msg: string) => void;
}

type Borrador = Record<string, string>;

const mensaje = (e: unknown) => (e instanceof Error ? e.message : 'Error inesperado.');
const texto = (v: Fila[string]) => (v === null || v === undefined ? '' : String(v));
const mostrar = (campo: Campo, fila: Fila): string => {
  const valor = fila[campo.clave];
  if (campo.tipo === 'empleado') return texto(fila[`${campo.clave}_nombre`]);
  if (campo.tipo === 'dinero' && typeof valor === 'number') return formatCop(valor);
  return texto(valor);
};

const TONOS: Record<string, 'ok' | 'warn' | 'danger' | 'neutral'> = {
  Activo: 'ok', Vigente: 'ok', Pagada: 'ok', Aprobada: 'ok',
  Pendiente: 'warn', 'Por pagar': 'warn', 'Por aprobar': 'warn', 'En trámite': 'warn', 'En negociación': 'warn',
  Suspendido: 'danger', Rechazada: 'danger',
};

function borradorDe(modulo: Modulo, fila: Fila | null): Borrador {
  const b: Borrador = {};
  for (const c of modulo.campos) {
    if (fila) b[c.clave] = texto(fila[c.clave]);
    else if (c.tipo === 'lista' && c.obligatorio) b[c.clave] = c.opciones?.[0] ?? '';
    else if (c.tipo === 'fecha' && c.obligatorio && !c.alerta) b[c.clave] = getLocalTodayIso();
    else if (c.tipo === 'periodo') b[c.clave] = getLocalTodayIso().slice(0, 7);
    else b[c.clave] = '';
  }
  return b;
}

export function ModuloView({ modulo, diasAviso, onChanged, onNotify }: ModuloViewProps) {
  const [filas, setFilas] = useState<Fila[] | null>(null);
  const [total, setTotal] = useState(0);
  const [opciones, setOpciones] = useState<Opciones>({ empleados: [], equipos: [] });
  const [error, setError] = useState('');
  const [busqueda, setBusqueda] = useState('');
  const [estado, setEstado] = useState('');

  const [abierto, setAbierto] = useState(false);
  const [editando, setEditando] = useState<Fila | null>(null);
  const [borrador, setBorrador] = useState<Borrador>({});
  const [archivo, setArchivo] = useState<File | null>(null);
  const [guardando, setGuardando] = useState(false);
  const [errorForm, setErrorForm] = useState('');

  const cargar = useCallback(async () => {
    setError('');
    try {
      const [datos, listas] = await Promise.all([
        fetchFilas(modulo.clave),
        modulo.escribir ? fetchOpciones() : null,
      ]);
      setFilas(datos.filas);
      setTotal(datos.total);
      if (listas) setOpciones(listas);
    } catch (e) {
      setError(mensaje(e));
    }
  }, [modulo]);

  useEffect(() => {
    void cargar();
  }, [cargar]);

  const cerrar = useCallback(() => setAbierto(false), []);

  const abrir = (fila: Fila | null) => {
    setEditando(fila);
    setBorrador(borradorDe(modulo, fila));
    setArchivo(null);
    setErrorForm('');
    setAbierto(true);
  };

  const reemplazar = (fila: Fila) =>
    setFilas((prev) => {
      const lista = prev ?? [];
      return lista.some((f) => f.id === fila.id)
        ? lista.map((f) => (f.id === fila.id ? fila : f))
        : [fila, ...lista];
    });

  const campoEstado = modulo.campos.find((c) => c.clave === 'estado');
  const columnas = modulo.campos.filter((c) => c.tabla);

  const visibles = useMemo(() => {
    const q = busqueda.trim().toLowerCase();
    return (filas ?? []).filter(
      (f) =>
        (!estado || f.estado === estado) &&
        (!q || modulo.campos.some((c) => mostrar(c, f).toLowerCase().includes(q)))
    );
  }, [filas, busqueda, estado, modulo]);

  const guardar = async (e: React.FormEvent) => {
    e.preventDefault();
    if (guardando) return;
    setGuardando(true);
    setErrorForm('');
    try {
      let fila = await guardarFila(modulo.clave, editando, borrador);
      if (!editando) setTotal((n) => n + 1);
      reemplazar(fila);
      // Si falla el archivo, el registro ya existe: se sigue editando, no se duplica.
      setEditando(fila);
      if (archivo) {
        fila = await subirArchivo(modulo.clave, fila.id, archivo);
        reemplazar(fila);
      }
      setAbierto(false);
      onNotify('Guardado.');
    } catch (err) {
      setErrorForm(mensaje(err));
    } finally {
      setGuardando(false);
      onChanged();
    }
  };

  const borrar = async (fila: Fila) => {
    try {
      await borrarFila(modulo.clave, fila.id);
      setFilas((prev) => (prev ?? []).filter((f) => f.id !== fila.id));
      setTotal((n) => n - 1);
      onNotify('Registro eliminado.');
      onChanged();
    } catch (e) {
      onNotify(mensaje(e));
    }
  };

  const quitarArchivo = async (id: number) => {
    try {
      const fila = await borrarArchivo(id);
      reemplazar(fila);
      setEditando(fila);
    } catch (e) {
      setErrorForm(mensaje(e));
    }
  };

  const calculado = (clave: string) => {
    const [suman, restan] = modulo.calculo[clave];
    const n = (c: string) => Number(borrador[c]) || 0;
    return suman.reduce((t, c) => t + n(c), 0) - restan.reduce((t, c) => t + n(c), 0);
  };

  const control = (c: Campo) => {
    const props = {
      value: borrador[c.clave] ?? '',
      required: c.obligatorio,
      onChange: (e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement | HTMLTextAreaElement>) =>
        setBorrador((prev) => ({ ...prev, [c.clave]: e.target.value })),
    };
    if (c.calculado) return <input className={`${inputCls} bg-slate-50`} readOnly tabIndex={-1} value={formatCop(calculado(c.clave))} />;
    switch (c.tipo) {
      case 'largo':
        return <textarea {...props} rows={3} maxLength={10000} className={inputCls} />;
      case 'lista':
        return (
          <select {...props} className={selectCls}>
            {!c.obligatorio && <option value="">Sin definir</option>}
            {c.opciones?.map((o) => <option key={o}>{o}</option>)}
          </select>
        );
      case 'empleado':
        return (
          <select {...props} className={selectCls}>
            <option value="">Elija un empleado</option>
            {opciones.empleados
              .filter((o) => o.estado !== 'Retirado' || String(o.id) === props.value)
              .map((o) => <option key={o.id} value={o.id}>{o.nombre}</option>)}
          </select>
        );
      case 'equipo':
        return (
          <>
            <input {...props} list="equipos-flota" maxLength={255} className={inputCls} placeholder="Código del equipo" />
            <datalist id="equipos-flota">
              {opciones.equipos.map((o) => <option key={o.codigo} value={o.codigo}>{o.detalle}</option>)}
            </datalist>
          </>
        );
      case 'numero':
      case 'dinero':
        return <input {...props} type="number" min="0" step="any" inputMode="decimal" className={`${inputCls} tabular-nums`} />;
      default: {
        const tipos: Partial<Record<Campo['tipo'], string>> = { fecha: 'date', hora: 'time', periodo: 'month' };
        return <input {...props} type={tipos[c.tipo] ?? 'text'} maxLength={255} className={inputCls} />;
      }
    }
  };

  const celda = (c: Campo, f: Fila) => {
    const valor = mostrar(c, f);
    if (!valor) return <span className="text-slate-400">—</span>;
    if (c.clave === 'estado') return <StatusText label={valor} tone={TONOS[valor] ?? 'neutral'} />;
    if (c.alerta && !['Pagada', 'Anulada', 'Renovado', 'No aplica', 'Retirado', 'Terminada'].includes(texto(f.estado))) {
      const ev = evaluateExpiry(valor, undefined, diasAviso);
      if (ev.state === 'vencido' || ev.state === 'proximo') {
        return (
          <span className={ev.state === 'vencido' ? 'font-semibold text-red-700' : 'font-semibold text-amber-700'}>
            {valor} · {ev.label}
          </span>
        );
      }
    }
    return valor;
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <div className="min-w-0">
          <h1 className="font-display text-3xl font-bold tracking-tight text-slate-900 sm:text-4xl">{modulo.nombre}</h1>
          <p className="mt-1 max-w-2xl text-sm text-slate-600">{modulo.descripcion}</p>
        </div>
        <div className="flex shrink-0 flex-wrap items-center gap-2.5">
          <button
            type="button"
            disabled={visibles.length === 0}
            onClick={() =>
              downloadCsv(
                modulo.clave,
                modulo.campos.map((c) => c.etiqueta),
                visibles.map((f) =>
                  modulo.campos.map((c) => (c.tipo === 'empleado' ? mostrar(c, f) : texto(f[c.clave])))
                )
              )
            }
            className="inline-flex items-center gap-2 rounded-md border border-slate-300 bg-white px-3 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50 disabled:opacity-50"
          >
            <Download className="h-3.5 w-3.5" />
            <span>CSV</span>
          </button>
          {modulo.escribir && (
            <button
              type="button"
              onClick={() => abrir(null)}
              className="inline-flex items-center gap-2 rounded-md bg-[#c1963c] px-3.5 py-2 text-xs font-bold text-[#0f203d] hover:bg-[#b08630]"
            >
              <Plus className="h-4 w-4" />
              <span>Agregar {modulo.singular}</span>
            </button>
          )}
        </div>
      </div>

      <div className="flex flex-col gap-3 rounded-lg border border-slate-200 bg-white p-3.5 sm:flex-row sm:items-center">
        <div className="relative max-w-md flex-1">
          <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
          <input
            type="search"
            aria-label={`Buscar en ${modulo.nombre}`}
            placeholder="Buscar..."
            value={busqueda}
            onChange={(e) => setBusqueda(e.target.value)}
            className={`${inputCls} pl-9`}
          />
        </div>
        {campoEstado && (
          <select aria-label="Filtrar por estado" value={estado} onChange={(e) => setEstado(e.target.value)} className={`${selectCls} sm:w-48`}>
            <option value="">Estado: todos</option>
            {campoEstado.opciones?.map((o) => <option key={o}>{o}</option>)}
          </select>
        )}
        <span className="text-xs tabular-nums text-slate-500">
          {visibles.length} registros
          {filas && total > filas.length && ` (se cargan los ${filas.length} más recientes de ${total})`}
        </span>
      </div>

      {error ? (
        <div role="alert" className="rounded-md border border-red-300 bg-red-50 p-4 text-sm text-red-900">
          {error}{' '}
          <button type="button" onClick={() => void cargar()} className="font-semibold underline">Reintentar</button>
        </div>
      ) : !filas ? (
        <p role="status" className="py-10 text-center text-sm text-slate-600">Cargando...</p>
      ) : visibles.length === 0 ? (
        <EmptyState
          title={filas.length === 0 ? 'Todavía no hay registros' : 'Ningún registro coincide'}
          description={filas.length === 0 ? modulo.descripcion : 'Cambie la búsqueda o el estado.'}
          actionLabel={modulo.escribir && filas.length === 0 ? `Agregar ${modulo.singular}` : undefined}
          onAction={() => abrir(null)}
        />
      ) : (
        <div className="data-scroll overflow-x-auto rounded-lg border border-slate-200 bg-white">
          <table className="w-full text-left text-xs">
            <thead className="border-b border-slate-200 bg-slate-50 text-[11px] font-semibold text-slate-600">
              <tr>
                {columnas.map((c) => (
                  <th key={c.clave} className={`whitespace-nowrap px-4 py-3 ${c.tipo === 'dinero' || c.tipo === 'numero' ? 'text-right' : ''}`}>
                    {c.etiqueta}
                  </th>
                ))}
                {modulo.archivos && <th className="px-4 py-3">Archivos</th>}
                {modulo.escribir && <th className="px-4 py-3 text-right">Acciones</th>}
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {visibles.map((f) => (
                <tr key={f.id} className="hover:bg-slate-50">
                  {columnas.map((c, i) => (
                    <td
                      key={c.clave}
                      className={`max-w-[280px] truncate whitespace-nowrap px-4 py-3 text-slate-700 ${
                        c.tipo === 'dinero' || c.tipo === 'numero' ? 'text-right tabular-nums' : ''
                      } ${i === 0 ? 'font-semibold text-slate-900' : ''}`}
                      title={mostrar(c, f)}
                    >
                      {celda(c, f)}
                    </td>
                  ))}
                  {modulo.archivos && (
                    <td className="px-4 py-3">
                      {f.archivos?.length ? (
                        f.archivos.map((a) => (
                          <a key={a.id} href={urlArchivo(a.id)} download title={a.nombre} className="flex max-w-[200px] items-center gap-1 font-semibold text-amber-800 hover:underline">
                            <FileDown className="h-3.5 w-3.5 shrink-0" />
                            <span className="truncate">{a.nombre}</span>
                          </a>
                        ))
                      ) : (
                        <span className="text-slate-400">—</span>
                      )}
                    </td>
                  )}
                  {modulo.escribir && (
                    <td className="whitespace-nowrap px-4 py-3 text-right">
                      <button
                        type="button"
                        onClick={() => abrir(f)}
                        aria-label={`Editar ${texto(f[modulo.titulo])}`}
                        className="rounded p-1.5 text-slate-500 hover:bg-slate-100 hover:text-slate-900"
                      >
                        <Pencil className="h-4 w-4" />
                      </button>
                      <ConfirmDeleteButton itemName={texto(f[modulo.titulo])} onConfirm={() => void borrar(f)} />
                    </td>
                  )}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      <Drawer
        open={abierto}
        onClose={cerrar}
        title={editando ? `Editar ${modulo.singular}` : `Agregar ${modulo.singular}`}
        footer={
          <>
            <button type="button" onClick={cerrar} className="rounded-md border border-slate-300 bg-white px-4 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50">
              Cancelar
            </button>
            <button type="submit" form="form-modulo" disabled={guardando} className="rounded-md bg-[#c1963c] px-4 py-2 text-xs font-bold text-[#0f203d] hover:bg-[#b08630] disabled:opacity-60">
              {guardando ? 'Guardando...' : 'Guardar'}
            </button>
          </>
        }
      >
        <form id="form-modulo" onSubmit={(e) => void guardar(e)} className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          {errorForm && (
            <p role="alert" className="col-span-full rounded-md border border-red-200 bg-red-50 px-3.5 py-2.5 text-xs font-medium text-red-800">
              {errorForm}
            </p>
          )}
          {modulo.campos.map((c) => (
            <Field key={c.clave} label={c.etiqueta} required={c.obligatorio} hint={c.ayuda} className={c.tipo === 'largo' ? 'col-span-full' : ''}>
              {control(c)}
            </Field>
          ))}
          {modulo.archivos && (
            <div className="col-span-full border-t border-slate-200 pt-4">
              <p className="text-xs font-semibold text-slate-700">Archivos</p>
              {editando?.archivos?.map((a) => (
                <div key={a.id} className="mt-2 flex items-center justify-between gap-2 text-sm">
                  <a href={urlArchivo(a.id)} download className="min-w-0 truncate font-medium text-amber-800 hover:underline">{a.nombre}</a>
                  <button type="button" onClick={() => void quitarArchivo(a.id)} aria-label={`Borrar el archivo ${a.nombre}`} className="rounded p-1.5 text-slate-500 hover:bg-red-50 hover:text-red-700">
                    <Trash2 className="h-4 w-4" />
                  </button>
                </div>
              ))}
              <label className="mt-2 inline-flex cursor-pointer items-center gap-2 rounded-md border border-slate-300 px-3 py-2 text-xs font-semibold text-slate-800 focus-within:ring-2 focus-within:ring-[#c1963c] hover:bg-slate-50">
                <Upload className="h-3.5 w-3.5" />
                <span className="max-w-[260px] truncate">{archivo ? archivo.name : 'Elegir archivo para subir'}</span>
                <input
                  type="file"
                  className="sr-only"
                  accept=".pdf,.jpg,.jpeg,.png,.webp,.doc,.docx,.xls,.xlsx"
                  onChange={(e) => {
                    const elegido = e.target.files?.[0] ?? null;
                    const grande = elegido !== null && elegido.size > 15 * 1024 * 1024;
                    setErrorForm(grande ? 'El archivo supera los 15 MB.' : '');
                    setArchivo(grande ? null : elegido);
                  }}
                />
              </label>
              <p className="mt-1 text-[11px] text-slate-500">PDF, imagen, Word o Excel de hasta 15 MB. Se sube al guardar.</p>
            </div>
          )}
        </form>
      </Drawer>
    </div>
  );
}
