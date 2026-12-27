# Panel de gestión con alertas: paso a paso

Calcule unos 30 minutos. No comparta con nadie las contraseñas que cree aquí.

**Archivos que necesita**
- `grupohalcon-panel-gestion.zip`: el sitio web y el panel. Reemplaza todos los ZIP anteriores.
- `base-de-datos.sql`: las tablas.

## 1. Preparar
1. En cPanel abra **MultiPHP Manager** y elija PHP 8.3 para grupohalcon.com.co. Funciona desde 7.4, pero se probó en 8.3.
2. En **Administrador de archivos** seleccione `public_html`, pulse **Comprimir**, descargue el archivo a su computador
   y borre del hosting esa copia comprimida.
3. En **Configuración** (arriba a la derecha) active **Mostrar archivos ocultos**.

## 2. Crear la base de datos
1. En cPanel abra **Bases de datos MySQL**.
2. En **Crear nueva base de datos** escriba `panel`. cPanel le agrega un prefijo, por ejemplo `miusuario_panel`. Anote el nombre completo.
3. En **Agregar nuevo usuario** escriba `panel`, use el **Generador de contraseñas** y guarde esa contraseña.
4. En **Agregar usuario a la base de datos** elija ese usuario y esa base, marque **TODOS LOS PRIVILEGIOS** y guarde.

## 3. Cargar las tablas
1. Abra **phpMyAdmin** y haga clic en su base, a la izquierda (`miusuario_panel`, no `information_schema`).
2. Abra **Importar**, elija `base-de-datos.sql` y pulse **Importar** o **Continuar**.
3. A la izquierda deben aparecer 19 tablas, entre ellas `empleados`, `flota` y `usuarios`.

## 4. Subir el panel
1. En **Administrador de archivos** entre a la carpeta principal de la cuenta, la que *contiene* a `public_html`.
2. Si existe `public_html/panel`, cámbiele el nombre a `panel-viejo`.
3. Suba `grupohalcon-panel-gestion.zip` ahí, **no** dentro de `public_html`, y pulse **Extraer**. Reemplaza la portada y las
   páginas. Debe quedar `halcon_privado` al lado de `public_html`.
4. Borre el ZIP. Si quedó una carpeta `halcon_privado` *dentro* de `public_html`, bórrela: es de una instalación anterior.

## 5. Conectar el panel con la base
1. Dentro de `halcon_privado`, copie `config.ejemplo.php` con el nombre `config.php`.
2. Edite `config.php` y escriba, entre las comillas, el nombre de la base, el usuario (los dos con prefijo) y la contraseña del paso 2.
   Si la contraseña tiene una comilla simple `'` o una barra `\`, genere otra.
3. Deje `localhost` como está y guarde.

## 6. Crear su acceso de administrador
1. Dentro de `halcon_privado` cree un archivo `instalar.txt` con un código inventado de 12 caracteres o más. No use su contraseña.
2. Abra `https://www.grupohalcon.com.co/panel/instalar`, escriba ese código, su correo y una contraseña nueva.
   El archivo `instalar.txt` se borra solo.

## 7. Borrar el código viejo, que hoy es público
Dentro de `public_html` borre `src`, `public`, `.aistudio`, `panel-viejo`, `package.json`, `vite.config.ts`, `tsconfig.json`,
`bun.lock`, `metadata.json` y `README.md`. No borre `css`, `img`, `js`, `pages`, `panel` ni `.htaccess`.

## 8. Comprobar
En una ventana de incógnito:
- `https://www.grupohalcon.com.co/` muestra la portada, y **Ingresar** lleva al panel.
- `https://www.grupohalcon.com.co/panel/api/datos` responde "Debe iniciar sesión".
- `https://www.grupohalcon.com.co/src/App.tsx` no abre.

## 9. Empezar a usarlo
Cargue en este orden, porque unos datos se usan en otros:
1. **Flota y maquinaria**: cada tractor y vehículo, con las fechas de SOAT, tecnomecánica y póliza. Si un equipo no necesita
   alguno, escriba `N/A`.
