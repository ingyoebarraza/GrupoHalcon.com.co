import type {
  CandidateRecord,
  EquipmentRecord,
  MaintenanceRecord,
  OperationalAlert,
  OperationsDataset,
  PreoperationalRecord,
  TrainingRecord,
  TrainingStatus,
} from '../types/operations';

export type ExpiryState = 'vigente' | 'proximo' | 'vencido' | 'sin_fecha';

export interface ExpiryEvaluation {
  state: ExpiryState;
  label: string;
  daysRemaining: number | null;
}

/**
 * Extracts a YYYY-MM-DD date from freeform strings (e.g. "Póliza 88421 · 2027-03-15").
 */
export function extractIsoDate(value: string): string | null {
  if (!value) return null;
  const trimmed = value.trim();
  if (!trimmed || trimmed.toUpperCase() === 'N/A') return null;
  const match = trimmed.match(/\b(\d{4}-\d{2}-\d{2})\b/);
  return match ? match[1] : null;
}

export function getLocalTodayIso(referenceDate = new Date()): string {
  const y = referenceDate.getFullYear();
  const m = String(referenceDate.getMonth() + 1).padStart(2, '0');
  const d = String(referenceDate.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export function diffDaysFromToday(dateStr: string, todayIso = getLocalTodayIso()): number | null {
  const iso = extractIsoDate(dateStr);
  if (!iso) return null;
  const target = new Date(`${iso}T00:00:00`);
  const today = new Date(`${todayIso}T00:00:00`);
  if (Number.isNaN(target.getTime()) || Number.isNaN(today.getTime())) return null;
  return Math.round((target.getTime() - today.getTime()) / (1000 * 60 * 60 * 24));
}

export function evaluateExpiry(
  value: string,
  todayIso = getLocalTodayIso(),
  warningDays = 30
): ExpiryEvaluation {
  const trimmed = (value || '').trim();
  if (!trimmed || trimmed.toUpperCase() === 'N/A') {
    return { state: 'sin_fecha', label: 'No aplica', daysRemaining: null };
  }
  const days = diffDaysFromToday(trimmed, todayIso);
  if (days === null) {
    return { state: 'sin_fecha', label: trimmed, daysRemaining: null };
  }
  if (days < 0) {
    return {
      state: 'vencido',
      label: `Vencido hace ${Math.abs(days)} d`,
      daysRemaining: days,
    };
  }
  if (days === 0) {
    return { state: 'vencido', label: 'Vence hoy', daysRemaining: 0 };
  }
  if (days <= warningDays) {
    return {
      state: 'proximo',
      label: `Vence en ${days} d`,
      daysRemaining: days,
    };
  }
  return {
    state: 'vigente',
    label: `Vigente (${days} d)`,
    daysRemaining: days,
  };
}

export function formatCop(amount: number): string {
  const safe = Number.isFinite(amount) ? amount : 0;
  return new Intl.NumberFormat('es-CO', {
    style: 'currency',
    currency: 'COP',
    maximumFractionDigits: 0,
  }).format(safe);
}

export function generateNextId(
  prefix: string,
  existingIds: string[],
  padLength = 3
): string {
  let maxNum = 0;
  const regex = new RegExp(`^${prefix.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}-(\\d+)$`);
  for (const raw of existingIds) {
    const match = (raw || '').trim().match(regex);
    if (match) {
      const n = parseInt(match[1], 10);
      if (Number.isFinite(n) && n > maxNum) {
        maxNum = n;
      }
    }
  }
  return `${prefix}-${String(maxNum + 1).padStart(padLength, '0')}`;
}

export function computeTrainingStatus(
  record: Pick<TrainingRecord, 'asistencia' | 'fechaVencimiento'>,
  todayIso = getLocalTodayIso()
): TrainingStatus {
  if (record.asistencia === 'Programado') return 'Programado';
  const ev = evaluateExpiry(record.fechaVencimiento, todayIso, 30);
  if (ev.state === 'vencido') return 'Vencido';
  if (ev.state === 'proximo') return 'Por Vencer';
  return 'Vigente';
}

export function evaluatePreoperationalChecks(
  record: Pick<
    PreoperationalRecord,
    | 'licenciaVigente'
    | 'aptoFisicamente'
    | 'eppCompleto'
    | 'tarjetaSoatVigente'
    | 'gpsActivo'
    | 'extintorBotiquinKit'
    | 'estructuraCabinaCinturon'
    | 'nivelesFluidos'
    | 'fugasVisibles'
    | 'sistemaHidraulico'
    | 'llantasOrugas'
    | 'frenosServicioParqueo'
    | 'lucesAlarmaBocina'
    | 'mandosPalancasTableros'
  >
): { failedItems: number; totalApplicable: number; failures: string[] } {
  const entries: Array<[string, string]> = [
    ['Licencia vigente', record.licenciaVigente],
    ['Apto físicamente / Cero SPA', record.aptoFisicamente],
    ['EPP completo', record.eppCompleto],
    ['Tarjeta / SOAT vigente', record.tarjetaSoatVigente],
    ['GPS homologado activo', record.gpsActivo],
    ['Extintor, botiquín y kit', record.extintorBotiquinKit],
    ['Estructura, cabina y cinturón', record.estructuraCabinaCinturon],
    ['Niveles de fluidos', record.nivelesFluidos],
    ['Fugas visibles', record.fugasVisibles === 'Con Fuga' ? 'No Cumple' : 'Cumple'],
    ['Sistema hidráulico', record.sistemaHidraulico],
    ['Llantas / Orugas / Tren', record.llantasOrugas],
    ['Frenos servicio y parqueo', record.frenosServicioParqueo],
    ['Luces, alarma y bocina', record.lucesAlarmaBocina],
    ['Mandos, palancas y tableros', record.mandosPalancasTableros],
  ];

  let totalApplicable = 0;
  const failures: string[] = [];
  for (const [label, status] of entries) {
    if (status === 'N/A') continue;
    totalApplicable += 1;
    if (status === 'No Cumple') {
      failures.push(label);
    }
  }
  return { failedItems: failures.length, totalApplicable, failures };
}

/**
 * Syncs Hoja 1 (Equipment) when a Hoja 5 preoperational inspection is recorded.
 */
export function syncEquipmentFromPreoperational(
  equipmentList: EquipmentRecord[],
  inspection: PreoperationalRecord
): EquipmentRecord[] {
  const targetCode = inspection.idEquipoCodigo.trim().toLowerCase();
  return equipmentList.map((eq) => {
    const matches =
      eq.idEquipo.trim().toLowerCase() === targetCode ||
      (eq.placaRunt &&
        inspection.placaRunt &&
        eq.placaRunt.trim().toLowerCase() === inspection.placaRunt.trim().toLowerCase());
    if (!matches) return eq;

    const nextStatus =
      inspection.estadoFinalEquipo === 'No Apto - Bloqueado'
        ? 'Inoperativo'
        : eq.estadoOperativo;

    const nextPesv =
      inspection.estadoFinalEquipo === 'No Apto - Bloqueado'
        ? 'No Cumple'
        : inspection.estadoFinalEquipo === 'Apto con Observaciones'
          ? 'Parcial'
          : 'Cumple';

    return {
      ...eq,
      ultimaInspeccion: inspection.fechaInspeccion,
      estadoOperativo: nextStatus,
      cumplimientoPesv: nextPesv,
      frenteUbicacion: inspection.frenteObra || eq.frenteUbicacion,
      operadorAsignado: inspection.nombreOperador || eq.operadorAsignado,
    };
  });
}

/**
 * Creates a pre-filled Hoja 2 maintenance order from a Hoja 5 preoperational finding.
 */
export function buildMaintenanceFromPreoperational(
  inspection: PreoperationalRecord,
  existingMaintenance: MaintenanceRecord[]
): MaintenanceRecord {
  const nextId = generateNextId(
    'MNT',
    existingMaintenance.map((m) => m.idRegistro),
    4
  );
  const { failures } = evaluatePreoperationalChecks(inspection);
  const findingsSummary =
    failures.length > 0 ? `Ítems no conformes: ${failures.join(', ')}. ` : '';
  return {
    id: `mnt-${Date.now()}`,
    idRegistro: nextId,
    idEquipoPlaca: `${inspection.idEquipoCodigo}${inspection.placaRunt ? ` / ${inspection.placaRunt}` : ''}`,
    fechaIntervencion: inspection.fechaInspeccion || getLocalTodayIso(),
    tipoActividad: 'Correctivo',
    horometroKm: inspection.horometroActual,
    descripcionTrabajo: `${findingsSummary}${inspection.descripcionAnomalias || 'Revisión correctiva derivada de inspección preoperacional.'}`.trim(),
    proveedorTecnico: 'Taller Interno / Por asignar',
    serialGps: 'N/A',
    estadoSenalGps: inspection.gpsActivo === 'Cumple' ? 'Activa' : inspection.gpsActivo === 'No Cumple' ? 'Sin Señal' : 'No Aplica',
    fechaCalibracionGps: '',
    proximaCalibracionGps: '',
    proximoMantenimiento: 'Según diagnóstico técnico',
    costoCop: 0,
    numeroFactura: 'Pendiente',
    responsableVerificacion: inspection.voBoSupervisor || 'Supervisor SST',
    estado: 'Pendiente',
    observaciones: `Generada automáticamente desde inspección preoperacional (${inspection.fechaInspeccion} ${inspection.horaInspeccion}) reportada por ${inspection.nombreOperador}.`,
  };
}

export function collectOperationalAlerts(
  dataset: OperationsDataset,
  todayIso = getLocalTodayIso()
): OperationalAlert[] {
  const alerts: OperationalAlert[] = [];

  for (const eq of dataset.equipment) {
    const soatEv = evaluateExpiry(eq.vigenciaSoat, todayIso, 30);
    if (soatEv.state === 'vencido' || soatEv.state === 'proximo') {
      alerts.push({
        id: `soat-${eq.id}`,
        sheet: 'flota',
        severity: soatEv.state === 'vencido' ? 'vencido' : 'proximo',
        category: 'SOAT',
        entityRef: eq.idEquipo,
        title: `${eq.idEquipo} · ${eq.tipoMaquinaria}`,
        detail: `SOAT ${soatEv.label} (${eq.placaRunt})`,
        date: extractIsoDate(eq.vigenciaSoat) || undefined,
        daysRemaining: soatEv.daysRemaining ?? undefined,
      });
    }

    const tecnoEv = evaluateExpiry(eq.vigenciaTecnomecanica, todayIso, 30);
    if (tecnoEv.state === 'vencido' || tecnoEv.state === 'proximo') {
      alerts.push({
        id: `tecno-${eq.id}`,
        sheet: 'flota',
        severity: tecnoEv.state === 'vencido' ? 'vencido' : 'proximo',
        category: 'Tecnomecánica',
        entityRef: eq.idEquipo,
        title: `${eq.idEquipo} · ${eq.tipoMaquinaria}`,
        detail: `Tecnomecánica / Certificación ${tecnoEv.label}`,
        date: extractIsoDate(eq.vigenciaTecnomecanica) || undefined,
        daysRemaining: tecnoEv.daysRemaining ?? undefined,
      });
    }

    const polizaEv = evaluateExpiry(eq.polizaTodoRiesgo, todayIso, 30);
    if (polizaEv.state === 'vencido' || polizaEv.state === 'proximo') {
      alerts.push({
        id: `poliza-${eq.id}`,
        sheet: 'flota',
        severity: polizaEv.state === 'vencido' ? 'vencido' : 'proximo',
        category: 'Póliza RCE',
        entityRef: eq.idEquipo,
        title: `${eq.idEquipo} · ${eq.tipoMaquinaria}`,
        detail: `Póliza Todo Riesgo / RCE ${polizaEv.label}`,
        date: extractIsoDate(eq.polizaTodoRiesgo) || undefined,
        daysRemaining: polizaEv.daysRemaining ?? undefined,
      });
    }
  }

  for (const mnt of dataset.maintenance) {
    if (mnt.proximaCalibracionGps) {
      const gpsEv = evaluateExpiry(mnt.proximaCalibracionGps, todayIso, 30);
      if (gpsEv.state === 'vencido' || gpsEv.state === 'proximo') {
        alerts.push({
          id: `gps-${mnt.id}`,
          sheet: 'mantenimiento',
          severity: gpsEv.state === 'vencido' ? 'vencido' : 'proximo',
          category: 'Calibración GPS',
          entityRef: mnt.idRegistro,
          title: `${mnt.idEquipoPlaca} · ${mnt.proveedorTecnico || 'GPS'}`,
          detail: `Próxima calibración GPS ${gpsEv.label}`,
          date: extractIsoDate(mnt.proximaCalibracionGps) || undefined,
          daysRemaining: gpsEv.daysRemaining ?? undefined,
        });
      }
    }
    if (mnt.estadoSenalGps === 'Sin Señal') {
      alerts.push({
        id: `gps-sig-${mnt.id}`,
        sheet: 'mantenimiento',
        severity: 'critico',
        category: 'Señal GPS',
        entityRef: mnt.idRegistro,
        title: `${mnt.idEquipoPlaca} sin transmisión GPS`,
        detail: `Dispositivo ${mnt.serialGps || 'sin serial'} · ${mnt.proveedorTecnico}`,
      });
    }
  }

  for (const cap of dataset.trainings) {
    const capEv = evaluateExpiry(cap.fechaVencimiento, todayIso, 30);
    if (
      cap.asistencia !== 'Programado' &&
      (capEv.state === 'vencido' || capEv.state === 'proximo')
    ) {
      alerts.push({
        id: `cap-${cap.id}`,
        sheet: 'capacitaciones',
        severity: capEv.state === 'vencido' ? 'vencido' : 'proximo',
        category: 'Capacitación',
        entityRef: cap.idCapacitacion,
        title: `${cap.nombreParticipante} · ${cap.temaCurso}`,
        detail: `Certificado ${capEv.label}`,
        date: extractIsoDate(cap.fechaVencimiento) || undefined,
        daysRemaining: capEv.daysRemaining ?? undefined,
      });
    }
  }

  for (const pre of dataset.preoperationals) {
    if (pre.estadoFinalEquipo === 'No Apto - Bloqueado' || pre.hallazgosCriticos === 'Sí - Crítico') {
      alerts.push({
        id: `pre-${pre.id}`,
        sheet: 'preoperacionales',
        severity: 'critico',
        category: 'Preoperacional',
        entityRef: pre.idEquipoCodigo,
        title: `${pre.idEquipoCodigo} · Hallazgo crítico`,
        detail: `${pre.fechaInspeccion} · ${pre.descripcionAnomalias || pre.estadoFinalEquipo}`,
        date: pre.fechaInspeccion,
      });
    }
  }

  const orderWeight = { critico: 0, vencido: 1, proximo: 2 };
  return alerts.sort((a, b) => {
    if (orderWeight[a.severity] !== orderWeight[b.severity]) {
      return orderWeight[a.severity] - orderWeight[b.severity];
    }
    return (a.daysRemaining ?? 999) - (b.daysRemaining ?? 999);
  });
}

export interface DashboardSummary {
  totalEquipment: number;
  operativeEquipment: number;
  maintenanceEquipment: number;
  inoperativeEquipment: number;
  pesvCompliancePct: number;
  pesvCompliantCount: number;
  totalMaintenanceCostCop: number;
  pendingMaintenanceCount: number;
  activeGpsCount: number;
  trainingHoursTotal: number;
  trainingApprovalPct: number;
  activeCandidatesCount: number;
  hiredCandidatesCount: number;
  preoperationalsTotal: number;
  preoperationalsBlockedCount: number;
  preoperationalsPendingVoBoCount: number;
  fleetByType: Array<{ type: string; count: number; pct: number }>;
  alerts: OperationalAlert[];
}

export function computeDashboardSummary(
  dataset: OperationsDataset,
  todayIso = getLocalTodayIso()
): DashboardSummary {
  const totalEquipment = dataset.equipment.length;
  const operativeEquipment = dataset.equipment.filter(
    (e) => e.estadoOperativo === 'Operativo'
  ).length;
  const maintenanceEquipment = dataset.equipment.filter(
    (e) => e.estadoOperativo === 'En Mantenimiento'
  ).length;
  const inoperativeEquipment = dataset.equipment.filter(
    (e) => e.estadoOperativo === 'Inoperativo'
  ).length;
  const pesvCompliantCount = dataset.equipment.filter(
    (e) => e.cumplimientoPesv === 'Cumple'
  ).length;
  const pesvCompliancePct =
    totalEquipment > 0 ? Math.round((pesvCompliantCount / totalEquipment) * 100) : 0;

  const totalMaintenanceCostCop = dataset.maintenance.reduce(
    (sum, m) => sum + (Number(m.costoCop) || 0),
    0
  );
  const pendingMaintenanceCount = dataset.maintenance.filter(
    (m) => m.estado === 'Pendiente' || m.estado === 'En proceso'
  ).length;
  const activeGpsCount = dataset.maintenance.filter(
    (m) => m.estadoSenalGps === 'Activa'
  ).length;

  const trainingHoursTotal = dataset.trainings
    .filter((t) => t.asistencia === 'Asistió')
    .reduce((sum, t) => sum + (Number(t.duracionHoras) || 0), 0);
  const attendedTrainings = dataset.trainings.filter((t) => t.asistencia === 'Asistió');
  const approvedTrainings = attendedTrainings.filter((t) => t.aprobacion === 'Aprobado');
  const trainingApprovalPct =
    attendedTrainings.length > 0
      ? Math.round((approvedTrainings.length / attendedTrainings.length) * 100)
      : 0;

  const activeCandidatesCount = dataset.candidates.filter(
    (c: CandidateRecord) =>
      c.etapaProceso !== 'Contratado' && c.etapaProceso !== 'No Seleccionado'
  ).length;
  const hiredCandidatesCount = dataset.candidates.filter(
    (c: CandidateRecord) => c.etapaProceso === 'Contratado'
  ).length;

  const preoperationalsTotal = dataset.preoperationals.length;
  const preoperationalsBlockedCount = dataset.preoperationals.filter(
    (p) => p.estadoFinalEquipo === 'No Apto - Bloqueado'
  ).length;
  const preoperationalsPendingVoBoCount = dataset.preoperationals.filter(
    (p) => !p.voBoSupervisor || p.voBoSupervisor.toLowerCase().includes('pendiente')
  ).length;

  const typeCounts = new Map<string, number>();
  for (const eq of dataset.equipment) {
    const key = eq.tipoMaquinaria.trim() || 'Otro';
    typeCounts.set(key, (typeCounts.get(key) || 0) + 1);
  }
  const fleetByType = Array.from(typeCounts.entries())
    .map(([type, count]) => ({
      type,
      count,
      pct: totalEquipment > 0 ? Math.round((count / totalEquipment) * 100) : 0,
    }))
    .sort((a, b) => b.count - a.count);

  const alerts = collectOperationalAlerts(dataset, todayIso);

  return {
    totalEquipment,
    operativeEquipment,
    maintenanceEquipment,
    inoperativeEquipment,
    pesvCompliancePct,
    pesvCompliantCount,
    totalMaintenanceCostCop,
    pendingMaintenanceCount,
    activeGpsCount,
    trainingHoursTotal,
    trainingApprovalPct,
    activeCandidatesCount,
    hiredCandidatesCount,
    preoperationalsTotal,
    preoperationalsBlockedCount,
    preoperationalsPendingVoBoCount,
    fleetByType,
    alerts,
  };
}
