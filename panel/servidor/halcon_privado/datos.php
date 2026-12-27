<?php
// API del panel: hojas operativas, módulos, archivos, reportes y usuarios.
declare(strict_types=1);

const MAX_BYTES_DATOS = 8 * 1024 * 1024;
const MAX_BYTES_ARCHIVO = 15 * 1024 * 1024;
const MAX_FILAS = 5000;
const TIPOS_ARCHIVO = [
    'pdf' => ['application/pdf'],
    'jpg' => ['image/jpeg'], 'jpeg' => ['image/jpeg'], 'png' => ['image/png'], 'webp' => ['image/webp'],
    'doc' => ['application/msword', 'application/CDFV2', 'application/x-ole-storage'],
    'xls' => ['application/vnd.ms-excel', 'application/CDFV2', 'application/x-ole-storage'],
    'docx' => ['application/vnd.openxmlformats-officedocument.wordprocessingml.document', 'application/zip', 'application/octet-stream'],
    'xlsx' => ['application/vnd.openxmlformats-officedocument.spreadsheetml.sheet', 'application/zip', 'application/octet-stream'],
];

function leer_cuerpo(int $maximo): string
{
    $cuerpo = (string) file_get_contents('php://input', false, null, 0, $maximo + 1);
    if (strlen($cuerpo) > $maximo) {
        throw new ErrorVisible('El archivo o los datos superan el tamaño permitido.', 413);
    }
    return $cuerpo;
}

function leer_envio(): array
{
    $envio = json_decode(leer_cuerpo(MAX_BYTES_DATOS), true, 32);
    if (!is_array($envio)) {
        throw new ErrorVisible('Los datos no tienen el formato esperado.');
    }
    return $envio;
}

// ---------- Hojas operativas ----------

// Lo único que un operador puede cambiar de un equipo, al registrar su preoperacional.
const EQUIPO_POR_OPERADOR = ['ultimaInspeccion', 'estadoOperativo', 'cumplimientoPesv', 'frenteUbicacion', 'operadorAsignado'];

/** Filas de una hoja como las ve esta persona, de la más nueva a la más vieja. */
function leer_hoja(string $hoja, array $usuario): array
{
    $def = hojas()[$hoja];
    $operador = $usuario['rol'] === 'operador';
    if (!puede_hoja($usuario['rol'], $hoja) && !($operador && in_array($hoja, ['equipment', 'maintenance'], true))) {
        return [];
    }
    $filas = [];
    foreach (consultar("SELECT * FROM `{$def['tabla']}` ORDER BY fila DESC") as $f) {
        if ($operador && $hoja === 'preoperationals' && $f['creado_por'] !== $usuario['correo']) {
            continue;
        }
        $fila = ['id' => $f['id']];
        foreach (array_merge($def['textos'], $def['largos']) as $campo) {
            // Del mantenimiento, el operador solo necesita el consecutivo.
            $fila[$campo] = $operador && $hoja === 'maintenance' && $campo !== 'idRegistro' ? '' : $f[columna($campo)];
        }
        foreach ($def['numeros'] as $campo) {
            $fila[$campo] = $operador && $hoja === 'maintenance' ? 0.0 : (float) $f[columna($campo)];
        }
        $filas[$f['id']] = $fila;
    }
    return $filas;
}

function normalizar_fila(string $hoja, $recibida): array
{
    $def = hojas()[$hoja];
    if (!is_array($recibida) || !is_string($recibida['id'] ?? null) || !preg_match('/^[\x21-\x7e]{1,64}$/', $recibida['id'])) {
        throw new ErrorVisible('Los datos no tienen el formato esperado.');
    }
    $fila = ['id' => $recibida['id']];
    foreach (['textos' => 255, 'largos' => 10000] as $clase => $maximo) {
        foreach ($def[$clase] as $campo) {
            $valor = $recibida[$campo] ?? '';
            if (!is_scalar($valor) || mb_strlen((string) $valor) > $maximo) {
                throw new ErrorVisible("El campo $campo supera los $maximo caracteres o no es válido.");
            }
            $fila[$campo] = (string) $valor;
        }
    }
    foreach ($def['numeros'] as $campo) {
        $valor = $recibida[$campo] ?? 0;
        if (!is_numeric($valor) && $valor !== '') {
            throw new ErrorVisible("El campo $campo debe ser un número.");
        }
        $fila[$campo] = round((float) $valor, 2);
        if (abs($fila[$campo]) > 9999999999999) {
            throw new ErrorVisible("El campo $campo es demasiado grande.");
        }
    }
    return $fila;
}

