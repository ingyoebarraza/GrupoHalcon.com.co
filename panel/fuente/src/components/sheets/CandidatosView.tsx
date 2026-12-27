import React, { useMemo, useState } from 'react';
import {
  Download,
  Edit3,
  ExternalLink,
  LayoutGrid,
  Plus,
  Search,
  Table2,
} from 'lucide-react';
import type {
  CandidateRecord,
  CandidateServiceArea,
  CandidateStage,
  ContractType,
  MedicalConcept,
  VerificationStatus,
} from '../../types/operations';
import {
  formatCop,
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

interface CandidatosViewProps {
  records: CandidateRecord[];
  onSave: (record: CandidateRecord, isNew: boolean) => void;
  onDelete: (id: string) => void;
  onExportCsv: () => void;
}

const PIPELINE_STAGES: CandidateStage[] = [
  'Postulado',
  'Preseleccionado',
  'Entrevista',
  'Prueba Técnica',
  'Exámenes Médicos',
  'Contratado',
];

const ALL_STAGES: CandidateStage[] = [
  ...PIPELINE_STAGES,
  'No Seleccionado',
  'Banco de Hojas de Vida',
];

function emptyCandidate(existingIds: string[]): CandidateRecord {
  return {
    id: `cand-${Date.now()}`,
    idCandidato: generateNextId('RH', existingIds, 3),
    fechaPostulacion: getLocalTodayIso(),
    nombreCompleto: '',
    documento: '',
    telefono: '',
    correo: '',
    ciudad: 'Villavicencio',
    cargoAplica: '',
    areaServicio: 'Maquinaria',
    licenciaCertificaciones: '',
    experienciaAnios: 2,
    aspiracionSalarialCop: 0,
    fuentePostulacion: 'Web grupohalcon.com.co',
    etapaProceso: 'Postulado',
    verificacionAntecedentes: 'Pendiente',
    conceptoMedico: 'Pendiente',
    tipoContrato: 'Por Definir',
    fechaIngreso: '',
    salarioAcordadoCop: 0,
    responsableSeleccion: 'Talento Humano',
    enlaceHojaVida: '',
    observaciones: '',
  };
}

export function CandidatosView({
  records,
  onSave,
  onDelete,
  onExportCsv,
}: CandidatosViewProps) {
  const [viewMode, setViewMode] = useState<'tabla' | 'tablero'>('tabla');
  const [search, setSearch] = useState('');
  const [stageFilter, setStageFilter] = useState<'Todos' | CandidateStage>('Todos');
  const [areaFilter, setAreaFilter] = useState<'Todos' | CandidateServiceArea>('Todos');

  const [drawerOpen, setDrawerOpen] = useState(false);
  const [isNew, setIsNew] = useState(false);
  const [draft, setDraft] = useState<CandidateRecord>(() => emptyCandidate([]));
  const [formError, setFormError] = useState('');

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return records.filter((r) => {
      if (stageFilter !== 'Todos' && r.etapaProceso !== stageFilter) return false;
      if (areaFilter !== 'Todos' && r.areaServicio !== areaFilter) return false;
      if (!q) return true;
      return [
        r.idCandidato,
        r.nombreCompleto,
        r.documento,
        r.cargoAplica,
        r.ciudad,
        r.telefono,
        r.licenciaCertificaciones,
      ]
        .join(' ')
        .toLowerCase()
        .includes(q);
    });
  }, [records, search, stageFilter, areaFilter]);

  const openCreate = () => {
    setDraft(emptyCandidate(records.map((r) => r.idCandidato)));
    setIsNew(true);
    setFormError('');
    setDrawerOpen(true);
  };

  const openEdit = (rec: CandidateRecord) => {
    setDraft({ ...rec });
    setIsNew(false);
    setFormError('');
    setDrawerOpen(true);
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!draft.nombreCompleto.trim() || !draft.cargoAplica.trim()) {
      setFormError('Complete Nombre Completo y Cargo al que Aplica.');
      return;
    }
    onSave(draft, isNew);
    setDrawerOpen(false);
  };

  const handleStageChange = (candidate: CandidateRecord, nextStage: CandidateStage) => {
    onSave({ ...candidate, etapaProceso: nextStage }, false);
  };

  const toneForStage = (stage: CandidateStage) => {
    if (stage === 'Contratado') return 'ok';
    if (stage === 'No Seleccionado') return 'danger';
    if (stage === 'Exámenes Médicos' || stage === 'Prueba Técnica') return 'warn';
    return 'neutral';
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <div className="min-w-0">
          <h1 className="font-display text-3xl sm:text-4xl font-bold tracking-tight text-slate-900">
            Hoja 4 · Candidatos y Contrataciones
          </h1>
          <p className="mt-1 max-w-xl text-sm text-slate-600">
            Seguimiento integral de selección, verificación RUNT / antecedentes,
            exámenes médicos ocupacionales, licencias y contratación.
          </p>
        </div>

        <div className="flex flex-wrap shrink-0 items-center gap-2.5 lg:flex-nowrap">
          <div className="inline-flex rounded-md bg-slate-100 p-1" role="group" aria-label="Cambiar vista">
            <button
              type="button"
              onClick={() => setViewMode('tabla')}
              aria-pressed={viewMode === 'tabla'}
              className={`inline-flex items-center gap-1.5 rounded px-2.5 py-1.5 text-xs font-semibold transition-colors whitespace-nowrap ${
                viewMode === 'tabla'
                  ? 'bg-white text-slate-900 shadow-xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              <Table2 className="h-3.5 w-3.5" />
              <span>Tabla</span>
            </button>
            <button
              type="button"
              onClick={() => setViewMode('tablero')}
              aria-pressed={viewMode === 'tablero'}
              className={`inline-flex items-center gap-1.5 rounded px-2.5 py-1.5 text-xs font-semibold transition-colors whitespace-nowrap ${
                viewMode === 'tablero'
                  ? 'bg-white text-slate-900 shadow-xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              <LayoutGrid className="h-3.5 w-3.5" />
              <span>Tablero</span>
            </button>
          </div>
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
            <span>Nuevo candidato</span>
          </button>
        </div>
      </div>

      {/* Filters */}
      <div className="flex flex-col gap-3 rounded-lg border border-slate-200 bg-white p-3.5 lg:flex-row lg:items-center lg:justify-between">
        <div className="relative flex-1 max-w-md">
          <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
          <input
            type="search"
            aria-label="Buscar candidato por nombre, cargo o cédula"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Buscar candidato, cargo, cédula, ciudad o licencia..."
            className="w-full rounded-md border border-slate-300 bg-white py-2 pl-9 pr-3 text-sm text-slate-900 placeholder:text-slate-400 focus:border-amber-600 focus:outline-none focus:ring-2 focus:ring-amber-600/20"
          />
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <select
            aria-label="Filtrar por área o servicio"
            value={areaFilter}
            onChange={(e) =>
              setAreaFilter(e.target.value as 'Todos' | CandidateServiceArea)
            }
            className="rounded-md border border-slate-300 bg-white px-3 py-2 text-xs font-semibold text-slate-700 focus:border-amber-600 focus:outline-none"
          >
            <option value="Todos">Área: Todas</option>
            <option value="Maquinaria">Maquinaria</option>
            <option value="Transporte / Carga">Transporte / Carga</option>
            <option value="4x4 / Microbús">4x4 / Microbús</option>
            <option value="Obras Civiles">Obras Civiles</option>
            <option value="Agro">Agro</option>
            <option value="Metalmecánica">Metalmecánica</option>
            <option value="SST">SST</option>
            <option value="Administrativo">Administrativo</option>
          </select>

          <select
            aria-label="Filtrar por etapa"
            value={stageFilter}
            onChange={(e) =>
              setStageFilter(e.target.value as 'Todos' | CandidateStage)
            }
            className="rounded-md border border-slate-300 bg-white px-3 py-2 text-xs font-semibold text-slate-700 focus:border-amber-600 focus:outline-none"
          >
            <option value="Todos">Etapa: Todas</option>
            {ALL_STAGES.map((st) => (
              <option key={st} value={st}>
                {st}
              </option>
            ))}
          </select>
        </div>
      </div>

      {/* Main Content */}
      {filtered.length === 0 ? (
        <EmptyState
          title="No hay candidatos en esta vista"
          description="Ajuste los filtros o registre una nueva hoja de vida para iniciar el proceso de selección."
          actionLabel="Registrar candidato"
          onAction={openCreate}
        />
      ) : viewMode === 'tablero' ? (
        <div className="data-scroll flex gap-4 overflow-x-auto pb-3">
          {PIPELINE_STAGES.map((stage) => {
            const items = filtered.filter((c) => c.etapaProceso === stage);
            return (
              <div
                key={stage}
                className="flex w-72 shrink-0 flex-col rounded-lg border border-slate-200 bg-slate-100/70"
              >
                <div className="flex items-center justify-between border-b border-slate-200 px-3.5 py-2.5">
                  <h2 className="text-xs font-bold text-slate-800">{stage}</h2>
                  <span className="font-mono text-xs tabular-nums text-slate-500">
                    {items.length}
                  </span>
                </div>
                <div className="flex-1 space-y-2.5 p-2.5">
                  {items.length === 0 ? (
                    <p className="px-2 py-6 text-center text-xs text-slate-400">
                      Sin candidatos
                    </p>
                  ) : (
                    items.map((cand) => (
                      <div
                        key={cand.id}
                        className="rounded-md border border-slate-200 bg-white p-3 space-y-2"
                      >
                        <div className="flex items-start justify-between gap-2">
                          <div className="min-w-0">
                            <p className="text-sm font-semibold text-slate-900 truncate">
                              {cand.nombreCompleto}
                            </p>
                            <p className="text-xs text-slate-600 truncate">
                              {cand.cargoAplica}
                            </p>
                          </div>
                          <button
                            type="button"
                            onClick={() => openEdit(cand)}
                            aria-label={`Editar ${cand.nombreCompleto}`}
                            className="shrink-0 rounded p-1 text-slate-400 hover:bg-slate-100 hover:text-slate-900"
                          >
                            <Edit3 className="h-3.5 w-3.5" />
                          </button>
                        </div>
                        <p className="text-[11px] text-slate-500">
                          {cand.areaServicio} · {cand.ciudad} ·{' '}
                          <span className="font-mono">{cand.experienciaAnios}a</span>
                        </p>
                        <div className="pt-1">
                          <select
                            aria-label={`Mover etapa de ${cand.nombreCompleto}`}
                            value={cand.etapaProceso}
                            onChange={(e) =>
                              handleStageChange(
                                cand,
                                e.target.value as CandidateStage
                              )
                            }
                            className="w-full rounded border border-slate-200 bg-slate-50 px-2 py-1 text-[11px] font-semibold text-slate-700 focus:border-amber-600 focus:outline-none"
                          >
                            {ALL_STAGES.map((st) => (
                              <option key={st} value={st}>
                                {st}
                              </option>
                            ))}
                          </select>
                        </div>
                      </div>
                    ))
                  )}
                </div>
              </div>
            );
          })}
        </div>
      ) : (
        <div className="overflow-hidden rounded-lg border border-slate-200 bg-white">
          <div className="data-scroll overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="border-b border-slate-200 bg-slate-50 text-[11px] font-semibold text-slate-600">
                <tr>
                  <th className="sticky left-0 z-10 bg-slate-50 px-4 py-3 whitespace-nowrap border-r border-slate-200">
                    ID
                  </th>
                  <th className="px-3 py-3 whitespace-nowrap">Postulación</th>
                  <th className="px-3 py-3 whitespace-nowrap">Nombre Completo</th>
                  <th className="px-3 py-3 whitespace-nowrap">Cédula</th>
                  <th className="px-3 py-3 whitespace-nowrap">Teléfono</th>
                  <th className="px-3 py-3 whitespace-nowrap">Ciudad</th>
                  <th className="px-3 py-3 whitespace-nowrap">Cargo</th>
                  <th className="px-3 py-3 whitespace-nowrap">Área / Servicio</th>
                  <th className="px-3 py-3 whitespace-nowrap">Licencia / Certificaciones</th>
                  <th className="px-3 py-3 text-right whitespace-nowrap">Exp.</th>
                  <th className="px-3 py-3 text-right whitespace-nowrap">Aspiración COP</th>
                  <th className="px-3 py-3 whitespace-nowrap">Etapa</th>
                  <th className="px-3 py-3 whitespace-nowrap">RUNT / Antec.</th>
                  <th className="px-3 py-3 whitespace-nowrap">Médico</th>
                  <th className="px-3 py-3 whitespace-nowrap">Contrato</th>
                  <th className="px-3 py-3 whitespace-nowrap">Ingreso</th>
                  <th className="px-3 py-3 text-right whitespace-nowrap">Salario Acord.</th>
                  <th className="px-3 py-3 whitespace-nowrap">Hoja de Vida</th>
                  <th className="sticky right-0 z-10 bg-slate-50 px-3 py-3 text-right whitespace-nowrap border-l border-slate-200">
                    Acciones
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {filtered.map((c) => (
                  <tr key={c.id} className="hover:bg-slate-50/80">
                    <td className="sticky left-0 z-10 bg-white px-4 py-3 font-mono font-semibold text-slate-900 whitespace-nowrap border-r border-slate-100">
                      {c.idCandidato}
                    </td>
                    <td className="px-3 py-3 font-mono tabular-nums text-slate-700 whitespace-nowrap">
                      {c.fechaPostulacion}
                    </td>
                    <td className="px-3 py-3 font-medium text-slate-900 whitespace-nowrap">
                      {c.nombreCompleto}
                    </td>
                    <td className="px-3 py-3 font-mono tabular-nums text-slate-600 whitespace-nowrap">
                      {c.documento}
                    </td>
                    <td className="px-3 py-3 font-mono tabular-nums text-slate-700 whitespace-nowrap">
                      {c.telefono}
                    </td>
                    <td className="px-3 py-3 text-slate-700 whitespace-nowrap">{c.ciudad}</td>
                    <td className="px-3 py-3 text-slate-800 whitespace-nowrap">{c.cargoAplica}</td>
                    <td className="px-3 py-3 text-slate-700 whitespace-nowrap">{c.areaServicio}</td>
                    <td className="px-3 py-3 max-w-[210px] truncate text-slate-600" title={c.licenciaCertificaciones}>
                      {c.licenciaCertificaciones || '—'}
                    </td>
                    <td className="px-3 py-3 text-right font-mono tabular-nums text-slate-700 whitespace-nowrap">
                      {c.experienciaAnios} a
                    </td>
                    <td className="px-3 py-3 text-right font-mono tabular-nums text-slate-700 whitespace-nowrap">
                      {c.aspiracionSalarialCop > 0 ? formatCop(c.aspiracionSalarialCop) : '—'}
                    </td>
                    <td className="px-3 py-3 whitespace-nowrap">
                      <StatusText label={c.etapaProceso} tone={toneForStage(c.etapaProceso)} />
                    </td>
                    <td className="px-3 py-3 text-slate-700 whitespace-nowrap">
                      {c.verificacionAntecedentes}
                    </td>
                    <td className="px-3 py-3 text-slate-700 whitespace-nowrap">
                      {c.conceptoMedico}
                    </td>
                    <td className="px-3 py-3 text-slate-700 whitespace-nowrap">
                      {c.tipoContrato}
                    </td>
                    <td className="px-3 py-3 font-mono tabular-nums text-slate-700 whitespace-nowrap">
                      {c.fechaIngreso || '—'}
                    </td>
                    <td className="px-3 py-3 text-right font-mono font-semibold tabular-nums text-slate-900 whitespace-nowrap">
                      {c.salarioAcordadoCop > 0 ? formatCop(c.salarioAcordadoCop) : '—'}
                    </td>
                    <td className="px-3 py-3 whitespace-nowrap">
                      {c.enlaceHojaVida ? (
                        <a
                          href={c.enlaceHojaVida}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="inline-flex items-center gap-1 font-semibold text-amber-700 hover:underline"
                        >
                          <span>Ver HV</span>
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
                          onClick={() => openEdit(c)}
                          aria-label={`Editar ${c.nombreCompleto}`}
                          className="rounded p-1.5 text-slate-500 hover:bg-slate-100 hover:text-slate-900"
                        >
                          <Edit3 className="h-4 w-4" />
                        </button>
                        <ConfirmDeleteButton
                          itemName={c.nombreCompleto}
                          onConfirm={() => onDelete(c.id)}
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
        title={isNew ? 'Registrar candidato' : `Editar ${draft.nombreCompleto}`}
        subtitle="Hoja 4 · Proceso de selección, verificación y contratación"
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
              form="candidate-form"
              className="rounded-md bg-slate-900 px-4 py-2 text-xs font-semibold text-white hover:bg-slate-800"
            >
              {isNew ? 'Guardar candidato' : 'Actualizar candidato'}
            </button>
          </>
        }
      >
        <form id="candidate-form" onSubmit={handleSubmit} className="space-y-6">
          {formError && (
            <div role="alert" className="rounded-md border border-red-200 bg-red-50 px-3.5 py-2.5 text-xs font-medium text-red-800">
              {formError}
            </div>
          )}

          <fieldset className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <legend className="col-span-full mb-2 border-b border-slate-200 pb-1.5 text-xs font-bold text-slate-900">
              Perfil del candidato
            </legend>
            <Field label="ID Candidato">
              <input
                className={`${inputCls} font-mono`}
                value={draft.idCandidato}
                onChange={(e) => setDraft({ ...draft, idCandidato: e.target.value })}
              />
            </Field>
            <Field label="Fecha de Postulación">
              <input
                type="date"
                className={`${inputCls} font-mono`}
                value={draft.fechaPostulacion}
                onChange={(e) => setDraft({ ...draft, fechaPostulacion: e.target.value })}
              />
            </Field>
            <Field label="Nombre Completo" required className="sm:col-span-2">
              <input
                className={inputCls}
                value={draft.nombreCompleto}
                onChange={(e) => setDraft({ ...draft, nombreCompleto: e.target.value })}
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
            <Field label="Teléfono / WhatsApp">
              <input
                className={`${inputCls} font-mono`}
                value={draft.telefono}
                onChange={(e) => setDraft({ ...draft, telefono: e.target.value })}
              />
            </Field>
            <Field label="Correo Electrónico">
              <input
                type="email"
                className={inputCls}
                value={draft.correo}
                onChange={(e) => setDraft({ ...draft, correo: e.target.value })}
              />
            </Field>
            <Field label="Ciudad / Municipio">
              <input
                className={inputCls}
                value={draft.ciudad}
                onChange={(e) => setDraft({ ...draft, ciudad: e.target.value })}
              />
            </Field>
            <Field label="Cargo al que Aplica" required>
              <input
                className={inputCls}
                value={draft.cargoAplica}
                onChange={(e) => setDraft({ ...draft, cargoAplica: e.target.value })}
                required
              />
            </Field>
            <Field label="Área / Servicio">
              <select
                className={selectCls}
                value={draft.areaServicio}
                onChange={(e) =>
                  setDraft({
                    ...draft,
                    areaServicio: e.target.value as CandidateServiceArea,
                  })
                }
              >
                <option value="Maquinaria">Maquinaria</option>
                <option value="Transporte / Carga">Transporte / Carga</option>
                <option value="4x4 / Microbús">4x4 / Microbús</option>
                <option value="Obras Civiles">Obras Civiles</option>
                <option value="Agro">Agro</option>
                <option value="Metalmecánica">Metalmecánica</option>
                <option value="SST">SST</option>
                <option value="Administrativo">Administrativo</option>
              </select>
            </Field>
            <Field label="Licencia / Certificaciones" className="sm:col-span-2">
              <input
                className={inputCls}
                value={draft.licenciaCertificaciones}
                onChange={(e) =>
                  setDraft({ ...draft, licenciaCertificaciones: e.target.value })
                }
                placeholder="C2, B2, Alturas vigente, SENA..."
              />
            </Field>
            <Field label="Años de Experiencia">
              <input
                type="number"
                min={0}
                className={`${inputCls} font-mono tabular-nums`}
                value={draft.experienciaAnios}
                onChange={(e) =>
                  setDraft({ ...draft, experienciaAnios: Number(e.target.value) })
                }
              />
            </Field>
            <Field label="Aspiración Salarial (COP)">
              <input
                type="number"
                min={0}
                className={`${inputCls} font-mono tabular-nums`}
                value={draft.aspiracionSalarialCop}
                onChange={(e) =>
                  setDraft({ ...draft, aspiracionSalarialCop: Number(e.target.value) })
                }
              />
            </Field>
            <Field label="Fuente de Postulación">
              <input
                className={inputCls}
                value={draft.fuentePostulacion}
                onChange={(e) => setDraft({ ...draft, fuentePostulacion: e.target.value })}
              />
            </Field>
            <Field label="Enlace Hoja de Vida / Soportes">
              <input
                type="url"
                className={inputCls}
                value={draft.enlaceHojaVida}
                onChange={(e) => setDraft({ ...draft, enlaceHojaVida: e.target.value })}
                placeholder="https://drive.google.com/..."
              />
            </Field>
          </fieldset>

          <fieldset className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <legend className="col-span-full mb-2 border-b border-slate-200 pb-1.5 text-xs font-bold text-slate-900">
              Selección y contratación
            </legend>
            <Field label="Etapa del Proceso">
              <select
                className={selectCls}
                value={draft.etapaProceso}
                onChange={(e) =>
                  setDraft({ ...draft, etapaProceso: e.target.value as CandidateStage })
                }
              >
                {ALL_STAGES.map((st) => (
                  <option key={st} value={st}>
                    {st}
                  </option>
                ))}
              </select>
            </Field>
            <Field label="Verificación Antecedentes / RUNT">
              <select
                className={selectCls}
                value={draft.verificacionAntecedentes}
                onChange={(e) =>
                  setDraft({
                    ...draft,
                    verificacionAntecedentes: e.target.value as VerificationStatus,
                  })
                }
              >
                <option value="Pendiente">Pendiente</option>
                <option value="Aprobado">Aprobado</option>
                <option value="Con Novedad">Con Novedad</option>
              </select>
            </Field>
            <Field label="Concepto Médico Ocupacional">
              <select
                className={selectCls}
                value={draft.conceptoMedico}
                onChange={(e) =>
                  setDraft({
                    ...draft,
                    conceptoMedico: e.target.value as MedicalConcept,
                  })
                }
              >
                <option value="Pendiente">Pendiente</option>
                <option value="Apto">Apto</option>
                <option value="Apto con Restricciones">Apto con Restricciones</option>
                <option value="No Apto">No Apto</option>
              </select>
            </Field>
            <Field label="Tipo de Contrato">
              <select
                className={selectCls}
                value={draft.tipoContrato}
                onChange={(e) =>
                  setDraft({ ...draft, tipoContrato: e.target.value as ContractType })
                }
              >
                <option value="Por Definir">Por Definir</option>
                <option value="Obra o Labor">Obra o Labor</option>
                <option value="Término Fijo">Término Fijo</option>
                <option value="Indefinido">Indefinido</option>
                <option value="Prestación de Servicios">Prestación de Servicios</option>
              </select>
            </Field>
            <Field label="Fecha de Ingreso">
              <input
                type="date"
                className={`${inputCls} font-mono`}
                value={draft.fechaIngreso}
                onChange={(e) => setDraft({ ...draft, fechaIngreso: e.target.value })}
              />
            </Field>
            <Field label="Salario Acordado (COP)">
              <input
                type="number"
                min={0}
                className={`${inputCls} font-mono tabular-nums`}
                value={draft.salarioAcordadoCop}
                onChange={(e) =>
                  setDraft({ ...draft, salarioAcordadoCop: Number(e.target.value) })
                }
              />
            </Field>
            <Field label="Responsable Selección" className="sm:col-span-2">
              <input
                className={inputCls}
                value={draft.responsableSeleccion}
                onChange={(e) =>
                  setDraft({ ...draft, responsableSeleccion: e.target.value })
                }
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
