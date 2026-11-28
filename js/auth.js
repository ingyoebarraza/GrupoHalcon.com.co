/* ===== Grupo Halcón · autenticación: login, registro, recuperación y cuenta ===== */
(function(){
const $=(s,e=document)=>e.querySelector(s),$$=(s,e=document)=>[...e.querySelectorAll(s)];
const root=document.body.dataset.root||"",page=document.body.dataset.page||"";
const CFG=window.HALCON_AUTH||{},live=!!(CFG.supabaseUrl&&CFG.supabaseKey);
const ES={'Invalid login credentials':'Correo o contraseña incorrectos.','already registered':'Este correo ya está registrado.','Email not confirmed':'Confirme su correo antes de ingresar.','at least':'La contraseña es demasiado corta.','rate limit':'Demasiados intentos. Espere unos minutos.'};
const tr=m=>{for(const k in ES)if((m||'').includes(k))return ES[k];return 'No pudimos completar la acción. Intente de nuevo.'};
const base=location.origin+location.pathname.replace(/[^/]*$/,'');
/* --- Almacenamiento seguro (try/catch) --- */
const LS={get(k){try{return JSON.parse(localStorage.getItem(k))}catch(e){return null}},set(k,v){try{localStorage.setItem(k,JSON.stringify(v))}catch(e){}},del(k){try{localStorage.removeItem(k)}catch(e){}}};
const hash=async s=>{try{const b=await crypto.subtle.digest('SHA-256',new TextEncoder().encode('halcon:'+s));return [...new Uint8Array(b)].map(x=>x.toString(16).padStart(2,'0')).join('')}catch(e){let h=5381;for(const c of s)h=(h*33)^c.charCodeAt(0);return 'x'+(h>>>0)}};
/* --- Cliente Supabase (se carga solo cuando hace falta) --- */
let sb;const load=()=>new Promise((ok,no)=>{if(window.supabase)return ok();const s=document.createElement('script');s.src='https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2.45.4/dist/umd/supabase.min.js';s.onload=ok;s.onerror=no;document.head.appendChild(s)});
const client=async()=>{if(!sb){await load();sb=window.supabase.createClient(CFG.supabaseUrl,CFG.supabaseKey)}return sb};
const mapU=u=>({email:u.email,nombre:(u.user_metadata||{}).nombre||u.email,telefono:(u.user_metadata||{}).telefono||'',creado:u.created_at});
/* --- API unificada: Supabase real o modo demostración --- */
const api={
 async user(){if(live){const c=await client(),{data}=await c.auth.getSession();return data.session?mapU(data.session.user):null}
  const e=LS.get('halcon_session'),us=LS.get('halcon_users')||{};return e&&us[e]?{email:e,nombre:us[e].nombre,telefono:us[e].telefono,creado:us[e].creado}:null},
 async signUp(f){const e=f.correo.trim().toLowerCase();
  if(live){const c=await client(),{data,error}=await c.auth.signUp({email:e,password:f.clave,options:{data:{nombre:f.nombre.trim(),telefono:f.telefono||''},emailRedirectTo:base+'cuenta.html'}});return error?{error:tr(error.message)}:{confirm:!data.session}}
  const us=LS.get('halcon_users')||{};if(us[e])return{error:'Este correo ya está registrado.'};
  us[e]={nombre:f.nombre.trim(),telefono:f.telefono||'',hash:await hash(f.clave+e),creado:new Date().toISOString()};LS.set('halcon_users',us);LS.set('halcon_session',e);return{}},
 async signIn(f){const e=f.correo.trim().toLowerCase();
  if(live){const c=await client(),{error}=await c.auth.signInWithPassword({email:e,password:f.clave});return error?{error:tr(error.message)}:{}}
  const us=LS.get('halcon_users')||{};if(!us[e]||us[e].hash!==await hash(f.clave+e))return{error:'Correo o contraseña incorrectos.'};LS.set('halcon_session',e);return{}},
 async signOut(){if(live){const c=await client();await c.auth.signOut()}else LS.del('halcon_session')},
 async reset(email){if(live){const c=await client(),{error}=await c.auth.resetPasswordForEmail(email.trim(),{redirectTo:base+'cuenta.html'});return error?{error:tr(error.message)}:{}}return{demo:true}},
 async setPass(p){if(live){const c=await client(),{error}=await c.auth.updateUser({password:p});return error?{error:tr(error.message)}:{}}
  const e=LS.get('halcon_session'),us=LS.get('halcon_users')||{};if(!us[e])return{error:'Sesión no válida.'};us[e].hash=await hash(p+e);LS.set('halcon_users',us);return{}}
};
/* --- Utilidades de interfaz --- */
function toast(msg,t){let c=$('.toasts');if(!c){c=document.createElement('div');c.className='toasts';c.setAttribute('role','status');document.body.appendChild(c)}
 const d=document.createElement('div');d.className='toast '+(t||'');d.textContent=msg;c.appendChild(d);setTimeout(()=>{d.style.transition='opacity .4s';d.style.opacity=0;setTimeout(()=>d.remove(),400)},4200)}
function check(i){const w=i.closest('.fld')||i.closest('.chk'),v=i.value;let m='';
 if(i.type==='checkbox'){if(i.required&&!i.checked)m='Debe aceptar para continuar.'}
 else if(i.required&&!v.trim())m='Este campo es obligatorio.';
 else if(i.type==='email'&&!/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(v.trim()))m='Escriba un correo válido.';
 else if(i.dataset.min&&v.length<+i.dataset.min)m=`Mínimo ${i.dataset.min} caracteres.`;
 else if(i.dataset.match&&v!==$(i.dataset.match).value)m='Las contraseñas no coinciden.';
 else if(i.name==='telefono'&&v&&!/^[0-9+\s()-]{7,15}$/.test(v))m='Teléfono no válido.';
 w.classList.toggle('bad',!!m);w.classList.toggle('good',!m&&!!v&&i.type!=='checkbox');const e=$('.err',w);if(e)e.textContent=m;return !m}
function meter(i){const v=i.value;let s=0;if(v.length>=8)s++;if(/[a-z]/.test(v)&&/[A-Z]/.test(v))s++;if(/\d/.test(v))s++;if(/[^A-Za-z0-9]/.test(v))s++;
 const f=i.form,m=$('.meter',f);if(!m)return;m.dataset.s=v?s:0;$('.mt',f).textContent=v?['Muy débil','Débil','Aceptable','Buena','Excelente'][s]:''}
const shake=f=>{f.classList.remove('shake');void f.offsetWidth;f.classList.add('shake')};
/* --- Acciones por formulario --- */
const H={
 async login(f){const r=await api.signIn(f);return r.error?r:{go:'cuenta.html',msg:'¡Bienvenido de nuevo!'}},
 async registro(f){const r=await api.signUp(f);if(r.error)return r;return r.confirm?{msg:'Cuenta creada. Revise su correo para confirmarla.',clear:1}:{go:'cuenta.html',msg:'Cuenta creada con éxito.'}},
 async recuperar(f){const r=await api.reset(f.correo);return r.error?r:{msg:r.demo?'Modo demostración: no se envían correos reales.':'Si el correo existe, recibirá un enlace para restablecer su contraseña.',clear:1}},
 async clave(f){const r=await api.setPass(f.clave);return r.error?r:{msg:'Contraseña actualizada.',clear:1}}
};
$$('form[data-auth]').forEach(form=>{
 $$('input',form).forEach(i=>{i.addEventListener('blur',()=>{if(i.value||i.type==='checkbox')check(i)});i.addEventListener('input',()=>{if(i.closest('.bad'))check(i);if(i.dataset.strength)meter(i);const m=i.dataset.match?null:$$('[data-match="#'+i.id+'"]',form)[0];if(m&&m.value)check(m)})});
 $$('.eye',form).forEach(b=>b.addEventListener('click',()=>{const i=$('input',b.parentElement),s=i.type==='password';i.type=s?'text':'password';b.textContent=s?'Ocultar':'Mostrar';b.setAttribute('aria-label',s?'Ocultar contraseña':'Mostrar contraseña')}));
 form.addEventListener('submit',async e=>{e.preventDefault();
  if(!$$('input',form).map(check).every(Boolean)){shake(form);const b=$('.bad input',form);b&&b.focus();return}
  const btn=$('button[type=submit]',form);btn.classList.add('loading');btn.disabled=true;
  const f=Object.fromEntries(new FormData(form));let r;try{r=await H[form.dataset.auth](f)}catch(x){r={error:'Error de conexión. Intente de nuevo.'}}
  btn.classList.remove('loading');btn.disabled=false;
  if(r.error){toast(r.error,'err');shake(form)}else{toast(r.msg,'ok');if(r.clear){form.reset();$$('.fld,.chk',form).forEach(w=>w.classList.remove('good','bad'));$$('input',form).forEach(i=>i.dataset.strength&&meter(i))}if(r.go)setTimeout(()=>location.href=r.go,900)}})});
/* --- Frases rotativas del panel --- */
const rot=$$('.rot span');if(rot.length){let k=0;rot[0].classList.add('on');setInterval(()=>{rot[k].classList.remove('on');k=(k+1)%rot.length;rot[k].classList.add('on')},3000)}
/* --- Aviso de modo demostración --- */
if(!live&&$('.auth-card'))$('.auth-card').insertAdjacentHTML('afterbegin','<div class="demo-note"><strong>Modo demostración:</strong> las cuentas se guardan solo en este navegador. Configure <code>js/auth-config.js</code> para activar cuentas reales.</div>');
/* --- Enlace "Ingresar / Mi cuenta" en el menú (en todas las páginas) --- */
function hint(){if(live){try{return Object.keys(localStorage).some(k=>/^sb-.*-auth-token$/.test(k))}catch(e){return false}}return !!LS.get('halcon_session')}
const ul=$('.nav ul');if(ul&&!$('.nav-auth')){
 if(!$('link[href$="auth.css"]')){const l=document.createElement('link');l.rel='stylesheet';l.href=root+'css/auth.css';document.head.appendChild(l)}
 const li=document.createElement('li');li.className='nav-auth';const on=hint();li.innerHTML=`<a href="${root}pages/${on?'cuenta':'iniciar-sesion'}.html">${on?'Mi cuenta':'Ingresar'}</a>`;ul.appendChild(li)}
/* --- Lógica por página --- */
(async()=>{
 if(['login','registro'].includes(page)&&await api.user())return void location.replace('cuenta.html');
 if(page==='cuenta'){const u=await api.user();if(!u)return void location.replace('iniciar-sesion.html');
  $$('[data-u]').forEach(e=>{const v=u[e.dataset.u];e.textContent=e.dataset.u==='creado'&&v?new Date(v).toLocaleDateString('es-CO',{year:'numeric',month:'long',day:'numeric'}):(v||'—')});
  $$('[data-u-ini]').forEach(e=>e.textContent=(u.nombre||'?').trim().charAt(0).toUpperCase());
  const o=$('#salir');o&&o.addEventListener('click',async()=>{await api.signOut();location.href='iniciar-sesion.html'})}
})();
})();
