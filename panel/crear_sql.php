<?php
// Genera base-de-datos.sql a partir de hojas.php y modulos.php.
// Uso: php panel/crear_sql.php > panel/base-de-datos.sql
declare(strict_types=1);
require __DIR__ . '/servidor/halcon_privado/base.php';

const FIN = ") ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;\n\n";

echo <<<SQL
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

SQL;
echo FIN;
echo <<<SQL
CREATE TABLE IF NOT EXISTS `ajustes` (
  `clave` VARCHAR(50) NOT NULL PRIMARY KEY,
  `valor` BIGINT NOT NULL

SQL;
echo FIN, "INSERT IGNORE INTO `ajustes` VALUES ('revision', 0);\n\n";
echo <<<SQL
CREATE TABLE IF NOT EXISTS `bitacora` (
  `id` BIGINT UNSIGNED NOT NULL AUTO_INCREMENT PRIMARY KEY,
  `fecha` DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  `usuario` VARCHAR(190) NOT NULL,
  `accion` VARCHAR(20) NOT NULL,
  `tabla` VARCHAR(50) NOT NULL,
  `registro` VARCHAR(64) NOT NULL,
  `anterior` MEDIUMTEXT NULL,
  KEY `por_registro` (`tabla`, `registro`)

SQL;
echo FIN;
echo <<<SQL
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

SQL;
echo FIN;

foreach (hojas() as $hoja) {
    echo "CREATE TABLE IF NOT EXISTS `{$hoja['tabla']}` (\n",
        "  `fila` BIGINT UNSIGNED NOT NULL AUTO_INCREMENT PRIMARY KEY,\n",
        "  `id` VARCHAR(64) CHARACTER SET ascii COLLATE ascii_bin NOT NULL UNIQUE,\n";
    foreach ($hoja['textos'] as $c) {
        echo '  `', columna($c), "` VARCHAR(255) NOT NULL DEFAULT '',\n";
    }
    foreach ($hoja['largos'] as $c) {
        echo '  `', columna($c), "` TEXT NOT NULL,\n";
    }
    foreach ($hoja['numeros'] as $c) {
        echo '  `', columna($c), "` DECIMAL(15,2) NOT NULL DEFAULT 0,\n";
    }
    echo "  `creado_por` VARCHAR(190) NOT NULL DEFAULT ''\n", FIN;
}

$tipos = ['texto' => 'VARCHAR(255)', 'equipo' => 'VARCHAR(255)', 'lista' => 'VARCHAR(60)', 'largo' => 'TEXT', 'numero' => 'DECIMAL(12,2)',
    'dinero' => 'DECIMAL(15,2)', 'fecha' => 'DATE', 'hora' => 'CHAR(5)', 'periodo' => 'CHAR(7)', 'empleado' => 'INT UNSIGNED'];
foreach (modulos() as $tabla => $modulo) {
    echo "CREATE TABLE IF NOT EXISTS `$tabla` (\n  `id` INT UNSIGNED NOT NULL AUTO_INCREMENT PRIMARY KEY,\n";
    $llaves = '';
    foreach ($modulo['campos'] as $clave => $campo) {
        $vacio = in_array($campo['tipo'], ['texto', 'equipo', 'lista', 'hora', 'periodo'], true) ? "NOT NULL DEFAULT ''"
            : (!empty($campo['obligatorio']) ? 'NOT NULL' : 'NULL');
        echo "  `$clave` {$tipos[$campo['tipo']]} $vacio,\n";
        if (!empty($campo['unico'])) {
            $llaves .= "  UNIQUE KEY `{$clave}_unico` (`$clave`),\n";
        }
        if ($campo['tipo'] === 'empleado') {
            $llaves .= "  CONSTRAINT `{$tabla}_empleado` FOREIGN KEY (`$clave`) REFERENCES `empleados` (`id`),\n";
        }
    }
    echo $llaves, "  `version` INT UNSIGNED NOT NULL DEFAULT 1,\n  `creado_por` VARCHAR(190) NOT NULL DEFAULT '',\n",
        "  `actualizado` TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP\n", FIN;
}
