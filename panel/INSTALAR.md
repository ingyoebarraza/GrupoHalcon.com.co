# Panel de control con ingreso en el servidor

La contraseña se comprueba en el servidor con PHP. El panel compilado, los datos y las
contraseñas (con hash bcrypt) quedan en `halcon_privado`, fuera de `public_html`. No necesita base de datos.

## Antes de empezar
- En cPanel, abra **MultiPHP Manager** (o **Select PHP Version**) y elija PHP 8.3 o más nuevo para
  grupohalcon.com.co. El código está escrito para 7.4 o superior, pero solo se probó en 8.3.
- El sitio debe abrir con `https://`. Sin HTTPS el panel no funciona.
- Haga una copia de seguridad de `public_html` (**Copias de seguridad** o comprimir la carpeta).

## Instalar
1. En el **Administrador de archivos**, active **Configuración > Mostrar archivos ocultos**.
2. Entre a la carpeta principal de la cuenta, la que *contiene* a `public_html` (por ejemplo `/home/usuario`).
3. Si existe `public_html/panel`, cámbiele el nombre a `panel-viejo`, revísela y luego bórrela.
4. Suba `panel-halcon-cpanel.zip` a la carpeta principal, **no** a `public_html`, y pulse **Extraer**.
   Deben quedar `public_html/panel` y, al lado de `public_html`, `halcon_privado`.
5. Dentro de `halcon_privado` cree un archivo `instalar.txt` y escriba en él un código inventado de
   12 caracteres o más. No use su contraseña.
6. Abra `https://www.grupohalcon.com.co/panel/instalar`, escriba ese código, el correo de ingreso y una
   contraseña **nueva**. El código se borra solo al usarlo.
7. Borre el ZIP y los archivos de la versión anterior: `public_html/src/` y el
   `js/auth-config.js` que contiene `passwordHash`.

## Comprobar
En una ventana de incógnito:
- `https://www.grupohalcon.com.co/panel/` muestra el ingreso.
- `https://www.grupohalcon.com.co/panel/api/datos` responde "Debe iniciar sesión".
- `https://www.grupohalcon.com.co/halcon_privado/` y `/src/data/seedData.ts` no abren (404).

## Uso
- **Datos del panel anterior:** estaban en cada navegador. Al ingresar desde ese mismo equipo y navegador,
  el panel ofrece descargarlos, pasarlos al servidor si está vacío, o borrarlos.
- **Olvidó la contraseña, o quiere agregar otra persona:** repita los pasos 5 y 6. Con el mismo correo cambia
  la contraseña y cierra las sesiones abiertas; con otro correo crea otro acceso, con los mismos permisos.
- **Quitar un acceso:** borre su entrada en `halcon_privado/datos/usuarios.json`.
- **Respaldos:** antes de guardar se conserva una copia por hora en `halcon_privado/datos/respaldos` (las últimas 60).
  Para restaurar, descargue una copia e impórtela en **Respaldo de Datos > Importar respaldo**.
- **Actualizar:** extraiga el ZIP nuevo encima. No incluye ni borra datos ni contraseñas.
- **Errores 500 o 503:** revise **Errores** en cPanel y que `halcon_privado` esté al lado de `public_html`.

## Para desarrollo
- `fuente/`: panel en React. `servidor/`: lo que se instala. `./empaquetar.sh` compila y crea el ZIP.
- `python3 pruebas/probar.py` prueba el acceso en un Apache local con HTTPS.
- La sesión se cierra a las 2 horas sin uso o a las 12 horas. Se bloquean 5 intentos fallidos por IP cada 15 minutos.
- `xlsx` 0.18.5 tiene avisos de seguridad al *leer* archivos de Excel; el panel solo los escribe.
