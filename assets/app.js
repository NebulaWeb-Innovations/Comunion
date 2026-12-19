return `<div class="grid sm:grid-cols-2 gap-3">${link('evangelio.html','book-open','Evangelio del día',t,s)}${link('santo.html','sparkles','Santo del día',sNombre,sFecha)}</div>`};

// ── Sección especial: Novena del Niño Jesús (16-24 dic) y Domingo de Adviento ──
const tiemposEspecialesHtml=()=>{
  const T=getTiemposHoy();
  if(!T)return '';
  let html='';
  if(T.novena&&T.novena.activa){
    html+=`<section class="mt-5">${visualCard({
      etiqueta:T.novena.etiqueta||'Novena del Niño Jesús',
      titulo:T.novena.titulo,
      fecha:T.novena.fechaCorta||T.fechaCorta,
      sublinea:'Preparación para la Navidad',
      descripcion:T.novena.descripcion,
      icono:'🕯️'
    })}</section>`;
  }
  if(T.adviento&&T.adviento.esDomingoAdviento){
    html+=`<section class="mt-5">${visualCard({
      etiqueta:T.adviento.etiqueta||'Tiempo de Adviento',
      titulo:T.adviento.titulo,
      fecha:T.adviento.fechaCorta||T.fechaCorta,
      sublinea:T.adviento.subtitulo,
      descripcion:T.adviento.descripcion,
      icono:'🕯️'
    })}</section>`;
  }
  return html;
};

const shell=(t,sub,body)=>`<div class="flex-1 min-w-0 flex justify-center"><div class="w-full max-w-3xl px-4 py-6 lg:py-10 pb-24 lg:pb-10"><div class="lg:hidden mb-4">${logo(36,true)}</div><div class="mb-5"><h1 class="font-display text-3xl">${t}</h1><p class="text-sm text-muted-foreground mt-1">${sub}</p></div>${body}</div></div>`;

// ── Carga de los 3 JSON independientes (lecturas, santo y tiempos litúrgicos) ──
async function loadLect(){if(S.lect!==undefined||S.lectErr||S.lectBusy)return;S.lectBusy=true;S.lectErr=false;try{const r=await fetch('data/lecturas.json?v='+Math.floor(Date.now()/600000),{cache:'no-store'});const j=r.ok?await r.json():null;if(j&&(j.evangelio?.texto||j.dias)){S.lect=j;const L=getLectHoy();if(L?.evangelio){S.reflection={...S.reflection,title:L.evangelio.titulo||'Evangelio del día',ref:L.evangelio.cita||'',text:String(L.evangelio.texto).replace(/\s*\n+\s*/g,' ')}}}else S.lectErr=true}catch(e){S.lectErr=true}S.lectBusy=false;if(S.page=='evangelio'||S.page=='home')render()}

async function loadSanto(){if(S.santoRaw!==undefined||S.santoErr||S.santoBusy)return;S.santoBusy=true;S.santoErr=false;try{const r=await fetch('data/santo.json?v='+Math.floor(Date.now()/600000),{cache:'no-store'});const j=r.ok?await r.json():null;if(j&&(j.nombre||j.dias)){S.santoRaw=j}else S.santoErr=true}catch(e){S.santoErr=true}S.santoBusy=false;if(S.page=='santo'||S.page=='home')render()}

async function loadTiempos(){if(S.tiemposRaw!==undefined||S.tiemposErr||S.tiemposBusy)return;S.tiemposBusy=true;S.tiemposErr=false;try{const r=await fetch('data/tiempos.json?v='+Math.floor(Date.now()/600000),{cache:'no-store'});const j=r.ok?await r.json():null;if(j&&(j.fecha||j.dias)){S.tiemposRaw=j}else S.tiemposErr=true}catch(e){S.tiemposErr=true}S.tiemposBusy=false;if(S.page=='home')render()}

