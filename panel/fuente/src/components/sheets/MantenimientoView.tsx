import React, { useEffect, useMemo, useState } from 'react';
import { Download, Edit3, Plus, Search } from 'lucide-react';
import type {
  EquipmentRecord,
  GpsSignalStatus,
  MaintenanceActivityType,
  MaintenanceRecord,
  MaintenanceStatus,
} from '../../types/operations';
import {
  evaluateExpiry,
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

interface MantenimientoViewProps {
  records: MaintenanceRecord[];
  equipment: EquipmentRecord[];
  onSave: (record: MaintenanceRecord, isNew: boolean) => void;
  onDelete: (id: string) => void;
  onExportCsv: () => void;
  openCreateSignal?: number;
}

function emptyMaintenance(existingIds: string[]): MaintenanceRecord {
  return {
    id: `mnt-${Date.now()}`,
    idRegistro: generateNextId('MNT', existingIds, 4),
    idEquipoPlaca: '',
    fechaIntervencion: getLocalTodayIso(),
    tipoActividad: 'Preventivo',
    horometroKm: '',
    descripcionTrabajo: '',
    proveedorTecnico: '',
    serialGps: '',
    estadoSenalGps: 'No Aplica',
    fechaCalibracionGps: '',
    proximaCalibracionGps: '',
    proximoMantenimiento: '',
    costoCop: 0,
    numeroFactura: '',
    responsableVerificacion: '',
    estado: 'Pendiente',
    observaciones: '',
  };
}

export function MantenimientoView({
  records,
  equipment,
  onSave,
  onDelete,
  onExportCsv,
  openCreateSignal,
}: MantenimientoViewProps) {
  const [search, setSearch] = useState('');
  const [activityFilter, setActivityFilter] = useState<'Todos' | MaintenanceActivityType>('Todos');
  const [statusFilter, setStatusFilter] = useState<'Todos' | MaintenanceStatus>('Todos');

  const [drawerOpen, setDrawerOpen] = useState(false);
  const [isNew, setIsNew] = useState(false);
  const [draft, setDraft] = useState<MaintenanceRecord>(() => emptyMaintenance([]));
  const [formError, setFormError] = useState('');

  useEffect(() => {
    if (openCreateSignal && openCreateSignal > 0) {
      setDraft(emptyMaintenance(records.map((r) => r.idRegistro)));
      setIsNew(true);
      setFormError('');
      setDrawerOpen(true);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [openCreateSignal]);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return records.filter((r) => {
      if (activityFilter !== 'Todos' && r.tipoActividad !== activityFilter) return false;
      if (statusFilter !== 'Todos' && r.estado !== statusFilter) return false;
      if (!q) return true;
      return [
        r.idRegistro,
        r.idEquipoPlaca,
        r.descripcionTrabajo,
        r.proveedorTecnico,
        r.serialGps,
        r.numeroFactura,
        r.responsableVerificacion,
      ]
        .join(' ')
        .toLowerCase()
        .includes(q);
    });
  }, [records, search, activityFilter, statusFilter]);

  const totalCostFiltered = useMemo(
    () => filtered.reduce((sum, r) => sum + (Number(r.costoCop) || 0), 0),
    [filtered]
  );

  const openCreate = () => {
    setDraft(emptyMaintenance(records.map((r) => r.idRegistro)));
    setIsNew(true);
    setFormError('');
    setDrawerOpen(true);
  };

  const openEdit = (rec: MaintenanceRecord) => {
    setDraft({ ...rec });
    setIsNew(false);
    setFormError('');
    setDrawerOpen(true);
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!draft.idRegistro.trim() || !draft.idEquipoPlaca.trim() || !draft.descripcionTrabajo.trim()) {
      setFormError('Complete ID Registro, ID Equipo / Placa y Descripción del Trabajo.');
      return;
    }
    onSave(draft, isNew);
    setDrawerOpen(false);
  };

  const toneForStatus = (status: MaintenanceStatus) => {
    if (status === 'Completado') return 'ok';
    if (status === 'En proceso') return 'warn';
    return 'danger';
  };

  const toneForGps = (gps: GpsSignalStatus) => {
    if (gps === 'Activa') return 'ok';
    if (gps === 'Intermitente') return 'warn';
    if (gps === 'Sin Señal') return 'danger';
    return 'neutral';
  };

  const equipmentOptions = equipment.map(
    (eq) => `${eq.idEquipo}${eq.placaRunt ? ` / ${eq.placaRunt}` : ''}`
  );

  return (
    <div className="space-y-5">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <div className="min-w-0">
          <h1 className="font-display text-3xl sm:text-4xl font-bold tracking-tight text-slate-900">
            Hoja 2 · Mantenimiento y Calibración GPS
          </h1>
          <p className="mt-1 max-w-xl text-sm text-slate-600">
            Control de intervenciones preventivas, correctivas, calibración GPS
            (ej. MAICA GPS), costos en COP y soportes de facturación (17 campos).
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
            <span>Nuevo registro</span>
          </button>
        </div>
      </div>

      {/* Filters & segmented tabs + COP total */}
      <div className="flex flex-col gap-3 rounded-lg border border-slate-200 bg-white p-3.5 xl:flex-row xl:items-center xl:justify-between">
        <div className="flex flex-wrap items-center gap-3 flex-1">
          <div className="relative flex-1 min-w-[220px] max-w-sm">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
            <input
              type="search"
              aria-label="Buscar registro de mantenimiento o GPS"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Buscar equipo, proveedor, serial GPS, factura..."
              className="w-full rounded-md border border-slate-300 bg-white py-2 pl-9 pr-3 text-sm text-slate-900 placeholder:text-slate-400 focus:border-amber-600 focus:outline-none focus:ring-2 focus:ring-amber-600/20"
            />
          </div>

          <div
            role="tablist"
            aria-label="Filtrar por tipo de actividad"
            className="inline-flex rounded-md bg-slate-100 p-1"
          >
            {(['Todos', 'Preventivo', 'Correctivo', 'Calibración GPS'] as const).map(
              (tab) => (
                <button
                  key={tab}
                  type="button"
                  role="tab"
                  aria-selected={activityFilter === tab}
                  onClick={() => setActivityFilter(tab)}
                  className={`rounded px-2.5 py-1.5 text-xs font-semibold transition-colors whitespace-nowrap ${
                    activityFilter === tab
                      ? 'bg-white text-slate-900 shadow-xs'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  {tab}
                </button>
              )
            )}
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          <select
            aria-label="Filtrar por estado"
            value={statusFilter}
            onChange={(e) =>
              setStatusFilter(e.target.value as 'Todos' | MaintenanceStatus)
            }
            className="rounded-md border border-slate-300 bg-white px-3 py-2 text-xs font-semibold text-slate-700 focus:border-amber-600 focus:outline-none"
          >
            <option value="Todos">Estado: Todos</option>
            <option value="Completado">Completado</option>
            <option value="En proceso">En proceso</option>
            <option value="Pendiente">Pendiente</option>
          </select>

          <div className="border-l border-slate-200 pl-3 text-right">
            <span className="block text-[11px] font-medium text-slate-500">
              Total filtrado
            </span>
            <span className="font-mono text-sm font-semibold tabular-nums text-slate-900">
              {formatCop(totalCostFiltered)}
            </span>
          </div>
        </div>
      </div>

      {/* Table with all 17 exact columns */}
      {filtered.length === 0 ? (
        <EmptyState
          title="Sin registros de mantenimiento o GPS"
          description="Registre una intervención preventiva, correctiva o calibración de dispositivo GPS."
          actionLabel="Registrar intervención"
          onAction={openCreate}
        />
      ) : (
        <div className="overflow-hidden rounded-lg border border-slate-200 bg-white">
          <div className="data-scroll overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="border-b border-slate-200 bg-slate-50 text-[11px] font-semibold text-slate-600">
                <tr>
                  <th className="sticky left-0 z-10 bg-slate-50 px-4 py-3 whitespace-nowrap border-r border-slate-200">
                    ID Registro
                  </th>
                  <th className="px-3 py-3 whitespace-nowrap">ID Equipo / Placa</th>
                  <th className="px-3 py-3 whitespace-nowrap">Fecha Intervención</th>
                  <th className="px-3 py-3 whitespace-nowrap">Tipo de Actividad</th>
                  <th className="px-3 py-3 whitespace-nowrap">Horómetro / Km</th>
                  <th className="px-3 py-3 whitespace-nowrap">Descripción del Trabajo / Falla</th>
                  <th className="px-3 py-3 whitespace-nowrap">Proveedor / Técnico</th>
                  <th className="px-3 py-3 whitespace-nowrap">Serial / ID GPS</th>
                  <th className="px-3 py-3 whitespace-nowrap">Señal GPS</th>
                  <th className="px-3 py-3 whitespace-nowrap">Fecha Calib. GPS</th>
                  <th className="px-3 py-3 whitespace-nowrap">Próxima Calib. GPS</th>
                  <th className="px-3 py-3 whitespace-nowrap">Próximo Mantenimiento</th>
                  <th className="px-3 py-3 text-right whitespace-nowrap">Costo (COP)</th>
                  <th className="px-3 py-3 whitespace-nowrap">N° Factura / Soporte</th>
                  <th className="px-3 py-3 whitespace-nowrap">Responsable Verif.</th>
                  <th className="px-3 py-3 whitespace-nowrap">Estado</th>
                  <th className="px-3 py-3 whitespace-nowrap">Observaciones</th>
                  <th className="sticky right-0 z-10 bg-slate-50 px-3 py-3 text-right whitespace-nowrap border-l border-slate-200">
                    Acciones
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {filtered.map((m) => {
                  const gpsEv = evaluateExpiry(m.proximaCalibracionGps);
                  return (
                    <tr key={m.id} className="hover:bg-slate-50/80">
                      <td className="sticky left-0 z-10 bg-white px-4 py-3 font-mono font-semibold text-slate-900 whitespace-nowrap border-r border-slate-100">
                        {m.idRegistro}
                      </td>
                      <td className="px-3 py-3 font-mono text-slate-800 whitespace-nowrap">
                        {m.idEquipoPlaca}
                      </td>
                      <td className="px-3 py-3 font-mono tabular-nums text-slate-700 whitespace-nowrap">
                        {m.fechaIntervencion}
                      </td>
                      <td className="px-3 py-3 font-medium text-slate-900 whitespace-nowrap">
                        {m.tipoActividad}
                      </td>
                      <td className="px-3 py-3 font-mono tabular-nums text-slate-700 whitespace-nowrap">
                        {m.horometroKm || '—'}
                      </td>
                      <td className="px-3 py-3 max-w-[260px] truncate text-slate-700" title={m.descripcionTrabajo}>
                        {m.descripcionTrabajo}
                      </td>
                      <td className="px-3 py-3 text-slate-700 whitespace-nowrap">
                        {m.proveedorTecnico || '—'}
                      </td>
                      <td className="px-3 py-3 font-mono text-slate-600 whitespace-nowrap">
                        {m.serialGps || '—'}
                      </td>
                      <td className="px-3 py-3 whitespace-nowrap">
                        <StatusText
                          label={m.estadoSenalGps}
                          tone={toneForGps(m.estadoSenalGps)}
                        />
                      </td>
                      <td className="px-3 py-3 font-mono tabular-nums text-slate-700 whitespace-nowrap">
                        {m.fechaCalibracionGps || '—'}
                      </td>
                      <td className="px-3 py-3 whitespace-nowrap">
                        <div className="font-mono tabular-nums text-slate-800">
                          {m.proximaCalibracionGps || '—'}
                        </div>
                        {(gpsEv.state === 'vencido' || gpsEv.state === 'proximo') && (
                          <div
                            className={`text-[11px] font-semibold ${
                              gpsEv.state === 'vencido' ? 'text-red-700' : 'text-amber-700'
                            }`}
                          >
                            {gpsEv.label}
                          </div>
                        )}
                      </td>
                      <td className="px-3 py-3 text-slate-700 whitespace-nowrap">
                        {m.proximoMantenimiento || '—'}
                      </td>
                      <td className="px-3 py-3 text-right font-mono font-semibold tabular-nums text-slate-900 whitespace-nowrap">
                        {formatCop(m.costoCop)}
                      </td>
                      <td className="px-3 py-3 font-mono text-slate-700 whitespace-nowrap">
                        {m.numeroFactura || '—'}
                      </td>
                      <td className="px-3 py-3 text-slate-700 whitespace-nowrap">
                        {m.responsableVerificacion || '—'}
                      </td>
                      <td className="px-3 py-3 whitespace-nowrap">
                        <StatusText label={m.estado} tone={toneForStatus(m.estado)} />
                      </td>
                      <td className="px-3 py-3 max-w-[220px] truncate text-slate-600" title={m.observaciones}>
                        {m.observaciones || '—'}
                      </td>
                      <td className="sticky right-0 z-10 bg-white px-3 py-3 text-right whitespace-nowrap border-l border-slate-100">
                        <div className="inline-flex items-center gap-1">
                          <button
                            type="button"
                            onClick={() => openEdit(m)}
                            aria-label={`Editar ${m.idRegistro}`}
                            className="rounded p-1.5 text-slate-500 hover:bg-slate-100 hover:text-slate-900"
                          >
                            <Edit3 className="h-4 w-4" />
                          </button>
                          <ConfirmDeleteButton
                            itemName={m.idRegistro}
                            onConfirm={() => onDelete(m.id)}
                          />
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

      {/* Drawer */}
      <Drawer
        open={drawerOpen}
        onClose={() => setDrawerOpen(false)}
        title={isNew ? 'Registrar mantenimiento / GPS' : `Editar ${draft.idRegistro}`}
        subtitle="Hoja 2 · Preventivo, correctivo y control de dispositivos GPS"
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
              form="maintenance-form"
              className="rounded-md bg-slate-900 px-4 py-2 text-xs font-semibold text-white hover:bg-slate-800"
            >
              {isNew ? 'Guardar registro' : 'Actualizar registro'}
            </button>
          </>
        }
      >
        <form id="maintenance-form" onSubmit={handleSubmit} className="space-y-6">
          {formError && (
            <div role="alert" className="rounded-md border border-red-200 bg-red-50 px-3.5 py-2.5 text-xs font-medium text-red-800">
              {formError}
            </div>
          )}

          <fieldset className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <legend className="col-span-full mb-2 border-b border-slate-200 pb-1.5 text-xs font-bold text-slate-900">
              Datos de la intervención
            </legend>
            <Field label="ID Registro" required>
              <input
                className={`${inputCls} font-mono`}
                value={draft.idRegistro}
                onChange={(e) => setDraft({ ...draft, idRegistro: e.target.value })}
                required
              />
            </Field>
            <Field label="ID Equipo / Placa" required>
              <input
                list="gh-equipment-list"
                className={`${inputCls} font-mono`}
                value={draft.idEquipoPlaca}
                onChange={(e) => setDraft({ ...draft, idEquipoPlaca: e.target.value })}
                placeholder="GH-MAQ-001 / RUNT-MC-48219"
                required
              />
              <datalist id="gh-equipment-list">
                {equipmentOptions.map((opt) => (
                  <option key={opt} value={opt} />
                ))}
              </datalist>
            </Field>
            <Field label="Fecha Intervención">
              <input
                type="date"
                className={`${inputCls} font-mono`}
                value={draft.fechaIntervencion}
                onChange={(e) => setDraft({ ...draft, fechaIntervencion: e.target.value })}
              />
            </Field>
            <Field label="Tipo de Actividad">
              <select
                className={selectCls}
                value={draft.tipoActividad}
                onChange={(e) =>
                  setDraft({
                    ...draft,
                    tipoActividad: e.target.value as MaintenanceActivityType,
                  })
                }
              >
                <option value="Preventivo">Preventivo</option>
                <option value="Correctivo">Correctivo</option>
                <option value="Calibración GPS">Calibración GPS</option>
              </select>
            </Field>
            <Field label="Horómetro / Kilometraje">
              <input
                className={`${inputCls} font-mono`}
                value={draft.horometroKm}
                onChange={(e) => setDraft({ ...draft, horometroKm: e.target.value })}
                placeholder="4.850 h o 128.450 km"
              />
            </Field>
            <Field label="Proveedor / Técnico / Entidad">
              <input
                className={inputCls}
                value={draft.proveedorTecnico}
                onChange={(e) => setDraft({ ...draft, proveedorTecnico: e.target.value })}
                placeholder="ej. MAICA GPS"
              />
            </Field>
            <Field label="Descripción del Trabajo / Falla" required className="sm:col-span-2">
              <textarea
                rows={3}
                className={inputCls}
                value={draft.descripcionTrabajo}
                onChange={(e) => setDraft({ ...draft, descripcionTrabajo: e.target.value })}
                required
              />
            </Field>
          </fieldset>

          <fieldset className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <legend className="col-span-full mb-2 border-b border-slate-200 pb-1.5 text-xs font-bold text-slate-900">
              Control y calibración GPS
            </legend>
            <Field label="Serial / ID Dispositivo GPS">
              <input
                className={`${inputCls} font-mono`}
                value={draft.serialGps}
                onChange={(e) => setDraft({ ...draft, serialGps: e.target.value })}
              />
            </Field>
            <Field label="Estado Señal / Transmisión GPS">
              <select
                className={selectCls}
                value={draft.estadoSenalGps}
                onChange={(e) =>
                  setDraft({
                    ...draft,
                    estadoSenalGps: e.target.value as GpsSignalStatus,
                  })
                }
              >
                <option value="Activa">Activa</option>
                <option value="Intermitente">Intermitente</option>
                <option value="Sin Señal">Sin Señal</option>
                <option value="No Aplica">No Aplica</option>
              </select>
            </Field>
            <Field label="Fecha Calibración GPS">
              <input
                type="date"
                className={`${inputCls} font-mono`}
                value={draft.fechaCalibracionGps}
                onChange={(e) => setDraft({ ...draft, fechaCalibracionGps: e.target.value })}
              />
            </Field>
            <Field label="Próxima Calibración GPS">
              <input
                type="date"
                className={`${inputCls} font-mono`}
                value={draft.proximaCalibracionGps}
                onChange={(e) => setDraft({ ...draft, proximaCalibracionGps: e.target.value })}
              />
            </Field>
          </fieldset>

          <fieldset className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <legend className="col-span-full mb-2 border-b border-slate-200 pb-1.5 text-xs font-bold text-slate-900">
              Programación, costos y verificación
            </legend>
            <Field label="Próximo Mantenimiento (Fecha / Horómetro)">
              <input
                className={inputCls}
                value={draft.proximoMantenimiento}
                onChange={(e) => setDraft({ ...draft, proximoMantenimiento: e.target.value })}
                placeholder="2027-03-10 / 50.000 km"
              />
            </Field>
            <Field label="Costo (COP)">
              <input
                type="number"
                min={0}
                className={`${inputCls} font-mono tabular-nums`}
                value={draft.costoCop}
                onChange={(e) => setDraft({ ...draft, costoCop: Number(e.target.value) })}
              />
            </Field>
            <Field label="N° Factura / Soporte">
              <input
                className={`${inputCls} font-mono`}
                value={draft.numeroFactura}
                onChange={(e) => setDraft({ ...draft, numeroFactura: e.target.value })}
              />
            </Field>
            <Field label="Responsable Verificación">
              <input
                className={inputCls}
                value={draft.responsableVerificacion}
                onChange={(e) =>
                  setDraft({ ...draft, responsableVerificacion: e.target.value })
                }
              />
            </Field>
            <Field label="Estado">
              <select
                className={selectCls}
                value={draft.estado}
                onChange={(e) =>
                  setDraft({ ...draft, estado: e.target.value as MaintenanceStatus })
                }
              >
                <option value="Completado">Completado</option>
                <option value="En proceso">En proceso</option>
                <option value="Pendiente">Pendiente</option>
              </select>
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
