import * as XLSX from 'xlsx';
import type { OperationsDataset } from '../types/operations';
import { getLocalTodayIso } from './operationsLogic';

function equipmentRows(dataset: OperationsDataset) {
  return dataset.equipment.map((e) => ({
    'ID Equipo': e.idEquipo,
    'Tipo de Maquinaria / Vehículo': e.tipoMaquinaria,
    Marca: e.marca,
    'Línea / Modelo': e.lineaModelo,
    Año: e.anio,
    'Placa / Registro RUNT': e.placaRunt,
    'Número de Motor': e.numeroMotor,
    'Número de Chasis / Serie': e.numeroChasis,
    Propiedad: e.propiedad,
    'Estado Operativo': e.estadoOperativo,
    'Frente / Ubicación': e.frenteUbicacion,
    'Operador Asignado': e.operadorAsignado,
    'Licencia Requerida': e.licenciaRequerida,
    'Vigencia SOAT': e.vigenciaSoat,
    'Vigencia Tecnomecánica / Certificación': e.vigenciaTecnomecanica,
    'Póliza Todo Riesgo / RCE': e.polizaTodoRiesgo,
    'Última Inspección Preoperacional': e.ultimaInspeccion,
    'Cumplimiento PESV (Paso 16)': e.cumplimientoPesv,
    Observaciones: e.observaciones,
  }));
}

function maintenanceRows(dataset: OperationsDataset) {
  return dataset.maintenance.map((m) => ({
    'ID Registro': m.idRegistro,
    'ID Equipo / Placa': m.idEquipoPlaca,
    'Fecha Intervención': m.fechaIntervencion,
    'Tipo de Actividad': m.tipoActividad,
    'Horómetro / Kilometraje': m.horometroKm,
    'Descripción del Trabajo / Falla': m.descripcionTrabajo,
    'Proveedor / Técnico / Entidad': m.proveedorTecnico,
    'Serial / ID Dispositivo GPS': m.serialGps,
    'Estado Señal / Transmisión GPS': m.estadoSenalGps,
    'Fecha Calibración GPS': m.fechaCalibracionGps,
    'Próxima Calibración GPS': m.proximaCalibracionGps,
    'Próximo Mantenimiento (Fecha / Horómetro)': m.proximoMantenimiento,
    'Costo (COP)': m.costoCop,
    'N° Factura / Soporte': m.numeroFactura,
    'Responsable Verificación': m.responsableVerificacion,
    Estado: m.estado,
    Observaciones: m.observaciones,
  }));
}

function trainingRows(dataset: OperationsDataset) {
  return dataset.trainings.map((t) => ({
    'ID Capacitación': t.idCapacitacion,
    'Fecha de Ejecución': t.fechaEjecucion,
    'Tema / Curso': t.temaCurso,
    'Tipo / Categoría': t.categoria,
    Modalidad: t.modalidad,
    'Instructor / Entidad': t.instructorEntidad,
    'Duración (Horas)': t.duracionHoras,
    'Nombre del Participante': t.nombreParticipante,
    'Cédula / Documento': t.documento,
    'Cargo / Rol': t.cargoRol,
    'Frente / Ubicación': t.frenteUbicacion,
    Asistencia: t.asistencia,
    'Calificación (%)': t.calificacion,
    Aprobación: t.aprobacion,
    'N° Certificado / Soporte': t.numeroCertificado,
    'Fecha de Vencimiento': t.fechaVencimiento,
    'Evidencia / Enlace Soporte': t.evidenciaEnlace,
    Estado: t.estado,
    Observaciones: t.observaciones,
  }));
}