const parr=t=>String(t||'').split(/\n{2,}/).map(p=>`<p class="whitespace-pre-line">${esc(p)}</p>`).join('');
const lecCard=(k,x,extra)=>x&&x.texto?`<section class="mt-4 bg-card rounded-2xl border p-5 sm:p-6"><span class="text-xs font-semibold uppercase tracking-wider text-accent">${k}</span>${x.cita?`<h2 class="font-display text-2xl mt-1">${esc(x.cita)}</h2>`:''}${x.titulo?`<p class="text-sm text-muted-foreground mt-1">${esc(x.titulo)}</p>`:''}${extra||''}<div class="mt-4 space-y-3 text-base leading-relaxed">${parr(x.texto)}</div></section>`:'';
const evHero=L=>{const g=L.evangelio;return `<section class="relative overflow-hidden rounded-2xl p-6 sm:p-8 mt-4" style="background:radial-gradient(130% 120% at 0% 0%,hsl(346 57% 27%),hsl(346 57% 18%) 72%)"><div class="absolute -right-6 -top-10 text-[11rem] leading-none text-accent/15 font-display select-none pointer-events-none">✝</div><div class="relative"><span class="inline-flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wider text-accent"><span class="w-1.5 h-1.5 rounded-full bg-accent"></span> Evangelio del día</span>${g.cita?`<h2 class="font-display text-3xl sm:text-4xl text-white mt-3 leading-tight">${esc(g.cita)}</h2>`:''}${g.titulo?`<p class="text-accent/90 text-sm mt-1">${esc(g.titulo)}</p>`:''}<div class="text-white/85 text-base mt-4 leading-relaxed space-y-3">${parr(g.texto)}</div><div class="flex flex-wrap items-center gap-3 mt-6"><button data-act="speak" class="inline-flex items-center gap-2 rounded-full bg-accent text-accent-foreground px-5 py-2.5 text-sm font-semibold hover:opacity-90 transition">${ic(S.playing?'pause':'play')} ${S.playing?'Pausar':'Escuchar'}</button><button data-act="comments" class="inline-flex items-center gap-2 rounded-full border border-white/30 text-white px-5 py-2.5 text-sm font-semibold hover:bg-white/10 transition">${ic('message-square')} Comentar Reflexión</button></div></div></section>`};

const evPage=()=>{loadLect();const L=getLectHoy();
if(!L||!L.evangelio)return shell('Evangelio del día',S.lectErr?'Lecturas no disponibles por ahora':'Cargando…',S.lectErr?`<p class="text-sm text-muted-foreground">Las lecturas de hoy aún no están disponibles. Vuelve a intentarlo más tarde.</p>${comments()}`:'<p class="text-sm text-muted-foreground">Cargando las lecturas de hoy…</p>');
const f=S.lect?.fuente&&/^https:\/\//.test(S.lect.fuente.url||'')?`<p class="text-xs text-muted-foreground mt-4">Fuente: <a href="${esc(S.lect.fuente.url)}" target="_blank" rel="noopener" class="underline">${esc(S.lect.fuente.nombre||'Evangelizo')}</a></p>`:'';
const aviso=lectViejo(L)?`<p class="text-xs rounded-xl bg-accent/15 px-3 py-2 mt-2">Las lecturas de hoy aún no se han publicado; se muestran las del <b>${esc(L.fechaTexto||L.fecha)}</b>.</p>`:'';
return shell('Evangelio del día',esc(L.fechaTexto||L.fecha||''),aviso+lecCard('Lectura del día',L.lectura||L.primera)+lecCard('Salmo responsorial',L.salmo)+lecCard('Segunda lectura',L.segundaLectura)+evHero(L)+f+comments())};

const stPage=()=>{loadSanto();const St=getSantoHoy();return shell('Santo del día',esc(St.fechaCorta||St.feast||''),saintCard(St))};

const home=()=>`<div class="flex-1 min-w-0 flex justify-center"><div class="w-full max-w-6xl lg:flex lg:gap-8 lg:px-6 lg:py-6 px-4 py-4"><main class="flex-1 min-w-0 max-w-[680px] mx-auto lg:mx-0 pb-24 lg:pb-8"><div class="lg:hidden flex items-center justify-between mb-4">${logo(36,true)}<span class="text-xs px-3 py-1 rounded-full bg-secondary text-muted-foreground">«Dad gracias al Señor»</span></div>${window.PF?PF.storiesBar():''}${linkCards()}${tiemposEspecialesHtml()}<div class="grid grid-cols-3 gap-3 mt-5">${quick('prayer','hand','Pedir Oración','bg-primary/10 text-primary')}${quick('testimony','sparkles','Testimonio','bg-accent/15 text-accent-foreground')}${quick('circle','plus','Iniciar Rosario','bg-primary/10 text-primary')}</div><div class="mt-4">${link('index.html#oraciones','hand','Muro de intenciones','Ora por la comunidad','Pide y acompaña intenciones')}</div><div id="feed" class="mt-6 space-y-4 scroll-mt-4">${window.PF?PF.feed():''}</div><div class="lg:hidden mt-8 space-y-6" id="circles-m"><div><h2 class="font-display text-xl mb-3">Círculos de oración</h2>${circlesBlock()}</div></div></main><aside class="hidden lg:block w-80 shrink-0 space-y-6"><div id="circles" class="scroll-mt-4"><h2 class="font-display text-xl mb-3">Círculos activos</h2>${circlesBlock()}</div><div class="bg-card rounded-2xl border p-4"><h3 class="font-display text-lg mb-2">Intenciones de hoy</h3><p class="text-sm text-muted-foreground">«Orad unos por otros, para que seáis sanados.»</p><p class="text-xs text-muted-foreground mt-1">Santiago 5, 16</p></div></aside></div></div><button data-open="prayer" class="fab lg:hidden fixed right-4 z-40 inline-flex items-center gap-2 rounded-full bg-primary text-primary-foreground px-6 py-3.5 text-sm font-semibold shadow-lg">${ic('hand')} Pedir Oración</button>`;

