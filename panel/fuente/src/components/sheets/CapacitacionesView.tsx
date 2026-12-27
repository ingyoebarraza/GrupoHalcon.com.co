import React, { useMemo, useState } from 'react';
import { Download, Edit3, ExternalLink, Plus, Search } from 'lucide-react';
import type {
  TrainingApproval,
  TrainingAttendance,
  TrainingCategory,
  TrainingModality,
  TrainingRecord,
  TrainingStatus,
} from '../../types/operations';
import {
  computeTrainingStatus,
  generateNextId,
  getLocalTodayIso,
} from '../../utils/operationsLogic';
import {
  ConfirmDeleteButton,
  Drawer,
  EmptyState,
  Field,
  inputCls,
  selectCls,
  StatusText,
} from '../shared/UiPrimitives';

interface CapacitacionesViewProps {
  records: TrainingRecord[];
  onSave: (record: TrainingRecord, isNew: boolean) => void;
  onDelete: (id: string) => void;
  onExportCsv: () => void;
}

function emptyTraining(existingIds: string[]): TrainingRecord {
  return {
    id: `cap-${Date.now()}`,
    idCapacitacion: generateNextId('CAP', existingIds, 3),
    fechaEjecucion: getLocalTodayIso(),
    temaCurso: '',
    categoria: 'PESV / Seguridad Vial',
    modalidad: 'Presencial',
    instructorEntidad: '',
    duracionHoras: 4,
    nombreParticipante: '',
    documento: '',
    cargoRol: '',
    frenteUbicacion: 'Villavicencio',
    asistencia: 'Asistió',
    calificacion: 90,
    aprobacion: 'Aprobado',
    numeroCertificado: '',
    fechaVencimiento: '',
    evidenciaEnlace: '',
    estado: 'Vigente',
    observaciones: '',
  };
}