function candidateRows(dataset: OperationsDataset) {
  return dataset.candidates.map((c) => ({
    'ID Candidato': c.idCandidato,
    'Fecha de Postulación': c.fechaPostulacion,
    'Nombre Completo': c.nombreCompleto,
    'Cédula / Documento': c.documento,
    'Teléfono / WhatsApp': c.telefono,
    'Correo Electrónico': c.correo,
    'Ciudad / Municipio': c.ciudad,
    'Cargo al que Aplica': c.cargoAplica,
    'Área / Servicio': c.areaServicio,
    'Licencia / Certificaciones': c.licenciaCertificaciones,
    'Años de Experiencia': c.experienciaAnios,
    'Aspiración Salarial (COP)': c.aspiracionSalarialCop,
    'Fuente de Postulación': c.fuentePostulacion,
    'Etapa del Proceso': c.etapaProceso,
    'Verificación Antecedentes / RUNT': c.verificacionAntecedentes,
    'Concepto Médico Ocupacional': c.conceptoMedico,
    'Tipo de Contrato': c.tipoContrato,
    'Fecha de Ingreso': c.fechaIngreso,
    'Salario Acordado (COP)': c.salarioAcordadoCop,
    'Responsable Selección': c.responsableSeleccion,
    'Enlace Hoja de Vida / Soportes': c.enlaceHojaVida,
    Observaciones: c.observaciones,
  }));
}

function preoperationalRows(dataset: OperationsDataset) {
  return dataset.preoperationals.map((p) => ({
    'Marca temporal': p.marcaTemporal,
    'Correo del operador': p.correoOperador,
    'Fecha de inspección': p.fechaInspeccion,
    'Hora de inspección': p.horaInspeccion,
    Turno: p.turno,
    'Frente de obra / Ubicación': p.frenteObra,
    'ID Equipo / Código': p.idEquipoCodigo,
    'Tipo de Maquinaria / Vehículo': p.tipoMaquinaria,
    'Placa / Registro RUNT': p.placaRunt,
    'Horómetro / Kilometraje actual': p.horometroActual,
    'Nombre completo del operador': p.nombreOperador,
    'Cédula / Documento': p.cedulaDocumento,
    'Licencia de conducción vigente (B2 u otra)': p.licenciaVigente,
    'Apto físicamente y cero alcohol/SPA': p.aptoFisicamente,
    'EPP completo y en buen estado': p.eppCompleto,
    'Tarjeta de Registro / SOAT vigente': p.tarjetaSoatVigente,
    'GPS homologado activo (si aplica)': p.gpsActivo,
    'Extintor, botiquín y kit de derrames': p.extintorBotiquinKit,
    'Estado de estructura, cabina y cinturón': p.estructuraCabinaCinturon,
    'Niveles de fluidos (aceite, refrigerante, hidráulico)': p.nivelesFluidos,
    'Fugas visibles (aceite, combustible, hidráulico)': p.fugasVisibles,
    'Sistema hidráulico, mangueras y cilindros': p.sistemaHidraulico,
    'Llantas / Orugas / Tren de rodaje': p.llantasOrugas,
    'Frenos de servicio y parqueo': p.frenosServicioParqueo,
    'Luces, direccionales, alarma de reversa y bocina': p.lucesAlarmaBocina,
    'Mandos, palancas, indicadores y tableros': p.mandosPalancasTableros,
    'Hallazgos críticos / Condición insegura': p.hallazgosCriticos,
    'Descripción de anomalías u observaciones': p.descripcionAnomalias,
    'Enlace a evidencia fotográfica': p.enlaceEvidencia,
    'Estado final del equipo': p.estadoFinalEquipo,
    'Requiere orden de mantenimiento': p.requiereOrdenMantenimiento,
    'Firma / Declaración del operador': p.firmaOperador,
    'Vo.Bo. Supervisor / SST': p.voBoSupervisor,
  }));
}

