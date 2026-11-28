/* ===== Configuración de autenticación (Supabase) =====
   1) Cree un proyecto gratis en https://supabase.com
   2) Project Settings > API: copie "Project URL" y la clave "anon public"
   3) Péguelas aquí. La clave anon es pública por diseño; NUNCA ponga la service_role.
   Si las deja vacías, el sitio funciona en MODO DEMOSTRACIÓN (cuentas solo en el navegador, no son reales). */
window.HALCON_AUTH = {
  supabaseUrl: "",
  supabaseKey: ""
};
