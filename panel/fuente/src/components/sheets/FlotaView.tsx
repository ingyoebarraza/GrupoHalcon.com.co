import React, { useMemo, useState } from 'react';
import {
  Columns3,
  Download,
  Edit3,
  Plus,
  Search,
} from 'lucide-react';
import type {
  EquipmentOperationalStatus,
  EquipmentRecord,
  OwnershipType,
  PesvComplianceStatus,
} from '../../types/operations';
import { evaluateExpiry, generateNextId } from '../../utils/operationsLogic';
import {
  ConfirmDeleteButton,
  Drawer,
  EmptyState,
  Field,
  inputCls,
  selectCls,
  StatusText,
} from '../shared/UiPrimitives';

interface FlotaViewProps {
  records: EquipmentRecord[];
  onSave: (record: EquipmentRecord, isNew: boolean) => void;
  onDelete: (id: string) => void;
  onExportCsv: () => void;
}

function emptyEquipment(existingIds: string[]): EquipmentRecord {
  return {
    id: `eq-${Date.now()}`,
    idEquipo: generateNextId('GH-MAQ', existingIds, 3),
    tipoMaquinaria: '',
    marca: '',
    lineaModelo: '',
    anio: new Date().getFullYear(),
    placaRunt: '',
    numeroMotor: '',
    numeroChasis: '',
    propiedad: 'Propio',
    estadoOperativo: 'Operativo',
    frenteUbicacion: 'Villavicencio',
    operadorAsignado: '',
    licenciaRequerida: 'B2',
    vigenciaSoat: 'N/A',
    vigenciaTecnomecanica: '',
    polizaTodoRiesgo: '',
    ultimaInspeccion: '',
    cumplimientoPesv: 'Pendiente',
    observaciones: '',
  };
}