function a_columnas(array $fila): array
{
    $columnas = [];
    foreach ($fila as $campo => $valor) {
        $columnas[columna($campo)] = $valor;
    }
    return $columnas;
}

/** Compara lo recibido con lo guardado y escribe solo las diferencias. */
function guardar_hoja(string $hoja, array $recibidas, array $usuario): void
{
    $def = hojas()[$hoja];
    $operador = $usuario['rol'] === 'operador';
    if (!puede_hoja($usuario['rol'], $hoja) && !($operador && in_array($hoja, ['equipment', 'maintenance'], true))) {
        return;
    }
    $guardadas = leer_hoja($hoja, $usuario);
    $nuevas = [];
    $vistas = [];
    foreach ($recibidas as $recibida) {
        $fila = normalizar_fila($hoja, $recibida);
        if (isset($vistas[$fila['id']])) {
            throw new ErrorVisible('Hay dos registros con el mismo identificador.');
        }
        $vistas[$fila['id']] = true;
        if (!isset($guardadas[$fila['id']])) {
            if ($operador && $hoja === 'equipment') {
                throw new ErrorVisible('Su acceso no permite agregar equipos.', 403);
            }
            $nuevas[] = $fila;
            continue;
        }
        $antes = $guardadas[$fila['id']];
        $cambios = array_filter($fila, function ($valor, $campo) use ($antes) {
            return $valor !== $antes[$campo];
        }, ARRAY_FILTER_USE_BOTH);
        if (!$cambios) {
            continue;
        }
        if ($operador && ($hoja !== 'equipment' || array_diff(array_keys($cambios), EQUIPO_POR_OPERADOR))) {
            throw new ErrorVisible('Su acceso permite registrar inspecciones, no cambiar registros guardados.', 403);
        }
        actualizar($def['tabla'], a_columnas($cambios), 'id', $fila['id']);
        anotar($usuario['correo'], 'cambiar', $def['tabla'], $fila['id'], array_intersect_key($antes, $cambios));
    }
    foreach (array_diff_key($guardadas, $vistas) as $id => $antes) {
        if ($operador) {
            throw new ErrorVisible('Su acceso no permite borrar registros.', 403);
        }
        consultar("DELETE FROM `{$def['tabla']}` WHERE id = ?", [$id]);
        anotar($usuario['correo'], 'borrar', $def['tabla'], $id, $antes);
    }
    // El panel pone lo nuevo al principio: se inserta al revés para conservar el orden.
    foreach (array_reverse($nuevas) as $fila) {
        if (consultar("SELECT 1 FROM `{$def['tabla']}` WHERE id = ?", [$fila['id']])->fetchColumn()) {
            throw new ErrorVisible('Ya existe un registro con ese identificador. Recargue el panel.', 409);
        }
        insertar($def['tabla'], a_columnas($fila) + ['creado_por' => $usuario['correo']]);
        anotar($usuario['correo'], 'crear', $def['tabla'], $fila['id']);
    }
}

function atender_datos(string $metodo, array $usuario): void
{
    if ($metodo === 'GET') {
        // Una sola transacción, para que la revisión corresponda a las filas leídas.
        $estado = en_transaccion(function () use ($usuario): array {
            $dataset = ['version' => 1, 'updatedAt' => date('c')];
            $revision = (int) consultar("SELECT valor FROM ajustes WHERE clave = 'revision'")->fetchColumn();
            foreach (hojas() as $hoja => $def) {
                $dataset[$hoja] = array_values(leer_hoja($hoja, $usuario));
            }
            return ['revision' => $revision, 'dataset' => $dataset];
        });
        responder_json(200, $estado + [
            'correo' => $usuario['correo'], 'rol' => $usuario['rol'], 'csrf' => $_SESSION['csrf'],
            'secciones' => secciones($usuario['rol']), 'modulos' => modulos_para($usuario['rol']),
            'roles' => ROLES, 'diasAviso' => (int) config('dias_aviso'),
        ]);
        return;
    }
    if ($metodo !== 'PUT') {
        throw new ErrorVisible('Método no permitido.', 405);
    }
    $envio = leer_envio();
    if (!is_int($envio['revision'] ?? null) || !is_array($envio['dataset'] ?? null)) {
        throw new ErrorVisible('Los datos no tienen el formato esperado.');
    }
    foreach (hojas() as $hoja => $def) {
        $filas = $envio['dataset'][$hoja] ?? null;
        if (!is_array($filas) || $filas !== array_values($filas)) {
            throw new ErrorVisible('Los datos no tienen el formato esperado.');
        }
    }
    $revision = en_transaccion(function () use ($envio, $usuario): int {
        $actual = (int) consultar("SELECT valor FROM ajustes WHERE clave = 'revision' FOR UPDATE")->fetchColumn();
        if ($actual !== $envio['revision']) {
            throw new ErrorVisible('Otra persona guardó cambios antes. Recargue el panel.', 409);
        }
        foreach (hojas() as $hoja => $def) {
            guardar_hoja($hoja, $envio['dataset'][$hoja], $usuario);
        }
        consultar("UPDATE ajustes SET valor = valor + 1 WHERE clave = 'revision'");
        return $actual + 1;
    });
    responder_json(200, ['revision' => $revision]);
}

