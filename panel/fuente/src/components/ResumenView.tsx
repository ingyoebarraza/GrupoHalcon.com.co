import {
  AlertTriangle,
  ArrowRight,
  CheckCircle2,
  ClipboardCheck,
  Clock,
  ShieldAlert,
  Truck,
  Wrench,
} from 'lucide-react';
import type {
  AppSection,
  OperationalAlert,
  OperationsDataset,
} from '../types/operations';
import {
  computeDashboardSummary,
  formatCop,
} from '../utils/operationsLogic';
import { StatusText } from './shared/UiPrimitives';

interface ResumenViewProps {
  dataset: OperationsDataset;
  alerts: OperationalAlert[];
  canSee: (section: AppSection) => boolean;
  onNavigate: (section: AppSection) => void;
  onQuickNewPreop: () => void;
  onQuickNewMaintenance: () => void;
}

export function ResumenView({
  dataset,
  alerts,
  canSee,
  onNavigate,
  onQuickNewPreop,
  onQuickNewMaintenance,
}: ResumenViewProps) {
  const summary = computeDashboardSummary(dataset);

  const recentPreops = [...dataset.preoperationals]
    .sort((a, b) => b.fechaInspeccion.localeCompare(a.fechaInspeccion))
    .slice(0, 5);

  return (
    <div className="space-y-8">
      {/* Header row */}
      <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h1 className="font-display text-3xl sm:text-4xl font-bold tracking-tight text-slate-900">
            Resumen Operativo
          </h1>
          <p className="mt-1 text-sm text-slate-600">
            Estado consolidado de las cinco hojas de control · Grupo Halcón
            Servicios Integrales S.A.S.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2.5">
          <button
            type="button"
            onClick={onQuickNewMaintenance}
            className="inline-flex items-center gap-2 rounded-md border border-slate-300 bg-white px-3.5 py-2 text-xs font-semibold text-slate-800 hover:bg-slate-50 transition-colors whitespace-nowrap"
          >
            <Wrench className="h-3.5 w-3.5" />
            <span>Registrar mantenimiento</span>
          </button>
          <button
            type="button"
            onClick={onQuickNewPreop}
            className="inline-flex items-center gap-2 rounded-md bg-[#c1963c] px-3.5 py-2 text-xs font-bold text-[#0f203d] hover:bg-[#b08630] transition-colors whitespace-nowrap"
          >
            <ClipboardCheck className="h-3.5 w-3.5" />
            <span>Nueva inspección preoperacional</span>
          </button>
        </div>
      </div>

      {/* KPI Strip — single hairline grid, zero nested cards, tabular numerals */}
      <section
        aria-label="Indicadores principales"
        className="grid grid-cols-1 divide-y divide-slate-200 overflow-hidden rounded-lg border border-slate-200 bg-white sm:grid-cols-2 sm:divide-y-0 lg:grid-cols-4 lg:divide-x"
      >
        <div className="p-5 sm:border-b sm:border-slate-200 lg:border-b-0">
          <p className="text-xs font-semibold text-slate-500">Flota registrada</p>
          <p className="mt-1 font-display text-4xl font-bold tabular-nums text-slate-900">
            {summary.totalEquipment}
          </p>
          <p className="mt-1.5 text-xs text-slate-600 tabular-nums">
            <span className="font-semibold text-emerald-700">
              {summary.operativeEquipment} operativos
            </span>
            <span className="mx-1.5 text-slate-300">·</span>
            <span>{summary.maintenanceEquipment} en taller</span>
            <span className="mx-1.5 text-slate-300">·</span>
            <span className="text-red-700">{summary.inoperativeEquipment} inoper.</span>
          </p>
        </div>

        <div className="p-5 sm:border-b sm:border-l sm:border-slate-200 lg:border-b-0 lg:border-l-0">
          <p className="text-xs font-semibold text-slate-500">
            Cumplimiento PESV (Paso 16)
          </p>
          <p className="mt-1 font-display text-4xl font-bold tabular-nums text-slate-900">
            {summary.pesvCompliancePct}%
          </p>
          <div className="mt-2 h-1.5 w-full overflow-hidden rounded-full bg-slate-100">
            <div
              className="h-full rounded-full bg-[#c1963c] transition-all"
              style={{ width: `${summary.pesvCompliancePct}%` }}
            />
          </div>
          <p className="mt-1.5 text-xs text-slate-600 tabular-nums">
            {summary.pesvCompliantCount} de {summary.totalEquipment} equipos al día
          </p>
        </div>

        <div className="p-5">
          <p className="text-xs font-semibold text-slate-500">
            Inversión mantenimiento y GPS
          </p>
          <p className="mt-1 font-display text-3xl font-bold tabular-nums text-slate-900">
            {formatCop(summary.totalMaintenanceCostCop)}
          </p>
          <p className="mt-1.5 text-xs text-slate-600 tabular-nums whitespace-nowrap">
            {summary.pendingMaintenanceCount} órdenes abiertas
            <span className="mx-1.5 text-slate-300">·</span>
            {summary.activeGpsCount} GPS activos
          </p>
        </div>

        <div className="p-5 sm:border-l sm:border-slate-200 lg:border-l-0">
          <p className="text-xs font-semibold text-slate-500">
            Capacitaciones y talento
          </p>
          <p className="mt-1 font-display text-4xl font-bold tabular-nums text-slate-900">
            {summary.trainingHoursTotal} h
          </p>
          <p className="mt-1.5 text-xs text-slate-600 tabular-nums">
            {summary.trainingApprovalPct}% aprobación
            <span className="mx-1.5 text-slate-300">·</span>
            {summary.activeCandidatesCount} candidatos activos
          </p>
        </div>
      </section>

      {/* Main 2-column operational grid */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12 items-start">
        {/* Left: Alerts & Upcoming Expiries */}
        <section className="lg:col-span-7 rounded-lg border border-slate-200 bg-white">
          <div className="flex items-center justify-between border-b border-slate-200 px-5 py-4">
            <div>
              <h2 className="font-display text-2xl font-bold text-slate-900">
                Alertas y vencimientos prioritarios
              </h2>
              <p className="text-xs text-slate-500">
                SOAT, licencias, exámenes, mantenimientos, pagos y bloqueos
                preoperacionales
              </p>
            </div>
            <button
              type="button"
              onClick={() => onNavigate('alertas')}
              className="text-xs font-semibold text-amber-700 hover:text-amber-800 whitespace-nowrap"
            >
              Ver las {alerts.length}
            </button>
          </div>

          {alerts.length === 0 ? (
            <div className="flex flex-col items-center justify-center px-6 py-12 text-center">
              <CheckCircle2 className="h-8 w-8 text-emerald-600" />
              <p className="mt-2 text-sm font-semibold text-slate-900">
                Sin vencimientos ni hallazgos críticos
              </p>
              <p className="mt-1 text-xs text-slate-500">
                Nada de lo registrado vence pronto.
              </p>
            </div>
          ) : (
            <ul className="divide-y divide-slate-100">
              {alerts.slice(0, 8).map((alert) => {
                const Icon =
                  alert.severity === 'critico'
                    ? ShieldAlert
                    : alert.severity === 'vencido'
                      ? AlertTriangle
                      : Clock;
                const iconTone =
                  alert.severity === 'critico' || alert.severity === 'vencido'
                    ? 'text-red-700'
                    : 'text-amber-700';
                const labelText =
                  alert.severity === 'critico'
                    ? 'Crítico'
                    : alert.severity === 'vencido'
                      ? 'Vencido'
                      : 'Próximo';
                return (
                  <li key={alert.id}>
                    <button
                      type="button"
                      onClick={() => onNavigate(alert.sheet)}
                      className="flex w-full items-start justify-between gap-4 px-5 py-3.5 text-left hover:bg-slate-50 transition-colors"
                    >
                      <div className="flex items-start gap-3 min-w-0">
                        <Icon className={`mt-0.5 h-4 w-4 shrink-0 ${iconTone}`} />
                        <div className="min-w-0">
                          <div className="flex flex-wrap items-center gap-x-2 text-sm font-semibold text-slate-900">
                            <span className="truncate">{alert.title}</span>
                          </div>
                          <p className="mt-0.5 text-xs text-slate-600">
                            {alert.category} · {alert.detail}
                          </p>
                        </div>
                      </div>
                      <div className="flex shrink-0 items-center gap-2">
                        <span className={`text-xs font-semibold ${iconTone}`}>
                          {labelText}
                        </span>
                        <ArrowRight className="h-3.5 w-3.5 text-slate-400" />
                      </div>
                    </button>
                  </li>
                );
              })}
            </ul>
          )}
        </section>

        {/* Right: Fleet Composition & Sheet Shortcuts */}
        <section className="lg:col-span-5 space-y-6">
          <div className="rounded-lg border border-slate-200 bg-white">
            <div className="flex items-center justify-between border-b border-slate-200 px-5 py-4">
              <h2 className="font-display text-2xl font-bold text-slate-900">
                Distribución de flota
              </h2>
              <button
                type="button"
                onClick={() => onNavigate('flota')}
                className="text-xs font-semibold text-amber-700 hover:text-amber-800 whitespace-nowrap"
              >
                Ver Hoja 1
              </button>
            </div>
            <div className="space-y-3.5 p-5">
              {summary.fleetByType.length === 0 ? (
                <p className="text-sm text-slate-500">
                  Sin equipos registrados aún.
                </p>
              ) : (
                summary.fleetByType.map((item) => (
                  <div key={item.type}>
                    <div className="mb-1 flex items-baseline justify-between gap-2 text-xs">
                      <span className="font-medium text-slate-800 truncate">
                        {item.type}
                      </span>
                      <span className="font-mono tabular-nums text-slate-500 shrink-0">
                        {item.count} ({item.pct}%)
                      </span>
                    </div>
                    <div className="h-2 w-full overflow-hidden rounded-full bg-slate-100">
                      <div
                        className="h-full rounded-full bg-slate-900"
                        style={{ width: `${Math.max(item.pct, 6)}%` }}
                      />
                    </div>
                  </div>
                ))
              )}
            </div>
          </div>

          <div className="rounded-lg border border-slate-200 bg-white">
            <div className="border-b border-slate-200 px-5 py-3.5">
              <h2 className="font-display text-xl font-bold text-slate-900">
                Acceso directo a hojas
              </h2>
            </div>
            <div className="divide-y divide-slate-100">
              {[
                {
                  id: 'flota' as AppSection,
                  label: 'Hoja 1 · Flota y Maquinaria',
                  meta: `${dataset.equipment.length} equipos`,
                },
                {
                  id: 'mantenimiento' as AppSection,
                  label: 'Hoja 2 · Mantenimiento y GPS',
                  meta: `${dataset.maintenance.length} registros`,
                },
                {
                  id: 'capacitaciones' as AppSection,
                  label: 'Hoja 3 · Control Capacitaciones',
                  meta: `${dataset.trainings.length} registros`,
                },
                {
                  id: 'candidatos' as AppSection,
                  label: 'Hoja 4 · Candidatos y Contrataciones',
                  meta: `${dataset.candidates.length} perfiles`,
                },
                {
                  id: 'preoperacionales' as AppSection,
                  label: 'Hoja 5 · Inspecciones Preoperacionales',
                  meta: `${dataset.preoperationals.length} formatos · ${summary.preoperationalsPendingVoBoCount} sin Vo.Bo.`,
                },
              ].filter((row) => canSee(row.id)).map((row) => (
                <button
                  key={row.id}
                  type="button"
                  onClick={() => onNavigate(row.id)}
                  className="flex w-full items-center justify-between gap-3 px-5 py-3 text-left hover:bg-slate-50 transition-colors"
                >
                  <div className="min-w-0">
                    <p className="text-sm font-semibold text-slate-900 truncate">
                      {row.label}
                    </p>
                    <p className="text-xs text-slate-500 tabular-nums">{row.meta}</p>
                  </div>
                  <ArrowRight className="h-4 w-4 shrink-0 text-slate-400" />
                </button>
              ))}
            </div>
          </div>
        </section>
      </div>

      {/* Recent Preoperationals */}
      <section className="rounded-lg border border-slate-200 bg-white overflow-hidden">
        <div className="flex items-center justify-between border-b border-slate-200 px-5 py-4">
          <div className="flex items-center gap-2.5">
            <Truck className="h-4 w-4 text-slate-600" />
            <h2 className="font-display text-2xl font-bold text-slate-900">
              Últimas inspecciones preoperacionales (Hoja 5)
            </h2>
          </div>
          <button
            type="button"
            onClick={() => onNavigate('preoperacionales')}
            className="text-xs font-semibold text-amber-700 hover:text-amber-800 whitespace-nowrap"
          >
            Ver todas
          </button>
        </div>

        <div className="data-scroll overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead className="border-b border-slate-200 bg-slate-50 text-xs font-semibold text-slate-600">
              <tr>
                <th className="px-5 py-2.5 whitespace-nowrap">Fecha / Hora</th>
                <th className="px-4 py-2.5 whitespace-nowrap">ID Equipo</th>
                <th className="px-4 py-2.5 whitespace-nowrap">Tipo / Placa</th>
                <th className="px-4 py-2.5 whitespace-nowrap">Operador</th>
                <th className="px-4 py-2.5 whitespace-nowrap">Estado final</th>
                <th className="px-4 py-2.5 whitespace-nowrap">Vo.Bo. SST</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {recentPreops.map((p) => (
                <tr key={p.id} className="hover:bg-slate-50">
                  <td className="px-5 py-3 font-mono text-xs tabular-nums text-slate-700 whitespace-nowrap">
                    {p.fechaInspeccion} {p.horaInspeccion}
                  </td>
                  <td className="px-4 py-3 font-mono text-xs font-semibold text-slate-900 whitespace-nowrap">
                    {p.idEquipoCodigo}
                  </td>
                  <td className="px-4 py-3 text-xs text-slate-700 whitespace-nowrap">
                    {p.tipoMaquinaria} · <span className="font-mono">{p.placaRunt}</span>
                  </td>
                  <td className="px-4 py-3 text-xs text-slate-700 whitespace-nowrap">
                    {p.nombreOperador}
                  </td>
                  <td className="px-4 py-3 whitespace-nowrap">
                    <StatusText
                      label={p.estadoFinalEquipo}
                      tone={
                        p.estadoFinalEquipo === 'Apto para Operar'
                          ? 'ok'
                          : p.estadoFinalEquipo === 'Apto con Observaciones'
                            ? 'warn'
                            : 'danger'
                      }
                    />
                  </td>
                  <td className="px-4 py-3 text-xs text-slate-600 whitespace-nowrap">
                    {p.voBoSupervisor}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>
    </div>
  );
}
