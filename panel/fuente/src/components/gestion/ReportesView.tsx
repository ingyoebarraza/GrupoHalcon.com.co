import { useEffect, useState } from 'react';
import type { MesReporte, Reporte } from '../../types/gestion';
import { downloadCsv } from '../../utils/exportUtils';
import { formatCop } from '../../utils/operationsLogic';
import { fetchReporte } from '../../utils/server';

const ingresos = (m: MesReporte) => m.ventas + m.otrosIngresos;
const egresos = (m: MesReporte) => m.compras + m.nomina + m.otrosEgresos;
const nombreMes = (mes: string) =>
  new Date(`${mes}-15T12:00:00`).toLocaleDateString('es-CO', { month: 'long' });

const COLUMNAS: Array<[string, (m: MesReporte) => number]> = [
  ['Ventas', (m) => m.ventas],
  ['Otros ingresos', (m) => m.otrosIngresos],
  ['Compras y gastos', (m) => m.compras],
  ['Nómina', (m) => m.nomina],
  ['Otros egresos', (m) => m.otrosEgresos],
  ['Diferencia', (m) => ingresos(m) - egresos(m)],
];

function Lista({ titulo, filas, dinero }: { titulo: string; filas: Reporte['gastosPorEquipo']; dinero?: boolean }) {
  return (
    <section className="rounded-lg border border-slate-200 bg-white">
      <h2 className="border-b border-slate-200 px-5 py-3.5 font-display text-xl font-bold text-slate-900">{titulo}</h2>
      {filas.length === 0 ? (
        <p className="px-5 py-4 text-sm text-slate-500">Sin registros.</p>
      ) : (
        <dl className="divide-y divide-slate-100">
          {filas.map((f) => (
            <div key={f.nombre} className="flex justify-between gap-4 px-5 py-2.5 text-sm">
              <dt className="min-w-0 truncate text-slate-700">{f.nombre}</dt>
              <dd className="shrink-0 font-semibold tabular-nums text-slate-900">{dinero ? formatCop(f.valor) : f.valor}</dd>
            </div>
          ))}
        </dl>
      )}
    </section>
  );
}

export function ReportesView() {
  const actual = new Date().getFullYear();
  const [anio, setAnio] = useState(actual);
  const [reporte, setReporte] = useState<Reporte | null>(null);
  const [error, setError] = useState('');

  useEffect(() => {
    let vigente = true;
    setError('');
    fetchReporte(anio).then(
      (r) => vigente && setReporte(r),
      (e: Error) => vigente && setError(e.message)
    );
    return () => {
      vigente = false;
    };
  }, [anio]);

  const total = (valor: (m: MesReporte) => number) => (reporte?.meses ?? []).reduce((t, m) => t + valor(m), 0);

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="font-display text-3xl font-bold tracking-tight text-slate-900 sm:text-4xl">Reportes</h1>
          <p className="mt-1 max-w-2xl text-sm text-slate-600">
            Suma lo registrado en Ventas, Compras, Nómina y Contabilidad, sin lo anulado y con IVA incluido. Es control
            interno, no un estado financiero. Los costos de Mantenimiento solo suman si también están en Compras.
          </p>
        </div>
        <div className="flex gap-2">
          <select aria-label="Año" value={anio} onChange={(e) => setAnio(Number(e.target.value))} className="rounded-md border border-slate-300 bg-white px-3 py-2 text-sm">
            {[0, 1, 2, 3, 4].map((n) => <option key={n}>{actual - n}</option>)}
          </select>
          <button
            type="button"
            disabled={!reporte}
            onClick={() =>
              reporte &&
              downloadCsv(`reporte_${reporte.anio}`, ['Mes', ...COLUMNAS.map(([n]) => n)],
                reporte.meses.map((m) => [m.mes, ...COLUMNAS.map(([, v]) => String(v(m)))]))
            }
            className="rounded-md border border-slate-300 bg-white px-3 py-2 text-sm font-semibold text-slate-700 hover:bg-slate-50"
          >
            CSV
          </button>
        </div>
      </div>

      {error && <p role="alert" className="rounded-md border border-red-300 bg-red-50 p-4 text-sm text-red-900">{error}</p>}
      {!reporte && !error && <p role="status" className="py-10 text-center text-sm text-slate-600">Cargando...</p>}
      {reporte && (
        <>
          <dl className="grid grid-cols-1 divide-y divide-slate-200 rounded-lg border border-slate-200 bg-white sm:grid-cols-2 sm:divide-x sm:divide-y-0 lg:grid-cols-4">
            {([
              [`Ingresos ${reporte.anio}`, total(ingresos)],
              [`Egresos ${reporte.anio}`, total(egresos)],
              ['Por cobrar hoy', reporte.porCobrar],
              ['Por pagar a proveedores', reporte.porPagar],
            ] as Array<[string, number]>).map(([nombre, valor]) => (
              <div key={nombre} className="p-5">
                <dt className="text-xs font-semibold text-slate-600">{nombre}</dt>
                <dd className="mt-1 font-display text-3xl font-bold tabular-nums text-slate-900">{formatCop(valor)}</dd>
              </div>
            ))}
          </dl>
          <div className="data-scroll overflow-x-auto rounded-lg border border-slate-200 bg-white">
            <table className="w-full text-right text-sm tabular-nums">
              <thead className="border-b border-slate-200 bg-slate-50 text-xs font-semibold text-slate-600">
                <tr>
                  <th className="px-5 py-3 text-left">Mes</th>
                  {COLUMNAS.map(([n]) => <th key={n} className="whitespace-nowrap px-4 py-3">{n}</th>)}
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 text-slate-700">
                {reporte.meses.map((m) => (
                  <tr key={m.mes}>
                    <td className="px-5 py-2.5 text-left capitalize">{nombreMes(m.mes)}</td>
                    {COLUMNAS.map(([n, v]) => (
                      <td key={n} className={`whitespace-nowrap px-4 py-2.5 ${v(m) < 0 ? 'text-red-700' : ''}`}>{v(m) ? formatCop(v(m)) : '—'}</td>
                    ))}
                  </tr>
                ))}
              </tbody>
              <tfoot className="border-t border-slate-300 font-semibold text-slate-900">
                <tr>
                  <td className="px-5 py-3 text-left">Total</td>
                  {COLUMNAS.map(([n, v]) => <td key={n} className="whitespace-nowrap px-4 py-3">{formatCop(total(v))}</td>)}
                </tr>
              </tfoot>
            </table>
          </div>
          <div className="grid grid-cols-1 items-start gap-6 lg:grid-cols-3">
            <Lista titulo="Compras por categoría" filas={reporte.gastosPorCategoria} dinero />
            <Lista titulo="Compras por equipo" filas={reporte.gastosPorEquipo} dinero />
            <Lista titulo="Empleados por estado" filas={reporte.empleadosPorEstado} />
          </div>
        </>
      )}
    </div>
  );
}
