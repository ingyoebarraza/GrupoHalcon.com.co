<?php
// Las cinco hojas operativas. Cada una es una tabla; los nombres de columna son
// los del panel pasados a minúsculas con guion bajo (idEquipo -> id_equipo).
declare(strict_types=1);

return [
    'equipment' => [
        'seccion' => 'flota', 'tabla' => 'flota',
        'roles' => ['operaciones'],
        'textos' => ['idEquipo', 'tipoMaquinaria', 'marca', 'lineaModelo', 'placaRunt', 'numeroMotor', 'numeroChasis', 'propiedad',
            'estadoOperativo', 'frenteUbicacion', 'operadorAsignado', 'licenciaRequerida', 'vigenciaSoat', 'vigenciaTecnomecanica',
            'polizaTodoRiesgo', 'ultimaInspeccion', 'cumplimientoPesv'],
        'largos' => ['observaciones'], 'numeros' => ['anio'],
    ],
    'maintenance' => [
        'seccion' => 'mantenimiento', 'tabla' => 'mantenimientos',
        'roles' => ['operaciones'],
        'textos' => ['idRegistro', 'idEquipoPlaca', 'fechaIntervencion', 'tipoActividad', 'horometroKm', 'proveedorTecnico', 'serialGps',
            'estadoSenalGps', 'fechaCalibracionGps', 'proximaCalibracionGps', 'proximoMantenimiento', 'numeroFactura',
            'responsableVerificacion', 'estado'],
        'largos' => ['descripcionTrabajo', 'observaciones'], 'numeros' => ['costoCop'],
    ],
    'trainings' => [
        'seccion' => 'capacitaciones', 'tabla' => 'capacitaciones',
        'roles' => ['operaciones', 'talento'],
        'textos' => ['idCapacitacion', 'fechaEjecucion', 'temaCurso', 'categoria', 'modalidad', 'instructorEntidad', 'nombreParticipante',
            'documento', 'cargoRol', 'frenteUbicacion', 'asistencia', 'aprobacion', 'numeroCertificado', 'fechaVencimiento', 'estado'],
        'largos' => ['evidenciaEnlace', 'observaciones'], 'numeros' => ['duracionHoras', 'calificacion'],
    ],
    'candidates' => [
        'seccion' => 'candidatos', 'tabla' => 'candidatos',
        'roles' => ['talento'],
        'textos' => ['idCandidato', 'fechaPostulacion', 'nombreCompleto', 'documento', 'telefono', 'correo', 'ciudad', 'cargoAplica',
            'areaServicio', 'licenciaCertificaciones', 'fuentePostulacion', 'etapaProceso', 'verificacionAntecedentes', 'conceptoMedico',
            'tipoContrato', 'fechaIngreso', 'responsableSeleccion'],
        'largos' => ['enlaceHojaVida', 'observaciones'],
        'numeros' => ['experienciaAnios', 'aspiracionSalarialCop', 'salarioAcordadoCop'],
    ],
    'preoperationals' => [
        'seccion' => 'preoperacionales', 'tabla' => 'preoperacionales',
        'roles' => ['operaciones', 'operador'],
        'textos' => ['marcaTemporal', 'correoOperador', 'fechaInspeccion', 'horaInspeccion', 'turno', 'frenteObra', 'idEquipoCodigo',
            'tipoMaquinaria', 'placaRunt', 'horometroActual', 'nombreOperador', 'cedulaDocumento', 'licenciaVigente', 'aptoFisicamente',
            'eppCompleto', 'tarjetaSoatVigente', 'gpsActivo', 'extintorBotiquinKit', 'estructuraCabinaCinturon', 'nivelesFluidos',
            'fugasVisibles', 'sistemaHidraulico', 'llantasOrugas', 'frenosServicioParqueo', 'lucesAlarmaBocina', 'mandosPalancasTableros',
            'hallazgosCriticos', 'estadoFinalEquipo', 'requiereOrdenMantenimiento', 'firmaOperador', 'voBoSupervisor'],
        'largos' => ['descripcionAnomalias', 'enlaceEvidencia'], 'numeros' => [],
    ],
];