/** Secciones fijas que ve este rol. */
function secciones(string $rol): array
{
    $lista = [];
    foreach (hojas() as $hoja => $def) {
        if (puede_hoja($rol, $hoja)) {
            $lista[] = $def['seccion'];
        }
    }
    if ($rol !== 'operador') {
        $lista[] = 'alertas';
    }
    if (puede_hoja($rol, 'equipment')) {
        $lista[] = 'resumen';
    }
    if (puede_reportes($rol)) {
        $lista[] = 'reportes';
    }
    if ($rol === 'administrador') {
        array_push($lista, 'integracion', 'usuarios');
    }
    return $lista;
}

function modulos_para(string $rol): array
{
    $lista = [];
    foreach (modulos() as $clave => $m) {
        if (!puede_leer($rol, $clave)) {
            continue;
        }
        $campos = [];
        foreach (campos_visibles($rol, $clave) as $c => $campo) {
            unset($campo['ocultar_a'], $campo['unico']);
            $campos[] = ['clave' => $c, 'calculado' => isset($m['calculo'][$c])] + $campo;
        }
        $lista[] = [
            'clave' => $clave, 'nombre' => $m['nombre'], 'grupo' => $m['grupo'], 'singular' => $m['singular'], 'icono' => $m['icono'],
            'descripcion' => $m['descripcion'], 'titulo' => $m['titulo'], 'archivos' => $m['archivos'],
            'escribir' => puede_escribir($rol, $clave), 'calculo' => (object) $m['calculo'], 'campos' => $campos,
        ];
    }
    return $lista;
}

// ---------- Módulos ----------

function validar_campo(string $clave, array $campo, $valor)
{
    $nombre = $campo['etiqueta'];
    if ($valor !== null && !is_scalar($valor)) {
        throw new ErrorVisible("$nombre no es válido.");
    }
    $valor = trim((string) $valor);
    $tipo = $campo['tipo'];
    if ($valor === '') {
        if (!empty($campo['obligatorio'])) {
            throw new ErrorVisible("Complete el campo $nombre.");
        }
        return in_array($tipo, ['texto', 'equipo', 'lista', 'hora', 'periodo'], true) ? '' : null;
    }
    $maximo = $tipo === 'largo' ? 10000 : 255;
    if (mb_strlen($valor) > $maximo) {
        throw new ErrorVisible("$nombre supera los $maximo caracteres.");
    }
    switch ($tipo) {
        case 'numero':
        case 'dinero':
            if (!is_numeric($valor) || abs((float) $valor) > 9999999999 || (float) $valor < 0) {
                throw new ErrorVisible("$nombre debe ser un número positivo.");
            }
            return round((float) $valor, 2);
        case 'fecha':
            if (extraer_fecha($valor) !== $valor) {
                throw new ErrorVisible("$nombre no es una fecha válida.");
            }
            return $valor;
        case 'hora':
            if (!preg_match('/^([01]\d|2[0-3]):[0-5]\d$/', $valor)) {
                throw new ErrorVisible("$nombre no es una hora válida.");
            }
            return $valor;
        case 'periodo':
            if (!preg_match('/^\d{4}-(0[1-9]|1[0-2])$/', $valor)) {
                throw new ErrorVisible("$nombre no es un mes válido.");
            }
            return $valor;
        case 'lista':
            if (!in_array($valor, $campo['opciones'], true)) {
                throw new ErrorVisible("$nombre no está entre las opciones.");
            }
            return $valor;
        case 'empleado':
            if (!ctype_digit($valor) || !consultar('SELECT 1 FROM empleados WHERE id = ?', [$valor])->fetchColumn()) {
                throw new ErrorVisible('Elija un empleado de la lista.');
            }
            return (int) $valor;
    }
    return $valor;
}