const m=(t,x)=>!S.q||(t||'').toLowerCase().includes(S.q.toLowerCase());
const dirRes=()=>{const q=S.q,cs=S.circles.filter(c=>m(c.name)||m(c.desc)||m(c.city)),ps=S.parishes.filter(p=>m(p.name)||m(p.desc)||m(p.city)||m(p.addr)),as=S.acts.filter(a=>m(a.name)||m(a.desc)||m(a.parish)),t=S.tab;
const sec=(show,h,i,arr,f,cls)=>show?`<section><h2 class="font-display text-xl mb-3 flex items-center gap-2">${ic(i,'w-5 h-5 text-primary')} ${h}</h2>${arr.length?`<div class="grid sm:grid-cols-2 gap-4">${arr.map(f).join('')}</div>`:'<p class="text-sm text-muted-foreground">No hay resultados que coincidan.</p>'}</section>`:'';
return sec(t=='all'||t=='grupos','Grupos de oración','users',cs,circleCard)+sec(t=='all'||t=='parroquias','Parroquias','church',ps,parishCard)+sec(t=='all'||t=='actividades','Actividades','calendar',as,actCard)};
const dir=()=>`<div class="flex-1 min-w-0 flex justify-center"><div class="w-full max-w-4xl px-4 py-6 lg:py-10 pb-24 lg:pb-10"><div class="lg:hidden mb-4"><h1 class="font-display text-2xl">Directorio</h1></div><div class="hidden lg:block mb-6"><h1 class="font-display text-3xl">Directorio parroquial</h1><p class="text-sm text-muted-foreground mt-1">Busca grupos de oración, parroquias y actividades cercanas a ti.</p></div><div class="flex gap-2 mb-4"><div class="relative flex-1"><span class="absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground">${ic('search')}</span><input id="q" value="${esc(S.q)}" placeholder="Buscar por nombre, ciudad o dirección..." class="w-full h-10 rounded-md border bg-card pl-9 pr-3 text-sm"></div><button data-act="loc" class="shrink-0 inline-flex items-center gap-2 h-10 px-4 rounded-md bg-primary text-primary-foreground text-sm font-medium">${ic('navigation')}<span class="hidden sm:inline">Cerca de mí</span></button></div><div class="inline-flex rounded-md bg-secondary p-1 mb-5 text-sm">${[['all','Todo'],['grupos','Grupos'],['parroquias','Parroquias'],['actividades','Actividades']].map(([k,l])=>`<button data-tab="${k}" class="px-3 py-1.5 rounded-sm font-medium ${S.tab==k?'bg-card shadow-sm text-foreground':'text-muted-foreground'}">${l}</button>`).join('')}</div><div id="res" class="space-y-8">${dirRes()}</div></div></div>`;

const profile=()=>window.PF?PF.view():'';

