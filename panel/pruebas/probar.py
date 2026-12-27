#!/usr/bin/env python3
"""Prueba el ingreso del panel en un Apache real con HTTPS y PHP.

Copia servidor/ a una carpeta temporal con la misma forma que un cPanel
(public_html y halcon_privado lado a lado) y hace solicitudes como un visitante.
Requiere: apache2, libapache2-mod-php, php-mysql, mariadb-server, openssl, curl. No toca el sitio publicado.
Uso: python3 panel/pruebas/probar.py [--dejar-abierto]
"""
import datetime, json, os, re, secrets, shutil, subprocess, sys, tempfile, time
from pathlib import Path

# Se puede probar un paquete ya extraído: PAQUETE=/ruta python3 probar.py
SERVIDOR = Path(os.environ.get("PAQUETE") or Path(__file__).resolve().parent.parent / "servidor")
PUERTO, PUERTO_HTTP, PUERTO_BD = 18443, 18080, 18306
URL = f"https://localhost:{PUERTO}/panel/"
MODULOS = "/usr/lib/apache2/modules"
CLAVE_BD = secrets.token_hex(12)
SQL = Path(__file__).resolve().parent.parent / "base-de-datos.sql"
fallos = total = 0


def ok(nombre, condicion, detalle=""):
    global fallos, total
    total += 1
    fallos += not condicion
    print(("  ok    " if condicion else "  FALLA ") + nombre + ("" if condicion else f"  -> {detalle}"))


class Navegador:
    def __init__(self, tmp):
        self.cookies = tmp / f"cookies-{secrets.token_hex(4)}"

    def pedir(self, ruta="", metodo="GET", form=None, cuerpo=None, csrf=None, url=None, cab=()):
        cmd = ["curl", "-sk", "--noproxy", "*", "--path-as-is", "-i", "-X", metodo, "-b", self.cookies, "-c", self.cookies, "-m", "20"]
        for k, v in (form or {}).items():
            cmd += ["--data-urlencode", f"{k}={v}"]
        if csrf:
            cmd += ["-H", f"X-CSRF-Token: {csrf}"]
        for c in cab:
            cmd += ["-H", c]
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


def abrir_bd(tmp):
    datos = tmp / "bd"
    usuario = ["--user=mysql"] if os.geteuid() == 0 else []
    datos.mkdir()
    if usuario:
        shutil.chown(datos, "mysql")
    subprocess.run(["mariadb-install-db", "--no-defaults", f"--datadir={datos}", "--auth-root-authentication-method=normal", *usuario], check=True, capture_output=True)
    proc = subprocess.Popen(["mariadbd", "--no-defaults", f"--datadir={datos}", f"--socket={datos}/s", f"--port={PUERTO_BD}",
                             "--bind-address=127.0.0.1", f"--log-error={datos}/error.log", *usuario], start_new_session=True)
    for _ in range(100):
        if subprocess.run(["mariadb-admin", "--no-defaults", f"--socket={datos}/s", "-uroot", "ping"], capture_output=True).returncode == 0:
            break
        time.sleep(0.1)
    sql(tmp, f"CREATE DATABASE panel; CREATE USER panel@'127.0.0.1' IDENTIFIED BY '{CLAVE_BD}'; GRANT ALL ON panel.* TO panel@'127.0.0.1';", None)
    return proc


def sql(tmp, texto, base="panel"):
    r = subprocess.run(["mariadb", "--no-defaults", f"--socket={tmp}/bd/s", "-uroot", "-N", *([base] if base else [])], input=texto.encode(), capture_output=True)
    if r.returncode:
        raise RuntimeError(r.stderr.decode())
    return r.stdout.decode()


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
    os.chmod(tmp, 0o755)
    casa, proc = preparar(tmp)
    proc_bd = abrir_bd(tmp)
    priv = casa / "halcon_privado"
    try:
        probar(tmp, casa, priv)
        print(f"\n{total - fallos} de {total} comprobaciones correctas")
        if "--dejar-abierto" in sys.argv:
            print("Abierto en", URL, "carpeta", casa, flush=True)
            proc.wait()
    finally:
        for p in (proc, proc_bd):
            p.terminate()
            p.wait()
        if not fallos:
            shutil.rmtree(tmp)
        else:
            print("Registros en", tmp)
    sys.exit(bool(fallos))