/** Una fila lista para el navegador: solo campos visibles y números como números. */
function fila_modulo(string $modulo, array $campos, array $f, array $archivos): array
{
    $fila = ['id' => (int) $f['id'], 'version' => (int) $f['version']];
    foreach ($campos as $clave => $campo) {
        $valor = $f[$clave];
        $fila[$clave] = $valor !== null && in_array($campo['tipo'], ['numero', 'dinero'], true) ? (float) $valor : $valor;
        if ($campo['tipo'] === 'empleado') {
            $fila[$clave . '_nombre'] = $f['empleado_nombre'];
        }
    }
    if (modulos()[$modulo]['archivos']) {
        $fila['archivos'] = $archivos[$f['id']] ?? [];
    }
    return $fila;
}

function leer_modulo(string $modulo, string $rol, ?int $id = null): array
{
    $campos = campos_visibles($rol, $modulo);
    $empleado = '';
    foreach ($campos as $clave => $campo) {
        $empleado = $campo['tipo'] === 'empleado' ? $clave : $empleado;
    }
    $sql = 'SELECT t.*' . ($empleado ? ', e.nombre AS empleado_nombre' : '') . " FROM `$modulo` t"
        . ($empleado ? " JOIN empleados e ON e.id = t.`$empleado`" : '')
        . ($id !== null ? ' WHERE t.id = ?' : '') . ' ORDER BY t.id DESC LIMIT ' . MAX_FILAS;
    $archivos = [];
    foreach (consultar('SELECT id, registro, nombre, tamano FROM archivos WHERE modulo = ?' . ($id !== null ? ' AND registro = ?' : '') . ' ORDER BY id',
        $id !== null ? [$modulo, $id] : [$modulo]) as $a) {
        $archivos[$a['registro']][] = ['id' => (int) $a['id'], 'nombre' => $a['nombre'], 'tamano' => (int) $a['tamano']];
    }
    return array_map(function ($f) use ($modulo, $campos, $archivos) {
        return fila_modulo($modulo, $campos, $f, $archivos);
    }, consultar($sql, $id !== null ? [$id] : [])->fetchAll());
}

function validar_registro(string $modulo, string $rol, $datos): array
{
    if (!is_array($datos)) {
        throw new ErrorVisible('Los datos no tienen el formato esperado.');
    }
    $calculo = modulos()[$modulo]['calculo'];
    $valores = [];
    foreach (campos_visibles($rol, $modulo) as $clave => $campo) {
        if (!isset($calculo[$clave])) {
            $valores[$clave] = validar_campo($clave, $campo, $datos[$clave] ?? null);
        }
    }
    foreach ($calculo as $clave => [$suman, $restan]) {
        $total = 0.0;
        foreach ($suman as $c) {
            $total += (float) $valores[$c];
        }
        foreach ($restan as $c) {
            $total -= (float) $valores[$c];
        }
        $valores[$clave] = round($total, 2);
    }
    return $valores;
}

/** Traduce los rechazos de la base de datos que la persona puede resolver. */
function guardar_registro(callable $accion)
{
    try {
        return en_transaccion($accion);
    } catch (PDOException $e) {
        $codigo = $e->errorInfo[1] ?? 0;
        if ($codigo === 1062) {
            throw new ErrorVisible('Ya existe un registro con ese número de documento o código.', 409);
        }
        if ($codigo === 1451) {
            throw new ErrorVisible('Este empleado tiene nómina o novedades registradas. Cambie su estado a Retirado en lugar de borrarlo.', 409);
        }
        throw $e;
    }
}