const PRAYER_TYPES='<select id="mc" aria-label="Tipo de intención" class="w-full h-10 rounded-md border bg-card text-foreground px-3 text-sm mb-3"><option value="">Tipo de intención</option><option value="gratitud">Gratitud</option><option value="familia">Familia</option><option value="sanacion">Sanación</option><option value="vocacion">Vocación</option><option value="otros">Otro</option></select><input id="mo" maxlength="30" class="hidden w-full h-10 rounded-md border bg-transparent px-3 text-sm mb-3" placeholder="Escribe el tipo de intención">';
const modal=()=>{if(!S.modal)return '';const k=S.modal,cfg={prayer:['Pedir oración','Tu intención','Publicar intención',0],testimony:['Compartir testimonio','Cuéntanos qué hizo el Señor en tu vida','Publicar testimonio',1],circle:['Iniciar Rosario','Nombre y descripción del círculo','Crear círculo',1]}[k];
return `<div class="fixed inset-0 z-50 bg-black/60 flex items-center justify-center p-4" data-act="close" data-ov="1"><div class="bg-card rounded-2xl border w-full max-w-md p-6"><h2 class="font-display text-2xl mb-4">${cfg[0]}</h2>${k=='prayer'?PRAYER_TYPES:''}${k!='prayer'?'<input id="mt" class="w-full h-10 rounded-md border bg-transparent px-3 text-sm mb-3" placeholder="Título o nombre">':''}<textarea id="mx" rows="4" class="w-full rounded-md border bg-transparent p-3 text-sm" placeholder="${cfg[1]}"></textarea>${k=='testimony'?'<div class="mt-3"><button type="button" data-act="tphoto" class="rounded-full border px-4 py-2 text-sm">📷 Añadir foto (opcional)</button><div id="mph" class="mt-2"></div></div>':''}<div class="flex justify-end gap-2 mt-4"><button data-act="close" class="rounded-full border px-5 py-2 text-sm font-medium">Cancelar</button><button data-act="submit" class="rounded-full bg-primary text-primary-foreground px-5 py-2 text-sm font-semibold">${cfg[2]}</button></div></div></div>`};

const toast=t=>{const e=document.createElement('div');e.className='fixed left-1/2 -translate-x-1/2 z-[60] bg-card border rounded-xl shadow-lg px-4 py-3 text-sm font-medium';e.style.bottom='calc(6rem + env(safe-area-inset-bottom,0px))';e.textContent=t;document.body.appendChild(e);setTimeout(()=>e.remove(),2500)};
const reelsPage=()=>window.PF?PF.reelsView():'';
const searchPage=()=>window.PF?PF.searchView():'';
const userPage=()=>window.PF?PF.userView():'';
const glowI=id=>id=='oraciones'&&window.PF&&PF.wallNew?' pf-glow':'';
const wallPage=()=>shell('Muro de intenciones','Ora por quienes lo necesitan',`<div class="mb-5">${quick('prayer','hand','Pedir Oración','bg-primary/10 text-primary')}</div><div id="feed" class="space-y-4">${S.prayers.length?S.prayers.map(prayerCard).join(''):'<p class="text-sm text-muted-foreground">Aún no hay intenciones. Sé la primera persona en pedir oración.</p>'}</div>`);
function syncWall(){if(!window.PF)return;S.prayers=S.prayers.filter(p=>!p.fb);S.prayers.unshift(...(PF.wall||[]).map(i=>({id:'f'+i.id,fb:1,uid:i.uid,author:i.autor||'Usuario',cat:i.cat||'otros',catTxt:i.cat=='otros'?i.catTxt:'',text:i.texto,oran:i.oran||[],n:(i.oran||[]).length})))}
function render(){const p=S.page;document.getElementById('app').innerHTML=`<div class="min-h-screen flex">${navHtml()}${p=='home'?home():p=='dir'?dir():p=='perfil'?profile():p=='oraciones'?wallPage():p=='usuario'?userPage():p=='buscar'?searchPage():p=='reels'?reelsPage():p=='evangelio'?evPage():stPage()}</div>${modal()}${window.PF?PF.bell():''}`;lucide.createIcons()}
function go(){const pg=document.body.dataset.page;let id=pg=='index'?(location.hash.slice(1)||'inicio'):pg;S.nav=id;S.page=pg!='index'?pg:id=='directorio'?'dir':id=='perfil'?'perfil':id=='oraciones'?'oraciones':id=='buscar'?'buscar':id=='reels'?'reels':/^u-[A-Za-z0-9]+$/.test(id)?'usuario':'home';if(S.page=='usuario')window.PF?.showUser(id.slice(2));if(S.page=='oraciones')window.PF?.markWallSeen();render();if(id=='comunidad')(document.getElementById('circles')?.offsetParent?document.getElementById('circles'):document.getElementById('circles-m'))?.scrollIntoView({behavior:'smooth'});else scrollTo({top:0})}

// ── Cambio automático al cruzar las 12:00 a. m. en Colombia ──
setInterval(()=>{const actual=hoyCO();if(actual&&actual!==S.hoy){S.hoy=actual;render()}},30000);

