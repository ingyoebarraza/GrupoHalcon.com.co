export type AppSection =
  | 'resumen'
  | 'flota'
  | 'mantenimiento'
  | 'capacitaciones'
  | 'candidatos'
  | 'preoperacionales'
  | 'integracion'
  | 'alertas'
  | 'reportes'
  | 'usuarios'
  | 'clave'
  | `m:${string}`;

export type OwnershipType = 'Propio' | 'Arrendado' | 'Tercero';
export type EquipmentOperationalStatus =
  | 'Operativo'
  | 'En Mantenimiento'
  | 'Inoperativo'
  | 'En Espera';
export type PesvComplianceStatus = 'Cumple' | 'Parcial' | 'Pendiente' | 'No Cumple';

// Hoja 1: Inventario de Flota y Maquinaria (19 columnas exactas)
export interface EquipmentRecord {
  id: string;
  idEquipo: string; // ID Equipo
  tipoMaquinaria: string; // Tipo de Maquinaria / Vehículo
  marca: string; // Marca
  lineaModelo: string; // Línea / Modelo
  anio: number; // Año
  placaRunt: string; // Placa / Registro RUNT
  numeroMotor: string; // Número de Motor
  numeroChasis: string; // Número de Chasis / Serie
  propiedad: OwnershipType; // Propiedad (Propio / Arrendado / Tercero)
  estadoOperativo: EquipmentOperationalStatus; // Estado Operativo
  frenteUbicacion: string; // Frente / Ubicación
  operadorAsignado: string; // Operador Asignado
  licenciaRequerida: string; // Licencia Requerida (ej. B2)
  vigenciaSoat: string; // Vigencia SOAT (YYYY-MM-DD o 'N/A')
  vigenciaTecnomecanica: string; // Vigencia Tecnomecánica / Certificación
  polizaTodoRiesgo: string; // Póliza Todo Riesgo / RCE
  ultimaInspeccion: string; // Última Inspección Preoperacional
  cumplimientoPesv: PesvComplianceStatus; // Cumplimiento PESV (Paso 16)
  observaciones: string; // Observaciones
}

export type MaintenanceActivityType =
  | 'Preventivo'
  | 'Correctivo'
  | 'Calibración GPS';
export type GpsSignalStatus = 'Activa' | 'Intermitente' | 'Sin Señal' | 'No Aplica';
export type MaintenanceStatus = 'Completado' | 'Pendiente' | 'En proceso';

// Hoja 2: Mantenimiento y Calibración GPS (17 columnas exactas)
export interface MaintenanceRecord {
  id: string;
  idRegistro: string; // ID Registro
  idEquipoPlaca: string; // ID Equipo / Placa
  fechaIntervencion: string; // Fecha Intervención
  tipoActividad: MaintenanceActivityType; // Tipo de Actividad (Preventivo / Correctivo / Calibración GPS)
  horometroKm: string; // Horómetro / Kilometraje
  descripcionTrabajo: string; // Descripción del Trabajo / Falla
  proveedorTecnico: string; // Proveedor / Técnico / Entidad (ej. MAICA GPS)
  serialGps: string; // Serial / ID Dispositivo GPS
  estadoSenalGps: GpsSignalStatus; // Estado Señal / Transmisión GPS
  fechaCalibracionGps: string; // Fecha Calibración GPS
  proximaCalibracionGps: string; // Próxima Calibración GPS
  proximoMantenimiento: string; // Próximo Mantenimiento (Fecha / Horómetro)
  costoCop: number; // Costo (COP)
  numeroFactura: string; // N° Factura / Soporte
  responsableVerificacion: string; // Responsable Verificación
  estado: MaintenanceStatus; // Estado (Completado / Pendiente / En proceso)
  observaciones: string; // Observaciones
}

export type TrainingCategory =
  | 'PESV / Seguridad Vial'
  | 'SST / HSE'
  | 'Técnica / Maquinaria'
  | 'Inducción'
  | 'Reinducción'
  | 'Emergencias';
export type TrainingModality = 'Presencial' | 'Virtual' | 'Teórico-Práctica';
export type TrainingAttendance = 'Asistió' | 'Faltó' | 'Programado';
export type TrainingApproval = 'Aprobado' | 'No Aprobado' | 'En Curso' | 'Pendiente';
export type TrainingStatus = 'Vigente' | 'Por Vencer' | 'Vencido' | 'Programado';

// Hoja 3: Control de Capacitaciones
export interface TrainingRecord {
  id: string;
  idCapacitacion: string;
  fechaEjecucion: string;
  temaCurso: string;
  categoria: TrainingCategory;
  modalidad: TrainingModality;
  instructorEntidad: string;
  duracionHoras: number;
  nombreParticipante: string;
  documento: string;
  cargoRol: string;
  frenteUbicacion: string;
  asistencia: TrainingAttendance;
  calificacion: number;
  aprobacion: TrainingApproval;
  numeroCertificado: string;
  fechaVencimiento: string;
  evidenciaEnlace: string;
  estado: TrainingStatus;
  observaciones: string;
}

export type CandidateStage =
  | 'Postulado'
  | 'Preseleccionado'
  | 'Entrevista'
  | 'Prueba Técnica'
  | 'Exámenes Médicos'
  | 'Contratado'
  | 'No Seleccionado'
  | 'Banco de Hojas de Vida';