function atender_modulo(string $metodo, string $modulo, ?int $id, array $usuario): void
{
    $rol = $usuario['rol'];
    if (!isset(modulos()[$modulo]) || !puede_leer($rol, $modulo)) {
        throw new ErrorVisible('Su acceso no incluye este módulo.', 403);
    }
    if ($metodo === 'GET' && $id === null) {
        responder_json(200, [
            'filas' => leer_modulo($modulo, $rol),
            'total' => (int) consultar("SELECT COUNT(*) FROM `$modulo`")->fetchColumn(),
        ]);
        return;
    }
    if (!puede_escribir($rol, $modulo)) {
        throw new ErrorVisible('Su acceso permite ver este módulo, no cambiarlo.', 403);
    }
    if ($metodo === 'POST' && $id === null) {
        $valores = validar_registro($modulo, $rol, leer_envio()['datos'] ?? null);
        $id = guardar_registro(function () use ($modulo, $valores, $usuario): int {
            $id = insertar($modulo, $valores + ['creado_por' => $usuario['correo']]);
            anotar($usuario['correo'], 'crear', $modulo, $id);
            return $id;
        });
        responder_json(201, ['fila' => leer_modulo($modulo, $rol, $id)[0]]);
        return;
    }
    if ($id === null || !in_array($metodo, ['PUT', 'DELETE'], true)) {
        throw new ErrorVisible('Método no permitido.', 405);
    }
    if ($metodo === 'PUT') {
        $envio = leer_envio();
        $valores = validar_registro($modulo, $rol, $envio['datos'] ?? null);
        guardar_registro(function () use ($modulo, $id, $envio, $valores, $usuario): void {
            $antes = registro_bloqueado($modulo, $id);
            if ((int) $antes['version'] !== ($envio['version'] ?? null)) {
                throw new ErrorVisible('Otra persona cambió este registro. Cierre el formulario y vuelva a abrirlo.', 409);
            }
            actualizar($modulo, $valores + ['version' => $antes['version'] + 1], 'id', $id);
            anotar($usuario['correo'], 'cambiar', $modulo, $id, $antes);
        });
        responder_json(200, ['fila' => leer_modulo($modulo, $rol, $id)[0]]);
        return;
    }
    $borrar = guardar_registro(function () use ($modulo, $id, $usuario): array {
        $antes = registro_bloqueado($modulo, $id);
        $archivos = consultar('SELECT guardado FROM archivos WHERE modulo = ? AND registro = ?', [$modulo, $id])->fetchAll(PDO::FETCH_COLUMN);
        consultar('DELETE FROM archivos WHERE modulo = ? AND registro = ?', [$modulo, $id]);
        consultar("DELETE FROM `$modulo` WHERE id = ?", [$id]);
        anotar($usuario['correo'], 'borrar', $modulo, $id, $antes);
        return $archivos;
    });
    foreach ($borrar as $guardado) {
        @unlink(DIR_ARCHIVOS . '/' . $guardado);
    }
    responder_json(200, ['ok' => true]);
}

function registro_bloqueado(string $modulo, int $id): array
{
    $fila = consultar("SELECT * FROM `$modulo` WHERE id = ? FOR UPDATE", [$id])->fetch();
    if (!$fila) {
        throw new ErrorVisible('Ese registro ya no existe. Recargue el panel.', 404);
    }
    return $fila;
}

/** Listas para los formularios: solo lo necesario para elegir. */
function atender_opciones(string $rol): void
{
    $personas = $equipos = false;
    foreach (array_keys(modulos()) as $clave) {
        if (puede_escribir($rol, $clave)) {
            $tipos = array_column(modulos()[$clave]['campos'], 'tipo');
            $personas = $personas || in_array('empleado', $tipos, true);
            $equipos = $equipos || in_array('equipo', $tipos, true);
        }
    }
    responder_json(200, [
        'empleados' => $personas ? consultar('SELECT id, nombre, estado FROM empleados ORDER BY nombre')->fetchAll() : [],
        'equipos' => $equipos ? consultar("SELECT id_equipo AS codigo, TRIM(CONCAT(tipo_maquinaria, ' ', placa_runt)) AS detalle FROM flota ORDER BY id_equipo")->fetchAll() : [],
    ]);
}

// ---------- Archivos ----------

