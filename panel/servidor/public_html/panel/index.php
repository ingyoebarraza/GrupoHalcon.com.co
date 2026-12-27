<?php
// Única puerta de entrada al panel. El resto del código, la aplicación y los
// datos están en la carpeta halcon_privado, fuera de public_html.
(function () {
    $dir = __DIR__;
    for ($i = 0; $i < 5; $i++) {
        $dir = dirname($dir);
        if (@is_file($dir . '/halcon_privado/panel.php')) {
            require $dir . '/halcon_privado/panel.php';
            return;
        }
    }
    http_response_code(503);
    header('Content-Type: text/plain; charset=utf-8');
    echo "El panel no está instalado: falta la carpeta halcon_privado.";
})();