2. **Empleados**: datos, vencimiento de la licencia, examen médico y contrato.
3. **Fichas técnicas**: agregue la ficha, elija el equipo y suba el PDF.
4. **Usuarios**: cree un acceso para cada persona con su rol.

| Rol | Qué puede hacer |
|---|---|
| Administrador | Todo, incluidos los usuarios |
| Operaciones | Flota, mantenimiento, checklist, capacitaciones, fichas, otros vencimientos y control de empleados. Ve empleados, sin salario |
| Talento humano | Empleados, control, nómina, capacitaciones y candidatos |
| Contable | Ventas, compras, productos, contabilidad, nómina, alianzas y reportes. Ve empleados |
| Operador | Llena el checklist desde el celular, ve los suyos y descarga fichas |

## 10. Avisos por correo (opcional)
Las alertas siempre se ven en el panel. Para recibirlas también por correo:
1. En `config.php` complete `avisos_para` (quién las recibe) y `avisos_de` (un buzón que exista en su hosting).
2. En cPanel abra **Cron Jobs**, elija una vez por semana y escriba este comando, con su usuario de cPanel:

   `/usr/local/bin/php /home/SU_USUARIO/halcon_privado/avisos.php`

Llega un resumen con nombres, equipos y fechas. No incluye cobros, pagos ni convenios.

## Copias de seguridad
Cada semana, y antes de cualquier actualización:
- En phpMyAdmin elija su base, abra **Exportar** y descargue el archivo.
- Descargue la carpeta `halcon_privado/archivos`, donde quedan los documentos subidos.

**Respaldo de datos**, dentro del panel, solo incluye las cinco hojas operativas.

## Si algo falla
- **"La carpeta halcon_privado está dentro de public_html"**: muévala a la carpeta principal, al lado de `public_html`.
- **"Falta el archivo config.php"**: repita el paso 5.
- **"No se pudo conectar a la base de datos"**: revise los tres datos de `config.php` y los privilegios del paso 2.
- **"Faltan tablas"**: repita el paso 3 con su base seleccionada.
- **Olvidó la contraseña de administrador**: repita el paso 6 con el mismo correo.
- **Un empleado olvidó la suya**: el administrador le pone una nueva en **Usuarios**.
- **No sube un archivo grande**: en **MultiPHP INI Editor** ponga `post_max_size` en `20M`.
- **Error 500 o 503 sin explicación**: revise **Errores** en cPanel.

## Tenga en cuenta
- Ventas, nómina y contabilidad son control interno. No reemplazan la factura ni la nómina electrónicas ante la DIAN.
- Los valores de nómina se escriben a mano. El panel suma y resta, pero no calcula aportes ni prestaciones.
- La base guarda datos personales. Cree un acceso por persona y desactívelo cuando alguien se retire.
- El checklist abre con todos los puntos en "Cumple". Pida a los operadores que revisen cada uno antes de registrar.
- El panel empieza vacío. Si alcanzó a instalar la versión sin base de datos, descargue
  `halcon_privado/datos/operaciones.json`, impórtelo en **Respaldo de datos** y luego bórrelo del hosting junto con
  `usuarios.json` y `respaldos`. Los accesos se crean de nuevo.

## Para desarrollo
- `servidor/halcon_privado/modulos.php` define los módulos, permisos y alertas. Tras cambiarlo, ejecute
  `php panel/crear_sql.php > panel/base-de-datos.sql`. Ese archivo solo crea tablas nuevas: un campo nuevo en una tabla
  que ya existe necesita además su `ALTER TABLE`.
- `./empaquetar.sh` compila y crea el ZIP. `python3 pruebas/probar.py` prueba todo con Apache, HTTPS y MariaDB locales.
- `xlsx` 0.18.5 tiene avisos de seguridad al *leer* archivos de Excel; el panel solo los escribe.