function subir_archivo(string $modulo, int $id, array $usuario): void
{
    if (!isset(modulos()[$modulo]) || !modulos()[$modulo]['archivos'] || !puede_escribir($usuario['rol'], $modulo)) {
        throw new ErrorVisible('Su acceso no permite subir archivos aquí.', 403);
    }
    $nombre = basename(str_replace('\\', '/', rawurldecode((string) ($_SERVER['HTTP_X_NOMBRE'] ?? ''))));
    $nombre = trim(preg_replace('/[\x00-\x1f\x7f"<>|:*?\/]+/u', ' ', $nombre) ?? '');
    $ext = strtolower(pathinfo($nombre, PATHINFO_EXTENSION));
    if (!isset(TIPOS_ARCHIVO[$ext])) {
        throw new ErrorVisible('Suba un PDF, una imagen (JPG, PNG, WEBP), Word o Excel.');
    }
    $nombre = mb_substr(pathinfo($nombre, PATHINFO_FILENAME), 0, 150) . '.' . $ext;
    $contenido = leer_cuerpo(MAX_BYTES_ARCHIVO);
    if ($contenido === '') {
        throw new ErrorVisible('El archivo llegó vacío. Si pesa más de 8 MB, suba post_max_size a 20M en cPanel, en MultiPHP INI Editor.');
    }
    if (class_exists('finfo') && !in_array((new finfo(FILEINFO_MIME_TYPE))->buffer($contenido), TIPOS_ARCHIVO[$ext], true)) {
        throw new ErrorVisible('El contenido del archivo no corresponde a su extensión.');
    }
    $guardado = bin2hex(random_bytes(16));
    escribir_archivo(DIR_ARCHIVOS . '/' . $guardado, $contenido);
    try {
        en_transaccion(function () use ($modulo, $id, $nombre, $guardado, $contenido, $usuario): void {
            registro_bloqueado($modulo, $id);
            insertar('archivos', ['modulo' => $modulo, 'registro' => $id, 'nombre' => $nombre, 'guardado' => $guardado,
                'tamano' => strlen($contenido), 'subido_por' => $usuario['correo']]);
            anotar($usuario['correo'], 'subir archivo', $modulo, $id);
        });
    } catch (Throwable $e) {
        @unlink(DIR_ARCHIVOS . '/' . $guardado);
        throw $e;
    }
    responder_json(201, ['fila' => leer_modulo($modulo, $usuario['rol'], $id)[0]]);
}

function atender_archivo(string $metodo, int $id, array $usuario): void
{
    $a = consultar('SELECT * FROM archivos WHERE id = ?', [$id])->fetch();
    if (!$a || !isset(modulos()[$a['modulo']]) || !puede_leer($usuario['rol'], $a['modulo'])) {
        throw new ErrorVisible('Ese archivo no existe o su acceso no lo incluye.', 404);
    }
    $ruta = DIR_ARCHIVOS . '/' . $a['guardado'];
    if ($metodo === 'GET') {
        if (!is_file($ruta)) {
            throw new ErrorVisible('El archivo no está en el servidor. Vuelva a subirlo.', 404);
        }
        session_write_close();
        header('Content-Type: application/octet-stream');
        header('Content-Length: ' . filesize($ruta));
        header("Content-Disposition: attachment; filename*=UTF-8''" . rawurlencode($a['nombre']));
        readfile($ruta);
        return;
    }
    if ($metodo !== 'DELETE') {
        throw new ErrorVisible('Método no permitido.', 405);
    }
    if (!puede_escribir($usuario['rol'], $a['modulo'])) {
        throw new ErrorVisible('Su acceso no permite borrar archivos aquí.', 403);
    }
    en_transaccion(function () use ($a, $usuario): void {
        consultar('DELETE FROM archivos WHERE id = ?', [$a['id']]);
        anotar($usuario['correo'], 'borrar archivo', $a['modulo'], $a['registro'], ['nombre' => $a['nombre']]);
    });
    @unlink($ruta);
    responder_json(200, ['fila' => leer_modulo($a['modulo'], $usuario['rol'], (int) $a['registro'])[0]]);
}

// ---------- Reportes ----------

