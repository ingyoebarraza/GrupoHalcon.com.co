import { useState } from 'react';
import { ArrowRight } from 'lucide-react';
import type { AppSection, OperationalAlert } from '../../types/operations';
import { downloadCsv } from '../../utils/exportUtils';
import { EmptyState, StatusText } from '../shared/UiPrimitives';

interface AlertasViewProps {
  alerts: OperationalAlert[];
  diasAviso: number;
  onNavigate: (section: AppSection) => void;
}

const GRAVEDAD = {
  critico: { label: 'Críticas', uno: 'Crítica', tone: 'danger' },
  vencido: { label: 'Vencidas', uno: 'Vencida', tone: 'danger' },
  proximo: { label: 'Por vencer', uno: 'Por vencer', tone: 'warn' },
} as const;

export function AlertasView({ alerts, diasAviso, onNavigate }: AlertasViewProps) {
  const [gravedad, setGravedad] = useState<OperationalAlert['severity'] | ''>('');
  const [categoria, setCategoria] = useState('');
  const categorias = [...new Set(alerts.map((a) => a.category))].sort();
  const visibles = alerts.filter(
    (a) => (!gravedad || a.severity === gravedad) && (!categoria || a.category === categoria)
  );

  return (
    <div className="space-y-5">
      <div>
        <h1 className="font-display text-3xl font-bold tracking-tight text-slate-900 sm:text-4xl">Alertas</h1>
        <p className="mt-1 text-sm text-slate-600">
          Lo vencido, lo que vence en los próximos {diasAviso} días y los hallazgos críticos.
        </p>
      </div>

      <div className="flex flex-wrap items-center gap-2">
        {(Object.keys(GRAVEDAD) as Array<keyof typeof GRAVEDAD>).map((g) => (
          <button
            key={g}
            type="button"
            aria-pressed={gravedad === g}
            onClick={() => setGravedad(gravedad === g ? '' : g)}
            className={`rounded-md border px-3.5 py-2 text-sm font-semibold ${
              gravedad === g ? 'border-[#0f203d] bg-[#0f203d] text-white' : 'border-slate-300 bg-white text-slate-800 hover:bg-slate-50'
            }`}
          >
            {GRAVEDAD[g].label} <span className="tabular-nums">{alerts.filter((a) => a.severity === g).length}</span>
          </button>
        ))}
        <select
          aria-label="Filtrar por tipo de alerta"
          value={categoria}
          onChange={(e) => setCategoria(e.target.value)}
          className="rounded-md border border-slate-300 bg-white px-3 py-2 text-sm text-slate-800"
        >
          <option value="">Todos los tipos</option>
          {categorias.map((c) => <option key={c}>{c}</option>)}
        </select>
        <button
          type="button"
          disabled={visibles.length === 0}
          onClick={() =>
            downloadCsv('alertas', ['Gravedad', 'Tipo', 'Asunto', 'Detalle', 'Fecha'],
              visibles.map((a) => [GRAVEDAD[a.severity].uno, a.category, a.title, a.detail, a.date ?? '']))
          }
          className="rounded-md border border-slate-300 bg-white px-3 py-2 text-sm font-semibold text-slate-700 hover:bg-slate-50 disabled:opacity-50"
        >
          CSV
        </button>
      </div>

      {visibles.length === 0 ? (
        <EmptyState title="Sin alertas" description="Nada de lo registrado está vencido ni por vencer con este filtro." />
      ) : (
        <ul className="divide-y divide-slate-100 rounded-lg border border-slate-200 bg-white">
          {visibles.map((a) => (
            <li key={a.id}>
              <button
                type="button"
                onClick={() => onNavigate(a.sheet)}
                className="flex w-full flex-wrap items-center gap-x-4 gap-y-1 px-5 py-3.5 text-left hover:bg-slate-50 sm:flex-nowrap"
              >
                <span className="w-28 shrink-0"><StatusText label={GRAVEDAD[a.severity].uno} tone={GRAVEDAD[a.severity].tone} /></span>
                <span className="min-w-0 flex-1 basis-full sm:basis-0">
                  <span className="block text-sm font-semibold text-slate-900">{a.title}</span>
                  <span className="block text-xs text-slate-600">{a.category} · {a.detail}</span>
                </span>
                <span className="shrink-0 text-xs tabular-nums text-slate-600">{a.date}</span>
                <ArrowRight className="hidden h-4 w-4 shrink-0 text-slate-400 sm:block" />
              </button>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