export function CapacitacionesView({
  records,
  onSave,
  onDelete,
  onExportCsv,
}: CapacitacionesViewProps) {
  const [search, setSearch] = useState('');
  const [categoryFilter, setCategoryFilter] = useState<'Todos' | TrainingCategory>('Todos');
  const [statusFilter, setStatusFilter] = useState<'Todos' | TrainingStatus>('Todos');

  const [drawerOpen, setDrawerOpen] = useState(false);
  const [isNew, setIsNew] = useState(false);
  const [draft, setDraft] = useState<TrainingRecord>(() => emptyTraining([]));
  const [formError, setFormError] = useState('');

  const enriched = useMemo(
    () =>
      records.map((r) => ({
        ...r,
        estado: computeTrainingStatus(r),
      })),
    [records]
  );

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return enriched.filter((r) => {
      if (categoryFilter !== 'Todos' && r.categoria !== categoryFilter) return false;
      if (statusFilter !== 'Todos' && r.estado !== statusFilter) return false;
      if (!q) return true;
      return [
        r.idCapacitacion,
        r.temaCurso,
        r.nombreParticipante,
        r.documento,
        r.cargoRol,
        r.instructorEntidad,
        r.numeroCertificado,
      ]
        .join(' ')
        .toLowerCase()
        .includes(q);
    });
  }, [enriched, search, categoryFilter, statusFilter]);

  const metrics = useMemo(() => {
    const totalHours = enriched
      .filter((r) => r.asistencia === 'Asistió')
      .reduce((sum, r) => sum + (Number(r.duracionHoras) || 0), 0);
    const expiring = enriched.filter((r) => r.estado === 'Por Vencer').length;
    const expired = enriched.filter((r) => r.estado === 'Vencido').length;
    const attended = enriched.filter((r) => r.asistencia === 'Asistió');
    const approvalRate =
      attended.length > 0
        ? Math.round(
            (attended.filter((r) => r.aprobacion === 'Aprobado').length /
              attended.length) *
              100
          )
        : 0;
    return { totalHours, expiring, expired, approvalRate };
  }, [enriched]);

  const openCreate = () => {
    setDraft(emptyTraining(records.map((r) => r.idCapacitacion)));
    setIsNew(true);
    setFormError('');
    setDrawerOpen(true);
  };

  const openEdit = (rec: TrainingRecord) => {
    setDraft({ ...rec });
    setIsNew(false);
    setFormError('');
    setDrawerOpen(true);
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!draft.temaCurso.trim() || !draft.nombreParticipante.trim()) {
      setFormError('Complete el Tema / Curso y el Nombre del Participante.');
      return;
    }
    const computedStatus = computeTrainingStatus(draft);
    onSave({ ...draft, estado: computedStatus }, isNew);
    setDrawerOpen(false);
  };

  const toneForStatus = (st: TrainingStatus) => {
    if (st === 'Vigente') return 'ok';
    if (st === 'Por Vencer' || st === 'Programado') return 'warn';
    return 'danger';
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <div className="min-w-0">
          <h1 className="font-display text-3xl sm:text-4xl font-bold tracking-tight text-slate-900">
            Hoja 3 · Control de Capacitaciones
          </h1>
          <p className="mt-1 max-w-xl text-sm text-slate-600">
            Matriz de formación SST, seguridad vial (PESV), técnica en maquinaria,
            certificados, vencimientos y evidencias por trabajador.
          </p>
        </div>
        <div className="flex flex-wrap shrink-0 items-center gap-2.5 lg:flex-nowrap">
          <button
            type="button"
            onClick={onExportCsv}
            className="inline-flex items-center gap-2 rounded-md border border-slate-300 bg-white px-3 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50 transition-colors whitespace-nowrap"
          >
            <Download className="h-3.5 w-3.5" />
            <span>CSV</span>
          </button>
          <button
            type="button"
            onClick={openCreate}
            className="inline-flex items-center gap-2 rounded-md bg-slate-900 px-3.5 py-2 text-xs font-semibold text-white hover:bg-slate-800 transition-colors whitespace-nowrap"
          >
            <Plus className="h-4 w-4" />
            <span>Nueva capacitación</span>
          </button>
        </div>
      </div>

      {/* Summary metrics */}
      <div className="grid grid-cols-2 divide-x divide-slate-200 overflow-hidden rounded-lg border border-slate-200 bg-white sm:grid-cols-4">
        <div className="p-4">
          <p className="text-xs font-medium text-slate-500">Horas ejecutadas</p>
          <p className="mt-1 font-display text-3xl font-bold tabular-nums text-slate-900">
            {metrics.totalHours} h
          </p>
        </div>
        <div className="p-4">
          <p className="text-xs font-medium text-slate-500">Tasa de aprobación</p>
          <p className="mt-1 font-display text-3xl font-bold tabular-nums text-emerald-700">
            {metrics.approvalRate}%
          </p>
        </div>
        <div className="border-t border-slate-200 p-4 sm:border-t-0">
          <p className="text-xs font-medium text-slate-500">Por vencer (≤ 30 d)</p>
          <p className="mt-1 font-display text-3xl font-bold tabular-nums text-amber-700">
            {metrics.expiring}
          </p>
        </div>
        <div className="border-t border-slate-200 p-4 sm:border-t-0">
          <p className="text-xs font-medium text-slate-500">Certificados vencidos</p>
          <p className="mt-1 font-display text-3xl font-bold tabular-nums text-red-700">
            {metrics.expired}
          </p>
        </div>
      </div>

      {/* Filters */}
      <div className="flex flex-col gap-3 rounded-lg border border-slate-200 bg-white p-3.5 lg:flex-row lg:items-center lg:justify-between">
        <div className="relative flex-1 max-w-md">
          <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
          <input
            type="search"
            aria-label="Buscar capacitación o participante"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Buscar tema, participante, cédula o certificado..."
            className="w-full rounded-md border border-slate-300 bg-white py-2 pl-9 pr-3 text-sm text-slate-900 placeholder:text-slate-400 focus:border-amber-600 focus:outline-none focus:ring-2 focus:ring-amber-600/20"
          />
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <select
            aria-label="Filtrar por categoría"
            value={categoryFilter}
            onChange={(e) =>
              setCategoryFilter(e.target.value as 'Todos' | TrainingCategory)
            }
            className="rounded-md border border-slate-300 bg-white px-3 py-2 text-xs font-semibold text-slate-700 focus:border-amber-600 focus:outline-none"
          >
            <option value="Todos">Categoría: Todas</option>
            <option value="PESV / Seguridad Vial">PESV / Seguridad Vial</option>
            <option value="SST / HSE">SST / HSE</option>
            <option value="Técnica / Maquinaria">Técnica / Maquinaria</option>
            <option value="Inducción">Inducción</option>
            <option value="Reinducción">Reinducción</option>
            <option value="Emergencias">Emergencias</option>
          </select>

          <select
            aria-label="Filtrar por estado de vigencia"
            value={statusFilter}
            onChange={(e) =>
              setStatusFilter(e.target.value as 'Todos' | TrainingStatus)
            }
            className="rounded-md border border-slate-300 bg-white px-3 py-2 text-xs font-semibold text-slate-700 focus:border-amber-600 focus:outline-none"
          >
            <option value="Todos">Vigencia: Todas</option>
            <option value="Vigente">Vigente</option>
            <option value="Por Vencer">Por Vencer</option>
            <option value="Vencido">Vencido</option>
            <option value="Programado">Programado</option>
          </select>
        </div>
      </div>

      {/* Table */}
      {filtered.length === 0 ? (
        <EmptyState
          title="Sin capacitaciones registradas"
          description="Agregue una nueva sesión de formación o reentrenamiento para mantener la matriz SST / PESV al día."
          actionLabel="Registrar capacitación"
          onAction={openCreate}
        />
      ) : (
        <div className="overflow-hidden rounded-lg border border-slate-200 bg-white">
          <div className="data-scroll overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="border-b border-slate-200 bg-slate-50 text-[11px] font-semibold text-slate-600">
                <tr>
                  <th className="sticky left-0 z-10 bg-slate-50 px-4 py-3 whitespace-nowrap border-r border-slate-200">
                    ID
                  </th>
                  <th className="px-3 py-3 whitespace-nowrap">Fecha</th>
                  <th className="px-3 py-3 whitespace-nowrap">Tema / Curso</th>
                  <th className="px-3 py-3 whitespace-nowrap">Categoría</th>
                  <th className="px-3 py-3 whitespace-nowrap">Modalidad</th>
                  <th className="px-3 py-3 whitespace-nowrap">Instructor / Entidad</th>
                  <th className="px-3 py-3 text-right whitespace-nowrap">Horas</th>
                  <th className="px-3 py-3 whitespace-nowrap">Participante</th>
                  <th className="px-3 py-3 whitespace-nowrap">Cédula</th>
                  <th className="px-3 py-3 whitespace-nowrap">Cargo</th>
                  <th className="px-3 py-3 whitespace-nowrap">Asistencia</th>
                  <th className="px-3 py-3 text-right whitespace-nowrap">Nota (%)</th>
                  <th className="px-3 py-3 whitespace-nowrap">Aprobación</th>
                  <th className="px-3 py-3 whitespace-nowrap">N° Certificado</th>
                  <th className="px-3 py-3 whitespace-nowrap">Vencimiento</th>
                  <th className="px-3 py-3 whitespace-nowrap">Estado</th>
                  <th className="px-3 py-3 whitespace-nowrap">Soporte</th>
                  <th className="sticky right-0 z-10 bg-slate-50 px-3 py-3 text-right whitespace-nowrap border-l border-slate-200">
                    Acciones
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {filtered.map((t) => (
                  <tr key={t.id} className="hover:bg-slate-50/80">
                    <td className="sticky left-0 z-10 bg-white px-4 py-3 font-mono font-semibold text-slate-900 whitespace-nowrap border-r border-slate-100">
                      {t.idCapacitacion}
                    </td>
                    <td className="px-3 py-3 font-mono tabular-nums text-slate-700 whitespace-nowrap">
                      {t.fechaEjecucion}
                    </td>
                    <td className="px-3 py-3 font-medium text-slate-900 max-w-[260px] truncate" title={t.temaCurso}>
                      {t.temaCurso}
                    </td>
                    <td className="px-3 py-3 text-slate-700 whitespace-nowrap">{t.categoria}</td>
                    <td className="px-3 py-3 text-slate-700 whitespace-nowrap">{t.modalidad}</td>
                    <td className="px-3 py-3 text-slate-700 whitespace-nowrap">
                      {t.instructorEntidad}
                    </td>
                    <td className="px-3 py-3 text-right font-mono tabular-nums text-slate-800 whitespace-nowrap">
                      {t.duracionHoras}
                    </td>
                    <td className="px-3 py-3 font-medium text-slate-900 whitespace-nowrap">
                      {t.nombreParticipante}
                    </td>
                    <td className="px-3 py-3 font-mono tabular-nums text-slate-600 whitespace-nowrap">
                      {t.documento}
                    </td>
                    <td className="px-3 py-3 text-slate-700 whitespace-nowrap">{t.cargoRol}</td>
                    <td className="px-3 py-3 text-slate-700 whitespace-nowrap">{t.asistencia}</td>
                    <td className="px-3 py-3 text-right font-mono tabular-nums text-slate-800 whitespace-nowrap">
                      {t.asistencia === 'Programado' ? '—' : `${t.calificacion}%`}
                    </td>
                    <td className="px-3 py-3 text-slate-700 whitespace-nowrap">{t.aprobacion}</td>
                    <td className="px-3 py-3 font-mono text-slate-600 whitespace-nowrap">
                      {t.numeroCertificado || '—'}
                    </td>
                    <td className="px-3 py-3 font-mono tabular-nums text-slate-700 whitespace-nowrap">
                      {t.fechaVencimiento || '—'}
                    </td>
                    <td className="px-3 py-3 whitespace-nowrap">
                      <StatusText label={t.estado} tone={toneForStatus(t.estado)} />
                    </td>
                    <td className="px-3 py-3 whitespace-nowrap">
                      {t.evidenciaEnlace ? (
                        <a
                          href={t.evidenciaEnlace}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="inline-flex items-center gap-1 font-semibold text-amber-700 hover:underline"
                        >
                          <span>Ver</span>
                          <ExternalLink className="h-3 w-3" />
                        </a>
                      ) : (
                        <span className="text-slate-400">—</span>
                      )}
                    </td>
                    <td className="sticky right-0 z-10 bg-white px-3 py-3 text-right whitespace-nowrap border-l border-slate-100">
                      <div className="inline-flex items-center gap-1">
                        <button
                          type="button"
                          onClick={() => openEdit(t)}
                          aria-label={`Editar ${t.idCapacitacion}`}
                          className="rounded p-1.5 text-slate-500 hover:bg-slate-100 hover:text-slate-900"
                        >
                          <Edit3 className="h-4 w-4" />
                        </button>
                        <ConfirmDeleteButton
                          itemName={t.idCapacitacion}
                          onConfirm={() => onDelete(t.id)}
                        />
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* Drawer */}
      <Drawer
        open={drawerOpen}
        onClose={() => setDrawerOpen(false)}
        title={isNew ? 'Registrar capacitación' : `Editar ${draft.idCapacitacion}`}
        subtitle="Hoja 3 · Control de asistencia, evaluación, certificados y vencimientos"
        footer={
          <>
            <button
              type="button"
              onClick={() => setDrawerOpen(false)}
              className="rounded-md border border-slate-300 bg-white px-4 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50"
            >
              Cancelar
            </button>
            <button
              type="submit"
              form="training-form"
              className="rounded-md bg-slate-900 px-4 py-2 text-xs font-semibold text-white hover:bg-slate-800"
            >
              {isNew ? 'Guardar registro' : 'Actualizar registro'}
            </button>
          </>
        }
      >
        <form id="training-form" onSubmit={handleSubmit} className="space-y-6">
          {formError && (
            <div role="alert" className="rounded-md border border-red-200 bg-red-50 px-3.5 py-2.5 text-xs font-medium text-red-800">
              {formError}
            </div>
          )}

          <fieldset className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <legend className="col-span-full mb-2 border-b border-slate-200 pb-1.5 text-xs font-bold text-slate-900">
              Información del curso
            </legend>
            <Field label="ID Capacitación">
              <input
                className={`${inputCls} font-mono`}
                value={draft.idCapacitacion}
                onChange={(e) => setDraft({ ...draft, idCapacitacion: e.target.value })}
              />
            </Field>
            <Field label="Fecha de Ejecución">
              <input
                type="date"
                className={`${inputCls} font-mono`}
                value={draft.fechaEjecucion}
                onChange={(e) => setDraft({ ...draft, fechaEjecucion: e.target.value })}
              />
            </Field>
            <Field label="Tema / Curso" required className="sm:col-span-2">
              <input
                className={inputCls}
                value={draft.temaCurso}
                onChange={(e) => setDraft({ ...draft, temaCurso: e.target.value })}
                placeholder="Manejo defensivo, Trabajo en alturas, Cero Alcohol/SPA..."
                required
              />
            </Field>
            <Field label="Tipo / Categoría">
              <select
                className={selectCls}
                value={draft.categoria}
                onChange={(e) =>
                  setDraft({ ...draft, categoria: e.target.value as TrainingCategory })
                }
              >
                <option value="PESV / Seguridad Vial">PESV / Seguridad Vial</option>
                <option value="SST / HSE">SST / HSE</option>
                <option value="Técnica / Maquinaria">Técnica / Maquinaria</option>
                <option value="Inducción">Inducción</option>
                <option value="Reinducción">Reinducción</option>
                <option value="Emergencias">Emergencias</option>
              </select>
            </Field>
            <Field label="Modalidad">
              <select
                className={selectCls}
                value={draft.modalidad}
                onChange={(e) =>
                  setDraft({ ...draft, modalidad: e.target.value as TrainingModality })
                }
              >
                <option value="Presencial">Presencial</option>
                <option value="Virtual">Virtual</option>
                <option value="Teórico-Práctica">Teórico-Práctica</option>
              </select>
            </Field>
            <Field label="Instructor / Entidad">
              <input
                className={inputCls}
                value={draft.instructorEntidad}
                onChange={(e) => setDraft({ ...draft, instructorEntidad: e.target.value })}
                placeholder="ARL Sura, SENA, Interno SST..."
              />
            </Field>
            <Field label="Duración (Horas)">
              <input
                type="number"
                min={0}
                step={0.5}
                className={`${inputCls} font-mono tabular-nums`}
                value={draft.duracionHoras}
                onChange={(e) => setDraft({ ...draft, duracionHoras: Number(e.target.value) })}
              />
            </Field>
          </fieldset>

          <fieldset className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <legend className="col-span-full mb-2 border-b border-slate-200 pb-1.5 text-xs font-bold text-slate-900">
              Participante y evaluación
            </legend>
            <Field label="Nombre del Participante" required>
              <input
                className={inputCls}
                value={draft.nombreParticipante}
                onChange={(e) =>
                  setDraft({ ...draft, nombreParticipante: e.target.value })
                }
                required
              />
            </Field>
            <Field label="Cédula / Documento">
              <input
                className={`${inputCls} font-mono`}
                value={draft.documento}
                onChange={(e) => setDraft({ ...draft, documento: e.target.value })}
              />
            </Field>
            <Field label="Cargo / Rol">
              <input
                className={inputCls}
                value={draft.cargoRol}
                onChange={(e) => setDraft({ ...draft, cargoRol: e.target.value })}
              />
            </Field>
            <Field label="Frente / Ubicación">
              <input
                className={inputCls}
                value={draft.frenteUbicacion}
                onChange={(e) => setDraft({ ...draft, frenteUbicacion: e.target.value })}
              />
            </Field>
            <Field label="Asistencia">
              <select
                className={selectCls}
                value={draft.asistencia}
                onChange={(e) =>
                  setDraft({
                    ...draft,
                    asistencia: e.target.value as TrainingAttendance,
                  })
                }
              >
                <option value="Asistió">Asistió</option>
                <option value="Faltó">Faltó</option>
                <option value="Programado">Programado</option>
              </select>
            </Field>
            <Field label="Calificación (%)">
              <input
                type="number"
                min={0}
                max={100}
                className={`${inputCls} font-mono tabular-nums`}
                value={draft.calificacion}
                onChange={(e) => setDraft({ ...draft, calificacion: Number(e.target.value) })}
              />
            </Field>
            <Field label="Aprobación">
              <select
                className={selectCls}
                value={draft.aprobacion}
                onChange={(e) =>
                  setDraft({ ...draft, aprobacion: e.target.value as TrainingApproval })
                }
              >
                <option value="Aprobado">Aprobado</option>
                <option value="No Aprobado">No Aprobado</option>
                <option value="En Curso">En Curso</option>
                <option value="Pendiente">Pendiente</option>
              </select>
            </Field>
            <Field label="N° Certificado / Soporte">
              <input
                className={`${inputCls} font-mono`}
                value={draft.numeroCertificado}
                onChange={(e) =>
                  setDraft({ ...draft, numeroCertificado: e.target.value })
                }
              />
            </Field>
            <Field label="Fecha de Vencimiento">
              <input
                type="date"
                className={`${inputCls} font-mono`}
                value={draft.fechaVencimiento}
                onChange={(e) =>
                  setDraft({ ...draft, fechaVencimiento: e.target.value })
                }
              />
            </Field>
            <Field label="Enlace a Evidencia / Certificado">
              <input
                type="url"
                className={inputCls}
                value={draft.evidenciaEnlace}
                onChange={(e) =>
                  setDraft({ ...draft, evidenciaEnlace: e.target.value })
                }
                placeholder="https://drive.google.com/..."
              />
            </Field>
            <Field label="Observaciones" className="sm:col-span-2">
              <textarea
                rows={3}
                className={inputCls}
                value={draft.observaciones}
                onChange={(e) => setDraft({ ...draft, observaciones: e.target.value })}
              />
            </Field>
          </fieldset>
        </form>
      </Drawer>
    </div>
  );
}
