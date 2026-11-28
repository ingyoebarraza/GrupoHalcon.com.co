/* ===== Políticas y manuales: pestañas, índice, búsqueda y progreso ===== */
(function(){
const $=(s,e=document)=>e.querySelector(s),$$=(s,e=document)=>[...e.querySelectorAll(s)];
const norm=s=>s.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g,'');
const panels=$$('.dpanel'),tabs=$$('.dtabs button');let cur=panels[0];
const bar=$('.docs-bar'),top=$('.totop'),q=$('#dq'),cnt=$('.dcount');
function openTab(id,keep){const p=panels.find(x=>x.id===id)||panels[0];cur=p;panels.forEach(x=>x.classList.toggle('on',x===p));tabs.forEach(b=>b.setAttribute('aria-selected',b.dataset.tab===p.id));if(!keep)history.replaceState(null,'','#'+p.id);if(q&&q.value)search();spy()}
function reveal(id){const t=document.getElementById(id);if(!t)return false;const p=t.closest('.dpanel');p&&openTab(p.id,true);let d=t.closest('details');if(d)d.open=true;if(t.tagName==='DETAILS')t.open=true;setTimeout(()=>t.scrollIntoView({behavior:'smooth',block:'start'}),60);return true}
tabs.forEach(b=>b.addEventListener('click',()=>{openTab(b.dataset.tab);scrollTo({top:0,behavior:'smooth'})}));
$$('.toc a').forEach(a=>a.addEventListener('click',e=>{const id=a.getAttribute('href').slice(1);e.preventDefault();history.replaceState(null,'','#'+id);reveal(id)}));
function init(){const h=location.hash.slice(1);if(h&&panels.some(p=>p.id===h))openTab(h,true);else if(h&&document.getElementById(h)){openTab(panels[0].id,true);reveal(h)}else openTab(panels[0].id,true)}
addEventListener('hashchange',init);
/* Búsqueda */
function search(){if(!q)return;const t=norm(q.value.trim());let n=0;
 $$('.dsec',cur).forEach(s=>{const hit=!t||norm(s.textContent).includes(t);s.hidden=!hit;
  $$('details.pr',s).forEach(d=>{const h=!t||norm(d.textContent).includes(t);d.hidden=!h;if(t&&h)d.open=true});if(hit)n++});
 $$('.toc a',cur).forEach(a=>{const el=document.getElementById(a.getAttribute('href').slice(1));a.hidden=!!(el&&(el.hidden||el.closest('[hidden]')))});
 cnt.textContent=t?`${n} sección(es) con coincidencias`:'';$('.nores',cur).style.display=t&&!n?'block':'none'}
q&&q.addEventListener('input',search);
$$('[data-exp]').forEach(b=>b.addEventListener('click',()=>$$('details.pr',cur).forEach(d=>d.open=b.dataset.exp==='1')));
$('#imprimir')&&$('#imprimir').addEventListener('click',()=>{$$('details.pr').forEach(d=>d.open=true);print()});
/* Progreso, volver arriba e índice activo */
function spy(){const h=document.documentElement,sc=h.scrollTop,max=h.scrollHeight-h.clientHeight;bar.style.width=(max>0?sc/max*100:0)+'%';top.classList.toggle('show',sc>600);
 let a=null;$$('.dsec,details.pr',cur).forEach(s=>{if(!s.hidden&&s.getBoundingClientRect().top<140)a=s.id});
 $$('.toc a',cur).forEach(l=>l.classList.toggle('on',l.getAttribute('href')==='#'+a))}
addEventListener('scroll',spy,{passive:true});top.addEventListener('click',()=>scrollTo({top:0,behavior:'smooth'}));
addEventListener('beforeprint',()=>$$('details.pr').forEach(d=>d.open=true));
init();
})();
