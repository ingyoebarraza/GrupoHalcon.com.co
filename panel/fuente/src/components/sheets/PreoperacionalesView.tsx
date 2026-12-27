import React, { useEffect, useMemo, useState } from 'react';
import {
  CheckCircle2,
  Columns3,
  Download,
  Eye,
  Plus,
  Search,
  Wrench,
} from 'lucide-react';
import type {
  BinaryCheck,
  CheckValue,
  CriticalFindingType,
  EquipmentRecord,
  FinalEquipmentState,
  LeakCheck,
  PreoperationalRecord,
  ShiftType,
} from '../../types/operations';
import {
  evaluatePreoperationalChecks,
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

interface PreoperacionalesViewProps {
  records: PreoperationalRecord[];
  equipment: EquipmentRecord[];
  onSave: (record: PreoperationalRecord, isNew: boolean) => void;
  onDelete: (id: string) => void;
  onApproveVoBo: (id: string) => void;
  onCreateMaintenanceOrder: (inspection: PreoperationalRecord) => void;
  onExportCsv: () => void;
  openCreateSignal?: number;
  /** El operador registra inspecciones, pero no las aprueba ni las borra. */
  onlyCreate?: boolean;
}

function nowTimeString(): string {
  const d = new Date();
  return `${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`;
}

function nowTimestamp(): string {
  const d = new Date();
  const date = getLocalTodayIso(d);
  const time = `${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}:${String(d.getSeconds()).padStart(2, '0')}`;
  return `${date} ${time}`;
}

function emptyPreop(): PreoperationalRecord {
  return {
    id: `pre-${Date.now()}`,
    marcaTemporal: nowTimestamp(),
    correoOperador: '',
    fechaInspeccion: getLocalTodayIso(),
    horaInspeccion: nowTimeString(),
    turno: 'Diurno',
    frenteObra: 'Villavicencio',
    idEquipoCodigo: '',
    tipoMaquinaria: '',
    placaRunt: '',
    horometroActual: '',
    nombreOperador: '',
    cedulaDocumento: '',
    licenciaVigente: 'Cumple',
    aptoFisicamente: 'Cumple',
    eppCompleto: 'Cumple',
    tarjetaSoatVigente: 'Cumple',
    gpsActivo: 'Cumple',
    extintorBotiquinKit: 'Cumple',
    estructuraCabinaCinturon: 'Cumple',
    nivelesFluidos: 'Cumple',
    fugasVisibles: 'Sin Fugas',
    sistemaHidraulico: 'Cumple',
    llantasOrugas: 'Cumple',
    frenosServicioParqueo: 'Cumple',
    lucesAlarmaBocina: 'Cumple',
    mandosPalancasTableros: 'Cumple',
    hallazgosCriticos: 'Ninguno',
    descripcionAnomalias: '',
    enlaceEvidencia: '',
    estadoFinalEquipo: 'Apto para Operar',
    requiereOrdenMantenimiento: 'No',
    firmaOperador: '',
    voBoSupervisor: 'Pendiente Vo.Bo.',
  };
}

export function PreoperacionalesView({
  records,
  equipment,
  onSave,
  onDelete,
  onApproveVoBo,
  onCreateMaintenanceOrder,
  onExportCsv,
  openCreateSignal,
  onlyCreate = false,
}: PreoperacionalesViewProps) {
  const [search, setSearch] = useState('');
  const [stateFilter, setStateFilter] = useState<'Todos' | FinalEquipmentState>('Todos');
  const [showAllCols, setShowAllCols] = useState(false);

  const [drawerOpen, setDrawerOpen] = useState(false);
  const [detailRecord, setDetailRecord] = useState<PreoperationalRecord | null>(null);
  const [draft, setDraft] = useState<PreoperationalRecord>(() => emptyPreop());
  const [formError, setFormError] = useState('');

  useEffect(() => {
    if (openCreateSignal && openCreateSignal > 0) {
      setDraft(emptyPreop());
      setFormError('');
      setDrawerOpen(true);
    }
  }, [openCreateSignal]);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return records.filter((r) => {
      if (stateFilter !== 'Todos' && r.estadoFinalEquipo !== stateFilter) return false;
      if (!q) return true;
      return [
        r.idEquipoCodigo,
        r.tipoMaquinaria,
        r.placaRunt,
        r.nombreOperador,
        r.cedulaDocumento,
        r.correoOperador,
        r.frenteObra,
        r.descripcionAnomalias,
      ]
        .join(' ')
        .toLowerCase()
        .includes(q);
    });
  }, [records, search, stateFilter]);

  const handleSelectEquipment = (code: string) => {
    const match = equipment.find((eq) => eq.idEquipo === code);
    if (match) {
      setDraft((prev) => ({
        ...prev,
        idEquipoCodigo: match.idEquipo,
        tipoMaquinaria: match.tipoMaquinaria,
        placaRunt: match.placaRunt,
        frenteObra: match.frenteUbicacion || prev.frenteObra,
        nombreOperador: prev.nombreOperador || match.operadorAsignado,
      }));
    } else {
      setDraft((prev) => ({ ...prev, idEquipoCodigo: code }));
    }
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (
      !draft.idEquipoCodigo.trim() ||
      !draft.nombreOperador.trim() ||
      !draft.cedulaDocumento.trim()
    ) {
      setFormError('Complete ID Equipo / Código, Nombre completo y Cédula del operador.');
      return;
    }
    const finalSignature =
      draft.firmaOperador.trim() ||
      `${draft.nombreOperador.trim()} · Declaro veracidad de la inspección`;

    onSave(
      {
        ...draft,
        marcaTemporal: nowTimestamp(),
        firmaOperador: finalSignature,
      },
      true
    );
    setDrawerOpen(false);
  };

  const toneForFinal = (st: FinalEquipmentState) => {
    if (st === 'Apto para Operar') return 'ok';
    if (st === 'Apto con Observaciones') return 'warn';
    return 'danger';
  };

  const checkItemsSummary = (p: PreoperationalRecord) => {
    const res = evaluatePreoperationalChecks(p);
    return `${res.totalApplicable - res.failedItems}/${res.totalApplicable}`;
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <div className="min-w-0">
          <h1 className="font-display text-3xl sm:text-4xl font-bold tracking-tight text-slate-900">
            Hoja 5 · Inspecciones Preoperacionales
          </h1>
          <p className="mt-1 max-w-xl text-sm text-slate-600">
            Formato completo de 33 campos con sincronización automática hacia Hoja
            1 y generación directa de órdenes de mantenimiento en Hoja 2.
          </p>
        </div>
        <div className="flex flex-wrap shrink-0 items-center gap-2.5 lg:flex-nowrap">
          <button
            type="button"
            onClick={() => setShowAllCols((v) => !v)}
            className="inline-flex items-center gap-2 rounded-md border border-slate-300 bg-white px-3 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50 transition-colors whitespace-nowrap"
          >
            <Columns3 className="h-3.5 w-3.5" />
            <span>{showAllCols ? 'Vista compacta' : 'Ver 33 columnas'}</span>
          </button>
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
            onClick={() => {
              setDraft(emptyPreop());
              setFormError('');
              setDrawerOpen(true);
            }}
            className="inline-flex items-center gap-2 rounded-md bg-[#c1963c] px-3.5 py-2 text-xs font-bold text-[#0f203d] hover:bg-[#b08630] transition-colors whitespace-nowrap"
          >
            <Plus className="h-4 w-4" />
            <span>Nueva inspección</span>
          </button>
        </div>
      </div>

      {/* Filters */}
      <div className="flex flex-col gap-3 rounded-lg border border-slate-200 bg-white p-3.5 lg:flex-row lg:items-center lg:justify-between">
        <div className="relative flex-1 max-w-md">
          <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
          <input
            type="search"
            aria-label="Buscar inspección preoperacional"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Buscar equipo, placa, operador, cédula o frente..."
            className="w-full rounded-md border border-slate-300 bg-white py-2 pl-9 pr-3 text-sm text-slate-900 placeholder:text-slate-400 focus:border-amber-600 focus:outline-none focus:ring-2 focus:ring-amber-600/20"
          />
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <select
            aria-label="Filtrar por estado final del equipo"
            value={stateFilter}
            onChange={(e) =>
              setStateFilter(e.target.value as 'Todos' | FinalEquipmentState)
            }
            className="rounded-md border border-slate-300 bg-white px-3 py-2 text-xs font-semibold text-slate-700 focus:border-amber-600 focus:outline-none"
          >
            <option value="Todos">Estado final: Todos</option>
            <option value="Apto para Operar">Apto para Operar</option>
            <option value="Apto con Observaciones">Apto con Observaciones</option>
            <option value="No Apto - Bloqueado">No Apto - Bloqueado</option>
          </select>
          <span className="ml-1 font-mono text-xs tabular-nums text-slate-500">
            {filtered.length} registros
          </span>
        </div>
      </div>

      {/* Table */}
      {filtered.length === 0 ? (
        <EmptyState
          title="Sin inspecciones preoperacionales"
          description="Registre la primera lista de chequeo preoperacional para sincronizar la flota y cumplir PESV Paso 16."
          actionLabel="Diligenciar inspección"
          onAction={() => {
            setDraft(emptyPreop());
            setDrawerOpen(true);
          }}
        />
      ) : (
        <div className="overflow-hidden rounded-lg border border-slate-200 bg-white">
          <div className="data-scroll overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="border-b border-slate-200 bg-slate-50 text-[11px] font-semibold text-slate-600">
                <tr>
                  <th className="sticky left-0 z-10 bg-slate-50 px-4 py-3 whitespace-nowrap border-r border-slate-200">
                    ID Equipo / Código
                  </th>
                  <th className="px-3 py-3 whitespace-nowrap">Marca temporal</th>
                  {showAllCols && (
                    <th className="px-3 py-3 whitespace-nowrap">Correo operador</th>
                  )}
                  <th className="px-3 py-3 whitespace-nowrap">Fecha / Hora</th>
                  <th className="px-3 py-3 whitespace-nowrap">Turno</th>
                  <th className="px-3 py-3 whitespace-nowrap">Frente / Ubicación</th>
                  <th className="px-3 py-3 whitespace-nowrap">Tipo</th>
                  <th className="px-3 py-3 whitespace-nowrap">Placa / RUNT</th>
                  <th className="px-3 py-3 whitespace-nowrap">Horómetro / Km</th>
                  <th className="px-3 py-3 whitespace-nowrap">Operador</th>
                  {showAllCols && (
                    <>
                      <th className="px-3 py-3 whitespace-nowrap">Cédula</th>
                      <th className="px-3 py-3 whitespace-nowrap">Licencia</th>
                      <th className="px-3 py-3 whitespace-nowrap">Apto / Cero SPA</th>
                      <th className="px-3 py-3 whitespace-nowrap">EPP</th>
                      <th className="px-3 py-3 whitespace-nowrap">SOAT</th>
                      <th className="px-3 py-3 whitespace-nowrap">GPS</th>
                      <th className="px-3 py-3 whitespace-nowrap">Extintor/Bot.</th>
                      <th className="px-3 py-3 whitespace-nowrap">Cabina/Cint.</th>
                      <th className="px-3 py-3 whitespace-nowrap">Fluidos</th>
                      <th className="px-3 py-3 whitespace-nowrap">Fugas</th>
                      <th className="px-3 py-3 whitespace-nowrap">Hidráulico</th>
                      <th className="px-3 py-3 whitespace-nowrap">Llantas/Orugas</th>
                      <th className="px-3 py-3 whitespace-nowrap">Frenos</th>
                      <th className="px-3 py-3 whitespace-nowrap">Luces/Bocina</th>
                      <th className="px-3 py-3 whitespace-nowrap">Mandos/Tabl.</th>
                    </>
                  )}
                  <th className="px-3 py-3 text-center whitespace-nowrap">Chequeo</th>
                  <th className="px-3 py-3 whitespace-nowrap">Hallazgos críticos</th>
                  {showAllCols && (
                    <>
                      <th className="px-3 py-3 whitespace-nowrap">Anomalías</th>
                      <th className="px-3 py-3 whitespace-nowrap">Evidencia</th>
                    </>
                  )}
                  <th className="px-3 py-3 whitespace-nowrap">Estado final</th>
                  <th className="px-3 py-3 whitespace-nowrap">Orden Mant.</th>
                  {showAllCols && (
                    <th className="px-3 py-3 whitespace-nowrap">Firma operador</th>
                  )}
                  <th className="px-3 py-3 whitespace-nowrap">Vo.Bo. Supervisor / SST</th>
                  <th className="sticky right-0 z-10 bg-slate-50 px-3 py-3 text-right whitespace-nowrap border-l border-slate-200">
                    Acciones
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {filtered.map((p) => {
                  const needsVoBo =
                    !p.voBoSupervisor || p.voBoSupervisor.toLowerCase().includes('pendiente');
                  return (
                    <tr key={p.id} className="hover:bg-slate-50/80">
                      <td className="sticky left-0 z-10 bg-white px-4 py-3 font-mono font-semibold text-slate-900 whitespace-nowrap border-r border-slate-100">
                        {p.idEquipoCodigo}
                      </td>
                      <td className="px-3 py-3 font-mono tabular-nums text-slate-600 whitespace-nowrap">
                        {p.marcaTemporal}
                      </td>
                      {showAllCols && (
                        <td className="px-3 py-3 text-slate-700 whitespace-nowrap">
                          {p.correoOperador || '—'}
                        </td>
                      )}
                      <td className="px-3 py-3 font-mono tabular-nums text-slate-800 whitespace-nowrap">
                        {p.fechaInspeccion} {p.horaInspeccion}
                      </td>
                      <td className="px-3 py-3 text-slate-700 whitespace-nowrap">{p.turno}</td>
                      <td className="px-3 py-3 text-slate-700 whitespace-nowrap">{p.frenteObra}</td>
                      <td className="px-3 py-3 text-slate-700 whitespace-nowrap">{p.tipoMaquinaria}</td>
                      <td className="px-3 py-3 font-mono text-slate-700 whitespace-nowrap">{p.placaRunt}</td>
                      <td className="px-3 py-3 font-mono tabular-nums text-slate-700 whitespace-nowrap">
                        {p.horometroActual}
                      </td>
                      <td className="px-3 py-3 font-medium text-slate-900 whitespace-nowrap">
                        {p.nombreOperador}
                      </td>
                      {showAllCols && (
                        <>
                          <td className="px-3 py-3 font-mono text-slate-600 whitespace-nowrap">{p.cedulaDocumento}</td>
                          <td className="px-3 py-3 whitespace-nowrap">{p.licenciaVigente}</td>
                          <td className="px-3 py-3 whitespace-nowrap">{p.aptoFisicamente}</td>
                          <td className="px-3 py-3 whitespace-nowrap">{p.eppCompleto}</td>
                          <td className="px-3 py-3 whitespace-nowrap">{p.tarjetaSoatVigente}</td>
                          <td className="px-3 py-3 whitespace-nowrap">{p.gpsActivo}</td>
                          <td className="px-3 py-3 whitespace-nowrap">{p.extintorBotiquinKit}</td>
                          <td className="px-3 py-3 whitespace-nowrap">{p.estructuraCabinaCinturon}</td>
                          <td className="px-3 py-3 whitespace-nowrap">{p.nivelesFluidos}</td>
                          <td className="px-3 py-3 whitespace-nowrap">{p.fugasVisibles}</td>
                          <td className="px-3 py-3 whitespace-nowrap">{p.sistemaHidraulico}</td>
                          <td className="px-3 py-3 whitespace-nowrap">{p.llantasOrugas}</td>
                          <td className="px-3 py-3 whitespace-nowrap">{p.frenosServicioParqueo}</td>
                          <td className="px-3 py-3 whitespace-nowrap">{p.lucesAlarmaBocina}</td>
                          <td className="px-3 py-3 whitespace-nowrap">{p.mandosPalancasTableros}</td>
                        </>
                      )}
                      <td className="px-3 py-3 text-center font-mono font-semibold tabular-nums text-slate-800 whitespace-nowrap">
                        {checkItemsSummary(p)}
                      </td>
                      <td className="px-3 py-3 whitespace-nowrap">
                        <span
                          className={
                            p.hallazgosCriticos === 'Sí - Crítico'
                              ? 'font-semibold text-red-700'
                              : p.hallazgosCriticos === 'Sí - Menor'
                                ? 'font-semibold text-amber-700'
                                : 'text-slate-600'
                          }
                        >
                          {p.hallazgosCriticos}
                        </span>
                      </td>
                      {showAllCols && (
                        <>
                          <td className="px-3 py-3 max-w-[220px] truncate text-slate-600" title={p.descripcionAnomalias}>
                            {p.descripcionAnomalias || '—'}
                          </td>
                          <td className="px-3 py-3 whitespace-nowrap">
                            {p.enlaceEvidencia ? (
                              <a
                                href={p.enlaceEvidencia}
                                target="_blank"
                                rel="noopener noreferrer"
                                className="font-semibold text-amber-700 hover:underline"
                              >
                                Abrir
                              </a>
                            ) : (
                              '—'
                            )}
                          </td>
                        </>
                      )}
                      <td className="px-3 py-3 whitespace-nowrap">
                        <StatusText label={p.estadoFinalEquipo} tone={toneForFinal(p.estadoFinalEquipo)} />
                      </td>
                      <td className="px-3 py-3 whitespace-nowrap">
                        {p.requiereOrdenMantenimiento === 'Sí' ? (
                          <button
                            type="button"
                            onClick={() => onCreateMaintenanceOrder(p)}
                            className="inline-flex items-center gap-1 font-semibold text-amber-700 hover:text-amber-800 underline-offset-2 hover:underline"
                          >
                            <Wrench className="h-3 w-3" />
                            <span>Crear en Hoja 2</span>
                          </button>
                        ) : (
                          <span className="text-slate-500">No</span>
                        )}
                      </td>
                      {showAllCols && (
                        <td className="px-3 py-3 max-w-[220px] truncate text-slate-600" title={p.firmaOperador}>
                          {p.firmaOperador}
                        </td>
                      )}
                      <td className="px-3 py-3 whitespace-nowrap">
                        {needsVoBo && !onlyCreate ? (
                          <button
                            type="button"
                            onClick={() => onApproveVoBo(p.id)}
                            className="inline-flex items-center gap-1 rounded border border-emerald-300 bg-emerald-50 px-2 py-1 text-[11px] font-semibold text-emerald-800 hover:bg-emerald-100 transition-colors"
                          >
                            <CheckCircle2 className="h-3 w-3" />
                            <span>Aprobar Vo.Bo.</span>
                          </button>
                        ) : (
                          <span className="text-slate-700">{p.voBoSupervisor}</span>
                        )}
                      </td>
                      <td className="sticky right-0 z-10 bg-white px-3 py-3 text-right whitespace-nowrap border-l border-slate-100">
                        <div className="inline-flex items-center gap-1">
                          <button
                            type="button"
                            onClick={() => setDetailRecord(p)}
                            aria-label={`Ver detalle ${p.idEquipoCodigo}`}
                            className="rounded p-1.5 text-slate-500 hover:bg-slate-100 hover:text-slate-900"
                          >
                            <Eye className="h-4 w-4" />
                          </button>
                          {!onlyCreate && (
                            <ConfirmDeleteButton
                              itemName={`inspección ${p.idEquipoCodigo}`}
                              onConfirm={() => onDelete(p.id)}
                            />
                          )}
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* Create Preoperational Form Drawer (All 33 fields) */}
      <Drawer
        open={drawerOpen}
        onClose={() => setDrawerOpen(false)}
        title="Nueva inspección preoperacional"
        subtitle="Hoja 5 · Actualiza automáticamente el estado y la última inspección en Hoja 1"
        widthClass="max-w-3xl"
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
              form="preop-form"
              className="rounded-md bg-[#c1963c] px-4 py-2 text-xs font-bold text-[#0f203d] hover:bg-[#b08630] transition-colors"
            >
              Registrar inspección
            </button>
          </>
        }
      >
        <form id="preop-form" onSubmit={handleSubmit} className="space-y-6">
          {formError && (
            <div role="alert" className="rounded-md border border-red-200 bg-red-50 px-3.5 py-2.5 text-xs font-medium text-red-800">
              {formError}
            </div>
          )}

          <fieldset className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
            <legend className="col-span-full mb-2 border-b border-slate-200 pb-1.5 text-xs font-bold text-slate-900">
              1. Datos generales y del equipo
            </legend>
            <Field label="ID Equipo / Código" required>
              <input
                list="preop-equipment-codes"
                className={`${inputCls} font-mono`}
                value={draft.idEquipoCodigo}
                onChange={(e) => handleSelectEquipment(e.target.value)}
                placeholder="GH-MAQ-001"
                required
              />
              <datalist id="preop-equipment-codes">
                {equipment.map((eq) => (
                  <option key={eq.id} value={eq.idEquipo}>
                    {eq.tipoMaquinaria} · {eq.placaRunt}
                  </option>
                ))}
              </datalist>
            </Field>
            <Field label="Tipo de Maquinaria / Vehículo">
              <input
                className={inputCls}
                value={draft.tipoMaquinaria}
                onChange={(e) => setDraft({ ...draft, tipoMaquinaria: e.target.value })}
              />
            </Field>
            <Field label="Placa / Registro RUNT">
              <input
                className={`${inputCls} font-mono`}
                value={draft.placaRunt}
                onChange={(e) => setDraft({ ...draft, placaRunt: e.target.value })}
              />
            </Field>
            <Field label="Fecha de inspección">
              <input
                type="date"
                className={`${inputCls} font-mono`}
                value={draft.fechaInspeccion}
                onChange={(e) => setDraft({ ...draft, fechaInspeccion: e.target.value })}
              />
            </Field>
            <Field label="Hora de inspección">
              <input
                type="time"
                className={`${inputCls} font-mono`}
                value={draft.horaInspeccion}
                onChange={(e) => setDraft({ ...draft, horaInspeccion: e.target.value })}
              />
            </Field>
            <Field label="Turno">
              <select
                className={selectCls}
                value={draft.turno}
                onChange={(e) => setDraft({ ...draft, turno: e.target.value as ShiftType })}
              >
                <option value="Diurno">Diurno</option>
                <option value="Nocturno">Nocturno</option>
                <option value="Mixto">Mixto</option>
              </select>
            </Field>
            <Field label="Frente de obra / Ubicación">
              <input
                className={inputCls}
                value={draft.frenteObra}
                onChange={(e) => setDraft({ ...draft, frenteObra: e.target.value })}
              />
            </Field>
            <Field label="Horómetro / Kilometraje actual">
              <input
                className={`${inputCls} font-mono`}
                value={draft.horometroActual}
                onChange={(e) => setDraft({ ...draft, horometroActual: e.target.value })}
                placeholder="4.870 h o 129.200 km"
              />
            </Field>
            <Field label="Correo del operador">
              <input
                type="email"
                className={inputCls}
                value={draft.correoOperador}
                onChange={(e) => setDraft({ ...draft, correoOperador: e.target.value })}
                placeholder="operador@grupohalcon.com.co"
              />
            </Field>
            <Field label="Nombre completo del operador" required>
              <input
                className={inputCls}
                value={draft.nombreOperador}
                onChange={(e) => setDraft({ ...draft, nombreOperador: e.target.value })}
                required
              />
            </Field>
            <Field label="Cédula / Documento" required>
              <input
                className={`${inputCls} font-mono`}
                value={draft.cedulaDocumento}
                onChange={(e) => setDraft({ ...draft, cedulaDocumento: e.target.value })}
                required
              />
            </Field>
          </fieldset>

          <fieldset className="grid grid-cols-1 gap-3.5 sm:grid-cols-2">
            <legend className="col-span-full mb-2 border-b border-slate-200 pb-1.5 text-xs font-bold text-slate-900">
              2. Lista de verificación (14 puntos PESV)
            </legend>

            <Field label="Licencia de conducción vigente (B2 u otra)">
              <select
                className={selectCls}
                value={draft.licenciaVigente}
                onChange={(e) =>
                  setDraft({ ...draft, licenciaVigente: e.target.value as CheckValue })
                }
              >
                <option value="Cumple">Cumple</option>
                <option value="No Cumple">No Cumple</option>
                <option value="N/A">N/A</option>
              </select>
            </Field>
            <Field label="Apto físicamente y cero alcohol/SPA">
              <select
                className={selectCls}
                value={draft.aptoFisicamente}
                onChange={(e) =>
                  setDraft({ ...draft, aptoFisicamente: e.target.value as BinaryCheck })
                }
              >
                <option value="Cumple">Cumple</option>
                <option value="No Cumple">No Cumple</option>
              </select>
            </Field>
            <Field label="EPP completo y en buen estado">
              <select
                className={selectCls}
                value={draft.eppCompleto}
                onChange={(e) =>
                  setDraft({ ...draft, eppCompleto: e.target.value as BinaryCheck })
                }
              >
                <option value="Cumple">Cumple</option>
                <option value="No Cumple">No Cumple</option>
              </select>
            </Field>
            <Field label="Tarjeta de Registro / SOAT vigente">
              <select
                className={selectCls}
                value={draft.tarjetaSoatVigente}
                onChange={(e) =>
                  setDraft({ ...draft, tarjetaSoatVigente: e.target.value as BinaryCheck })
                }
              >
                <option value="Cumple">Cumple</option>
                <option value="No Cumple">No Cumple</option>
              </select>
            </Field>
            <Field label="GPS homologado activo (si aplica)">
              <select
                className={selectCls}
                value={draft.gpsActivo}
                onChange={(e) =>
                  setDraft({ ...draft, gpsActivo: e.target.value as CheckValue })
                }
              >
                <option value="Cumple">Cumple</option>
                <option value="No Cumple">No Cumple</option>
                <option value="N/A">N/A</option>
              </select>
            </Field>
            <Field label="Extintor, botiquín y kit de derrames">
              <select
                className={selectCls}
                value={draft.extintorBotiquinKit}
                onChange={(e) =>
                  setDraft({ ...draft, extintorBotiquinKit: e.target.value as BinaryCheck })
                }
              >
                <option value="Cumple">Cumple</option>
                <option value="No Cumple">No Cumple</option>
              </select>
            </Field>
            <Field label="Estado de estructura, cabina y cinturón">
              <select
                className={selectCls}
                value={draft.estructuraCabinaCinturon}
                onChange={(e) =>
                  setDraft({
                    ...draft,
                    estructuraCabinaCinturon: e.target.value as BinaryCheck,
                  })
                }
              >
                <option value="Cumple">Cumple</option>
                <option value="No Cumple">No Cumple</option>
              </select>
            </Field>
            <Field label="Niveles de fluidos (aceite, refrigerante, hidráulico)">
              <select
                className={selectCls}
                value={draft.nivelesFluidos}
                onChange={(e) =>
                  setDraft({ ...draft, nivelesFluidos: e.target.value as BinaryCheck })
                }
              >
                <option value="Cumple">Cumple</option>
                <option value="No Cumple">No Cumple</option>
              </select>
            </Field>
            <Field label="Fugas visibles (aceite, combustible, hidráulico)">
              <select
                className={selectCls}
                value={draft.fugasVisibles}
                onChange={(e) =>
                  setDraft({ ...draft, fugasVisibles: e.target.value as LeakCheck })
                }
              >
                <option value="Sin Fugas">Sin Fugas</option>
                <option value="Con Fuga">Con Fuga</option>
              </select>
            </Field>
            <Field label="Sistema hidráulico, mangueras y cilindros">
              <select
                className={selectCls}
                value={draft.sistemaHidraulico}
                onChange={(e) =>
                  setDraft({ ...draft, sistemaHidraulico: e.target.value as CheckValue })
                }
              >
                <option value="Cumple">Cumple</option>
                <option value="No Cumple">No Cumple</option>
                <option value="N/A">N/A</option>
              </select>
            </Field>
            <Field label="Llantas / Orugas / Tren de rodaje">
              <select
                className={selectCls}
                value={draft.llantasOrugas}
                onChange={(e) =>
                  setDraft({ ...draft, llantasOrugas: e.target.value as BinaryCheck })
                }
              >
                <option value="Cumple">Cumple</option>
                <option value="No Cumple">No Cumple</option>
              </select>
            </Field>
            <Field label="Frenos de servicio y parqueo">
              <select
                className={selectCls}
                value={draft.frenosServicioParqueo}
                onChange={(e) =>
                  setDraft({ ...draft, frenosServicioParqueo: e.target.value as BinaryCheck })
                }
              >
                <option value="Cumple">Cumple</option>
                <option value="No Cumple">No Cumple</option>
              </select>
            </Field>
            <Field label="Luces, direccionales, alarma de reversa y bocina">
              <select
                className={selectCls}
                value={draft.lucesAlarmaBocina}
                onChange={(e) =>
                  setDraft({ ...draft, lucesAlarmaBocina: e.target.value as BinaryCheck })
                }
              >
                <option value="Cumple">Cumple</option>
                <option value="No Cumple">No Cumple</option>
              </select>
            </Field>
            <Field label="Mandos, palancas, indicadores y tableros">
              <select
                className={selectCls}
                value={draft.mandosPalancasTableros}
                onChange={(e) =>
                  setDraft({ ...draft, mandosPalancasTableros: e.target.value as BinaryCheck })
                }
              >
                <option value="Cumple">Cumple</option>
                <option value="No Cumple">No Cumple</option>
              </select>
            </Field>
          </fieldset>

          <fieldset className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <legend className="col-span-full mb-2 border-b border-slate-200 pb-1.5 text-xs font-bold text-slate-900">
              3. Cierre, hallazgos y firmas
            </legend>
            <Field label="Hallazgos críticos / Condición insegura">
              <select
                className={selectCls}
                value={draft.hallazgosCriticos}
                onChange={(e) =>
                  setDraft({
                    ...draft,
                    hallazgosCriticos: e.target.value as CriticalFindingType,
                  })
                }
              >
                <option value="Ninguno">Ninguno</option>
                <option value="Sí - Menor">Sí - Menor</option>
                <option value="Sí - Crítico">Sí - Crítico</option>
              </select>
            </Field>
            <Field label="Estado final del equipo">
              <select
                className={selectCls}
                value={draft.estadoFinalEquipo}
                onChange={(e) =>
                  setDraft({
                    ...draft,
                    estadoFinalEquipo: e.target.value as FinalEquipmentState,
                  })
                }
              >
                <option value="Apto para Operar">Apto para Operar</option>
                <option value="Apto con Observaciones">Apto con Observaciones</option>
                <option value="No Apto - Bloqueado">No Apto - Bloqueado</option>
              </select>
            </Field>
            <Field label="Requiere orden de mantenimiento">
              <select
                className={selectCls}
                value={draft.requiereOrdenMantenimiento}
                onChange={(e) =>
                  setDraft({
                    ...draft,
                    requiereOrdenMantenimiento: e.target.value as 'Sí' | 'No',
                  })
                }
              >
                <option value="No">No</option>
                <option value="Sí">Sí</option>
              </select>
            </Field>
            <Field label="Enlace a evidencia fotográfica">
              <input
                type="url"
                className={inputCls}
                value={draft.enlaceEvidencia}
                onChange={(e) => setDraft({ ...draft, enlaceEvidencia: e.target.value })}
                placeholder="https://drive.google.com/..."
              />
            </Field>
            <Field label="Descripción de anomalías u observaciones" className="sm:col-span-2">
              <textarea
                rows={3}
                className={inputCls}
                value={draft.descripcionAnomalias}
                onChange={(e) =>
                  setDraft({ ...draft, descripcionAnomalias: e.target.value })
                }
              />
            </Field>
            <Field label="Firma / Declaración del operador">
              <input
                className={inputCls}
                value={draft.firmaOperador}
                onChange={(e) => setDraft({ ...draft, firmaOperador: e.target.value })}
                placeholder="Se completa automáticamente si queda vacío"
              />
            </Field>
            <Field label="Vo.Bo. Supervisor / SST">
              <input
                className={inputCls}
                value={draft.voBoSupervisor}
                onChange={(e) => setDraft({ ...draft, voBoSupervisor: e.target.value })}
              />
            </Field>
          </fieldset>
        </form>
      </Drawer>

      {/* Read-only Detail Drawer */}
      <Drawer
        open={Boolean(detailRecord)}
        onClose={() => setDetailRecord(null)}
        title={detailRecord ? `Preoperacional · ${detailRecord.idEquipoCodigo}` : ''}
        subtitle={
          detailRecord
            ? `${detailRecord.fechaInspeccion} ${detailRecord.horaInspeccion} · ${detailRecord.nombreOperador}`
            : ''
        }
        footer={
          detailRecord && (
            <>
              {detailRecord.requiereOrdenMantenimiento === 'Sí' && (
                <button
                  type="button"
                  onClick={() => {
                    onCreateMaintenanceOrder(detailRecord);
                    setDetailRecord(null);
                  }}
                  className="inline-flex items-center gap-1.5 rounded-md bg-[#c1963c] px-3.5 py-2 text-xs font-bold text-[#0f203d] hover:bg-[#b08630] transition-colors"
                >
                  <Wrench className="h-3.5 w-3.5" />
                  <span>Generar orden en Hoja 2</span>
                </button>
              )}
              <button
                type="button"
                onClick={() => setDetailRecord(null)}
                className="rounded-md bg-slate-900 px-4 py-2 text-xs font-semibold text-white hover:bg-slate-800"
              >
                Cerrar
              </button>
            </>
          )
        }
      >
        {detailRecord && (
          <div className="space-y-5 text-xs">
            <dl className="grid grid-cols-2 gap-3 rounded-lg border border-slate-200 bg-slate-50 p-4">
              {[
                ['Marca temporal', detailRecord.marcaTemporal],
                ['Correo operador', detailRecord.correoOperador || '—'],
                ['Turno', detailRecord.turno],
                ['Frente de obra', detailRecord.frenteObra],
                ['Tipo', detailRecord.tipoMaquinaria],
                ['Placa / RUNT', detailRecord.placaRunt],
                ['Horómetro / Km', detailRecord.horometroActual],
                ['Cédula operador', detailRecord.cedulaDocumento],
                ['Estado final', detailRecord.estadoFinalEquipo],
                ['Hallazgos críticos', detailRecord.hallazgosCriticos],
              ].map(([k, v]) => (
                <div key={k}>
                  <dt className="text-[11px] text-slate-500">{k}</dt>
                  <dd className="font-semibold text-slate-900">{v}</dd>
                </div>
              ))}
            </dl>

            <div className="divide-y divide-slate-100 rounded-lg border border-slate-200 bg-white">
              {[
                ['Licencia vigente (B2 u otra)', detailRecord.licenciaVigente],
                ['Apto físicamente y cero alcohol/SPA', detailRecord.aptoFisicamente],
                ['EPP completo y en buen estado', detailRecord.eppCompleto],
                ['Tarjeta de Registro / SOAT vigente', detailRecord.tarjetaSoatVigente],
                ['GPS homologado activo', detailRecord.gpsActivo],
                ['Extintor, botiquín y kit de derrames', detailRecord.extintorBotiquinKit],
                ['Estructura, cabina y cinturón', detailRecord.estructuraCabinaCinturon],
                ['Niveles de fluidos', detailRecord.nivelesFluidos],
                ['Fugas visibles', detailRecord.fugasVisibles],
                ['Sistema hidráulico, mangueras y cilindros', detailRecord.sistemaHidraulico],
                ['Llantas / Orugas / Tren de rodaje', detailRecord.llantasOrugas],
                ['Frenos de servicio y parqueo', detailRecord.frenosServicioParqueo],
                ['Luces, direccionales, alarma y bocina', detailRecord.lucesAlarmaBocina],
                ['Mandos, palancas, indicadores y tableros', detailRecord.mandosPalancasTableros],
              ].map(([label, val]) => (
                <div key={label} className="flex items-center justify-between px-4 py-2.5">
                  <span className="text-slate-700">{label}</span>
                  <span
                    className={`font-semibold ${
                      val === 'No Cumple' || val === 'Con Fuga'
                        ? 'text-red-700'
                        : val === 'N/A'
                          ? 'text-slate-500'
                          : 'text-emerald-700'
                    }`}
                  >
                    {val}
                  </span>
                </div>
              ))}
            </div>

            <div className="space-y-2 rounded-lg border border-slate-200 bg-white p-4">
              <p className="font-semibold text-slate-900">Anomalías y observaciones</p>
              <p className="text-slate-600">{detailRecord.descripcionAnomalias || 'Sin observaciones.'}</p>
              <p className="pt-2 text-[11px] text-slate-500">
                Firma operador: <strong className="text-slate-800">{detailRecord.firmaOperador}</strong>
              </p>
              <p className="text-[11px] text-slate-500">
                Vo.Bo. Supervisor / SST: <strong className="text-slate-800">{detailRecord.voBoSupervisor}</strong>
              </p>
            </div>
          </div>
        )}
      </Drawer>
    </div>
  );
}
