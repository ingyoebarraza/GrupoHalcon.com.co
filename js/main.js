/* ===== Grupo Halcón · interacciones ===== */
(function(){
const C=window.HALCON||{}, $=(s,e=document)=>e.querySelector(s), $$=(s,e=document)=>[...e.querySelectorAll(s)];
const root=document.body.dataset.root||"";
/* Menú móvil */
const b=$('.burger'),n=$('.nav');
b&&b.addEventListener('click',()=>{const o=n.classList.toggle('open');b.setAttribute('aria-expanded',o)});
document.addEventListener('keydown',e=>{if(e.key==='Escape'&&n.classList.contains('open')){n.classList.remove('open');b.setAttribute('aria-expanded',false);b.focus()}});
/* WhatsApp */
const wa=$('.wa'); if(wa) wa.href=`https://wa.me/${C.whatsapp}?text=${encodeURIComponent(C.whatsappMsg||'')}`;
/* Carrusel */
const hero=$('#hero');
if(hero&&C.slides){
  const box=$('.slides',hero),dots=$('.dots',hero);let i=0,t;
  C.slides.forEach((s,k)=>{
    const d=document.createElement('div');d.className='slide';d.setAttribute('role','group');d.setAttribute('aria-label',`Diapositiva ${k+1} de ${C.slides.length}`);
        d.innerHTML=`<div class="bg" style="background-image:url(${s.img})" aria-hidden="true"></div><div class="wrap txt"><h1></h1><p></p><a class="btn"></a></div>`;
    $('h1',d).textContent=s.title;$('p',d).textContent=s.text;const a=$('a',d);a.textContent=s.cta;a.href=s.href;
    box.appendChild(d);
    const p=document.createElement('button');p.setAttribute('aria-label',`Ir a la diapositiva ${k+1}`);p.onclick=()=>{go(k);play()};dots.appendChild(p);
  });
  const sl=$$('.slide',hero),dt=$$('button',dots);
  function go(k){i=(k+sl.length)%sl.length;sl.forEach((s,j)=>{s.classList.toggle('active',j===i);s.setAttribute('aria-hidden',j!==i)});dt.forEach((d,j)=>d.setAttribute('aria-current',j===i))}
  function play(){clearInterval(t);if(!matchMedia('(prefers-reduced-motion:reduce)').matches)t=setInterval(()=>go(i+1),5000)}
  $('.prev',hero).onclick=()=>{go(i-1);play()};$('.next',hero).onclick=()=>{go(i+1);play()};
  hero.addEventListener('mouseenter',()=>clearInterval(t));hero.addEventListener('mouseleave',play);
  hero.addEventListener('keydown',e=>{if(e.key==='ArrowLeft'){go(i-1);play()}if(e.key==='ArrowRight'){go(i+1);play()}});
  go(0);play();
}
/* Aparición escalonada al hacer scroll (fade-in + desplazamiento) */
$$('main h2,main .lead,main .card,main .stat,main .gallery .gi,main .split>*,main .cta-band p,main form,main .info li').forEach(e=>e.classList.add('rv'));
const cnt=new Map();$$('.rv').forEach(e=>{const p=e.parentElement,k=cnt.get(p)||0;cnt.set(p,k+1);e.style.setProperty('--d',Math.min(k,7)*100+'ms')});
const done=e=>{e.classList.add('in');const d=parseInt(e.style.getPropertyValue('--d'))||0;setTimeout(()=>{e.classList.remove('rv','in');e.style.removeProperty('--d')},1000+d)};
const io='IntersectionObserver' in window?new IntersectionObserver(es=>es.forEach(e=>{if(e.isIntersecting){done(e.target);io.unobserve(e.target)}}),{threshold:.1,rootMargin:'0px 0px -6% 0px'}):null;
$$('.rv').forEach(e=>io?io.observe(e):done(e));
/* Sombra del header al desplazarse */
const hd=$('.site-header');const onS=()=>hd&&hd.classList.toggle('scrolled',scrollY>8);addEventListener('scroll',onS,{passive:true});onS();
/* Lightbox para galería y tarjetas */
const imgs=$$('.gallery img,.cfig img');
if(imgs.length){
  const lb=document.createElement('div');lb.className='lb';lb.setAttribute('role','dialog');lb.setAttribute('aria-modal','true');lb.setAttribute('aria-label','Visor de imágenes');
  lb.innerHTML='<button class="x" aria-label="Cerrar">&times;</button><button class="pv" aria-label="Anterior">&#8249;</button><img alt=""><p></p><button class="nx" aria-label="Siguiente">&#8250;</button>';
  document.body.appendChild(lb);const im=$('img',lb),cap=$('p',lb);let grp=[],gi=0,last;
  const show=k=>{gi=(k+grp.length)%grp.length;im.classList.add('sw');setTimeout(()=>{im.src=grp[gi].currentSrc||grp[gi].src;im.alt=grp[gi].alt;cap.textContent=`${grp[gi].alt} (${gi+1}/${grp.length})`;im.classList.remove('sw')},180)};
  const open=el=>{last=el;grp=$$('img',el.closest('.gallery')||el.closest('.grid')||document);gi=grp.indexOf(el);im.src=el.currentSrc||el.src;im.alt=el.alt;cap.textContent=`${el.alt} (${gi+1}/${grp.length})`;lb.classList.add('open');requestAnimationFrame(()=>lb.classList.add('show'));$('.x',lb).focus();document.body.style.overflow='hidden'};
  const close=()=>{lb.classList.remove('show');setTimeout(()=>lb.classList.remove('open'),350);document.body.style.overflow='';last&&last.focus()};
  imgs.forEach(el=>{el.tabIndex=0;el.setAttribute('role','button');el.addEventListener('click',()=>open(el));el.addEventListener('keydown',e=>{if(e.key==='Enter'||e.key===' '){e.preventDefault();open(el)}})});
  $('.x',lb).onclick=close;$('.pv',lb).onclick=()=>show(gi-1);$('.nx',lb).onclick=()=>show(gi+1);lb.addEventListener('click',e=>{if(e.target===lb)close()});
  document.addEventListener('keydown',e=>{if(!lb.classList.contains('open'))return;if(e.key==='Escape')close();if(e.key==='ArrowLeft')show(gi-1);if(e.key==='ArrowRight')show(gi+1)});
}
/* Preselección de servicio en contacto */
const sel=$('#servicio');if(sel){const v=new URLSearchParams(location.search).get('servicio');if(v)sel.value=v}
/* Formularios: envío a endpoint o respaldo por correo */
$$('form[data-form]').forEach(f=>{
  const out=$('.msg',f);
  f.addEventListener('submit',async e=>{
    e.preventDefault();out.className='msg';
    if(!f.checkValidity()){f.reportValidity();return}
    const file=$('input[type=file]',f);
    if(file&&file.files[0]&&file.files[0].size>5*1024*1024){out.textContent='El archivo supera 5 MB. Adjunte uno más liviano (PDF o Word).';out.className='msg err';return}
    const data=new FormData(f);
    if(C.formEndpoint){
      try{const r=await fetch(C.formEndpoint,{method:'POST',body:data,headers:{Accept:'application/json'}});if(!r.ok)throw 0;f.reset();out.textContent='Recibimos su solicitud. Le responderemos pronto.';out.className='msg ok'}
      catch{out.textContent='No pudimos enviar el formulario. Intente de nuevo o escríbanos por WhatsApp.';out.className='msg err'}
    }else{
      const to=C.emails[f.dataset.form]||C.emails.contacto;
      const body=[...data.entries()].filter(([k,v])=>typeof v==='string').map(([k,v])=>`${k}: ${v}`).join('\n');
      location.href=`mailto:${to}?subject=${encodeURIComponent(f.dataset.subject||'Formulario web')}&body=${encodeURIComponent(body)}`;
      out.textContent='Gracias. Revise y envíe el correo que se abrió para completar su solicitud.';out.className='msg ok';
    }
  });
});
/* Cookies */
const ck=$('.cookie');let seen=false;try{seen=!!localStorage.getItem('halcon-cookies')}catch(e){}
if(ck&&!seen){ck.classList.add('show');$('button',ck).onclick=()=>{try{localStorage.setItem('halcon-cookies','1')}catch(e){}ck.classList.remove('show')}}
})();

