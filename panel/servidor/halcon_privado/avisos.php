<?php
// Envía por correo el resumen de alertas. Se programa en cPanel > Cron Jobs.
// Prueba sin enviar: php avisos.php --ver
declare(strict_types=1);

require __DIR__ . '/base.php';
require __DIR__ . '/alertas.php';

function resumen_alertas(array $alertas): string
{
    $texto = "Alertas del panel de Grupo Halcón, " . date('Y-m-d') . "\n";
    foreach (['critico' => 'CRÍTICAS', 'vencido' => 'VENCIDAS', 'proximo' => 'POR VENCER'] as $tipo => $nombre) {
        $grupo = array_filter($alertas, function ($a) use ($tipo) {
            return $a['severity'] === $tipo;
        });
        if ($grupo) {
            $texto .= "\n$nombre (" . count($grupo) . ")\n";
            foreach ($grupo as $a) {
                $texto .= '- ' . $a['category'] . ': ' . $a['title'] . '. ' . $a['detail'] . (isset($a['date']) ? ' (' . $a['date'] . ')' : '') . "\n";
            }
        }
    }
    return $texto;
}

try {
    // Los avisos no incluyen cobros, pagos ni convenios: van a los correos de operación.
    $alertas = array_values(array_filter(alertas('administrador'), function ($a) {
        return !in_array($a['sheet'], ['m:ventas', 'm:compras', 'm:alianzas'], true);
    }));
    if (in_array('--ver', $argv ?? [], true)) {
        echo resumen_alertas($alertas);
        exit(0);
    }
    if (!$alertas) {
        exit(0);
    }
    $de = (string) config('avisos_de');
    $para = (array) config('avisos_para');
    if (!$para || !filter_var($de, FILTER_VALIDATE_EMAIL)) {
        throw new ErrorVisible('Complete avisos_para y avisos_de en config.php.');
    }
    $asunto = '=?UTF-8?B?' . base64_encode(count($alertas) . ' alertas en el panel de Grupo Halcón') . '?=';
    $cabeceras = "From: $de\r\nMIME-Version: 1.0\r\nContent-Type: text/plain; charset=utf-8\r\nContent-Transfer-Encoding: base64";
    foreach ($para as $correo) {
        if (!filter_var($correo, FILTER_VALIDATE_EMAIL)
            || !mail($correo, $asunto, chunk_split(base64_encode(resumen_alertas($alertas))), $cabeceras)) {
            throw new ErrorVisible('No se pudo enviar el aviso a ' . $correo);
        }
    }
} catch (Throwable $e) {
    fwrite(fopen('php://stderr', 'w'), $e->getMessage() . "\n");
    exit(1);
}
