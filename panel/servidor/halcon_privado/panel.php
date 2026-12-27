<?php
// Panel de Grupo Halcón: ingreso, sesión, archivos y datos.
// Compatible con PHP 7.4 o superior. No usa base de datos.
declare(strict_types=1);

const PRIVADO = __DIR__;
const DIR_DATOS = PRIVADO . '/datos';
const DIR_SESIONES = PRIVADO . '/sesiones';
const ARCHIVO_USUARIOS = DIR_DATOS . '/usuarios.json';
const ARCHIVO_OPERACIONES = DIR_DATOS . '/operaciones.json';
const ARCHIVO_INTENTOS = DIR_DATOS . '/intentos.json';
const ARCHIVO_INSTALAR = PRIVADO . '/instalar.txt';

const SESION_INACTIVA = 2 * 3600;   // Se cierra tras 2 horas sin uso.
const SESION_MAXIMA = 12 * 3600;    // Se cierra siempre a las 12 horas.
const MAX_INTENTOS = 5;             // Por dirección IP...
const VENTANA_INTENTOS = 15 * 60;   // ...cada 15 minutos.
const MAX_BYTES_DATOS = 8 * 1024 * 1024;
const MAX_RESPALDOS = 60;
const HOJAS = ['equipment', 'maintenance', 'trainings', 'candidates', 'preoperationals'];

// ---------- Utilidades ----------

function responder_json(int $codigo, array $datos): void
{
    http_response_code($codigo);
    header('Content-Type: application/json; charset=utf-8');
    echo json_encode($datos, JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES | JSON_PRESERVE_ZERO_FRACTION);
}

function redirigir(string $url): void
{
    header('Location: ' . $url, true, 303);
}

function h(string $texto): string
{
    return htmlspecialchars($texto, ENT_QUOTES, 'UTF-8');
}

/** Ejecuta $accion con un candado exclusivo, para que dos solicitudes no se pisen. */
function con_candado(string $nombre, callable $accion)
{
    $f = fopen(DIR_DATOS . '/' . $nombre . '.lock', 'c');
    if ($f === false || !flock($f, LOCK_EX)) {
        throw new RuntimeException('No se pudo obtener el candado ' . $nombre);
    }
    try {
        return $accion();
    } finally {
        flock($f, LOCK_UN);
        fclose($f);
    }
}

/** Escribe completo o no escribe: nunca deja un archivo a medias. */
function escribir_archivo(string $ruta, string $contenido): void
{
    $tmp = $ruta . '.' . bin2hex(random_bytes(6)) . '.tmp';
    if (file_put_contents($tmp, $contenido) !== strlen($contenido)) {
        @unlink($tmp);
        throw new RuntimeException('No se pudo escribir en la carpeta de datos');
    }
    chmod($tmp, 0600);
    if (!rename($tmp, $ruta)) {
        @unlink($tmp);
        throw new RuntimeException('No se pudo reemplazar el archivo de datos');
    }
}

/** Un archivo ausente devuelve $vacio; uno dañado es un error, nunca "vacío". */
function leer_json(string $ruta, array $vacio): array
{
    if (!file_exists($ruta)) {
        return $vacio;
    }
    $texto = file_get_contents($ruta);
    $datos = $texto === false ? null : json_decode($texto, true);
    if (!is_array($datos)) {
        throw new RuntimeException('Archivo dañado: ' . basename($ruta));
    }
    return $datos;
}

function normalizar_correo($correo): string
{
    return is_string($correo) ? strtolower(trim($correo)) : '';
}

// ---------- Límite de intentos ----------

/** Cuenta el intento antes de comprobar la clave. Devuelve false si ya no quedan. */
function registrar_intento(string $tipo): bool
{
    $clave = $tipo . ':' . hash('sha256', $_SERVER['REMOTE_ADDR'] ?? '');
    return con_candado('intentos', function () use ($clave): bool {
        $ahora = time();
        $vigentes = [];
        foreach (leer_json(ARCHIVO_INTENTOS, []) as $k => $veces) {
            $veces = array_values(array_filter($veces, function ($t) use ($ahora) {
                return $t > $ahora - VENTANA_INTENTOS;
            }));
            if ($veces) {
                $vigentes[$k] = $veces;
            }
        }
        if (count($vigentes[$clave] ?? []) >= MAX_INTENTOS) {
            return false;
        }
        $vigentes[$clave][] = $ahora;
        escribir_archivo(ARCHIVO_INTENTOS, json_encode($vigentes));
        return true;
    });
}

