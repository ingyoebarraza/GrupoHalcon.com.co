# Sitio web Grupo Halcón (multipágina + inicio de sesión)

Sitio estático (HTML, CSS y JavaScript). Súbalo completo a su repositorio de GitHub y active
Settings > Pages > rama `main`, carpeta raíz.

## Estructura
- `index.html` y `pages/`: Inicio, Quiénes somos, Equipo, Servicios, Trabaje con nosotros, PQRSF,
  Contáctenos, Políticas y manuales, páginas legales y de cuenta (iniciar-sesion, registro, recuperar, cuenta).
- `css/` (styles, auth, docs) · `js/` (main, config, auth, auth-config, docs) · `img/`.
- `js/config.js`: carrusel, WhatsApp, correos y `formEndpoint` (para recibir los formularios).

## Formularios
Pegue en `formEndpoint` (js/config.js) la dirección de un servicio como Formspree o Getform para que
lleguen solos, con la hoja de vida adjunta.

## Cuentas de usuario reales (Supabase, gratis)
1. Cree un proyecto en https://supabase.com.
2. Project Settings > API: copie Project URL y la clave `anon public` en `js/auth-config.js`.
3. Authentication > URL Configuration: ponga la dirección de su sitio en Site URL y Redirect URLs.
Sin esa configuración el acceso funciona en modo demostración (cuentas solo en el navegador).
Nunca publique la clave `service_role`.

## Datos que debe confirmar
Correos (`contacto@`, `pqrsf@`, `talentohumano@`), redes sociales (hoy apuntan a `#`),
dominio en `sitemap.xml`/`robots.txt` y fotos propias en `img/hero/`.