export function exportFullWorkbookXlsx(dataset: OperationsDataset): void {
  const wb = XLSX.utils.book_new();
  const sheets: Array<[string, Record<string, string | number>[]]> = [
    ['1_Flota_Maquinaria', equipmentRows(dataset)],
    ['2_Mantenimiento_GPS', maintenanceRows(dataset)],
    ['3_Capacitaciones', trainingRows(dataset)],
    ['4_Candidatos_RRHH', candidateRows(dataset)],
    ['5_Preoperacionales', preoperationalRows(dataset)],
  ];

  for (const [sheetName, rows] of sheets) {
    const ws = XLSX.utils.json_to_sheet(rows);
    XLSX.utils.book_append_sheet(wb, ws, sheetName);
  }

  XLSX.writeFile(wb, `Grupo_Halcon_Panel_Operativo_${getLocalTodayIso()}.xlsx`);
}

function escapeCsvCell(value: string | number): string {
  let str = String(value ?? '');
  // Excel ejecuta como fórmula el texto que empieza así.
  if (typeof value === 'string' && /^[=+@\t]|^-(?!\d)/.test(str)) str = `'${str}`;
  if (str.includes('"') || str.includes(',') || str.includes('\n') || str.includes(';')) {
    return `"${str.replace(/"/g, '""')}"`;
  }
  return str;
}

export function triggerFileDownload(
  content: string,
  filename: string,
  mimeType = 'text/plain;charset=utf-8'
): void {
  const blob = new Blob([content], { type: mimeType });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

export function exportSheetCsv(
  sheet: 'flota' | 'mantenimiento' | 'capacitaciones' | 'candidatos' | 'preoperacionales',
  dataset: OperationsDataset
): void {
  const map = {
    flota: { name: 'Hoja1_Flota_Maquinaria', rows: equipmentRows(dataset) },
    mantenimiento: { name: 'Hoja2_Mantenimiento_GPS', rows: maintenanceRows(dataset) },
    capacitaciones: { name: 'Hoja3_Capacitaciones', rows: trainingRows(dataset) },
    candidatos: { name: 'Hoja4_Candidatos_RRHH', rows: candidateRows(dataset) },
    preoperacionales: { name: 'Hoja5_Preoperacionales', rows: preoperationalRows(dataset) },
  };
  const name = map[sheet].name;
  const rows = map[sheet].rows as Array<Record<string, string | number>>;
  if (rows.length === 0) return;

  const headers = Object.keys(rows[0]);
  downloadCsv(name, headers, rows.map((row) => headers.map((h) => row[h])));
}

export function downloadCsv(name: string, headers: string[], rows: Array<Array<string | number>>): void {
  const lines = [headers, ...rows].map((row) => row.map(escapeCsvCell).join(','));
  // UTF-8 BOM ensures Excel reads Spanish characters accurately
  triggerFileDownload(
    `\uFEFF${lines.join('\r\n')}`,
    `Grupo_Halcon_${name}_${getLocalTodayIso()}.csv`,
    'text/csv;charset=utf-8'
  );
}

export function exportJsonBackup(dataset: OperationsDataset): void {
  triggerFileDownload(
    JSON.stringify(dataset, null, 2),
    `Grupo_Halcon_Respaldo_${getLocalTodayIso()}.json`,
    'application/json;charset=utf-8'
  );
}

export function parseJsonBackup(raw: string): OperationsDataset | null {
  try {
    const content = JSON.parse(raw);
    // Los respaldos automáticos del servidor traen las hojas dentro de "dataset".
    const parsed = (content?.dataset ?? content) as Partial<OperationsDataset>;
    if (
      !parsed ||
      !Array.isArray(parsed.equipment) ||
      !Array.isArray(parsed.maintenance) ||
      !Array.isArray(parsed.trainings) ||
      !Array.isArray(parsed.candidates) ||
      !Array.isArray(parsed.preoperationals)
    ) {
      return null;
    }
    return {
      version: parsed.version ?? 1,
      updatedAt: new Date().toISOString(),
      equipment: parsed.equipment,
      maintenance: parsed.maintenance,
      trainings: parsed.trainings,
      candidates: parsed.candidates,
      preoperationals: parsed.preoperationals,
    };
  } catch {
    return null;
  }
}