function olvidar_intentos(string $tipo): void
{
    $clave = $tipo . ':' . hash('sha256', $_SERVER['REMOTE_ADDR'] ?? '');
    con_candado('intentos', function () use ($clave): void {
        $todos = leer_json(ARCHIVO_INTENTOS, []);
        unset($todos[$clave]);
        escribir_archivo(ARCHIVO_INTENTOS, json_encode((object) $todos));
    });
}

// ---------- Sesión ----------

function iniciar_sesion_php(string $base, bool $https): void
{
    ini_set('session.use_strict_mode', '1');
    ini_set('session.use_only_cookies', '1');
    ini_set('session.gc_maxlifetime', (string) SESION_MAXIMA);
    session_save_path(DIR_SESIONES);
    session_cache_limiter('');
    session_name('halcon_panel');
    session_set_cookie_params([
        'lifetime' => 0,
        'path' => $base,
        'secure' => $https,
        'httponly' => true,
        'samesite' => 'Strict',
    ]);
    if (!session_start()) {
        throw new RuntimeException('No se pudo iniciar la sesión');
    }
    if (empty($_SESSION['csrf'])) {
        $_SESSION['csrf'] = bin2hex(random_bytes(32));
    }
}

/** Correo de quien ingresó, o null si la sesión no existe, venció o cambió la clave. */
function usuario_actual(): ?string
{
    if (empty($_SESSION['correo'])) {
        return null;
    }
    $ahora = time();
    $usuario = leer_json(ARCHIVO_USUARIOS, [])[$_SESSION['correo']] ?? null;
    if ($usuario === null
        || !hash_equals($usuario['sello'], $_SESSION['sello'])
        || $ahora - $_SESSION['ultimo'] > SESION_INACTIVA
        || $ahora - $_SESSION['inicio'] > SESION_MAXIMA) {
        $_SESSION = ['csrf' => bin2hex(random_bytes(32))];
        return null;
    }
    $_SESSION['ultimo'] = $ahora;
    return $_SESSION['correo'];
}

function csrf_valido($valor): bool
{
    return is_string($valor) && hash_equals($_SESSION['csrf'], $valor);
}

function abrir_sesion(string $correo, string $sello): void
{
    session_regenerate_id(true);
    $_SESSION = [
        'csrf' => bin2hex(random_bytes(32)),
        'correo' => $correo,
        'sello' => $sello,
        'inicio' => time(),
        'ultimo' => time(),
    ];
}

// ---------- Páginas de ingreso e instalación ----------

function pagina(string $base, string $titulo, string $cuerpo): void
{
    header('Content-Type: text/html; charset=utf-8');
    echo '<!doctype html><html lang="es"><head><meta charset="utf-8">'
        . '<meta name="viewport" content="width=device-width, initial-scale=1">'
        . '<meta name="robots" content="noindex, nofollow"><title>' . h($titulo) . ' | Grupo Halcón</title><style>'
        . '*{box-sizing:border-box}body{margin:0;min-height:100vh;display:flex;flex-direction:column;align-items:center;'
        . 'justify-content:center;padding:24px 16px;background:#f5f0e3;color:#0f203d;font:16px/1.5 "Source Sans 3",system-ui,sans-serif}'
        . 'main{width:100%;max-width:420px;background:#fff;border:1px solid #e6dec8;border-top:4px solid #c1963c;border-radius:12px;padding:32px}'
        . 'img{display:block;width:190px;height:auto;margin:0 0 20px}h1{margin:0 0 4px;font-size:28px;line-height:1.2}p{margin:0 0 16px;color:#475569}'
        . 'label{display:block;margin:14px 0 4px;font-weight:600;font-size:14px}'
        . 'input{width:100%;padding:12px;border:1px solid #94a3b8;border-radius:6px;font:inherit}'
        . 'input:focus{outline:3px solid rgba(193,150,60,.4);border-color:#c1963c}'
        . 'button{width:100%;margin-top:22px;padding:12px;border:0;border-radius:6px;background:#c1963c;color:#0f203d;font:inherit;font-weight:700;cursor:pointer}'
        . 'button:hover{background:#b08630}.error{padding:10px 12px;border:1px solid #fecaca;border-radius:6px;background:#fef2f2;color:#991b1b}'
        . '.pie{margin:18px 0 0;font-size:13px}a{color:#0f203d}</style></head><body><main>'
        . '<img src="' . h($base) . 'logo.jpg" alt="Grupo Halcón Servicios Integrales S.A.S." width="190" height="84">'
        . $cuerpo . '</main></body></html>';
}

