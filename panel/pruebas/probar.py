#!/usr/bin/env python3
"""Prueba el ingreso del panel en un Apache real con HTTPS y PHP.

Copia servidor/ a una carpeta temporal con la misma forma que un cPanel
(public_html y halcon_privado lado a lado) y hace solicitudes como un visitante.
Requiere: apache2, libapache2-mod-php, openssl, curl. No toca el sitio publicado.
Uso: python3 panel/pruebas/probar.py [--dejar-abierto]
"""
import json, os, re, secrets, shutil, subprocess, sys, tempfile, time
from pathlib import Path

# Se puede probar un paquete ya extraído: PAQUETE=/ruta python3 probar.py
SERVIDOR = Path(os.environ.get("PAQUETE") or Path(__file__).resolve().parent.parent / "servidor")
PUERTO, PUERTO_HTTP = 18443, 18080
URL = f"https://localhost:{PUERTO}/panel/"
MODULOS = "/usr/lib/apache2/modules"
fallos = total = 0


def ok(nombre, condicion, detalle=""):
    global fallos, total
    total += 1
    fallos += not condicion
    print(("  ok    " if condicion else "  FALLA ") + nombre + ("" if condicion else f"  -> {detalle}"))


class Navegador:
    def __init__(self, tmp):
        self.cookies = tmp / f"cookies-{secrets.token_hex(4)}"

    def pedir(self, ruta="", metodo="GET", form=None, cuerpo=None, csrf=None, url=None):
        cmd = ["curl", "-sk", "--noproxy", "*", "--path-as-is", "-i", "-X", metodo, "-b", self.cookies, "-c", self.cookies, "-m", "20"]
        for k, v in (form or {}).items():
            cmd += ["--data-urlencode", f"{k}={v}"]
        if csrf:
            cmd += ["-H", f"X-CSRF-Token: {csrf}"]
        entrada = None
        if cuerpo is not None:
            cmd += ["-H", "Content-Type: application/json", "-H", "Expect:", "--data-binary", "@-"]
            entrada = cuerpo if isinstance(cuerpo, bytes) else json.dumps(cuerpo).encode()
        crudo = subprocess.run(cmd + [url or URL + ruta], input=entrada, capture_output=True).stdout.decode("utf-8", "replace")
        cab, _, texto = crudo.partition("\r\n\r\n")
        return int((cab.split() + ["0", "0"])[1]), cab, texto

    def csrf(self, ruta=""):
        m = re.search(r'name="csrf" value="([0-9a-f]+)"', self.pedir(ruta)[2])
        return m.group(1) if m else ""

    def ingresar(self, correo, clave):
        return self.pedir("ingresar", "POST", {"csrf": self.csrf(), "correo": correo, "clave": clave})

    def instalar(self, codigo, correo, clave):
        return self.pedir("instalar", "POST", {"csrf": self.csrf("instalar"), "codigo": codigo, "correo": correo, "clave": clave, "clave2": clave})


def preparar(tmp):
    casa = tmp / "home"
    shutil.copytree(SERVIDOR, casa)
    subprocess.run(["openssl", "req", "-x509", "-newkey", "rsa:2048", "-nodes", "-days", "2", "-subj", "/CN=localhost",
                    "-keyout", tmp / "k.pem", "-out", tmp / "c.pem"], check=True, capture_output=True)
    php = next(Path(MODULOS).glob("libphp*.so"))
    mods = "mpm_prefork authz_core authz_host dir mime rewrite ssl socache_shmcb".split()
    raiz = os.geteuid() == 0
    (tmp / "a.conf").write_text("\n".join(
        [f"LoadModule {m}_module {MODULOS}/mod_{m}.so" for m in mods]
        + [f"LoadModule php_module {php}", f'ServerRoot "{tmp}"', "ServerName localhost", f"Listen 127.0.0.1:{PUERTO}",
           f"Listen 127.0.0.1:{PUERTO_HTTP}", f"PidFile {tmp}/pid", f"ErrorLog {tmp}/error.log", "TypesConfig /etc/mime.types",
           "User www-data\nGroup www-data" if raiz else "", "AddType application/x-httpd-php .php",
           f'DocumentRoot "{casa}/public_html"', "DirectoryIndex index.html index.php",
           f'<Directory "{casa}/public_html">\nAllowOverride All\nOptions +Indexes\nRequire all granted\n</Directory>',
           f"<VirtualHost *:{PUERTO}>\nSSLEngine on\nSSLCertificateFile {tmp}/c.pem\nSSLCertificateKeyFile {tmp}/k.pem\n</VirtualHost>"]))
    # Restos de la versión anterior, que no deben ganarle a index.php.
    (casa / "public_html/panel/index.html").write_text("PANEL-VIEJO")
    (casa / "public_html/src/App.tsx").write_text("CODIGO-VIEJO")
    if raiz:
        subprocess.run(["chown", "-R", "www-data", casa], check=True)
    os.chmod(tmp, 0o755)
    proc = subprocess.Popen(["apache2", "-D", "FOREGROUND", "-f", tmp / "a.conf"], start_new_session=True)
    for _ in range(50):
        if Navegador(tmp).pedir()[0]:
            break
        time.sleep(0.1)
    return casa, proc