def probar(tmp, casa, priv):
    correo, clave = "prueba@example.com", secrets.token_urlsafe(18)
    marca = "CEDULA-" + secrets.token_hex(6)
    vacio = {k: [] for k in ("equipment", "maintenance", "trainings", "candidates", "preoperationals")}
    datos = {**vacio, "candidates": [{"id": "2", "documento": marca, "salarioAcordadoCop": 1.5}, {"id": "1", "nombreCompleto": "Ñandú 🚜"}]}
    recurso = next((priv / "app/assets").glob("*.js")).name
    visita = Navegador(tmp)

    print("Instalación incompleta")
    est, _, txt = visita.pedir()
    ok("sin config.php explica qué falta", est == 503 and "config.php" in txt and 'id="root"' not in txt, txt[-200:])
    ejemplo = (priv / "config.ejemplo.php").read_text()
    (priv / "config.php").write_text(ejemplo)
    est, _, txt = visita.pedir()
    ok("con datos errados explica qué revisar", est == 503 and "base de datos" in txt and "ESCRIBA" not in txt, txt[-200:])
    listo = ejemplo.replace("'localhost'", f"'127.0.0.1;port={PUERTO_BD}'").replace("ESCRIBA_AQUI_LA_BASE", "panel").replace("ESCRIBA_AQUI_EL_USUARIO", "panel").replace("ESCRIBA_AQUI_LA_CLAVE", CLAVE_BD)
    (priv / "config.php").write_text(listo)
    est, _, txt = visita.pedir()
    ok("sin tablas pide importar el SQL", est == 503 and "base-de-datos.sql" in txt, txt[-200:])
    sql(tmp, SQL.read_text())
    sql(tmp, SQL.read_text())
    generado = subprocess.run(["php", SQL.parent / "crear_sql.php"], capture_output=True, text=True).stdout
    ok("base-de-datos.sql está al día con los módulos", generado == SQL.read_text())

    print("Sin iniciar sesión")
    est, cab, txt = visita.pedir()
    ok("la entrada muestra el ingreso, no el panel", est == 200 and "Iniciar sesión" in txt and 'id="root"' not in txt and "PANEL-VIEJO" not in txt, txt[:80])
    ok("un index.html viejo no se entrega", "PANEL-VIEJO" not in visita.pedir("index.html")[2])
    ok("la cookie es Secure, HttpOnly y SameSite=Strict", all(x in cab.lower() for x in ("secure", "httponly", "samesite=strict")), cab)
    ok("no se guarda en caché", "no-store" in cab)
    ok("no se puede leer los datos", visita.pedir("api/datos")[0] == 401)
    ok("no se puede guardar datos", visita.pedir("api/datos", "PUT", cuerpo={"revision": 0, "dataset": datos})[0] == 401)
    ok("no se puede descargar el código del panel", visita.pedir("assets/" + recurso)[0] == 401)
    for r in ("..%2f..%2fhalcon_privado/config.php", "../../halcon_privado/panel.php", "../halcon_privado/panel.php", ".htaccess"):
        est, _, txt = visita.pedir(r)
        ok(f"ruta con trampa {r}", est != 200 and "password" not in txt and CLAVE_BD not in txt, est)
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
    guardado = sql(tmp, "SELECT * FROM usuarios")
    ok("la contraseña queda con hash bcrypt", clave not in guardado and "$2y$12$" in guardado)

    print("Con sesión")
    est, _, txt = dueno.pedir()
    ok("se entrega el panel", est == 200 and 'id="root"' in txt)
    ok("se entrega el código del panel", dueno.pedir("assets/" + recurso)[0] == 200)
    ok("una ruta con trampa no sale de la aplicación", dueno.pedir("..%2fpanel.php")[0] == 404)
    est, _, txt = dueno.pedir("api/datos")
    estado = json.loads(txt)
    csrf = estado["csrf"]
    ok("empieza sin datos", est == 200 and estado["revision"] == 0 and all(estado["dataset"][k] == [] for k in vacio))
    ok("no guarda sin la clave CSRF", dueno.pedir("api/datos", "PUT", cuerpo={"revision": 0, "dataset": datos})[0] == 403)
    ok("rechaza datos con otra forma", dueno.pedir("api/datos", "PUT", cuerpo={"revision": 0, "dataset": {"equipment": 1}}, csrf=csrf)[0] == 422)
    ok("rechaza datos enormes", dueno.pedir("api/datos", "PUT", cuerpo=b"x" * (8 * 1024 * 1024 + 5), csrf=csrf)[0] == 413)
    ok("guarda", dueno.pedir("api/datos", "PUT", cuerpo={"revision": 0, "dataset": datos}, csrf=csrf)[0] == 200)
    leido = json.loads(dueno.pedir("api/datos")[2])["dataset"]["candidates"]
    ok("lee lo guardado, en el mismo orden", [c["id"] for c in leido] == ["2", "1"] and leido[0]["documento"] == marca
       and leido[0]["salarioAcordadoCop"] == 1.5 and leido[1]["nombreCompleto"] == "Ñandú 🚜", leido)
    ok("no pisa cambios de otra persona", dueno.pedir("api/datos", "PUT", cuerpo={"revision": 0, "dataset": vacio}, csrf=csrf)[0] == 409)
    ok("borrar deja constancia recuperable", dueno.pedir("api/datos", "PUT", cuerpo={"revision": 1, "dataset": vacio}, csrf=csrf)[0] == 200
       and marca in sql(tmp, "SELECT anterior FROM bitacora WHERE accion = 'borrar'"))
    dueno.pedir("api/datos", "PUT", cuerpo={"revision": 2, "dataset": datos}, csrf=csrf)
    ok("los datos guardados siguen cerrados para un visitante", marca not in visita.pedir("api/datos")[2])

    probar_gestion(tmp, priv, dueno, csrf, correo, clave)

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
    sql(tmp, "RENAME TABLE usuarios TO aparte")
    est, _, txt = otro.pedir()
    ok("si falla la base, el panel queda cerrado", est == 503 and 'id="root"' not in txt and str(tmp) not in txt, txt)
    sql(tmp, "RENAME TABLE aparte TO usuarios")
    shutil.copytree(priv, casa / "public_html/halcon_privado")
    priv.rename(tmp / "aparte")
    est, _, txt = visita.pedir()
    ok("si halcon_privado queda en public_html, el panel no abre y dice por qué", est == 503 and "dentro de public_html" in txt and 'id="root"' not in txt, est)
    ok("y sus archivos tampoco se descargan", visita.pedir(url=f"https://localhost:{PUERTO}/halcon_privado/config.php")[0] == 403)
    shutil.rmtree(casa / "public_html/halcon_privado")
    (tmp / "aparte").rename(priv)
    (priv / "datos/intentos.json").unlink()


