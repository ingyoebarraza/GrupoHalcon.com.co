-- Base de datos del panel de Grupo Halcón (MariaDB 10.4 o superior, MySQL 8).
-- En phpMyAdmin: elija su base a la izquierda, abra Importar y suba este archivo.
-- Se puede importar otra vez sin perder datos: solo crea lo que falte.
SET NAMES utf8mb4;

CREATE TABLE IF NOT EXISTS `usuarios` (
  `id` INT UNSIGNED NOT NULL AUTO_INCREMENT PRIMARY KEY,
  `correo` VARCHAR(190) NOT NULL UNIQUE,
  `nombre` VARCHAR(190) NOT NULL DEFAULT '',
  `rol` VARCHAR(20) NOT NULL,
  `hash` VARCHAR(255) NOT NULL,
  `sello` CHAR(32) NOT NULL,
  `activo` TINYINT(1) NOT NULL DEFAULT 1,
  `creado` DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS `ajustes` (
  `clave` VARCHAR(50) NOT NULL PRIMARY KEY,
  `valor` BIGINT NOT NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

INSERT IGNORE INTO `ajustes` VALUES ('revision', 0);

CREATE TABLE IF NOT EXISTS `bitacora` (
  `id` BIGINT UNSIGNED NOT NULL AUTO_INCREMENT PRIMARY KEY,
  `fecha` DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  `usuario` VARCHAR(190) NOT NULL,
  `accion` VARCHAR(20) NOT NULL,
  `tabla` VARCHAR(50) NOT NULL,
  `registro` VARCHAR(64) NOT NULL,
  `anterior` MEDIUMTEXT NULL,
  KEY `por_registro` (`tabla`, `registro`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS `archivos` (
  `id` INT UNSIGNED NOT NULL AUTO_INCREMENT PRIMARY KEY,
  `modulo` VARCHAR(50) NOT NULL,
  `registro` INT UNSIGNED NOT NULL,
  `nombre` VARCHAR(200) NOT NULL,
  `guardado` CHAR(32) NOT NULL,
  `tamano` INT UNSIGNED NOT NULL,
  `subido_por` VARCHAR(190) NOT NULL,
  `subido` DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  KEY `por_registro` (`modulo`, `registro`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS `flota` (
  `fila` BIGINT UNSIGNED NOT NULL AUTO_INCREMENT PRIMARY KEY,
  `id` VARCHAR(64) CHARACTER SET ascii COLLATE ascii_bin NOT NULL UNIQUE,
  `id_equipo` VARCHAR(255) NOT NULL DEFAULT '',
  `tipo_maquinaria` VARCHAR(255) NOT NULL DEFAULT '',
  `marca` VARCHAR(255) NOT NULL DEFAULT '',
  `linea_modelo` VARCHAR(255) NOT NULL DEFAULT '',
  `placa_runt` VARCHAR(255) NOT NULL DEFAULT '',
  `numero_motor` VARCHAR(255) NOT NULL DEFAULT '',
  `numero_chasis` VARCHAR(255) NOT NULL DEFAULT '',
  `propiedad` VARCHAR(255) NOT NULL DEFAULT '',
  `estado_operativo` VARCHAR(255) NOT NULL DEFAULT '',
  `frente_ubicacion` VARCHAR(255) NOT NULL DEFAULT '',
  `operador_asignado` VARCHAR(255) NOT NULL DEFAULT '',
  `licencia_requerida` VARCHAR(255) NOT NULL DEFAULT '',
  `vigencia_soat` VARCHAR(255) NOT NULL DEFAULT '',
  `vigencia_tecnomecanica` VARCHAR(255) NOT NULL DEFAULT '',
  `poliza_todo_riesgo` VARCHAR(255) NOT NULL DEFAULT '',
  `ultima_inspeccion` VARCHAR(255) NOT NULL DEFAULT '',
  `cumplimiento_pesv` VARCHAR(255) NOT NULL DEFAULT '',
  `observaciones` TEXT NOT NULL,
  `anio` DECIMAL(15,2) NOT NULL DEFAULT 0,
  `creado_por` VARCHAR(190) NOT NULL DEFAULT ''
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS `mantenimientos` (
  `fila` BIGINT UNSIGNED NOT NULL AUTO_INCREMENT PRIMARY KEY,
  `id` VARCHAR(64) CHARACTER SET ascii COLLATE ascii_bin NOT NULL UNIQUE,
  `id_registro` VARCHAR(255) NOT NULL DEFAULT '',
  `id_equipo_placa` VARCHAR(255) NOT NULL DEFAULT '',
  `fecha_intervencion` VARCHAR(255) NOT NULL DEFAULT '',
  `tipo_actividad` VARCHAR(255) NOT NULL DEFAULT '',
  `horometro_km` VARCHAR(255) NOT NULL DEFAULT '',
  `proveedor_tecnico` VARCHAR(255) NOT NULL DEFAULT '',
  `serial_gps` VARCHAR(255) NOT NULL DEFAULT '',
  `estado_senal_gps` VARCHAR(255) NOT NULL DEFAULT '',
  `fecha_calibracion_gps` VARCHAR(255) NOT NULL DEFAULT '',
  `proxima_calibracion_gps` VARCHAR(255) NOT NULL DEFAULT '',
  `proximo_mantenimiento` VARCHAR(255) NOT NULL DEFAULT '',
  `numero_factura` VARCHAR(255) NOT NULL DEFAULT '',
  `responsable_verificacion` VARCHAR(255) NOT NULL DEFAULT '',
  `estado` VARCHAR(255) NOT NULL DEFAULT '',
  `descripcion_trabajo` TEXT NOT NULL,
  `observaciones` TEXT NOT NULL,
  `costo_cop` DECIMAL(15,2) NOT NULL DEFAULT 0,
  `creado_por` VARCHAR(190) NOT NULL DEFAULT ''
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS `capacitaciones` (
  `fila` BIGINT UNSIGNED NOT NULL AUTO_INCREMENT PRIMARY KEY,
  `id` VARCHAR(64) CHARACTER SET ascii COLLATE ascii_bin NOT NULL UNIQUE,
  `id_capacitacion` VARCHAR(255) NOT NULL DEFAULT '',
  `fecha_ejecucion` VARCHAR(255) NOT NULL DEFAULT '',
  `tema_curso` VARCHAR(255) NOT NULL DEFAULT '',
  `categoria` VARCHAR(255) NOT NULL DEFAULT '',
  `modalidad` VARCHAR(255) NOT NULL DEFAULT '',
  `instructor_entidad` VARCHAR(255) NOT NULL DEFAULT '',
  `nombre_participante` VARCHAR(255) NOT NULL DEFAULT '',
  `documento` VARCHAR(255) NOT NULL DEFAULT '',
  `cargo_rol` VARCHAR(255) NOT NULL DEFAULT '',
  `frente_ubicacion` VARCHAR(255) NOT NULL DEFAULT '',
  `asistencia` VARCHAR(255) NOT NULL DEFAULT '',
  `aprobacion` VARCHAR(255) NOT NULL DEFAULT '',
  `numero_certificado` VARCHAR(255) NOT NULL DEFAULT '',
  `fecha_vencimiento` VARCHAR(255) NOT NULL DEFAULT '',
  `estado` VARCHAR(255) NOT NULL DEFAULT '',
  `evidencia_enlace` TEXT NOT NULL,
  `observaciones` TEXT NOT NULL,
  `duracion_horas` DECIMAL(15,2) NOT NULL DEFAULT 0,
  `calificacion` DECIMAL(15,2) NOT NULL DEFAULT 0,
  `creado_por` VARCHAR(190) NOT NULL DEFAULT ''
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS `candidatos` (
  `fila` BIGINT UNSIGNED NOT NULL AUTO_INCREMENT PRIMARY KEY,
  `id` VARCHAR(64) CHARACTER SET ascii COLLATE ascii_bin NOT NULL UNIQUE,
  `id_candidato` VARCHAR(255) NOT NULL DEFAULT '',
  `fecha_postulacion` VARCHAR(255) NOT NULL DEFAULT '',
  `nombre_completo` VARCHAR(255) NOT NULL DEFAULT '',
  `documento` VARCHAR(255) NOT NULL DEFAULT '',
  `telefono` VARCHAR(255) NOT NULL DEFAULT '',
  `correo` VARCHAR(255) NOT NULL DEFAULT '',
  `ciudad` VARCHAR(255) NOT NULL DEFAULT '',
  `cargo_aplica` VARCHAR(255) NOT NULL DEFAULT '',
  `area_servicio` VARCHAR(255) NOT NULL DEFAULT '',
  `licencia_certificaciones` VARCHAR(255) NOT NULL DEFAULT '',
  `fuente_postulacion` VARCHAR(255) NOT NULL DEFAULT '',
  `etapa_proceso` VARCHAR(255) NOT NULL DEFAULT '',
  `verificacion_antecedentes` VARCHAR(255) NOT NULL DEFAULT '',
  `concepto_medico` VARCHAR(255) NOT NULL DEFAULT '',
  `tipo_contrato` VARCHAR(255) NOT NULL DEFAULT '',
  `fecha_ingreso` VARCHAR(255) NOT NULL DEFAULT '',
  `responsable_seleccion` VARCHAR(255) NOT NULL DEFAULT '',
  `enlace_hoja_vida` TEXT NOT NULL,
  `observaciones` TEXT NOT NULL,
  `experiencia_anios` DECIMAL(15,2) NOT NULL DEFAULT 0,
  `aspiracion_salarial_cop` DECIMAL(15,2) NOT NULL DEFAULT 0,
  `salario_acordado_cop` DECIMAL(15,2) NOT NULL DEFAULT 0,
  `creado_por` VARCHAR(190) NOT NULL DEFAULT ''
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS `preoperacionales` (
  `fila` BIGINT UNSIGNED NOT NULL AUTO_INCREMENT PRIMARY KEY,
  `id` VARCHAR(64) CHARACTER SET ascii COLLATE ascii_bin NOT NULL UNIQUE,
  `marca_temporal` VARCHAR(255) NOT NULL DEFAULT '',
  `correo_operador` VARCHAR(255) NOT NULL DEFAULT '',
  `fecha_inspeccion` VARCHAR(255) NOT NULL DEFAULT '',
  `hora_inspeccion` VARCHAR(255) NOT NULL DEFAULT '',
  `turno` VARCHAR(255) NOT NULL DEFAULT '',
  `frente_obra` VARCHAR(255) NOT NULL DEFAULT '',
  `id_equipo_codigo` VARCHAR(255) NOT NULL DEFAULT '',
  `tipo_maquinaria` VARCHAR(255) NOT NULL DEFAULT '',
  `placa_runt` VARCHAR(255) NOT NULL DEFAULT '',
  `horometro_actual` VARCHAR(255) NOT NULL DEFAULT '',
  `nombre_operador` VARCHAR(255) NOT NULL DEFAULT '',
  `cedula_documento` VARCHAR(255) NOT NULL DEFAULT '',
  `licencia_vigente` VARCHAR(255) NOT NULL DEFAULT '',
  `apto_fisicamente` VARCHAR(255) NOT NULL DEFAULT '',
  `epp_completo` VARCHAR(255) NOT NULL DEFAULT '',
  `tarjeta_soat_vigente` VARCHAR(255) NOT NULL DEFAULT '',
  `gps_activo` VARCHAR(255) NOT NULL DEFAULT '',
  `extintor_botiquin_kit` VARCHAR(255) NOT NULL DEFAULT '',
  `estructura_cabina_cinturon` VARCHAR(255) NOT NULL DEFAULT '',
  `niveles_fluidos` VARCHAR(255) NOT NULL DEFAULT '',
  `fugas_visibles` VARCHAR(255) NOT NULL DEFAULT '',
  `sistema_hidraulico` VARCHAR(255) NOT NULL DEFAULT '',
  `llantas_orugas` VARCHAR(255) NOT NULL DEFAULT '',
  `frenos_servicio_parqueo` VARCHAR(255) NOT NULL DEFAULT '',
  `luces_alarma_bocina` VARCHAR(255) NOT NULL DEFAULT '',
  `mandos_palancas_tableros` VARCHAR(255) NOT NULL DEFAULT '',
  `hallazgos_criticos` VARCHAR(255) NOT NULL DEFAULT '',
  `estado_final_equipo` VARCHAR(255) NOT NULL DEFAULT '',
  `requiere_orden_mantenimiento` VARCHAR(255) NOT NULL DEFAULT '',
  `firma_operador` VARCHAR(255) NOT NULL DEFAULT '',
  `vo_bo_supervisor` VARCHAR(255) NOT NULL DEFAULT '',
  `descripcion_anomalias` TEXT NOT NULL,
  `enlace_evidencia` TEXT NOT NULL,
  `creado_por` VARCHAR(190) NOT NULL DEFAULT ''
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS `fichas_tecnicas` (
  `id` INT UNSIGNED NOT NULL AUTO_INCREMENT PRIMARY KEY,
  `nombre` VARCHAR(255) NOT NULL DEFAULT '',
  `equipo` VARCHAR(255) NOT NULL DEFAULT '',
  `tipo` VARCHAR(60) NOT NULL DEFAULT '',
  `version_documento` VARCHAR(255) NOT NULL DEFAULT '',
  `fecha` DATE NULL,
  `observaciones` TEXT NULL,
  `version` INT UNSIGNED NOT NULL DEFAULT 1,
  `creado_por` VARCHAR(190) NOT NULL DEFAULT '',
  `actualizado` TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS `vencimientos` (
  `id` INT UNSIGNED NOT NULL AUTO_INCREMENT PRIMARY KEY,
  `tipo` VARCHAR(60) NOT NULL DEFAULT '',
  `referencia` VARCHAR(255) NOT NULL DEFAULT '',
  `equipo` VARCHAR(255) NOT NULL DEFAULT '',
  `fecha_expedicion` DATE NULL,
  `fecha_vencimiento` DATE NOT NULL,
  `estado` VARCHAR(60) NOT NULL DEFAULT '',
  `observaciones` TEXT NULL,
  `version` INT UNSIGNED NOT NULL DEFAULT 1,
  `creado_por` VARCHAR(190) NOT NULL DEFAULT '',
  `actualizado` TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS `empleados` (
  `id` INT UNSIGNED NOT NULL AUTO_INCREMENT PRIMARY KEY,
  `nombre` VARCHAR(255) NOT NULL DEFAULT '',
  `tipo_documento` VARCHAR(60) NOT NULL DEFAULT '',
  `documento` VARCHAR(255) NOT NULL DEFAULT '',
  `cargo` VARCHAR(255) NOT NULL DEFAULT '',
  `area` VARCHAR(60) NOT NULL DEFAULT '',
  `frente` VARCHAR(255) NOT NULL DEFAULT '',
  `estado` VARCHAR(60) NOT NULL DEFAULT '',
  `telefono` VARCHAR(255) NOT NULL DEFAULT '',
  `correo` VARCHAR(255) NOT NULL DEFAULT '',
  `direccion` VARCHAR(255) NOT NULL DEFAULT '',
  `ciudad` VARCHAR(255) NOT NULL DEFAULT '',
  `fecha_nacimiento` DATE NULL,
  `licencia_numero` VARCHAR(255) NOT NULL DEFAULT '',
  `licencia_categoria` VARCHAR(255) NOT NULL DEFAULT '',
  `licencia_vencimiento` DATE NULL,
  `examen_vencimiento` DATE NULL,
  `alturas_vencimiento` DATE NULL,
  `tipo_contrato` VARCHAR(60) NOT NULL DEFAULT '',
  `fecha_ingreso` DATE NULL,
  `contrato_vencimiento` DATE NULL,
  `fecha_retiro` DATE NULL,
  `salario` DECIMAL(15,2) NULL,
  `eps` VARCHAR(255) NOT NULL DEFAULT '',
  `fondo_pension` VARCHAR(255) NOT NULL DEFAULT '',
  `arl` VARCHAR(255) NOT NULL DEFAULT '',
  `caja_compensacion` VARCHAR(255) NOT NULL DEFAULT '',
  `grupo_sanguineo` VARCHAR(60) NOT NULL DEFAULT '',
  `emergencia_nombre` VARCHAR(255) NOT NULL DEFAULT '',
  `emergencia_telefono` VARCHAR(255) NOT NULL DEFAULT '',
  `observaciones` TEXT NULL,
  UNIQUE KEY `documento_unico` (`documento`),
  `version` INT UNSIGNED NOT NULL DEFAULT 1,
  `creado_por` VARCHAR(190) NOT NULL DEFAULT '',
  `actualizado` TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS `control_empleados` (
  `id` INT UNSIGNED NOT NULL AUTO_INCREMENT PRIMARY KEY,
  `empleado` INT UNSIGNED NOT NULL,
  `tipo` VARCHAR(60) NOT NULL DEFAULT '',
  `fecha_inicio` DATE NOT NULL,
  `fecha_fin` DATE NULL,
  `hora_entrada` CHAR(5) NOT NULL DEFAULT '',
  `hora_salida` CHAR(5) NOT NULL DEFAULT '',
  `horas` DECIMAL(12,2) NULL,
  `frente` VARCHAR(255) NOT NULL DEFAULT '',
  `estado` VARCHAR(60) NOT NULL DEFAULT '',
  `observaciones` TEXT NULL,
  CONSTRAINT `control_empleados_empleado` FOREIGN KEY (`empleado`) REFERENCES `empleados` (`id`),
  `version` INT UNSIGNED NOT NULL DEFAULT 1,
  `creado_por` VARCHAR(190) NOT NULL DEFAULT '',
  `actualizado` TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS `nomina` (
  `id` INT UNSIGNED NOT NULL AUTO_INCREMENT PRIMARY KEY,
  `empleado` INT UNSIGNED NOT NULL,
  `periodo` CHAR(7) NOT NULL DEFAULT '',
  `corte` VARCHAR(60) NOT NULL DEFAULT '',
  `dias` DECIMAL(12,2) NULL,
  `sueldo` DECIMAL(15,2) NOT NULL,
  `auxilio_transporte` DECIMAL(15,2) NULL,
  `horas_extra` DECIMAL(15,2) NULL,
  `otros_devengos` DECIMAL(15,2) NULL,
  `salud` DECIMAL(15,2) NULL,
  `pension` DECIMAL(15,2) NULL,
  `otras_deducciones` DECIMAL(15,2) NULL,
  `neto` DECIMAL(15,2) NULL,
  `estado` VARCHAR(60) NOT NULL DEFAULT '',
  `fecha_pago` DATE NULL,
  `observaciones` TEXT NULL,
  CONSTRAINT `nomina_empleado` FOREIGN KEY (`empleado`) REFERENCES `empleados` (`id`),
  `version` INT UNSIGNED NOT NULL DEFAULT 1,
  `creado_por` VARCHAR(190) NOT NULL DEFAULT '',
  `actualizado` TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS `ventas` (
  `id` INT UNSIGNED NOT NULL AUTO_INCREMENT PRIMARY KEY,
  `numero` VARCHAR(255) NOT NULL DEFAULT '',
  `fecha` DATE NOT NULL,
  `cliente` VARCHAR(255) NOT NULL DEFAULT '',
  `nit` VARCHAR(255) NOT NULL DEFAULT '',
  `concepto` VARCHAR(255) NOT NULL DEFAULT '',
  `subtotal` DECIMAL(15,2) NOT NULL,
  `iva` DECIMAL(15,2) NULL,
  `total` DECIMAL(15,2) NULL,
  `fecha_vencimiento` DATE NULL,
  `estado` VARCHAR(60) NOT NULL DEFAULT '',
  `observaciones` TEXT NULL,
  `version` INT UNSIGNED NOT NULL DEFAULT 1,
  `creado_por` VARCHAR(190) NOT NULL DEFAULT '',
  `actualizado` TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS `compras` (
  `id` INT UNSIGNED NOT NULL AUTO_INCREMENT PRIMARY KEY,
  `numero` VARCHAR(255) NOT NULL DEFAULT '',
  `fecha` DATE NOT NULL,
  `proveedor` VARCHAR(255) NOT NULL DEFAULT '',
  `nit` VARCHAR(255) NOT NULL DEFAULT '',
  `categoria` VARCHAR(60) NOT NULL DEFAULT '',
  `equipo` VARCHAR(255) NOT NULL DEFAULT '',
  `concepto` VARCHAR(255) NOT NULL DEFAULT '',
  `subtotal` DECIMAL(15,2) NOT NULL,
  `iva` DECIMAL(15,2) NULL,
  `total` DECIMAL(15,2) NULL,
  `fecha_vencimiento` DATE NULL,
  `estado` VARCHAR(60) NOT NULL DEFAULT '',
  `observaciones` TEXT NULL,
  `version` INT UNSIGNED NOT NULL DEFAULT 1,
  `creado_por` VARCHAR(190) NOT NULL DEFAULT '',
  `actualizado` TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS `productos` (
  `id` INT UNSIGNED NOT NULL AUTO_INCREMENT PRIMARY KEY,
  `codigo` VARCHAR(255) NOT NULL DEFAULT '',
  `nombre` VARCHAR(255) NOT NULL DEFAULT '',
  `tipo` VARCHAR(60) NOT NULL DEFAULT '',
  `unidad` VARCHAR(255) NOT NULL DEFAULT '',
  `precio` DECIMAL(15,2) NULL,
  `iva_porcentaje` DECIMAL(12,2) NULL,
  `existencia` DECIMAL(12,2) NULL,
  `existencia_minima` DECIMAL(12,2) NULL,
  `estado` VARCHAR(60) NOT NULL DEFAULT '',
  `observaciones` TEXT NULL,
  UNIQUE KEY `codigo_unico` (`codigo`),
  `version` INT UNSIGNED NOT NULL DEFAULT 1,
  `creado_por` VARCHAR(190) NOT NULL DEFAULT '',
  `actualizado` TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS `contabilidad` (
  `id` INT UNSIGNED NOT NULL AUTO_INCREMENT PRIMARY KEY,
  `fecha` DATE NOT NULL,
  `tipo` VARCHAR(60) NOT NULL DEFAULT '',
  `cuenta` VARCHAR(255) NOT NULL DEFAULT '',
  `concepto` VARCHAR(255) NOT NULL DEFAULT '',
  `tercero` VARCHAR(255) NOT NULL DEFAULT '',
  `valor` DECIMAL(15,2) NOT NULL,
  `medio_pago` VARCHAR(60) NOT NULL DEFAULT '',
  `observaciones` TEXT NULL,
  `version` INT UNSIGNED NOT NULL DEFAULT 1,
  `creado_por` VARCHAR(190) NOT NULL DEFAULT '',
  `actualizado` TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS `alianzas` (
  `id` INT UNSIGNED NOT NULL AUTO_INCREMENT PRIMARY KEY,
  `nombre` VARCHAR(255) NOT NULL DEFAULT '',
  `nit` VARCHAR(255) NOT NULL DEFAULT '',
  `tipo` VARCHAR(60) NOT NULL DEFAULT '',
  `contacto` VARCHAR(255) NOT NULL DEFAULT '',
  `telefono` VARCHAR(255) NOT NULL DEFAULT '',
  `correo` VARCHAR(255) NOT NULL DEFAULT '',
  `convenio` VARCHAR(255) NOT NULL DEFAULT '',
  `fecha_inicio` DATE NULL,
  `fecha_vencimiento` DATE NULL,
  `estado` VARCHAR(60) NOT NULL DEFAULT '',
  `observaciones` TEXT NULL,
  `version` INT UNSIGNED NOT NULL DEFAULT 1,
  `creado_por` VARCHAR(190) NOT NULL DEFAULT '',
  `actualizado` TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