document.addEventListener('click',e=>{const t=e.target.closest('[data-nav],[data-join],[data-circ],[data-open],[data-act],[data-tab]');if(!t)return;const d=t.dataset;if(d.ov&&e.target!==t)return;
if(d.join){const p=S.prayers.find(x=>x.id==d.join);if(!p)return;if(p.fb){const me=window.Auth?.user?.uid;if(!me||(p.oran||[]).includes(me))return;p.oran=[...(p.oran||[]),me];p.n=p.oran.length;render();window.PF?.join(p.id.slice(1),p.uid).then(r=>{if(r&&r.error){p.oran=p.oran.filter(x=>x!==me);p.n=p.oran.length;render();toast(r.error)}});return}if(!S.joined.has(p.id)){S.joined.add(p.id);p.n++;render()}return}
if(d.circ){const c=S.circles.find(x=>x.id==d.circ);c.n++;S.myc=(S.myc||0)+1;render();return toast('Te uniste al círculo: '+c.name)}
if(d.open){if(window.CP){CP.open(d.open);return}S.modal=d.open;S.tphoto=null;render();return}
if(d.tab){S.tab=d.tab;render();return}
if(d.act=='tphoto'){window.PF?.pickPhoto(data=>{S.tphoto=data;const m=document.getElementById('mph');if(m)m.innerHTML='<div class="relative inline-block"><img src="'+data+'" alt="" class="h-24 rounded-lg"><button type="button" data-act="tphoto-x" aria-label="Quitar foto" class="absolute -top-2 -right-2 w-6 h-6 rounded-full bg-card border text-xs">✕</button></div>'});return}
if(d.act=='tphoto-x'){S.tphoto=null;const m=document.getElementById('mph');if(m)m.innerHTML='';return}
if(d.act=='close'){S.modal=null;S.tphoto=null;render()}
if(d.act=='comments'){S.comments=!S.comments;render()}
if(d.act=='addc'){const v=document.getElementById('cin').value.trim();if(v){(S.cm=S.cm||[]).push(v);render()}}
if(d.act=='speak'){if(!('speechSynthesis' in window)){S.comments=true;return render()}if(S.playing){speechSynthesis.cancel();S.playing=false}else{const u=new SpeechSynthesisUtterance(S.reflection.title+'. '+S.reflection.text);u.lang='es-ES';u.onend=u.onerror=()=>{S.playing=false;render()};speechSynthesis.speak(u);S.playing=true}render()}
if(d.act=='loc')toast('Ubicación disponible solo en la app instalada')
if(d.act=='submit'){const x=document.getElementById('mx').value.trim(),ti=document.getElementById('mt')?.value.trim(),k=S.modal;if(!x)return;const mc=document.getElementById('mc')?.value,mo=document.getElementById('mo')?.value.trim();if(k=='prayer'&&!mc)return toast('Elige el tipo de intención');if(k=='prayer'&&mc=='otros'&&!mo)return toast('Escribe el tipo de intención');const id=Date.now();
if(k=='prayer'){if(window.PF&&window.Auth?.user)PF.add('intencion',x,'',{cat:mc,catTxt:mo}).then(r=>{if(r&&r.error)toast(r.error)});else S.prayers.unshift({id,author:'Invitado',cat:mc||'otros',catTxt:mc=='otros'?mo:'',text:x,n:0})}
if(k=='testimony'){window.PF?.add('post',x,S.tphoto||'',{sub:'testimonio',titulo:ti||'Mi testimonio'}).then(r=>{if(r&&r.error)toast(r.error)});S.tphoto=null}
if(k=='circle')S.circles.unshift({id,name:ti||'Nuevo rosario',cat:'rosario',desc:x,time:'Por definir',n:1,city:''});
S.modal=null;render();toast(k=='testimony'?'Testimonio publicado en Publicaciones':'Publicado en la comunidad')}});
document.addEventListener('change',e=>{if(e.target.id=='mc')document.getElementById('mo')?.classList.toggle('hidden',e.target.value!='otros')});
document.addEventListener('input',e=>{if(e.target.id=='q'){S.q=e.target.value;document.getElementById('res').innerHTML=dirRes();lucide.createIcons()}});
addEventListener('pf-update',()=>{syncWall();if(S.page!='dir'&&!S.modal&&!(S.page=='buscar'&&document.activeElement?.id=='qs'))render()});
addEventListener('pf-circle',e=>{const c=e.detail||{};S.circles.unshift({id:Date.now(),name:c.name||'Nuevo rosario',cat:'rosario',desc:c.desc||'',time:c.time||'Por definir',n:1,city:c.city||''});if(S.page!='dir')render()});
addEventListener('hashchange',go);go();
