<?php
// Configuración, base de datos y permisos. Lo usan panel.php y avisos.php.
declare(strict_types=1);

date_default_timezone_set('America/Bogota');

const PRIVADO = __DIR__;
const DIR_ARCHIVOS = PRIVADO . '/archivos';
const ROLES = [
    'administrador' => 'Administrador',
    'operaciones' => 'Operaciones',
    'talento' => 'Talento humano',
    'contable' => 'Contable',
    'operador' => 'Operador',
];

/** Error que se le puede mostrar a la persona tal como está escrito. */
class ErrorVisible extends Exception
{
    public function __construct(string $mensaje, int $codigo = 422)
    {
        parent::__construct($mensaje, $codigo);
    }
}

function config(string $clave)
{
    static $config = null;
    if ($config === null) {
        if (!is_file(PRIVADO . '/config.php')) {
            throw new ErrorVisible('Falta el archivo config.php en halcon_privado. Copie config.ejemplo.php con ese nombre y complete los datos.', 503);
        }
        $config = require PRIVADO . '/config.php';
        if (!is_array($config)) {
            throw new ErrorVisible('El archivo config.php no es válido. Vuelva a copiar config.ejemplo.php.', 503);
        }
        $config += ['bd_servidor' => 'localhost', 'bd_nombre' => '', 'bd_usuario' => '', 'bd_clave' => '', 'dias_aviso' => 30, 'avisos_para' => [], 'avisos_de' => ''];
    }
    return $config[$clave];
}

function bd(): PDO
{
    static $pdo = null;
    if ($pdo === null) {
        if (!extension_loaded('pdo_mysql')) {
            throw new ErrorVisible('Active la extensión pdo_mysql en cPanel, en Select PHP Version.', 503);
        }
        try {
            $pdo = new PDO(
                'mysql:host=' . config('bd_servidor') . ';dbname=' . config('bd_nombre') . ';charset=utf8mb4',
                config('bd_usuario'),
                config('bd_clave'),
                [PDO::ATTR_ERRMODE => PDO::ERRMODE_EXCEPTION, PDO::ATTR_DEFAULT_FETCH_MODE => PDO::FETCH_ASSOC, PDO::ATTR_EMULATE_PREPARES => false]
            );
            $pdo->exec("SET SESSION sql_mode = 'STRICT_ALL_TABLES,NO_ENGINE_SUBSTITUTION', time_zone = '-05:00'");
        } catch (PDOException $e) {
            error_log('Panel Halcón: ' . $e->getMessage());
            throw new ErrorVisible('No se pudo conectar a la base de datos. Revise en config.php el nombre, el usuario y la clave, y que el usuario tenga todos los privilegios sobre la base.', 503);
        }
    }
    return $pdo;
}

function consultar(string $sql, array $valores = []): PDOStatement
{
    $consulta = bd()->prepare($sql);
    $consulta->execute($valores);
    return $consulta;
}

/** Hace todo lo de $accion o nada. */
function en_transaccion(callable $accion)
{
    bd()->beginTransaction();
    try {
        $resultado = $accion();
        bd()->commit();
        return $resultado;
    } catch (Throwable $e) {
        if (bd()->inTransaction()) {
            bd()->rollBack();
        }
        throw $e;
    }
}

function insertar(string $tabla, array $valores): int
{
    consultar(
        "INSERT INTO `$tabla` (`" . implode('`,`', array_keys($valores)) . '`) VALUES (' . implode(',', array_fill(0, count($valores), '?')) . ')',
        array_values($valores)
    );
    return (int) bd()->lastInsertId();
}

function actualizar(string $tabla, array $valores, string $columna, $id): void
{
    consultar(
        "UPDATE `$tabla` SET `" . implode('`=?,`', array_keys($valores)) . "`=? WHERE `$columna`=?",
        array_merge(array_values($valores), [$id])
    );
}

/** Deja constancia de quién hizo qué. $anterior permite recuperar lo borrado o cambiado. */
function anotar(string $correo, string $accion, string $tabla, $registro, ?array $anterior = null): void
{
    insertar('bitacora', [
        'usuario' => $correo, 'accion' => $accion, 'tabla' => $tabla, 'registro' => (string) $registro,
        'anterior' => $anterior === null ? null : json_encode($anterior, JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES),
    ]);
}

function hojas(): array
{
    static $hojas = null;
    return $hojas ?? $hojas = require PRIVADO . '/hojas.php';
}

/** Módulos con los campos ya como arreglos con nombre: clave => [etiqueta, tipo, ...]. */
function modulos(): array
{
    static $modulos = null;
    if ($modulos === null) {
        $modulos = require PRIVADO . '/modulos.php';
        foreach ($modulos as &$modulo) {
            $campos = [];
            foreach ($modulo['campos'] as [$clave, $etiqueta, $tipo, $extras]) {
                $campos[$clave] = ['etiqueta' => $etiqueta, 'tipo' => $tipo] + $extras;
            }
            $modulo['campos'] = $campos;
            $modulo += ['calculo' => [], 'omitir_alerta' => []];
        }
        unset($modulo);
    }
    return $modulos;
}

function puede_hoja(string $rol, string $hoja): bool
{
    return $rol === 'administrador' || in_array($rol, hojas()[$hoja]['roles'], true);
}

function puede_escribir(string $rol, string $modulo): bool
{
    return $rol === 'administrador' || in_array($rol, modulos()[$modulo]['escribir'], true);
}

function puede_leer(string $rol, string $modulo): bool
{
    return puede_escribir($rol, $modulo) || in_array($rol, modulos()[$modulo]['leer'], true);
}

function puede_reportes(string $rol): bool
{
    return in_array($rol, ['administrador', 'contable'], true);
}

/** Campos del módulo que este rol puede ver. */
function campos_visibles(string $rol, string $modulo): array
{
    return array_filter(modulos()[$modulo]['campos'], function ($campo) use ($rol) {
        return !in_array($rol, $campo['ocultar_a'] ?? [], true);
    });
}

function columna(string $campo): string
{
    return strtolower(preg_replace('/([A-Z])/', '_$1', $campo));
}