function pagina_ingreso(string $base, string $error = '', string $correo = ''): void
{
    pagina($base, 'Iniciar sesión', '<h1>Iniciar sesión</h1><p>Panel de control. Acceso solo para personal autorizado.</p>'
        . ($error !== '' ? '<p class="error" role="alert">' . h($error) . '</p>' : '')
        . '<form method="post" action="' . h($base) . 'ingresar"><input type="hidden" name="csrf" value="' . h($_SESSION['csrf']) . '">'
        . '<label for="correo">Correo electrónico</label><input id="correo" name="correo" type="email" autocomplete="username" required value="' . h($correo) . '">'
        . '<label for="clave">Contraseña</label><input id="clave" name="clave" type="password" autocomplete="current-password" required>'
        . '<button type="submit">Ingresar</button></form>'
        . '<p class="pie">¿Olvidó su contraseña? Pida una nueva a quien administra el hosting. <a href="/">Volver al sitio</a></p>');
}

function pagina_instalar(string $base, string $error = '', string $correo = ''): void
{
    pagina($base, 'Crear acceso', '<h1>Crear acceso</h1><p>Use el código que escribió en el archivo instalar.txt.</p>'
        . ($error !== '' ? '<p class="error" role="alert">' . h($error) . '</p>' : '')
        . '<form method="post" action="' . h($base) . 'instalar"><input type="hidden" name="csrf" value="' . h($_SESSION['csrf']) . '">'
        . '<label for="codigo">Código de instalar.txt</label><input id="codigo" name="codigo" type="password" autocomplete="off" required>'
        . '<label for="correo">Correo de ingreso</label><input id="correo" name="correo" type="email" autocomplete="username" required value="' . h($correo) . '">'
        . '<label for="clave">Contraseña nueva (mínimo 12 caracteres)</label><input id="clave" name="clave" type="password" autocomplete="new-password" minlength="12" required>'
        . '<label for="clave2">Repita la contraseña</label><input id="clave2" name="clave2" type="password" autocomplete="new-password" minlength="12" required>'
        . '<button type="submit">Guardar acceso</button></form>');
}

function atender_ingreso(string $base): void
{
    $correo = normalizar_correo($_POST['correo'] ?? '');
    $clave = is_string($_POST['clave'] ?? null) ? $_POST['clave'] : '';
    if (!csrf_valido($_POST['csrf'] ?? null)) {
        http_response_code(403);
        pagina_ingreso($base, 'La página estuvo abierta mucho tiempo. Intente de nuevo.', $correo);
        return;
    }
    if (!registrar_intento('ingreso')) {
        http_response_code(429);
        header('Retry-After: ' . VENTANA_INTENTOS);
        pagina_ingreso($base, 'Demasiados intentos. Espere 15 minutos.', $correo);
        return;
    }
    $usuario = leer_json(ARCHIVO_USUARIOS, [])[$correo] ?? null;
    // Si el correo no existe se comprueba igual contra un hash falso, para que
    // el tiempo de respuesta no revele qué correos tienen acceso.
    $hash = $usuario['hash'] ?? password_hash(bin2hex(random_bytes(8)), PASSWORD_BCRYPT, ['cost' => 12]);
    if (!password_verify($clave, $hash) || $usuario === null) {
        http_response_code(401);
        pagina_ingreso($base, 'Correo o contraseña incorrectos.', $correo);
        return;
    }
    olvidar_intentos('ingreso');
    abrir_sesion($correo, $usuario['sello']);
    redirigir($base);
}