def probar_gestion(tmp, priv, dueno, csrf, correo, clave):
    def api(quien, clave_csrf, metodo, ruta, cuerpo=None):
        """Como el panel: PUT y DELETE viajan en un POST con X-Metodo."""
        if metodo == "GET":
            est, _, txt = quien.pedir("api/" + ruta)
        else:
            est, _, txt = quien.pedir("api/" + ruta, "POST", cuerpo=cuerpo or {}, csrf=clave_csrf, cab=[f"X-Metodo: {metodo}"])
        return est, json.loads(txt)

    def admin(metodo, ruta, cuerpo=None):
        return api(dueno, csrf, metodo, ruta, cuerpo)

    def dia(n):
        # El panel usa la hora de Bogotá.
        return ((datetime.datetime.now(datetime.timezone.utc) - datetime.timedelta(hours=5)).date() + datetime.timedelta(days=n)).isoformat()

    print("Módulos")
    base = {"nombre": "Ana Ficticia", "tipo_documento": "Cédula de ciudadanía", "documento": "1000", "cargo": "Operadora", "estado": "Activo"}
    est, r = admin("POST", "m/empleados", {"datos": {**base, "licencia_vencimiento": dia(-3), "examen_vencimiento": dia(10), "alturas_vencimiento": dia(90), "salario": "2500000.50"}})
    ok("crea un empleado", est == 201 and r["fila"]["salario"] == 2500000.5, r)
    ana = r["fila"]
    ok("no repite el documento", admin("POST", "m/empleados", {"datos": base})[0] == 409)
    ok("exige los campos obligatorios", admin("POST", "m/empleados", {"datos": {**base, "cargo": " "}})[0] == 422)
    ok("rechaza fechas imposibles", admin("POST", "m/empleados", {"datos": {**base, "documento": "2", "fecha_ingreso": "2026-02-30"}})[0] == 422)
    ok("rechaza opciones inventadas", admin("POST", "m/empleados", {"datos": {**base, "documento": "2", "estado": "Otro"}})[0] == 422)
    ok("rechaza módulos inventados", admin("GET", "m/usuarios")[0] == 403)
    ok("no cambia sin clave CSRF", api(dueno, None, "DELETE", f"m/empleados/{ana['id']}")[0] == 403)
    est, r = admin("PUT", f"m/empleados/{ana['id']}", {"version": 1, "datos": {**ana, "cargo": "Supervisora"}})
    ok("edita", est == 200 and r["fila"]["cargo"] == "Supervisora" and r["fila"]["version"] == 2, r)
    ok("no pisa la edición de otra persona", admin("PUT", f"m/empleados/{ana['id']}", {"version": 1, "datos": ana})[0] == 409)

    pago = {"empleado": ana["id"], "periodo": dia(0)[:7], "corte": "Mes completo", "sueldo": 1000, "auxilio_transporte": 200, "salud": 40, "pension": 40, "neto": 999999, "estado": "Por pagar"}
    est, r = admin("POST", "m/nomina", {"datos": pago})
    ok("calcula el neto en el servidor", est == 201 and r["fila"]["neto"] == 1120 and r["fila"]["empleado_nombre"] == "Ana Ficticia", r)
    ok("no borra un empleado con nómina", admin("DELETE", f"m/empleados/{ana['id']}")[0] == 409)
    ok("rechaza un empleado inexistente", admin("POST", "m/nomina", {"datos": {**pago, "empleado": 9999}})[0] == 422)
    venta = {"fecha": dia(0), "cliente": "Cliente ficticio", "concepto": "Horas de tractor", "subtotal": 100, "iva": 19, "estado": "Pendiente", "fecha_vencimiento": dia(5)}
    admin("POST", "m/ventas", {"datos": venta})
    admin("POST", "m/ventas", {"datos": {**venta, "estado": "Anulada"}})
    admin("POST", "m/compras", {"datos": {"fecha": dia(0), "proveedor": "Taller", "categoria": "Repuestos", "equipo": "GH-1", "concepto": "Filtro", "subtotal": 50, "estado": "Pagada", "fecha_vencimiento": dia(-5)}})
    admin("POST", "m/contabilidad", {"datos": {"fecha": dia(0), "tipo": "Egreso", "cuenta": "Banco", "concepto": "Comisión", "valor": 7}})
    est, r = admin("GET", f"reportes?anio={dia(0)[:4]}")
    mes = r["meses"][int(dia(0)[5:7]) - 1]
    ok("el reporte suma sin lo anulado", (mes["ventas"], mes["compras"], mes["nomina"], mes["otrosEgresos"], r["porCobrar"], r["porPagar"]) == (119, 50, 1120, 7, 119, 0), r)

    print("Archivos")
    est, r = admin("POST", "m/fichas_tecnicas", {"datos": {"nombre": "Ficha tractor", "equipo": "GH-1", "fecha": ""}})
    ficha = r["fila"]["id"]
    pdf = b"%PDF-1.4\n1 0 obj<<>>endobj\ntrailer<<>>\n%%EOF"

    def subir(quien, token, nombre, contenido, modulo="fichas_tecnicas", registro=None):
        est, _, txt = quien.pedir(f"api/m/{modulo}/{registro or ficha}/archivos", "POST", cuerpo=contenido, csrf=token, cab=["X-Nombre: " + nombre])
        return est, json.loads(txt)

    est, r = subir(dueno, csrf, "Ficha%20t%C3%A9cnica.pdf", pdf)
    ok("sube un PDF", est == 201 and r["fila"]["archivos"][0]["nombre"] == "Ficha técnica.pdf", r)
    archivo = r["fila"]["archivos"][0]["id"]
    est, cab, txt = dueno.pedir(f"api/archivos/{archivo}")
    ok("lo descarga igual, como adjunto", est == 200 and txt.encode() == pdf and "attachment" in cab and "Ficha%20t%C3%A9cnica.pdf" in cab, cab)
    ok("rechaza PHP", subir(dueno, csrf, "x.php", b"<?php")[0] == 422)
    ok("rechaza contenido disfrazado", subir(dueno, csrf, "x.pdf", b"<?php echo 1;")[0] == 422)
    ok("rechaza más de 15 MB", subir(dueno, csrf, "x.pdf", pdf + b"0" * (15 * 1024 * 1024))[0] == 413)
    limite = 1024 * 1024 * 10  # Más que el post_max_size habitual (8 MB).
    est, r = subir(dueno, csrf, "grande.pdf", pdf + b"0" * limite)
    ok("sube 10 MB", est == 201 and r["fila"]["archivos"][-1]["tamano"] == limite + len(pdf), r)
    admin("DELETE", f"archivos/{r['fila']['archivos'][-1]['id']}" if est == 201 else "nada")
    ok("la configuración de PHP no se publica", "post_max" not in dueno.pedir(".user.ini")[2])
    ok("sin sesión no se descarga", Navegador(tmp).pedir(f"api/archivos/{archivo}")[0] == 401)

    print("Alertas")
    est, r = admin("GET", "datos")
    hojas, rev = r["dataset"], r["revision"]
    hojas["equipment"] = [{"id": "e1", "idEquipo": "GH-1", "tipoMaquinaria": "Tractor", "vigenciaSoat": dia(-1), "vigenciaTecnomecanica": dia(31), "polizaTodoRiesgo": f"Póliza 88 · {dia(30)}", "estadoOperativo": "Operativo", "anio": 2020}]
    hojas["maintenance"] = [
        {"id": "m2", "idRegistro": "MNT-0002", "idEquipoPlaca": "GH-1", "fechaIntervencion": dia(-10), "tipoActividad": "Preventivo", "proximoMantenimiento": dia(4), "costoCop": 5},
        {"id": "m1", "idRegistro": "MNT-0001", "idEquipoPlaca": "GH-1 / ABC", "fechaIntervencion": dia(-300), "tipoActividad": "Preventivo", "proximoMantenimiento": dia(-100)}]
    hojas["preoperationals"] = [{"id": "p1", "idEquipoCodigo": "GH-1", "fechaInspeccion": dia(-1), "horaInspeccion": "07:00", "estadoFinalEquipo": "No Apto - Bloqueado", "cedulaDocumento": "CEDULA-AJENA"}]
    est, r = admin("PUT", "datos", {"revision": rev, "dataset": hojas})
    ok("guarda flota y preoperacional", est == 200, r)
    alertas = {a["category"]: a for a in admin("GET", "alertas")[1]["alertas"]}
    ok("avisa SOAT vencido", alertas.get("SOAT", {}).get("severity") == "vencido" and alertas["SOAT"]["daysRemaining"] == -1, alertas)
    ok("avisa la póliza en el día 30 y no la tecnomecánica en el 31", "Póliza" in alertas and "Tecnomecánica" not in alertas)
    ok("avisa licencia y examen, no alturas a 90 días", alertas["Licencia de conducción"]["severity"] == "vencido" and alertas["Examen médico"]["severity"] == "proximo" and "Curso de alturas" not in alertas)
    ok("avisa solo el último mantenimiento", alertas["Mantenimiento"]["daysRemaining"] == 4, alertas["Mantenimiento"])
    ok("avisa el cobro pendiente y no la compra pagada", "Cobro pendiente" in alertas and "Pago a proveedor" not in alertas)
    ok("el equipo bloqueado es crítico y va primero", admin("GET", "alertas")[1]["alertas"][0]["category"] == "Preoperacional")
    correo_txt = subprocess.run(["php", priv / "avisos.php", "--ver"], capture_output=True, text=True).stdout
    ok("el aviso por correo trae las alertas, sin cobros", "SOAT: GH-1" in correo_txt and "Cobro" not in correo_txt, correo_txt)

    print("Permisos por rol")
    ok("pide 12 caracteres", admin("POST", "usuarios", {"correo": "x@example.com", "nombre": "X", "rol": "operador", "clave": "corta"})[0] == 422)
    personas = {}
    for rol in ("operaciones", "talento", "contable", "operador"):
        est, r = admin("POST", "usuarios", {"correo": f"{rol}@example.com", "nombre": rol, "rol": rol, "clave": clave})
        p = Navegador(tmp)
        p.ingresar(f"{rol}@example.com", clave)
        estado = json.loads(p.pedir("api/datos")[2])
        personas[rol] = (p, estado["csrf"], estado)
    ok("crea usuarios sin mostrar sus claves", est == 200 and len(r["usuarios"]) == 5 and "hash" not in json.dumps(r), r)
    puede = {rol: {m for m in ("empleados", "nomina", "ventas", "fichas_tecnicas", "control_empleados") if api(p, t, "GET", "m/" + m)[0] == 200} for rol, (p, t, _) in personas.items()}
    ok("cada rol ve solo sus módulos", puede == {
        "operaciones": {"empleados", "fichas_tecnicas", "control_empleados"}, "talento": {"empleados", "nomina", "control_empleados"},
        "contable": {"empleados", "nomina", "ventas", "control_empleados"}, "operador": {"fichas_tecnicas"}}, puede)
    p, t, _ = personas["operaciones"]
    ok("operaciones no ve salarios ni los cambia", "salario" not in api(p, t, "GET", "m/empleados")[1]["filas"][0] and api(p, t, "PUT", f"m/empleados/{ana['id']}", {"version": 2, "datos": base})[0] == 403)
    ok("operaciones no ve cobros en alertas", "Cobro" not in p.pedir("api/alertas")[2] and "SOAT" in p.pedir("api/alertas")[2])
    ok("solo contable y administrador ven reportes", api(p, t, "GET", "reportes")[0] == 403 and api(*personas["contable"][:2], "GET", "reportes")[0] == 200)
    ok("nadie más maneja usuarios", all(api(p, t, "GET", "usuarios")[0] == 403 for p, t, _ in personas.values()))
    p, t, e = personas["contable"]
    ok("contable no ve la flota", e["dataset"]["equipment"] == [] and "flota" not in e["secciones"])
    est, r = api(p, t, "PUT", "datos", {"revision": e["revision"], "dataset": e["dataset"]})
    ok("guardar sin permiso sobre la flota no la borra", sql(tmp, "SELECT COUNT(*) FROM flota").strip() == "1", r)

    p, t, _ = personas["operador"]
    e = json.loads(p.pedir("api/datos")[2])
    ok("el operador no ve preoperacionales ajenos ni costos", "CEDULA-AJENA" not in json.dumps(e) and e["dataset"]["maintenance"][0]["costoCop"] == 0 and e["dataset"]["maintenance"][0]["idRegistro"] == "MNT-0002")
    d = e["dataset"]
    d["preoperationals"] = [{"id": "p2", "idEquipoCodigo": "GH-1", "fechaInspeccion": dia(0), "horaInspeccion": "06:00", "estadoFinalEquipo": "Apto para Operar"}]
    d["equipment"][0]["ultimaInspeccion"] = dia(0)
    est, r = api(p, t, "PUT", "datos", {"revision": e["revision"], "dataset": d})
    ok("el operador registra su preoperacional", est == 200, r)
    ok("y no toca los ajenos ni el mantenimiento", sql(tmp, "SELECT COUNT(*) FROM preoperacionales").strip() == "2" and sql(tmp, "SELECT costo_cop FROM mantenimientos WHERE id = 'm2'").strip() == "5.00")
    ok("un equipo apto de nuevo deja de alertar", "Preoperacional" not in dueno.pedir("api/alertas")[2])
    e = json.loads(p.pedir("api/datos")[2])
    for nombre, cambio in {
        "cambiar el SOAT": lambda x: x["equipment"][0].update(vigenciaSoat="2099-01-01"),
        "borrar un equipo": lambda x: x["equipment"].clear(),
        "borrar su inspección": lambda x: x["preoperationals"].clear(),
        "cambiar su inspección": lambda x: x["preoperationals"][0].update(voBoSupervisor="Aprobado"),
    }.items():
        d = json.loads(json.dumps(e["dataset"]))
        cambio(d)
        ok(f"el operador no puede {nombre}", api(p, t, "PUT", "datos", {"revision": e["revision"], "dataset": d})[0] == 403)
    ok("el operador descarga fichas y no las borra", p.pedir(f"api/archivos/{archivo}")[0] == 200 and api(p, t, "DELETE", f"archivos/{archivo}")[0] == 403)

    yo = next(u for u in admin("GET", "usuarios")[1]["usuarios"] if u["correo"] == correo)
    ok("el administrador no se quita su acceso", admin("PUT", "usuarios", {**yo, "rol": "operador"})[0] == 422)
    op = next(u for u in admin("GET", "usuarios")[1]["usuarios"] if u["rol"] == "operador")
    admin("PUT", "usuarios", {**op, "activo": False})
    ok("desactivar cierra la sesión y el ingreso", p.pedir("api/datos")[0] == 401 and p.ingresar("operador@example.com", clave)[0] == 401)
    p, t, _ = personas["talento"]
    ok("cambia su clave solo con la actual", api(p, t, "POST", "clave", {"actual": "mala", "nueva": clave + "2"})[0] == 422 and api(p, t, "POST", "clave", {"actual": clave, "nueva": clave + "2"})[0] == 200 and p.pedir("api/datos")[0] == 200)
    ok("borra el registro con su archivo", admin("DELETE", f"m/fichas_tecnicas/{ficha}")[0] == 200 and not list((priv / "archivos").iterdir()))
    (priv / "datos/intentos.json").unlink(missing_ok=True)


if __name__ == "__main__":
    main()
