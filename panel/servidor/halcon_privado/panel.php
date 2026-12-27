<?php
// Panel de Grupo Halcón: ingreso, sesión y entrega de la aplicación.
// Compatible con PHP 7.4 o superior y MariaDB 10.4 o MySQL 8 en adelante.
declare(strict_types=1);

require __DIR__ . '/base.php';
require __DIR__ . '/alertas.php';
require __DIR__ . '/datos.php';

const DIR_DATOS = PRIVADO . '/datos';
const DIR_SESIONES = PRIVADO . '/sesiones';
const ARCHIVO_INTENTOS = DIR_DATOS . '/intentos.json';
const ARCHIVO_INSTALAR = PRIVADO . '/instalar.txt';

const SESION_INACTIVA = 2 * 3600;   // Se cierra tras 2 horas sin uso.
const SESION_MAXIMA = 12 * 3600;    // Se cierra siempre a las 12 horas.
const MAX_INTENTOS = 5;             // Por dirección IP...
const VENTANA_INTENTOS = 15 * 60;   // ...cada 15 minutos.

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

/** Quien ingresó, o null si la sesión no existe, venció, cambió la clave o perdió el acceso. */
function usuario_actual(): ?array
{
    if (empty($_SESSION['correo'])) {
        return null;
    }
    $ahora = time();
    $usuario = buscar_usuario($_SESSION['correo']);
    if ($usuario === null
        || !$usuario['activo']
        || !hash_equals($usuario['sello'], $_SESSION['sello'])
        || $ahora - $_SESSION['ultimo'] > SESION_INACTIVA
        || $ahora - $_SESSION['inicio'] > SESION_MAXIMA) {
        $_SESSION = ['csrf' => bin2hex(random_bytes(32))];
        return null;
    }
    $_SESSION['ultimo'] = $ahora;
    return $usuario;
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
        . '<p class="pie">¿Olvidó su contraseña? Pida una nueva a quien administra el panel. <a href="/">Volver al sitio</a></p>');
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
    $usuario = buscar_usuario($correo);
    // Si el correo no existe se comprueba igual contra un hash falso, para que
    // el tiempo de respuesta no revele qué correos tienen acceso.
    $hash = $usuario['hash'] ?? password_hash(bin2hex(random_bytes(8)), PASSWORD_BCRYPT, ['cost' => 12]);
    if (!password_verify($clave, $hash) || $usuario === null || !$usuario['activo']) {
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
    } elseif (!filter_var($correo, FILTER_VALIDATE_EMAIL) || strlen($correo) > 190) {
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
        $acceso = ['hash' => $hash, 'sello' => $sello, 'rol' => 'administrador', 'activo' => 1];
        $usuario = buscar_usuario($correo);
        if ($usuario !== null) {
            $id = $usuario['id'];
            actualizar('usuarios', $acceso, 'id', $id);
        } else {
            $id = insertar('usuarios', $acceso + ['correo' => $correo, 'nombre' => $correo]);
        }
        anotar($correo, 'instalar', 'usuarios', $id);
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
        throw new ErrorVisible('La carpeta halcon_privado está dentro de public_html. Por seguridad el panel no abre así: en el Administrador de archivos, muévala a la carpeta principal, al lado de public_html.', 503);
    }
    foreach ([DIR_DATOS, DIR_ARCHIVOS, DIR_SESIONES] as $dir) {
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

    consultar('SELECT 1 FROM usuarios LIMIT 1'); // Falla aquí, con un mensaje claro, si la base no está lista.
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

    $usuario = usuario_actual();
    if ($usuario === null) {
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
    if (strpos($ruta, 'api/') === 0) {
        atender_api(substr($ruta, 4), $metodo, $usuario);
        return;
    }
    if ($metodo !== 'GET') {
        responder_json(405, ['error' => 'Método no permitido.']);
        return;
    }
    session_write_close();
    enviar_archivo($ruta === '' ? 'index.html' : $ruta);
}

/** El motivo, en JSON para el panel o en una página para quien abre la dirección. */
function responder_error(int $codigo, string $mensaje): void
{
    if (strpos($_SERVER['REQUEST_URI'] ?? '', '/api/') !== false || ($_SERVER['REQUEST_METHOD'] ?? 'GET') !== 'GET') {
        responder_json($codigo, ['error' => $mensaje]);
        return;
    }
    http_response_code($codigo);
    $base = rtrim(str_replace('\\', '/', dirname($_SERVER['SCRIPT_NAME'])), '/') . '/';
    pagina($base, 'Panel no disponible', '<h1>El panel no está disponible</h1><p class="error" role="alert">' . h($mensaje) . '</p>');
}

ini_set('display_errors', '0');
try {
    atender();
} catch (ErrorVisible $e) {
    responder_error($e->getCode(), $e->getMessage());
} catch (Throwable $e) {
    // El detalle va al registro de errores del hosting, no al visitante.
    error_log('Panel Halcón: ' . $e->getMessage());
    if (!headers_sent()) {
        $falta = $e instanceof PDOException && in_array($e->errorInfo[1] ?? 0, [1146, 1054], true);
        responder_error($falta ? 503 : 500, $falta
            ? 'Faltan tablas en la base de datos. Importe base-de-datos.sql en phpMyAdmin.'
            : 'El panel no está disponible. Revise el registro de errores del hosting.');
    }
}