/** El código solo existe si alguien con acceso al hosting creó el archivo. */
function codigo_instalacion(): string
{
    return is_file(ARCHIVO_INSTALAR) ? trim((string) file_get_contents(ARCHIVO_INSTALAR)) : '';
}

function atender_instalacion(string $base, string $metodo): void
{
    if (!is_file(ARCHIVO_INSTALAR)) {
        redirigir($base);
        return;
    }
    if ($metodo !== 'POST') {
        pagina_instalar($base);
        return;
    }
    $correo = normalizar_correo($_POST['correo'] ?? '');
    $clave = is_string($_POST['clave'] ?? null) ? $_POST['clave'] : '';
    $codigo = codigo_instalacion();
    $error = '';
    if (!csrf_valido($_POST['csrf'] ?? null)) {
        $error = 'La página estuvo abierta mucho tiempo. Intente de nuevo.';
    } elseif (!registrar_intento('instalar')) {
        $error = 'Demasiados intentos. Espere 15 minutos.';
    } elseif (strlen($codigo) < 12) {
        $error = 'El código de instalar.txt debe tener al menos 12 caracteres.';
    } elseif (!is_string($_POST['codigo'] ?? null) || !hash_equals($codigo, trim($_POST['codigo']))) {
        $error = 'El código no coincide con el de instalar.txt.';
    } elseif (!filter_var($correo, FILTER_VALIDATE_EMAIL)) {
        $error = 'Escriba un correo válido.';
    } elseif (strlen($clave) < 12 || strlen($clave) > 72) {
        $error = 'La contraseña debe tener entre 12 y 72 caracteres.';
    } elseif ($clave !== ($_POST['clave2'] ?? null)) {
        $error = 'Las contraseñas no coinciden.';
    }
    if ($error !== '') {
        http_response_code(400);
        pagina_instalar($base, $error, $correo);
        return;
    }
    $sello = bin2hex(random_bytes(16));
    $hash = password_hash($clave, PASSWORD_BCRYPT, ['cost' => 12]);
    $creado = con_candado('usuarios', function () use ($correo, $hash, $sello): bool {
        // El código sirve una sola vez: se borra antes de guardar el acceso.
        if (!@unlink(ARCHIVO_INSTALAR)) {
            return false;
        }
        $usuarios = leer_json(ARCHIVO_USUARIOS, []);
        $usuarios[$correo] = ['hash' => $hash, 'sello' => $sello, 'creado' => date('c')];
        escribir_archivo(ARCHIVO_USUARIOS, json_encode($usuarios, JSON_PRETTY_PRINT | JSON_UNESCAPED_SLASHES));
        return true;
    });
    if (!$creado) {
        http_response_code(500);
        pagina_instalar($base, 'No se pudo borrar instalar.txt. Revise los permisos de halcon_privado.', $correo);
        return;
    }
    olvidar_intentos('instalar');
    abrir_sesion($correo, $sello);
    redirigir($base);
}

// ---------- Datos ----------

/** Decodifica sin perder la diferencia entre {} y []. Devuelve null si no es válido. */
function validar_operaciones(string $cuerpo): ?stdClass
{
    $envio = json_decode($cuerpo, false, 32);
    if (!$envio instanceof stdClass || !is_int($envio->revision ?? null) || !(($envio->dataset ?? null) instanceof stdClass)) {
        return null;
    }
    foreach (HOJAS as $hoja) {
        if (!is_array($envio->dataset->$hoja ?? null)) {
            return null;
        }
        foreach ($envio->dataset->$hoja as $fila) {
            if (!$fila instanceof stdClass || !is_string($fila->id ?? null)) {
                return null;
            }
        }
    }
    return $envio;
}

function leer_operaciones(): stdClass
{
    if (!file_exists(ARCHIVO_OPERACIONES)) {
        return (object) ['revision' => 0, 'dataset' => null];
    }
    $guardado = json_decode((string) file_get_contents(ARCHIVO_OPERACIONES), false);
    if (!$guardado instanceof stdClass || !is_int($guardado->revision ?? null)) {
        throw new RuntimeException('Archivo dañado: operaciones.json');
    }
    return $guardado;
}

