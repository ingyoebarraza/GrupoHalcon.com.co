<?php
// Copie este archivo con el nombre config.php y complete los datos de cPanel.
// Mantenga las comillas. No comparta config.php ni lo suba a GitHub.
return [
    'bd_servidor' => 'localhost',
    'bd_nombre'   => 'ESCRIBA_AQUI_LA_BASE',      // por ejemplo: miusuario_panel
    'bd_usuario'  => 'ESCRIBA_AQUI_EL_USUARIO',   // por ejemplo: miusuario_panel
    'bd_clave'    => 'ESCRIBA_AQUI_LA_CLAVE',

    // Días de anticipación con que se avisa un vencimiento.
    'dias_aviso'  => 30,

    // Opcional: correos que reciben el resumen de alertas (ver la guía, "Avisos por correo").
    'avisos_para' => [],                          // por ejemplo: ['sst@example.com', 'gerencia@example.com']
    'avisos_de'   => '',                          // un buzón que exista en su hosting
];