def main():
    tmp = Path(tempfile.mkdtemp(prefix="halcon-"))
    casa, proc = preparar(tmp)
    priv = casa / "halcon_privado"
    try:
        probar(tmp, casa, priv)
        print(f"\n{total - fallos} de {total} comprobaciones correctas")
        if "--dejar-abierto" in sys.argv:
            print("Abierto en", URL, "carpeta", casa, flush=True)
            proc.wait()
    finally:
        proc.terminate()
        proc.wait()
        if not fallos:
            shutil.rmtree(tmp)
        else:
            print("Registros en", tmp)
    sys.exit(bool(fallos))


def probar(tmp, casa, priv):
    correo, clave = "prueba@example.com", secrets.token_urlsafe(18)
    marca = "CEDULA-" + secrets.token_hex(6)
    vacio = {k: [] for k in ("equipment", "maintenance", "trainings", "candidates", "preoperationals")}
    datos = {**vacio, "version": 1, "candidates": [{"id": "1", "documento": marca, "extra": {}, "salario": 1.0}]}
    recurso = next((priv / "app/assets").glob("*.js")).name
    visita = Navegador(tmp)

    print("Sin iniciar sesión")
    est, cab, txt = visita.pedir()
    ok("la entrada muestra el ingreso, no el panel", est == 200 and "Iniciar sesión" in txt and 'id="root"' not in txt and "PANEL-VIEJO" not in txt, txt[:80])
    ok("un index.html viejo no se entrega", "PANEL-VIEJO" not in visita.pedir("index.html")[2])
    ok("la cookie es Secure, HttpOnly y SameSite=Strict", all(x in cab.lower() for x in ("secure", "httponly", "samesite=strict")), cab)
    ok("no se guarda en caché", "no-store" in cab)
    ok("no se puede leer los datos", visita.pedir("api/datos")[0] == 401)
    ok("no se puede guardar datos", visita.pedir("api/datos", "PUT", cuerpo={"revision": 0, "dataset": datos})[0] == 401)
    ok("no se puede descargar el código del panel", visita.pedir("assets/" + recurso)[0] == 401)
    for r in ("..%2f..%2fhalcon_privado/datos/usuarios.json", "../../halcon_privado/panel.php", "../halcon_privado/panel.php", ".htaccess"):
        est, _, txt = visita.pedir(r)
        ok(f"ruta con trampa {r}", est != 200 and "password" not in txt, est)
    ok("la instalación está cerrada sin instalar.txt", visita.pedir("instalar")[0] == 303)
    ok("el código viejo de src/ queda cerrado", visita.pedir(url=f"https://localhost:{PUERTO}/src/App.tsx")[0] == 403)
    if (casa / "public_html/index.html").exists():
        for pag in [casa / "public_html/index.html", *(casa / "public_html/pages").glob("*.html")]:
            est, _, txt = visita.pedir(url=f"https://localhost:{PUERTO}/{pag.relative_to(casa / 'public_html')}")
            ok(f"{pag.name} lleva a /panel/", est == 200 and 'href="/panel/"' in txt, est)
        ok("el sitio no publica el hash", "passwordHash" not in visita.pedir(url=f"https://localhost:{PUERTO}/js/auth-config.js")[2])
    est, cab, _ = visita.pedir(url=f"http://localhost:{PUERTO_HTTP}/panel/")
    ok("sin HTTPS redirige a HTTPS", est == 302 and "https://" in cab, cab)

    print("Crear el acceso")
    codigo = secrets.token_urlsafe(16)
    (priv / "instalar.txt").write_text("corto")
    ok("rechaza un código corto", visita.instalar("corto", correo, clave)[0] == 400)
    (priv / "instalar.txt").write_text(codigo + "\n")
    ok("rechaza un código errado", visita.instalar("x" * 20, correo, clave)[0] == 400)
    ok("rechaza una contraseña corta", visita.instalar(codigo, correo, "corta")[0] == 400)
    ok("sin acceso creado, nadie entra", visita.ingresar(correo, clave)[0] == 401)
    dueno = Navegador(tmp)
    ok("acepta el código correcto", dueno.instalar(codigo, correo, clave)[0] == 303)
    ok("el código se borra al usarlo", not (priv / "instalar.txt").exists())
    guardado = (priv / "datos/usuarios.json").read_text()
    ok("la contraseña queda con hash bcrypt", clave not in guardado and "$2y$12$" in guardado)

    print("Con sesión")
    est, _, txt = dueno.pedir()
    ok("se entrega el panel", est == 200 and 'id="root"' in txt)
    ok("se entrega el código del panel", dueno.pedir("assets/" + recurso)[0] == 200)
    ok("una ruta con trampa no sale de la aplicación", dueno.pedir("..%2fpanel.php")[0] == 404)
    est, _, txt = dueno.pedir("api/datos")
    estado = json.loads(txt)
    csrf = estado["csrf"]
    ok("empieza sin datos", est == 200 and estado["revision"] == 0 and estado["dataset"] is None)
    ok("no guarda sin la clave CSRF", dueno.pedir("api/datos", "PUT", cuerpo={"revision": 0, "dataset": datos})[0] == 403)
    ok("rechaza datos con otra forma", dueno.pedir("api/datos", "PUT", cuerpo={"revision": 0, "dataset": {"equipment": 1}}, csrf=csrf)[0] == 422)
    ok("rechaza datos enormes", dueno.pedir("api/datos", "PUT", cuerpo=b"x" * (8 * 1024 * 1024 + 5), csrf=csrf)[0] == 413)
    ok("guarda", dueno.pedir("api/datos", "PUT", cuerpo={"revision": 0, "dataset": datos}, csrf=csrf)[0] == 200)
    ok("lee exactamente lo guardado", json.loads(dueno.pedir("api/datos")[2])["dataset"] == datos)
    ok("no pisa cambios de otra persona", dueno.pedir("api/datos", "PUT", cuerpo={"revision": 0, "dataset": vacio}, csrf=csrf)[0] == 409)
    ok("vaciar deja respaldo", dueno.pedir("api/datos", "PUT", cuerpo={"revision": 1, "dataset": vacio}, csrf=csrf)[0] == 200
       and any(marca in p.read_text() for p in (priv / "datos/respaldos").glob("*.json")))
    dueno.pedir("api/datos", "PUT", cuerpo={"revision": 2, "dataset": datos}, csrf=csrf)
    ok("los datos guardados siguen cerrados para un visitante", marca not in visita.pedir("api/datos")[2])

    print("Salir, vencimiento y cambio de clave")
    galleta = dueno.cookies.read_text()
    ok("salir exige la clave CSRF", dueno.pedir("salir", "POST")[0] == 403)
    ok("salir cierra", dueno.pedir("salir", "POST", csrf=csrf)[0] == 200)
    copia = Navegador(tmp)
    copia.cookies.write_text(galleta)
    ok("una cookie copiada no sirve tras salir", copia.pedir("api/datos")[0] == 401)
    ok("se puede volver a ingresar", dueno.ingresar(correo, clave)[0] == 303 and dueno.pedir("api/datos")[0] == 200)
    for f in (priv / "sesiones").glob("sess_*"):
        f.write_text(re.sub(r"ultimo\|i:\d+", "ultimo|i:1000", f.read_text()))
    ok("la sesión sin uso vence", dueno.pedir("api/datos")[0] == 401)
    dueno.ingresar(correo, clave)
    (priv / "instalar.txt").write_text(codigo)
    otro = Navegador(tmp)
    ok("instalar.txt permite cambiar la clave", otro.instalar(codigo, correo, clave + "Nueva")[0] == 303)
    ok("cambiar la clave cierra las otras sesiones", dueno.pedir("api/datos")[0] == 401)
    ok("la clave anterior ya no sirve", visita.ingresar(correo, clave)[0] == 401)

    print("Intentos y fallas")
    estados = [visita.ingresar(correo, "mala" + str(i))[0] for i in range(6)]
    ok("bloquea tras 5 intentos", estados[-1] == 429, estados)
    ok("bloqueado, ni la clave correcta entra", visita.ingresar(correo, clave + "Nueva")[0] == 429)
    (priv / "datos/usuarios.json").rename(tmp / "u")
    (priv / "datos/usuarios.json").write_text("{dañado")
    est, _, txt = otro.pedir()
    ok("un archivo dañado cierra el panel, no lo abre", est == 500 and 'id="root"' not in txt and str(tmp) not in txt, txt)
    (priv / "datos/usuarios.json").unlink()
    (tmp / "u").rename(priv / "datos/usuarios.json")
    shutil.copytree(priv, casa / "public_html/halcon_privado")
    priv.rename(tmp / "aparte")
    est, _, _ = visita.pedir()
    ok("si halcon_privado queda en public_html, el panel no abre", est in (500, 503), est)
    ok("y sus archivos tampoco se descargan", visita.pedir(url=f"https://localhost:{PUERTO}/halcon_privado/datos/operaciones.json")[0] == 403)
    shutil.rmtree(casa / "public_html/halcon_privado")
    (tmp / "aparte").rename(priv)
    (priv / "datos/intentos.json").unlink()


if __name__ == "__main__":
    main()