/* ===== v3: Pasarela aleatoria de servicios, barra de progreso, tilt interactivo y filtros ===== */
(function(){
  const C=window.HALCON||{}, $=(s,e=document)=>e.querySelector(s), $$=(s,e=document)=>[...e.querySelectorAll(s)];

  /* Barra de progreso de lectura */
  const bar=document.createElement('div');
  bar.className='scroll-progress';
  bar.setAttribute('aria-hidden','true');
  document.body.appendChild(bar);
  const updateBar=()=>{
    const h=document.documentElement.scrollHeight-innerHeight;
    bar.style.width=(h>0?(scrollY/h)*100:0)+'%';
  };
  addEventListener('scroll',updateBar,{passive:true});
  updateBar();

  /* Contador en Hero + Swipe táctil */
  const hero=$('#hero');
  if(hero&&C.slides&&C.slides.length){
    const counter=document.createElement('div');
    counter.className='hero-counter';
    counter.setAttribute('aria-hidden','true');
    hero.appendChild(counter);
    const syncCounter=()=>{
      const idx=[...hero.querySelectorAll('.slide')].findIndex(s=>s.classList.contains('active'));
      if(idx>=0) counter.textContent=`${String(idx+1).padStart(2,'0')} / ${String(C.slides.length).padStart(2,'0')}`;
    };
    const obs=new MutationObserver(syncCounter);
    hero.querySelectorAll('.slide').forEach(s=>obs.observe(s,{attributes:true,attributeFilter:['class']}));
    syncCounter();

    let startX=0;
    hero.addEventListener('touchstart',e=>{startX=e.touches[0].clientX},{passive:true});
    hero.addEventListener('touchend',e=>{
      const dx=e.changedTouches[0].clientX-startX;
      if(Math.abs(dx)>45){
        const btn=hero.querySelector(dx<0?'.next':'.prev');
        btn&&btn.click();
      }
    },{passive:true});
  }

  /* Pasarela dinámica y aleatoria de nombres de líneas de servicio */
  const lines=C.serviceLines||[
    "Maquinaria y equipos",
    "Talento humano",
    "Insumos y servicios agrícolas",
    "Obras civiles e infraestructura",
    "Ornamentación y estructuras metálicas",
    "Transporte de carga y logística",
    "Equipos y servicios 4x4",
    "Servicio de microbús"
  ];
  $$('.service-runway').forEach(el=>{
    let pool=[...lines].sort(()=>Math.random()-.5);
    let idx=0;
    const span=document.createElement('span');
    span.className='runway-item in';
    span.textContent=pool[0];
    el.innerHTML='';
    el.appendChild(span);

    if(!matchMedia('(prefers-reduced-motion:reduce)').matches){
      setInterval(()=>{
        span.classList.remove('in');
        span.classList.add('out');
        setTimeout(()=>{
          idx++;
          if(idx>=pool.length){
            const last=pool[pool.length-1];
            pool=[...lines].sort(()=>Math.random()-.5);
            if(pool[0]===last&&pool.length>1){[pool[0],pool[1]]=[pool[1],pool[0]];}
            idx=0;
          }
          span.textContent=pool[idx];
          span.classList.remove('out');
          span.classList.add('in');
        },360);
      },2400);
    }
  });

  /* Filtros interactivos de servicios */
  const filterBtns=$$('.filter-btn');
  if(filterBtns.length){
    filterBtns.forEach(btn=>{
      btn.addEventListener('click',()=>{
        filterBtns.forEach(b=>b.classList.remove('active'));
        btn.classList.add('active');
        const cat=btn.dataset.filter;
        $$('#services-grid .card').forEach(card=>{
          const show=cat==='all'||card.dataset.cat===cat;
          card.classList.toggle('hidden-card',!show);
        });
      });
    });
  }

  /* Efecto Spotlight y Tilt 3D interactivo en tarjetas (solo dispositivos con puntero fino) */
  if(matchMedia('(pointer:fine)').matches && !matchMedia('(prefers-reduced-motion:reduce)').matches){
    $$('.card').forEach(card=>{
      card.addEventListener('mousemove',e=>{
        const r=card.getBoundingClientRect();
        const x=e.clientX-r.left, y=e.clientY-r.top;
        card.style.setProperty('--mx',x+'px');
        card.style.setProperty('--my',y+'px');
        const rx=((y/r.height)-.5)*-5;
        const ry=((x/r.width)-.5)*5;
        card.style.transform=`perspective(900px) rotateX(${rx.toFixed(2)}deg) rotateY(${ry.toFixed(2)}deg) translateY(-6px)`;
      });
      card.addEventListener('mouseleave',()=>{
        card.style.transform='';
      });
    });
  }
})();