/** Guarda una copia de lo anterior, como máximo una por hora. */
function respaldar_operaciones(): void
{
    if (!file_exists(ARCHIVO_OPERACIONES)) {
        return;
    }
    $dir = DIR_DATOS . '/respaldos';
    $copia = $dir . '/operaciones-' . date('Y-m-d-H') . '.json';
    if (file_exists($copia)) {
        return;
    }
    if (!copy(ARCHIVO_OPERACIONES, $copia)) {
        throw new RuntimeException('No se pudo crear el respaldo');
    }
    chmod($copia, 0600);
    $copias = glob($dir . '/operaciones-*.json') ?: [];
    sort($copias);
    foreach (array_slice($copias, 0, max(0, count($copias) - MAX_RESPALDOS)) as $vieja) {
        unlink($vieja);
    }
}

function atender_datos(string $metodo, string $correo): void
{
    if ($metodo === 'GET') {
        $actual = leer_operaciones();
        responder_json(200, ['correo' => $correo, 'csrf' => $_SESSION['csrf'], 'revision' => $actual->revision, 'dataset' => $actual->dataset]);
        return;
    }
    if ($metodo !== 'PUT') {
        header('Allow: GET, PUT');
        responder_json(405, ['error' => 'Método no permitido.']);
        return;
    }
    if (!csrf_valido($_SERVER['HTTP_X_CSRF_TOKEN'] ?? null)) {
        responder_json(403, ['error' => 'Solicitud no autorizada.']);
        return;
    }
    $cuerpo = (string) file_get_contents('php://input', false, null, 0, MAX_BYTES_DATOS + 1);
    if (strlen($cuerpo) > MAX_BYTES_DATOS) {
        responder_json(413, ['error' => 'Los datos superan el tamaño permitido.']);
        return;
    }
    $envio = validar_operaciones($cuerpo);
    if ($envio === null) {
        responder_json(422, ['error' => 'Los datos no tienen el formato esperado.']);
        return;
    }
    $revision = con_candado('operaciones', function () use ($envio, $correo): ?int {
        $actual = leer_operaciones();
        if ($actual->revision !== $envio->revision) {
            return null;
        }
        respaldar_operaciones();
        $nueva = $actual->revision + 1;
        $json = json_encode(
            ['revision' => $nueva, 'guardadoPor' => $correo, 'guardadoEl' => date('c'), 'dataset' => $envio->dataset],
            JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES | JSON_PRESERVE_ZERO_FRACTION
        );
        if ($json === false) {
            throw new RuntimeException('No se pudieron preparar los datos');
        }
        escribir_archivo(ARCHIVO_OPERACIONES, $json);
        return $nueva;
    });
    if ($revision === null) {
        responder_json(409, ['error' => 'Otra persona guardó cambios antes. Recargue el panel.']);
        return;
    }
    responder_json(200, ['revision' => $revision]);
}

// ---------- Archivos de la aplicación ----------

function enviar_archivo(string $relativa): void
{
    $tipos = [
        'html' => 'text/html; charset=utf-8', 'js' => 'text/javascript; charset=utf-8', 'css' => 'text/css; charset=utf-8',
        'jpg' => 'image/jpeg', 'png' => 'image/png', 'svg' => 'image/svg+xml', 'woff2' => 'font/woff2',
    ];
    $raiz = realpath(PRIVADO . '/app');
    $ruta = realpath(PRIVADO . '/app/' . $relativa);
    $ext = strtolower(pathinfo($relativa, PATHINFO_EXTENSION));
    if ($raiz === false || $ruta === false || strpos($ruta, $raiz . DIRECTORY_SEPARATOR) !== 0 || !is_file($ruta) || !isset($tipos[$ext])) {
        http_response_code(404);
        header('Content-Type: text/plain; charset=utf-8');
        echo 'No encontrado.';
        return;
    }
    header('Content-Type: ' . $tipos[$ext]);
    readfile($ruta);
}

// ---------- Entrada ----------