export function FlotaView({
  records,
  onSave,
  onDelete,
  onExportCsv,
}: FlotaViewProps) {
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState<'Todos' | EquipmentOperationalStatus>('Todos');
  const [ownershipFilter, setOwnershipFilter] = useState<'Todos' | OwnershipType>('Todos');
  const [showAllCols, setShowAllCols] = useState(false);

  const [drawerOpen, setDrawerOpen] = useState(false);
  const [isNew, setIsNew] = useState(false);
  const [draft, setDraft] = useState<EquipmentRecord>(() => emptyEquipment([]));
  const [formError, setFormError] = useState('');

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return records.filter((r) => {
      if (statusFilter !== 'Todos' && r.estadoOperativo !== statusFilter) return false;
      if (ownershipFilter !== 'Todos' && r.propiedad !== ownershipFilter) return false;
      if (!q) return true;
      return [
        r.idEquipo,
        r.tipoMaquinaria,
        r.marca,
        r.lineaModelo,
        r.placaRunt,
        r.numeroMotor,
        r.numeroChasis,
        r.frenteUbicacion,
        r.operadorAsignado,
        r.observaciones,
      ]
        .join(' ')
        .toLowerCase()
        .includes(q);
    });
  }, [records, search, statusFilter, ownershipFilter]);

  const openCreate = () => {
    setDraft(emptyEquipment(records.map((r) => r.idEquipo)));
    setIsNew(true);
    setFormError('');
    setDrawerOpen(true);
  };

  const openEdit = (rec: EquipmentRecord) => {
    setDraft({ ...rec });
    setIsNew(false);
    setFormError('');
    setDrawerOpen(true);
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!draft.idEquipo.trim() || !draft.tipoMaquinaria.trim() || !draft.marca.trim()) {
      setFormError('Complete los campos obligatorios: ID Equipo, Tipo y Marca.');
      return;
    }
    onSave(draft, isNew);
    setDrawerOpen(false);
  };

  const toneForOperational = (status: EquipmentOperationalStatus) => {
    if (status === 'Operativo') return 'ok';
    if (status === 'En Mantenimiento' || status === 'En Espera') return 'warn';
    return 'danger';
  };

  const toneForPesv = (pesv: PesvComplianceStatus) => {
    if (pesv === 'Cumple') return 'ok';
    if (pesv === 'Parcial' || pesv === 'Pendiente') return 'warn';
    return 'danger';
  };

  return (
    <div className="space-y-5">
      {/* Header */}
      <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <div className="min-w-0">
          <h1 className="font-display text-3xl sm:text-4xl font-bold tracking-tight text-slate-900">
            Hoja 1 · Flota y Maquinaria
          </h1>
          <p className="mt-1 max-w-xl text-sm text-slate-600">
            Inventario completo con 19 campos regulatorios, vigencias SOAT /
            Tecnomecánica / Póliza RCE y cumplimiento PESV (Paso 16).
          </p>
        </div>
        <div className="flex flex-wrap shrink-0 items-center gap-2.5 lg:flex-nowrap">
          <button
            type="button"
            onClick={() => setShowAllCols((v) => !v)}
            className="inline-flex items-center gap-2 rounded-md border border-slate-300 bg-white px-3 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50 transition-colors whitespace-nowrap"
          >
            <Columns3 className="h-3.5 w-3.5" />
            <span>{showAllCols ? 'Vista compacta' : 'Ver 19 columnas'}</span>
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
            onClick={openCreate}
            className="inline-flex items-center gap-2 rounded-md bg-slate-900 px-3.5 py-2 text-xs font-semibold text-white hover:bg-slate-800 transition-colors whitespace-nowrap"
          >
            <Plus className="h-4 w-4" />
            <span>Nuevo equipo</span>
          </button>
        </div>
      </div>

      {/* Filters toolbar */}
      <div className="flex flex-col gap-3 rounded-lg border border-slate-200 bg-white p-3.5 lg:flex-row lg:items-center lg:justify-between">
        <div className="relative flex-1 max-w-md">
          <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
          <input
            type="search"
            aria-label="Buscar equipo por ID, placa, marca u operador"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Buscar ID, placa, marca, chasis, operador o frente..."
            className="w-full rounded-md border border-slate-300 bg-white py-2 pl-9 pr-3 text-sm text-slate-900 placeholder:text-slate-400 focus:border-amber-600 focus:outline-none focus:ring-2 focus:ring-amber-600/20"
          />
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <select
            aria-label="Filtrar por estado operativo"
            value={statusFilter}
            onChange={(e) =>
              setStatusFilter(e.target.value as 'Todos' | EquipmentOperationalStatus)
            }
            className="rounded-md border border-slate-300 bg-white px-3 py-2 text-xs font-semibold text-slate-700 focus:border-amber-600 focus:outline-none"
          >
            <option value="Todos">Estado: Todos</option>
            <option value="Operativo">Operativo</option>
            <option value="En Mantenimiento">En Mantenimiento</option>
            <option value="Inoperativo">Inoperativo</option>
            <option value="En Espera">En Espera</option>
          </select>

          <select
            aria-label="Filtrar por propiedad"
            value={ownershipFilter}
            onChange={(e) =>
              setOwnershipFilter(e.target.value as 'Todos' | OwnershipType)
            }
            className="rounded-md border border-slate-300 bg-white px-3 py-2 text-xs font-semibold text-slate-700 focus:border-amber-600 focus:outline-none"
          >
            <option value="Todos">Propiedad: Todas</option>
            <option value="Propio">Propio</option>
            <option value="Arrendado">Arrendado</option>
            <option value="Tercero">Tercero</option>
          </select>

          <span className="ml-1 font-mono text-xs tabular-nums text-slate-500">
            {filtered.length} / {records.length}
          </span>
        </div>
      </div>

      {/* Table */}
      {filtered.length === 0 ? (
        <EmptyState
          title="No se encontraron equipos"
          description="Ajuste los filtros de búsqueda o agregue un nuevo equipo al inventario de Grupo Halcón."
          actionLabel="Registrar primer equipo"
          onAction={openCreate}
        />
      ) : (
        <div className="overflow-hidden rounded-lg border border-slate-200 bg-white">
          <div className="data-scroll overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="border-b border-slate-200 bg-slate-50 text-[11px] font-semibold text-slate-600">
                <tr>
                  <th className="sticky left-0 z-10 bg-slate-50 px-4 py-3 whitespace-nowrap border-r border-slate-200">
                    ID Equipo
                  </th>
                  <th className="px-3 py-3 whitespace-nowrap">Tipo de Maquinaria / Vehículo</th>
                  <th className="px-3 py-3 whitespace-nowrap">Marca</th>
                  <th className="px-3 py-3 whitespace-nowrap">Línea / Modelo</th>
                  {showAllCols && <th className="px-3 py-3 whitespace-nowrap">Año</th>}
                  <th className="px-3 py-3 whitespace-nowrap">Placa / Registro RUNT</th>
                  {showAllCols && (
                    <>
                      <th className="px-3 py-3 whitespace-nowrap">Número de Motor</th>
                      <th className="px-3 py-3 whitespace-nowrap">Número de Chasis / Serie</th>
                    </>
                  )}
                  <th className="px-3 py-3 whitespace-nowrap">Propiedad</th>
                  <th className="px-3 py-3 whitespace-nowrap">Estado Operativo</th>
                  <th className="px-3 py-3 whitespace-nowrap">Frente / Ubicación</th>
                  <th className="px-3 py-3 whitespace-nowrap">Operador Asignado</th>
                  {showAllCols && (
                    <th className="px-3 py-3 whitespace-nowrap">Licencia Requerida</th>
                  )}
                  <th className="px-3 py-3 whitespace-nowrap">Vigencia SOAT</th>
                  <th className="px-3 py-3 whitespace-nowrap">Tecnomecánica / Cert.</th>
                  {showAllCols && (
                    <th className="px-3 py-3 whitespace-nowrap">Póliza Todo Riesgo / RCE</th>
                  )}
                  <th className="px-3 py-3 whitespace-nowrap">Última Preoperacional</th>
                  <th className="px-3 py-3 whitespace-nowrap">Cumplimiento PESV (Paso 16)</th>
                  {showAllCols && <th className="px-3 py-3 whitespace-nowrap">Observaciones</th>}
                  <th className="sticky right-0 z-10 bg-slate-50 px-3 py-3 text-right whitespace-nowrap border-l border-slate-200">
                    Acciones
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {filtered.map((eq) => {
                  const soatEv = evaluateExpiry(eq.vigenciaSoat);
                  const tecnoEv = evaluateExpiry(eq.vigenciaTecnomecanica);
                  return (
                    <tr key={eq.id} className="hover:bg-slate-50/80">
                      <td className="sticky left-0 z-10 bg-white px-4 py-3 font-mono font-semibold text-slate-900 whitespace-nowrap border-r border-slate-100">
                        {eq.idEquipo}
                      </td>
                      <td className="px-3 py-3 font-medium text-slate-900 whitespace-nowrap">
                        {eq.tipoMaquinaria}
                      </td>
                      <td className="px-3 py-3 text-slate-700 whitespace-nowrap">{eq.marca}</td>
                      <td className="px-3 py-3 text-slate-700 whitespace-nowrap">{eq.lineaModelo}</td>
                      {showAllCols && (
                        <td className="px-3 py-3 font-mono tabular-nums text-slate-700 whitespace-nowrap">
                          {eq.anio}
                        </td>
                      )}
                      <td className="px-3 py-3 font-mono text-slate-800 whitespace-nowrap">
                        {eq.placaRunt}
                      </td>
                      {showAllCols && (
                        <>
                          <td className="px-3 py-3 font-mono text-slate-600 whitespace-nowrap">
                            {eq.numeroMotor || '—'}
                          </td>
                          <td className="px-3 py-3 font-mono text-slate-600 whitespace-nowrap">
                            {eq.numeroChasis || '—'}
                          </td>
                        </>
                      )}
                      <td className="px-3 py-3 text-slate-700 whitespace-nowrap">{eq.propiedad}</td>
                      <td className="px-3 py-3 whitespace-nowrap">
                        <StatusText
                          label={eq.estadoOperativo}
                          tone={toneForOperational(eq.estadoOperativo)}
                        />
                      </td>
                      <td className="px-3 py-3 text-slate-700 whitespace-nowrap">
                        {eq.frenteUbicacion}
                      </td>
                      <td className="px-3 py-3 text-slate-700 whitespace-nowrap">
                        {eq.operadorAsignado || '—'}
                      </td>
                      {showAllCols && (
                        <td className="px-3 py-3 text-slate-700 whitespace-nowrap">
                          {eq.licenciaRequerida}
                        </td>
                      )}
                      <td className="px-3 py-3 whitespace-nowrap">
                        <div className="font-mono tabular-nums text-slate-800">
                          {eq.vigenciaSoat || '—'}
                        </div>
                        {soatEv.state === 'vencido' || soatEv.state === 'proximo' ? (
                          <div
                            className={`text-[11px] font-semibold ${
                              soatEv.state === 'vencido' ? 'text-red-700' : 'text-amber-700'
                            }`}
                          >
                            {soatEv.label}
                          </div>
                        ) : null}
                      </td>
                      <td className="px-3 py-3 whitespace-nowrap">
                        <div className="font-mono tabular-nums text-slate-800">
                          {eq.vigenciaTecnomecanica || '—'}
                        </div>
                        {tecnoEv.state === 'vencido' || tecnoEv.state === 'proximo' ? (
                          <div
                            className={`text-[11px] font-semibold ${
                              tecnoEv.state === 'vencido' ? 'text-red-700' : 'text-amber-700'
                            }`}
                          >
                            {tecnoEv.label}
                          </div>
                        ) : null}
                      </td>
                      {showAllCols && (
                        <td className="px-3 py-3 text-slate-700 whitespace-nowrap">
                          {eq.polizaTodoRiesgo || '—'}
                        </td>
                      )}
                      <td className="px-3 py-3 font-mono tabular-nums text-slate-700 whitespace-nowrap">
                        {eq.ultimaInspeccion || '—'}
                      </td>
                      <td className="px-3 py-3 whitespace-nowrap">
                        <StatusText
                          label={eq.cumplimientoPesv}
                          tone={toneForPesv(eq.cumplimientoPesv)}
                        />
                      </td>
                      {showAllCols && (
                        <td className="px-3 py-3 max-w-[260px] truncate text-slate-600" title={eq.observaciones}>
                          {eq.observaciones || '—'}
                        </td>
                      )}
                      <td className="sticky right-0 z-10 bg-white px-3 py-3 text-right whitespace-nowrap border-l border-slate-100">
                        <div className="inline-flex items-center gap-1">
                          <button
                            type="button"
                            onClick={() => openEdit(eq)}
                            aria-label={`Editar ${eq.idEquipo}`}
                            className="rounded p-1.5 text-slate-500 hover:bg-slate-100 hover:text-slate-900 transition-colors"
                          >
                            <Edit3 className="h-4 w-4" />
                          </button>
                          <ConfirmDeleteButton
                            itemName={eq.idEquipo}
                            onConfirm={() => onDelete(eq.id)}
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

      {/* Create / Edit Drawer */}
      <Drawer
        open={drawerOpen}
        onClose={() => setDrawerOpen(false)}
        title={isNew ? 'Registrar equipo en flota' : `Editar ${draft.idEquipo}`}
        subtitle="Hoja 1 · Todos los campos técnicos, documentales y cumplimiento PESV Paso 16"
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
              form="equipment-form"
              className="rounded-md bg-slate-900 px-4 py-2 text-xs font-semibold text-white hover:bg-slate-800"
            >
              {isNew ? 'Guardar equipo' : 'Actualizar equipo'}
            </button>
          </>
        }
      >
        <form id="equipment-form" onSubmit={handleSubmit} className="space-y-6">
          {formError && (
            <div role="alert" className="rounded-md border border-red-200 bg-red-50 px-3.5 py-2.5 text-xs font-medium text-red-800">
              {formError}
            </div>
          )}

          <fieldset className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <legend className="col-span-full mb-2 border-b border-slate-200 pb-1.5 text-xs font-bold text-slate-900">
              Identificación técnica
            </legend>
            <Field label="ID Equipo" required>
              <input
                className={`${inputCls} font-mono`}
                value={draft.idEquipo}
                onChange={(e) => setDraft({ ...draft, idEquipo: e.target.value })}
                placeholder="GH-MAQ-009"
                required
              />
            </Field>
            <Field label="Tipo de Maquinaria / Vehículo" required>
              <input
                className={inputCls}
                value={draft.tipoMaquinaria}
                onChange={(e) => setDraft({ ...draft, tipoMaquinaria: e.target.value })}
                placeholder="Excavadora, Volqueta, Camioneta 4x4..."
                required
              />
            </Field>
            <Field label="Marca" required>
              <input
                className={inputCls}
                value={draft.marca}
                onChange={(e) => setDraft({ ...draft, marca: e.target.value })}
                placeholder="Caterpillar, Toyota, JCB..."
                required
              />
            </Field>
            <Field label="Línea / Modelo">
              <input
                className={inputCls}
                value={draft.lineaModelo}
                onChange={(e) => setDraft({ ...draft, lineaModelo: e.target.value })}
                placeholder="320D2 L"
              />
            </Field>
            <Field label="Año">
              <input
                type="number"
                min={1980}
                max={2035}
                className={`${inputCls} font-mono tabular-nums`}
                value={draft.anio}
                onChange={(e) => setDraft({ ...draft, anio: Number(e.target.value) })}
              />
            </Field>
            <Field label="Placa / Registro RUNT">
              <input
                className={`${inputCls} font-mono`}
                value={draft.placaRunt}
                onChange={(e) => setDraft({ ...draft, placaRunt: e.target.value })}
                placeholder="LKM-482 o RUNT-MC-..."
              />
            </Field>
            <Field label="Número de Motor">
              <input
                className={`${inputCls} font-mono`}
                value={draft.numeroMotor}
                onChange={(e) => setDraft({ ...draft, numeroMotor: e.target.value })}
              />
            </Field>
            <Field label="Número de Chasis / Serie">
              <input
                className={`${inputCls} font-mono`}
                value={draft.numeroChasis}
                onChange={(e) => setDraft({ ...draft, numeroChasis: e.target.value })}
              />
            </Field>
          </fieldset>

          <fieldset className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <legend className="col-span-full mb-2 border-b border-slate-200 pb-1.5 text-xs font-bold text-slate-900">
              Operación y asignación
            </legend>
            <Field label="Propiedad">
              <select
                className={selectCls}
                value={draft.propiedad}
                onChange={(e) =>
                  setDraft({ ...draft, propiedad: e.target.value as OwnershipType })
                }
              >
                <option value="Propio">Propio</option>
                <option value="Arrendado">Arrendado</option>
                <option value="Tercero">Tercero</option>
              </select>
            </Field>
            <Field label="Estado Operativo">
              <select
                className={selectCls}
                value={draft.estadoOperativo}
                onChange={(e) =>
                  setDraft({
                    ...draft,
                    estadoOperativo: e.target.value as EquipmentOperationalStatus,
                  })
                }
              >
                <option value="Operativo">Operativo</option>
                <option value="En Mantenimiento">En Mantenimiento</option>
                <option value="Inoperativo">Inoperativo</option>
                <option value="En Espera">En Espera</option>
              </select>
            </Field>
            <Field label="Frente / Ubicación">
              <input
                className={inputCls}
                value={draft.frenteUbicacion}
                onChange={(e) => setDraft({ ...draft, frenteUbicacion: e.target.value })}
              />
            </Field>
            <Field label="Operador Asignado">
              <input
                className={inputCls}
                value={draft.operadorAsignado}
                onChange={(e) => setDraft({ ...draft, operadorAsignado: e.target.value })}
              />
            </Field>
            <Field label="Licencia Requerida (ej. B2)">
              <input
                className={inputCls}
                value={draft.licenciaRequerida}
                onChange={(e) => setDraft({ ...draft, licenciaRequerida: e.target.value })}
                placeholder="B2, C2, Cert. Maquinaria"
              />
            </Field>
            <Field label="Cumplimiento PESV (Paso 16)">
              <select
                className={selectCls}
                value={draft.cumplimientoPesv}
                onChange={(e) =>
                  setDraft({
                    ...draft,
                    cumplimientoPesv: e.target.value as PesvComplianceStatus,
                  })
                }
              >
                <option value="Cumple">Cumple</option>
                <option value="Parcial">Parcial</option>
                <option value="Pendiente">Pendiente</option>
                <option value="No Cumple">No Cumple</option>
              </select>
            </Field>
          </fieldset>

          <fieldset className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <legend className="col-span-full mb-2 border-b border-slate-200 pb-1.5 text-xs font-bold text-slate-900">
              Documentación y vigencias
            </legend>
            <Field label="Vigencia SOAT" hint="Use YYYY-MM-DD o N/A para maquinaria amarilla">
              <input
                className={`${inputCls} font-mono`}
                value={draft.vigenciaSoat}
                onChange={(e) => setDraft({ ...draft, vigenciaSoat: e.target.value })}
                placeholder="2027-08-22 o N/A"
              />
            </Field>
            <Field label="Vigencia Tecnomecánica / Certificación" hint="Formato YYYY-MM-DD">
              <input
                type="date"
                className={`${inputCls} font-mono`}
                value={draft.vigenciaTecnomecanica}
                onChange={(e) =>
                  setDraft({ ...draft, vigenciaTecnomecanica: e.target.value })
                }
              />
            </Field>
            <Field label="Póliza Todo Riesgo / RCE" hint="Incluya fecha YYYY-MM-DD para alertas automáticas" className="sm:col-span-2">
              <input
                className={inputCls}
                value={draft.polizaTodoRiesgo}
                onChange={(e) => setDraft({ ...draft, polizaTodoRiesgo: e.target.value })}
                placeholder="Sura TREC-90412 · 2027-05-30"
              />
            </Field>
            <Field label="Última Inspección Preoperacional">
              <input
                type="date"
                className={`${inputCls} font-mono`}
                value={draft.ultimaInspeccion}
                onChange={(e) => setDraft({ ...draft, ultimaInspeccion: e.target.value })}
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