function atender_reportes(string $rol): void
{
    if (!puede_reportes($rol)) {
        throw new ErrorVisible('Su acceso no incluye reportes.', 403);
    }
    $anio = is_string($_GET['anio'] ?? null) && preg_match('/^20\d\d$/', $_GET['anio']) ? $_GET['anio'] : date('Y');
    $meses = [];
    for ($m = 1; $m <= 12; $m++) {
        $meses[sprintf('%s-%02d', $anio, $m)] = ['ventas' => 0.0, 'otrosIngresos' => 0.0, 'compras' => 0.0, 'nomina' => 0.0, 'otrosEgresos' => 0.0];
    }
    $consultas = [
        'ventas' => "SELECT DATE_FORMAT(fecha, '%Y-%m') mes, SUM(total) valor FROM ventas WHERE estado <> 'Anulada' AND YEAR(fecha) = ? GROUP BY mes",
        'compras' => "SELECT DATE_FORMAT(fecha, '%Y-%m') mes, SUM(total) valor FROM compras WHERE estado <> 'Anulada' AND YEAR(fecha) = ? GROUP BY mes",
        'nomina' => "SELECT periodo mes, SUM(neto) valor FROM nomina WHERE estado <> 'Anulada' AND LEFT(periodo, 4) = ? GROUP BY mes",
        'otrosIngresos' => "SELECT DATE_FORMAT(fecha, '%Y-%m') mes, SUM(valor) valor FROM contabilidad WHERE tipo = 'Ingreso' AND YEAR(fecha) = ? GROUP BY mes",
        'otrosEgresos' => "SELECT DATE_FORMAT(fecha, '%Y-%m') mes, SUM(valor) valor FROM contabilidad WHERE tipo = 'Egreso' AND YEAR(fecha) = ? GROUP BY mes",
    ];
    foreach ($consultas as $columna => $sql) {
        foreach (consultar($sql, [$anio]) as $f) {
            $meses[$f['mes']][$columna] = (float) $f['valor'];
        }
    }
    $lista = function (string $sql, array $valores = []): array {
        return array_map(function ($f) {
            return ['nombre' => $f['nombre'], 'valor' => (float) $f['valor']];
        }, consultar($sql, $valores)->fetchAll());
    };
    $filas = [];
    foreach ($meses as $mes => $valores) {
        $filas[] = ['mes' => $mes] + $valores;
    }
    responder_json(200, [
        'anio' => (int) $anio,
        'meses' => $filas,
        'porCobrar' => (float) consultar("SELECT COALESCE(SUM(total), 0) FROM ventas WHERE estado = 'Pendiente'")->fetchColumn(),
        'porPagar' => (float) consultar("SELECT COALESCE(SUM(total), 0) FROM compras WHERE estado = 'Pendiente'")->fetchColumn(),
        'gastosPorCategoria' => $lista("SELECT categoria nombre, SUM(total) valor FROM compras WHERE estado <> 'Anulada' AND YEAR(fecha) = ? GROUP BY categoria ORDER BY valor DESC", [$anio]),
        'gastosPorEquipo' => $lista("SELECT equipo nombre, SUM(total) valor FROM compras WHERE estado <> 'Anulada' AND equipo <> '' AND YEAR(fecha) = ? GROUP BY equipo ORDER BY valor DESC LIMIT 15", [$anio]),
        'empleadosPorEstado' => $lista('SELECT estado nombre, COUNT(*) valor FROM empleados GROUP BY estado ORDER BY valor DESC'),
    ]);
}

// ---------- Usuarios ----------

function validar_clave($clave): string
{
    if (!is_string($clave) || strlen($clave) < 12 || strlen($clave) > 72) {
        throw new ErrorVisible('La contraseña debe tener entre 12 y 72 caracteres.');
    }
    return password_hash($clave, PASSWORD_BCRYPT, ['cost' => 12]);
}

function atender_usuarios(string $metodo, array $usuario): void
{
    if ($usuario['rol'] !== 'administrador') {
        throw new ErrorVisible('Solo un administrador puede manejar los usuarios.', 403);
    }
    if ($metodo === 'POST' || $metodo === 'PUT') {
        $envio = leer_envio();
        $nombre = trim((string) (is_scalar($envio['nombre'] ?? null) ? $envio['nombre'] : ''));
        $rol = $envio['rol'] ?? null;
        if ($nombre === '' || mb_strlen($nombre) > 190) {
            throw new ErrorVisible('Escriba el nombre de la persona.');
        }
        if (!is_string($rol) || !isset(ROLES[$rol])) {
            throw new ErrorVisible('Elija un rol.');
        }
        $valores = ['nombre' => $nombre, 'rol' => $rol];
        if ($metodo === 'POST' || ($envio['clave'] ?? '') !== '') {
            $valores['hash'] = validar_clave($envio['clave'] ?? null);
        }
        if ($metodo === 'POST') {
            $correo = normalizar_correo($envio['correo'] ?? '');
            if (!filter_var($correo, FILTER_VALIDATE_EMAIL) || strlen($correo) > 190) {
                throw new ErrorVisible('Escriba un correo válido.');
            }
            if (buscar_usuario($correo)) {
                throw new ErrorVisible('Ya hay un usuario con ese correo.', 409);
            }
            $id = insertar('usuarios', $valores + ['correo' => $correo, 'sello' => bin2hex(random_bytes(16))]);
            anotar($usuario['correo'], 'crear', 'usuarios', $id);
        } else {
            $id = (int) ($envio['id'] ?? 0);
            $activo = !empty($envio['activo']) ? 1 : 0;
            $antes = consultar('SELECT id, correo, nombre, rol, activo FROM usuarios WHERE id = ?', [$id])->fetch();
            if (!$antes) {
                throw new ErrorVisible('Ese usuario ya no existe.', 404);
            }
            if ($antes['correo'] === $usuario['correo'] && ($rol !== 'administrador' || !$activo || isset($valores['hash']))) {
                throw new ErrorVisible('No puede quitarse su propio acceso. Para cambiar su contraseña use Mi contraseña.');
            }
            if (isset($valores['hash']) || $antes['rol'] !== $rol || (int) $antes['activo'] !== $activo) {
                $valores['sello'] = bin2hex(random_bytes(16)); // Cierra sus sesiones abiertas.
            }
            actualizar('usuarios', $valores + ['activo' => $activo], 'id', $id);
            anotar($usuario['correo'], 'cambiar', 'usuarios', $id, $antes);
        }
    } elseif ($metodo !== 'GET') {
        throw new ErrorVisible('Método no permitido.', 405);
    }
    $lista = [];
    foreach (consultar('SELECT id, correo, nombre, rol, activo FROM usuarios ORDER BY activo DESC, nombre, correo') as $u) {
        $lista[] = ['id' => (int) $u['id'], 'activo' => (bool) $u['activo']] + $u;
    }
    responder_json(200, ['usuarios' => $lista]);
}