function atender(): void
{
    $local = PHP_SAPI === 'cli-server'; // Solo el servidor de pruebas de PHP.
    $https = (!empty($_SERVER['HTTPS']) && strtolower($_SERVER['HTTPS']) !== 'off') || (string) ($_SERVER['SERVER_PORT'] ?? '') === '443';
    $base = rtrim(str_replace('\\', '/', dirname($_SERVER['SCRIPT_NAME'])), '/') . '/';
    $metodo = $_SERVER['REQUEST_METHOD'] ?? 'GET';

    header('Cache-Control: no-store, private');
    header('X-LiteSpeed-Cache-Control: no-cache');
    header('X-Content-Type-Options: nosniff');
    header('X-Frame-Options: DENY');
    header('Referrer-Policy: same-origin');
    header('X-Robots-Tag: noindex, nofollow');
    header("Content-Security-Policy: default-src 'self'; script-src 'self'; style-src 'self' 'unsafe-inline' https://fonts.googleapis.com; "
        . "font-src https://fonts.gstatic.com; img-src 'self' data:; object-src 'none'; base-uri 'none'; form-action 'self'; frame-ancestors 'none'");

    if (!$https && !$local) {
        $host = preg_replace('/:\d+$/', '', $_SERVER['HTTP_HOST'] ?? '');
        if ($metodo === 'GET' && preg_match('/^[a-z0-9.-]+$/i', $host)) {
            header('Location: https://' . $host . $base, true, 302);
        } else {
            http_response_code(403);
        }
        return;
    }

    $raizWeb = realpath($_SERVER['DOCUMENT_ROOT'] ?? '');
    if ($raizWeb !== false && strpos(PRIVADO . '/', rtrim($raizWeb, '/') . '/') === 0) {
        throw new RuntimeException('halcon_privado está dentro de la carpeta pública; muévala fuera de public_html');
    }
    foreach ([DIR_DATOS, DIR_DATOS . '/respaldos', DIR_SESIONES] as $dir) {
        if (!is_dir($dir) && !mkdir($dir, 0700, true) && !is_dir($dir)) {
            throw new RuntimeException('No se pudo crear ' . $dir);
        }
    }

    $camino = rawurldecode((string) parse_url($_SERVER['REQUEST_URI'] ?? '/', PHP_URL_PATH));
    $ruta = strpos($camino, $base) === 0 ? (string) substr($camino, strlen($base)) : '';
    if ($ruta === 'index.php' || $ruta === 'index.html') {
        $ruta = '';
    }

    // El logo es lo único de la aplicación que se ve sin iniciar sesión.
    if ($ruta === 'logo.jpg') {
        enviar_archivo('logo.jpg');
        return;
    }

    iniciar_sesion_php($base, $https);

    if ($ruta === 'instalar') {
        atender_instalacion($base, $metodo);
        return;
    }
    if ($ruta === 'ingresar') {
        if ($metodo === 'POST') {
            atender_ingreso($base);
        } else {
            redirigir($base);
        }
        return;
    }

    $correo = usuario_actual();
    if ($correo === null) {
        if ($ruta === '' && $metodo === 'GET') {
            pagina_ingreso($base);
        } else {
            responder_json(401, ['error' => 'Debe iniciar sesión.']);
        }
        return;
    }

    if ($ruta === 'salir') {
        if ($metodo !== 'POST' || !csrf_valido($_SERVER['HTTP_X_CSRF_TOKEN'] ?? null)) {
            responder_json(403, ['error' => 'Solicitud no autorizada.']);
            return;
        }
        $_SESSION = [];
        session_destroy();
        setcookie(session_name(), '', ['expires' => 1, 'path' => $base, 'secure' => $https, 'httponly' => true, 'samesite' => 'Strict']);
        responder_json(200, ['ok' => true]);
        return;
    }
    if ($ruta === 'api/datos') {
        atender_datos($metodo, $correo);
        return;
    }
    if ($metodo !== 'GET') {
        responder_json(405, ['error' => 'Método no permitido.']);
        return;
    }
    session_write_close();
    enviar_archivo($ruta === '' ? 'index.html' : $ruta);
}

ini_set('display_errors', '0');
try {
    atender();
} catch (Throwable $e) {
    // El detalle va al registro de errores del hosting, no al visitante.
    error_log('Panel Halcón: ' . $e->getMessage());
    if (!headers_sent()) {
        responder_json(500, ['error' => 'El panel no está disponible. Revise el registro de errores del hosting.']);
    }
}