export type CandidateServiceArea =
  | 'Maquinaria'
  | 'Transporte / Carga'
  | '4x4 / Microbús'
  | 'Obras Civiles'
  | 'Agro'
  | 'Metalmecánica'
  | 'SST'
  | 'Administrativo';
export type VerificationStatus = 'Pendiente' | 'Aprobado' | 'Con Novedad';
export type MedicalConcept =
  | 'Pendiente'
  | 'Apto'
  | 'Apto con Restricciones'
  | 'No Apto';
export type ContractType =
  | 'Obra o Labor'
  | 'Término Fijo'
  | 'Indefinido'
  | 'Prestación de Servicios'
  | 'Por Definir';

// Hoja 4: Candidatos y Contrataciones
export interface CandidateRecord {
  id: string;
  idCandidato: string;
  fechaPostulacion: string;
  nombreCompleto: string;
  documento: string;
  telefono: string;
  correo: string;
  ciudad: string;
  cargoAplica: string;
  areaServicio: CandidateServiceArea;
  licenciaCertificaciones: string;
  experienciaAnios: number;
  aspiracionSalarialCop: number;
  fuentePostulacion: string;
  etapaProceso: CandidateStage;
  verificacionAntecedentes: VerificationStatus;
  conceptoMedico: MedicalConcept;
  tipoContrato: ContractType;
  fechaIngreso: string;
  salarioAcordadoCop: number;
  responsableSeleccion: string;
  enlaceHojaVida: string;
  observaciones: string;
}

export type CheckValue = 'Cumple' | 'No Cumple' | 'N/A';
export type BinaryCheck = 'Cumple' | 'No Cumple';
export type LeakCheck = 'Sin Fugas' | 'Con Fuga';
export type ShiftType = 'Diurno' | 'Nocturno' | 'Mixto';
export type CriticalFindingType = 'Ninguno' | 'Sí - Crítico' | 'Sí - Menor';
export type FinalEquipmentState =
  | 'Apto para Operar'
  | 'Apto con Observaciones'
  | 'No Apto - Bloqueado';

// Hoja 5: Inspecciones Preoperacionales (33 columnas exactas)
export interface PreoperationalRecord {
  id: string;
  marcaTemporal: string; // Marca temporal
  correoOperador: string; // Correo del operador
  fechaInspeccion: string; // Fecha de inspección
  horaInspeccion: string; // Hora de inspección
  turno: ShiftType; // Turno
  frenteObra: string; // Frente de obra / Ubicación
  idEquipoCodigo: string; // ID Equipo / Código
  tipoMaquinaria: string; // Tipo de Maquinaria / Vehículo
  placaRunt: string; // Placa / Registro RUNT
  horometroActual: string; // Horómetro / Kilometraje actual
  nombreOperador: string; // Nombre completo del operador
  cedulaDocumento: string; // Cédula / Documento
  licenciaVigente: CheckValue; // Licencia de conducción vigente (B2 u otra)
  aptoFisicamente: BinaryCheck; // Apto físicamente y cero alcohol/SPA
  eppCompleto: BinaryCheck; // EPP completo y en buen estado
  tarjetaSoatVigente: BinaryCheck; // Tarjeta de Registro / SOAT vigente
  gpsActivo: CheckValue; // GPS homologado activo (si aplica)
  extintorBotiquinKit: BinaryCheck; // Extintor, botiquín y kit de derrames
  estructuraCabinaCinturon: BinaryCheck; // Estado de estructura, cabina y cinturón
  nivelesFluidos: BinaryCheck; // Niveles de fluidos (aceite, refrigerante, hidráulico)
  fugasVisibles: LeakCheck; // Fugas visibles (aceite, combustible, hidráulico)
  sistemaHidraulico: CheckValue; // Sistema hidráulico, mangueras y cilindros
  llantasOrugas: BinaryCheck; // Llantas / Orugas / Tren de rodaje
  frenosServicioParqueo: BinaryCheck; // Frenos de servicio y parqueo
  lucesAlarmaBocina: BinaryCheck; // Luces, direccionales, alarma de reversa y bocina
  mandosPalancasTableros: BinaryCheck; // Mandos, palancas, indicadores y tableros
  hallazgosCriticos: CriticalFindingType; // Hallazgos críticos / Condición insegura
  descripcionAnomalias: string; // Descripción de anomalías u observaciones
  enlaceEvidencia: string; // Enlace a evidencia fotográfica
  estadoFinalEquipo: FinalEquipmentState; // Estado final del equipo
  requiereOrdenMantenimiento: 'Sí' | 'No'; // Requiere orden de mantenimiento
  firmaOperador: string; // Firma / Declaración del operador
  voBoSupervisor: string; // Vo.Bo. Supervisor / SST
}

export interface OperationsDataset {
  version: number;
  updatedAt: string;
  equipment: EquipmentRecord[];
  maintenance: MaintenanceRecord[];
  trainings: TrainingRecord[];
  candidates: CandidateRecord[];
  preoperationals: PreoperationalRecord[];
}

export type AlertSeverity = 'vencido' | 'proximo' | 'critico';

export interface OperationalAlert {
  id: string;
  sheet: AppSection;
  severity: AlertSeverity;
  category: string;
  entityRef: string;
  title: string;
  detail: string;
  date?: string;
  daysRemaining?: number;
}