function cambiar_mi_clave(array $usuario): void
{
    $envio = leer_envio();
    if (!registrar_intento('clave')) {
        throw new ErrorVisible('Demasiados intentos. Espere 15 minutos.', 429);
    }
    if (!is_string($envio['actual'] ?? null) || !password_verify($envio['actual'], $usuario['hash'])) {
        throw new ErrorVisible('La contraseña actual no es correcta.');
    }
    $hash = validar_clave($envio['nueva'] ?? null);
    $sello = bin2hex(random_bytes(16));
    actualizar('usuarios', ['hash' => $hash, 'sello' => $sello], 'id', $usuario['id']);
    anotar($usuario['correo'], 'cambiar clave', 'usuarios', $usuario['id']);
    olvidar_intentos('clave');
    $_SESSION['sello'] = $sello; // Esta sesión sigue; las demás se cierran.
    responder_json(200, ['ok' => true]);
}

function buscar_usuario(string $correo): ?array
{
    return consultar('SELECT * FROM usuarios WHERE correo = ?', [$correo])->fetch() ?: null;
}

// ---------- Reparto ----------

function atender_api(string $ruta, string $metodo, array $usuario): void
{
    if ($metodo !== 'GET' && !csrf_valido($_SERVER['HTTP_X_CSRF_TOKEN'] ?? null)) {
        throw new ErrorVisible('Solicitud no autorizada.', 403);
    }
    // Algunos hostings bloquean PUT y DELETE: el panel los envía como POST con esta cabecera.
    $pedido = $_SERVER['HTTP_X_METODO'] ?? '';
    if ($metodo === 'POST' && in_array($pedido, ['PUT', 'DELETE'], true)) {
        $metodo = $pedido;
    }
    if ($ruta === 'datos') {
        atender_datos($metodo, $usuario);
    } elseif ($ruta === 'alertas' && $metodo === 'GET') {
        responder_json(200, ['alertas' => $usuario['rol'] === 'operador' ? [] : alertas($usuario['rol'])]);
    } elseif ($ruta === 'opciones' && $metodo === 'GET') {
        atender_opciones($usuario['rol']);
    } elseif ($ruta === 'reportes' && $metodo === 'GET') {
        atender_reportes($usuario['rol']);
    } elseif ($ruta === 'usuarios') {
        atender_usuarios($metodo, $usuario);
    } elseif ($ruta === 'clave' && $metodo === 'POST') {
        cambiar_mi_clave($usuario);
    } elseif (preg_match('#^m/([a-z_]+)(?:/(\d{1,9}))?$#', $ruta, $m)) {
        atender_modulo($metodo, $m[1], isset($m[2]) ? (int) $m[2] : null, $usuario);
    } elseif (preg_match('#^m/([a-z_]+)/(\d{1,9})/archivos$#', $ruta, $m) && $metodo === 'POST') {
        subir_archivo($m[1], (int) $m[2], $usuario);
    } elseif (preg_match('#^archivos/(\d{1,9})$#', $ruta, $m)) {
        atender_archivo($metodo, (int) $m[1], $usuario);
    } else {
        throw new ErrorVisible('No encontrado.', 404);
    }
}
