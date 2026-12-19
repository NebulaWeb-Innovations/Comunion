(() => {
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const ic = (n, c = 'w-4 h-4') => `<i data-lucide="${n}" class="${c}"></i>`;

const hoyCO = () => new Intl.DateTimeFormat('en-CA', {
  timeZone: 'America/Bogota',
  year: 'numeric',
  month: '2-digit',
  day: '2-digit'
}).format(new Date());

const S = {
  page: 'home',
  nav: 'inicio',
  q: '',
  tab: 'all',
  modal: null,
  tphoto: null,
  comments: false,
  playing: false,
  cm: [],
  joined: new Set(),
  myc: 0,
  hoy: hoyCO(),
  lect: undefined,
  lectBusy: false,
  lectErr: false,
  santoRaw: undefined,
  santoBusy: false,
  santoErr: false,
  novenaRaw: undefined,
  novenaBusy: false,
  novenaErr: false,
  reflection: {
    title: 'Evangelio del día',
    ref: '',
    text: ''
  },
  prayers: [
    { id: 1, author: 'María Elena', cat: 'sanacion', text: 'Pido oración por la recuperación de mi madre tras su cirugía.', n: 14 },
    { id: 2, author: 'Carlos Andrés', cat: 'familia', text: 'Por la unidad y el trabajo en nuestro hogar.', n: 9 },
    { id: 3, author: 'Lucía R.', cat: 'gratitud', text: 'Gracias Señor por el nacimiento sano de nuestro bebé.', n: 22 }
  ],
  circles: [
    { id: 1, name: 'Rosario de la Aurora', cat: 'rosario', desc: 'Rezamos el Santo Rosario cada mañana por las familias.', time: 'Lun–Sáb · 6:30 a. m.', n: 38, city: 'Cali' },
    { id: 2, name: 'Intercesión por los enfermos', cat: 'sanacion', desc: 'Oración comunitaria por quienes atraviesan enfermedad.', time: 'Miércoles · 8:00 p. m.', n: 24, city: 'Virtual' }
  ],
  parishes: [
    { id: 1, name: 'Parroquia La Merced', city: 'Cali', addr: 'Cra. 4 # 7-17', desc: 'Misas diarias y adoración al Santísimo.' },
    { id: 2, name: 'Parroquia San Fernando Rey', city: 'Cali', addr: 'Cra. 27 # 4B-50', desc: 'Comunidad parroquial y grupos juveniles.' }
  ],
  acts: [
    { id: 1, name: 'Hora Santa Comunitaria', parish: 'Parroquia La Merced', desc: 'Adoración eucarística abierta a toda la comunidad.', time: 'Jueves · 7:00 p. m.' }
  ]
};

// ── Fechas y datos del día (Colombia) ──
const parseISO = iso => {
  const [y, m, d] = String(iso || hoyCO()).split('-').map(Number);
  return new Date(Date.UTC(y, (m || 1) - 1, d || 1, 12, 0, 0));
};

const fechaCortaES = iso => {
  const dt = parseISO(iso);
  return new Intl.DateTimeFormat('es-CO', {
    timeZone: 'UTC',
    day: 'numeric',
    month: 'long'
  }).format(dt);
};

const getLectHoy = () => {
  if (!S.lect) return null;
  if (Array.isArray(S.lect.dias)) {
    return S.lect.dias.find(d => d.fecha === S.hoy) || S.lect.dias[0] || null;
  }
  return S.lect;
};

const lectViejo = L => Boolean(L && L.fecha && L.fecha !== S.hoy);

const getSantoHoy = () => {
  if (!S.santoRaw) {
    return {
      nombre: S.santoErr ? 'Santo del día no disponible' : 'Cargando santo del día…',
      fechaCorta: fechaCortaES(S.hoy),
      feast: '',
      bio: ''
    };
  }
  if (Array.isArray(S.santoRaw.dias)) {
    return S.santoRaw.dias.find(d => d.fecha === S.hoy) || S.santoRaw.dias[0] || { nombre: 'Santo del día' };
  }
  return S.santoRaw;
};

// Cálculo automático de Domingos de Adviento y Novena de Aguinaldos (16-24 dic)
const getTiemposHoy = () => {
  const hoy = S.hoy || hoyCO();
  const [y, m, d] = hoy.split('-').map(Number);
  const dt = parseISO(hoy);
  const fCorta = fechaCortaES(hoy);

  // Novena de Aguinaldos: del 16 al 24 de diciembre (días 1 al 9)
  let novena = null;
  if (m === 12 && d >= 16 && d <= 24) {
    const diaNovena = d - 15;
    const item = Array.isArray(S.novenaRaw?.dias)
      ? S.novenaRaw.dias.find(x => Number(x.dia) === diaNovena)
      : null;
    novena = {
      activa: true,
      etiqueta: 'Novena del Niño Jesús',
      titulo: item?.titulo || `Día ${diaNovena} de la Novena de Aguinaldos`,
      fechaCorta: fCorta,
      descripcion: item?.descripcion || 'Oración para todos los días, consideración del día y gozos en preparación para el nacimiento del Niño Jesús.'
    };
  }

  // Cálculo del 1er Domingo de Adviento (4 domingos antes del 25 de diciembre)
  const nav = new Date(Date.UTC(y, 11, 25, 12, 0, 0));
  const dowNav = nav.getUTCDay(); // 0 = domingo
  const diasAtras4to = dowNav === 0 ? 7 : dowNav;
  const adv4 = new Date(Date.UTC(y, 11, 25 - diasAtras4to, 12, 0, 0));
  const adv1 = new Date(adv4.getTime() - 21 * 86400000);

  let adviento = null;
  if (dt.getUTCDay() === 0 && dt >= adv1 && dt <= adv4) {
    const num = Math.round((dt - adv1) / (7 * 86400000)) + 1;
    const ordinals = ['', 'Primer', 'Segundo', 'Tercer', 'Cuarto'];
    adviento = {
      esDomingoAdviento: true,
      etiqueta: num === 3 ? 'Tiempo de Adviento · Domingo Gaudete' : 'Tiempo de Adviento',
      titulo: `${ordinals[num] || num + '°'} Domingo de Adviento`,
      fechaCorta: fCorta,
      subtitulo: num === 3 ? 'Encendemos la tercera vela (rosada) de la corona' : `Encendemos la ${num}ª vela de la corona de Adviento`,
      descripcion: 'Tiempo de esperanza, vigilancia y preparación del corazón para la venida del Señor.'
    };
  }

  if (!novena && !adviento) return null;
  return { fechaCorta: fCorta, novena, adviento };
};

// ── Componentes visuales y navegación ──
const logo = (sz = 36, txt = false) => `<a href="index.html" class="inline-flex items-center gap-2.5 font-display text-xl font-semibold tracking-tight"><img src="assets/comunion-logo.png" alt="Comunión" style="width:${sz}px;height:${sz}px" class="rounded-xl object-contain">${txt ? '<span>Comunión</span>' : ''}</a>`;

const navHtml = () => {
  const items = [
    ['inicio', 'index.html', 'home', 'Inicio'],
    ['evangelio', 'evangelio.html', 'book-open', 'Evangelio'],
    ['santo', 'santo.html', 'sparkles', 'Santo'],
    ['oraciones', 'index.html#oraciones', 'hand', 'Oraciones'],
    ['directorio', 'index.html#directorio', 'compass', 'Directorio'],
    ['perfil', 'index.html#perfil', 'user', 'Perfil']
  ];
  const desk = items.map(([id, href, icon, label]) => {
    const act = S.nav === id;
    return `<a href="${href}" data-nav="${id}" class="flex items-center gap-3 px-3.5 py-2.5 rounded-xl text-sm font-medium transition ${act ? 'bg-primary text-primary-foreground' : 'text-muted-foreground hover:bg-secondary hover:text-foreground'}${glowI(id)}">${ic(icon, 'w-5 h-5')}<span>${label}</span></a>`;
  }).join('');
  const mob = items.slice(0, 5).map(([id, href, icon, label]) => {
    const act = S.nav === id;
    return `<a href="${href}" data-nav="${id}" class="flex-1 flex flex-col items-center justify-center py-2 text-[11px] font-medium ${act ? 'text-primary' : 'text-muted-foreground'}${glowI(id)}">${ic(icon, 'w-5 h-5 mb-0.5')}<span>${label}</span></a>`;
  }).join('');
  return `<aside class="hidden lg:flex flex-col w-64 shrink-0 border-r bg-card/50 p-5 sticky top-0 h-screen"><div class="mb-6">${logo(40, true)}</div><nav class="space-y-1 flex-1">${desk}</nav><button data-open="prayer" class="mt-4 w-full inline-flex items-center justify-center gap-2 rounded-full bg-primary text-primary-foreground px-4 py-2.5 text-sm font-semibold hover:opacity-90 transition">${ic('hand')} Pedir Oración</button></aside><nav class="lg:hidden fixed bottom-0 inset-x-0 z-40 bg-card/95 backdrop-blur border-t flex px-1 pb-[env(safe-area-inset-bottom,0px)]">${mob}</nav>`;
};

const link = (href, icon, title, sub, meta = '') => `<a href="${href}" class="group flex items-start gap-3.5 bg-card rounded-2xl border p-4 hover:border-primary/40 transition"><div class="w-10 h-10 rounded-xl bg-primary/10 text-primary flex items-center justify-center shrink-0">${ic(icon, 'w-5 h-5')}</div><div class="min-w-0 flex-1"><p class="text-xs font-semibold uppercase tracking-wider text-accent">${esc(title)}</p><p class="font-display text-lg font-semibold leading-snug truncate mt-0.5">${esc(sub)}</p>${meta ? `<p class="text-xs text-muted-foreground truncate mt-0.5">${esc(meta)}</p>` : ''}</div></a>`;

const quick = (open, icon, label, cls) => `<button data-open="${open}" class="flex flex-col items-center justify-center gap-1.5 rounded-2xl border bg-card p-3.5 text-center hover:border-primary/40 transition"><span class="w-9 h-9 rounded-full ${cls} flex items-center justify-center">${ic(icon)}</span><span class="text-xs font-semibold">${esc(label)}</span></button>`;

const visualCard = ({ etiqueta, titulo, fecha, sublinea, descripcion, icono = '✨' }) => `<div class="bg-card rounded-2xl border p-5 sm:p-6"><div class="flex items-start justify-between gap-3"><div><span class="text-xs font-semibold uppercase tracking-wider text-accent">${esc(etiqueta)}</span><h2 class="font-display text-2xl mt-1">${esc(titulo)}</h2>${fecha ? `<p class="text-xs text-muted-foreground mt-0.5">${esc(fecha)}</p>` : ''}</div><span class="text-2xl" aria-hidden="true">${icono}</span></div>${sublinea ? `<p class="text-sm font-medium text-primary mt-3">${esc(sublinea)}</p>` : ''}${descripcion ? `<p class="text-sm text-muted-foreground mt-2 leading-relaxed">${esc(descripcion)}</p>` : ''}</div>`;

const saintCard = St => `<section class="bg-card rounded-2xl border p-6 sm:p-8"><span class="text-xs font-semibold uppercase tracking-wider text-accent">Santo del día</span><h2 class="font-display text-3xl mt-1">${esc(St.nombre || 'Santo del día')}</h2>${St.feast || St.fechaCorta ? `<p class="text-sm text-muted-foreground mt-1">${esc(St.feast || St.fechaCorta)}</p>` : ''}${St.bio ? `<div class="mt-4 space-y-3 text-base leading-relaxed">${parr(St.bio)}</div>` : '<p class="text-sm text-muted-foreground mt-4">Consulta la vida y el testimonio del santo de hoy.</p>'}</section>`;

const prayerCard = p => {
  const me = window.Auth?.user?.uid;
  const ya = p.fb ? (p.oran || []).includes(me) : S.joined.has(p.id);
  const catLabel = p.cat === 'otros' && p.catTxt ? p.catTxt : ({ sanacion: 'Sanación', familia: 'Familia', gratitud: 'Gratitud', vocacion: 'Vocación' }[p.cat] || 'Intención');
  return `<article class="bg-card rounded-2xl border p-4 sm:p-5"><div class="flex items-center justify-between gap-2 mb-2"><span class="text-sm font-semibold">${esc(p.author)}</span><span class="text-[11px] px-2.5 py-0.5 rounded-full bg-secondary text-muted-foreground">${esc(catLabel)}</span></div><p class="text-sm leading-relaxed">${esc(p.text)}</p><div class="mt-3 flex items-center justify-between"><button data-join="${esc(p.id)}" class="inline-flex items-center gap-1.5 rounded-full px-3.5 py-1.5 text-xs font-semibold transition ${ya ? 'bg-primary text-primary-foreground' : 'bg-primary/10 text-primary hover:bg-primary/20'}">${ic('hand', 'w-3.5 h-3.5')} ${ya ? 'Orando' : 'Me uno en oración'} · ${p.n || 0}</button></div></article>`;
};

const circleCard = c => `<div class="bg-card rounded-2xl border p-4"><div class="flex items-start justify-between gap-2"><h3 class="font-display text-lg font-semibold">${esc(c.name)}</h3><span class="text-xs text-muted-foreground shrink-0">${c.n} miembros</span></div><p class="text-sm text-muted-foreground mt-1">${esc(c.desc)}</p><div class="flex items-center justify-between mt-3 pt-3 border-t text-xs text-muted-foreground"><span>${esc(c.time)}${c.city ? ' · ' + esc(c.city) : ''}</span><button data-circ="${c.id}" class="text-primary font-semibold hover:underline">Unirme</button></div></div>`;
const parishCard = p => `<div class="bg-card rounded-2xl border p-4"><h3 class="font-display text-lg font-semibold">${esc(p.name)}</h3><p class="text-xs text-accent mt-0.5">${esc(p.city)} · ${esc(p.addr)}</p><p class="text-sm text-muted-foreground mt-2">${esc(p.desc)}</p></div>`;
const actCard = a => `<div class="bg-card rounded-2xl border p-4"><h3 class="font-display text-lg font-semibold">${esc(a.name)}</h3><p class="text-xs text-accent mt-0.5">${esc(a.parish)}</p><p class="text-sm text-muted-foreground mt-2">${esc(a.desc)}</p><p class="text-xs text-muted-foreground mt-2">${esc(a.time)}</p></div>`;
const circlesBlock = () => `<div class="space-y-3">${S.circles.map(circleCard).join('')}</div>`;

const comments = () => !S.comments ? '' : `<section class="mt-6 bg-card rounded-2xl border p-5"><h3 class="font-display text-xl mb-3">Reflexiones de la comunidad</h3><div class="space-y-2 mb-3">${(S.cm || []).length ? S.cm.map(c => `<p class="text-sm bg-secondary/60 rounded-xl px-3.5 py-2">${esc(c)}</p>`).join('') : '<p class="text-xs text-muted-foreground">Sé el primero en compartir tu reflexión sobre el Evangelio de hoy.</p>'}</div><div class="flex gap-2"><input id="cin" placeholder="Escribe tu reflexión..." class="flex-1 h-10 rounded-md border bg-transparent px-3 text-sm"><button data-act="addc" class="rounded-md bg-primary text-primary-foreground px-4 text-sm font-semibold">Enviar</button></div></section>`;

const linkCards = () => {
  loadLect();
  loadSanto();
  loadNovena();
  const L = getLectHoy();
  const St = getSantoHoy();
  const t = L?.evangelio?.cita || (S.lectErr ? 'No disponible' : 'Cargando…');
  const s = L?.fechaTexto || L?.fecha || fechaCortaES(S.hoy);
  const sNombre = St?.nombre || 'Cargando…';
  const sFecha = St?.fechaCorta || fechaCortaES(S.hoy);
  return `<div class="grid sm:grid-cols-2 gap-3">${link('evangelio.html', 'book-open', 'Evangelio del día', t, s)}${link('santo.html', 'sparkles', 'Santo del día', sNombre, sFecha)}</div>`;
};

// ── Sección especial: Novena del Niño Jesús (16-24 dic) y Domingo de Adviento ──
const tiemposEspecialesHtml = () => {
  const T = getTiemposHoy();
  if (!T) return '';
  let html = '';
  if (T.novena && T.novena.activa) {
    html += `<section class="mt-5">${visualCard({
      etiqueta: T.novena.etiqueta || 'Novena del Niño Jesús',
      titulo: T.novena.titulo,
      fecha: T.novena.fechaCorta || T.fechaCorta,
      sublinea: 'Preparación para la Navidad',
      descripcion: T.novena.descripcion,
      icono: '🕯️'
    })}</section>`;
  }
  if (T.adviento && T.adviento.esDomingoAdviento) {
    html += `<section class="mt-5">${visualCard({
      etiqueta: T.adviento.etiqueta || 'Tiempo de Adviento',
      titulo: T.adviento.titulo,
      fecha: T.adviento.fechaCorta || T.fechaCorta,
      sublinea: T.adviento.subtitulo,
      descripcion: T.adviento.descripcion,
      icono: '🕯️'
    })}</section>`;
  }
  return html;
};

const shell = (t, sub, body) => `<div class="flex-1 min-w-0 flex justify-center"><div class="w-full max-w-3xl px-4 py-6 lg:py-10 pb-24 lg:pb-10"><div class="lg:hidden mb-4">${logo(36, true)}</div><div class="mb-5"><h1 class="font-display text-3xl">${t}</h1><p class="text-sm text-muted-foreground mt-1">${sub}</p></div>${body}</div></div>`;

// ── Carga de los JSON independientes (lecturas, santo y novena) ──
async function loadLect() {
  if (S.lect !== undefined || S.lectErr || S.lectBusy) return;
  S.lectBusy = true;
  S.lectErr = false;
  try {
    const r = await fetch('data/lecturas.json?v=' + Math.floor(Date.now() / 600000), { cache: 'no-store' });
    const j = r.ok ? await r.json() : null;
    if (j && (j.evangelio?.texto || j.dias)) {
      S.lect = j;
      const L = getLectHoy();
      if (L?.evangelio) {
        S.reflection = {
          ...S.reflection,
          title: L.evangelio.titulo || 'Evangelio del día',
          ref: L.evangelio.cita || '',
          text: String(L.evangelio.texto).replace(/\s*\n+\s*/g, ' ')
        };
      }
    } else S.lectErr = true;
  } catch (e) {
    S.lectErr = true;
  }
  S.lectBusy = false;
  if (S.page == 'evangelio' || S.page == 'home') render();
}

async function loadSanto() {
  if (S.santoRaw !== undefined || S.santoErr || S.santoBusy) return;
  S.santoBusy = true;
  S.santoErr = false;
  try {
    const r = await fetch('data/santo.json?v=' + Math.floor(Date.now() / 600000), { cache: 'no-store' });
    const j = r.ok ? await r.json() : null;
    if (j && (j.nombre || j.dias)) {
      S.santoRaw = j;
    } else S.santoErr = true;
  } catch (e) {
    S.santoErr = true;
  }
  S.santoBusy = false;
  if (S.page == 'santo' || S.page == 'home') render();
}

async function loadNovena() {
  if (S.novenaRaw !== undefined || S.novenaErr || S.novenaBusy) return;
  const [, m, d] = (S.hoy || hoyCO()).split('-').map(Number);
  if (!(m === 12 && d >= 16 && d <= 24)) return;
  S.novenaBusy = true;
  S.novenaErr = false;
  try {
    const r = await fetch('data/novena.json?v=' + Math.floor(Date.now() / 600000), { cache: 'no-store' });
    const j = r.ok ? await r.json() : null;
    if (j && Array.isArray(j.dias)) {
      S.novenaRaw = j;
    } else S.novenaErr = true;
  } catch (e) {
    S.novenaErr = true;
  }
  S.novenaBusy = false;
  if (S.page == 'home') render();
}

const parr = t => String(t || '').split(/\n{2,}/).map(p => `<p class="whitespace-pre-line">${esc(p)}</p>`).join('');
const lecCard = (k, x, extra) => x && x.texto ? `<section class="mt-4 bg-card rounded-2xl border p-5 sm:p-6"><span class="text-xs font-semibold uppercase tracking-wider text-accent">${k}</span>${x.cita ? `<h2 class="font-display text-2xl mt-1">${esc(x.cita)}</h2>` : ''}${x.titulo ? `<p class="text-sm text-muted-foreground mt-1">${esc(x.titulo)}</p>` : ''}${extra || ''}<div class="mt-4 space-y-3 text-base leading-relaxed">${parr(x.texto)}</div></section>` : '';
const evHero = L => {
  const g = L.evangelio;
  return `<section class="relative overflow-hidden rounded-2xl p-6 sm:p-8 mt-4" style="background:radial-gradient(130% 120% at 0% 0%,hsl(346 57% 27%),hsl(346 57% 18%) 72%)"><div class="absolute -right-6 -top-10 text-[11rem] leading-none text-accent/15 font-display select-none pointer-events-none">✝</div><div class="relative"><span class="inline-flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wider text-accent"><span class="w-1.5 h-1.5 rounded-full bg-accent"></span> Evangelio del día</span>${g.cita ? `<h2 class="font-display text-3xl sm:text-4xl text-white mt-3 leading-tight">${esc(g.cita)}</h2>` : ''}${g.titulo ? `<p class="text-accent/90 text-sm mt-1">${esc(g.titulo)}</p>` : ''}<div class="text-white/85 text-base mt-4 leading-relaxed space-y-3">${parr(g.texto)}</div><div class="flex flex-wrap items-center gap-3 mt-6"><button data-act="speak" class="inline-flex items-center gap-2 rounded-full bg-accent text-accent-foreground px-5 py-2.5 text-sm font-semibold hover:opacity-90 transition">${ic(S.playing ? 'pause' : 'play')} ${S.playing ? 'Pausar' : 'Escuchar'}</button><button data-act="comments" class="inline-flex items-center gap-2 rounded-full border border-white/30 text-white px-5 py-2.5 text-sm font-semibold hover:bg-white/10 transition">${ic('message-square')} Comentar Reflexión</button></div></div></section>`;
};

const evPage = () => {
  loadLect();
  const L = getLectHoy();
  if (!L || !L.evangelio) return shell('Evangelio del día', S.lectErr ? 'Lecturas no disponibles por ahora' : 'Cargando…', S.lectErr ? `<p class="text-sm text-muted-foreground">Las lecturas de hoy aún no están disponibles. Vuelve a intentarlo más tarde.</p>${comments()}` : '<p class="text-sm text-muted-foreground">Cargando las lecturas de hoy…</p>');
  const f = S.lect?.fuente && /^https:\/\//.test(S.lect.fuente.url || '') ? `<p class="text-xs text-muted-foreground mt-4">Fuente: <a href="${esc(S.lect.fuente.url)}" target="_blank" rel="noopener" class="underline">${esc(S.lect.fuente.nombre || 'Evangelizo')}</a></p>` : '';
  const aviso = lectViejo(L) ? `<p class="text-xs rounded-xl bg-accent/15 px-3 py-2 mt-2">Las lecturas de hoy aún no se han publicado; se muestran las del <b>${esc(L.fechaTexto || L.fecha)}</b>.</p>` : '';
  return shell('Evangelio del día', esc(L.fechaTexto || L.fecha || ''), aviso + lecCard('Lectura del día', L.lectura || L.primera) + lecCard('Salmo responsorial', L.salmo) + lecCard('Segunda lectura', L.segundaLectura) + evHero(L) + f + comments());
};

const stPage = () => {
  loadSanto();
  const St = getSantoHoy();
  return shell('Santo del día', esc(St.fechaCorta || St.feast || ''), saintCard(St));
};

const home = () => `<div class="flex-1 min-w-0 flex justify-center"><div class="w-full max-w-6xl lg:flex lg:gap-8 lg:px-6 lg:py-6 px-4 py-4"><main class="flex-1 min-w-0 max-w-[680px] mx-auto lg:mx-0 pb-24 lg:pb-8"><div class="lg:hidden flex items-center justify-between mb-4">${logo(36, true)}<span class="text-xs px-3 py-1 rounded-full bg-secondary text-muted-foreground">«Dad gracias al Señor»</span></div>${window.PF ? PF.storiesBar() : ''}${linkCards()}${tiemposEspecialesHtml()}<div class="grid grid-cols-3 gap-3 mt-5">${quick('prayer', 'hand', 'Pedir Oración', 'bg-primary/10 text-primary')}${quick('testimony', 'sparkles', 'Testimonio', 'bg-accent/15 text-accent-foreground')}${quick('circle', 'plus', 'Iniciar Rosario', 'bg-primary/10 text-primary')}</div><div class="mt-4">${link('index.html#oraciones', 'hand', 'Muro de intenciones', 'Ora por la comunidad', 'Pide y acompaña intenciones')}</div><div id="feed" class="mt-6 space-y-4 scroll-mt-4">${window.PF ? PF.feed() : ''}</div><div class="lg:hidden mt-8 space-y-6" id="circles-m"><div><h2 class="font-display text-xl mb-3">Círculos de oración</h2>${circlesBlock()}</div></div></main><aside class="hidden lg:block w-80 shrink-0 space-y-6"><div id="circles" class="scroll-mt-4"><h2 class="font-display text-xl mb-3">Círculos activos</h2>${circlesBlock()}</div><div class="bg-card rounded-2xl border p-4"><h3 class="font-display text-lg mb-2">Intenciones de hoy</h3><p class="text-sm text-muted-foreground">«Orad unos por otros, para que seáis sanados.»</p><p class="text-xs text-muted-foreground mt-1">Santiago 5, 16</p></div></aside></div></div><button data-open="prayer" class="fab lg:hidden fixed right-4 z-40 inline-flex items-center gap-2 rounded-full bg-primary text-primary-foreground px-6 py-3.5 text-sm font-semibold shadow-lg">${ic('hand')} Pedir Oración</button>`;

const m = (t, x) => !S.q || (t || '').toLowerCase().includes(S.q.toLowerCase());
const dirRes = () => {
  const cs = S.circles.filter(c => m(c.name) || m(c.desc) || m(c.city)),
    ps = S.parishes.filter(p => m(p.name) || m(p.desc) || m(p.city) || m(p.addr)),
    as = S.acts.filter(a => m(a.name) || m(a.desc) || m(a.parish)),
    t = S.tab;
  const sec = (show, h, i, arr, f) => show ? `<section><h2 class="font-display text-xl mb-3 flex items-center gap-2">${ic(i, 'w-5 h-5 text-primary')} ${h}</h2>${arr.length ? `<div class="grid sm:grid-cols-2 gap-4">${arr.map(f).join('')}</div>` : '<p class="text-sm text-muted-foreground">No hay resultados que coincidan.</p>'}</section>` : '';
  return sec(t == 'all' || t == 'grupos', 'Grupos de oración', 'users', cs, circleCard) + sec(t == 'all' || t == 'parroquias', 'Parroquias', 'church', ps, parishCard) + sec(t == 'all' || t == 'actividades', 'Actividades', 'calendar', as, actCard);
};
const dir = () => `<div class="flex-1 min-w-0 flex justify-center"><div class="w-full max-w-4xl px-4 py-6 lg:py-10 pb-24 lg:pb-10"><div class="lg:hidden mb-4"><h1 class="font-display text-2xl">Directorio</h1></div><div class="hidden lg:block mb-6"><h1 class="font-display text-3xl">Directorio parroquial</h1><p class="text-sm text-muted-foreground mt-1">Busca grupos de oración, parroquias y actividades cercanas a ti.</p></div><div class="flex gap-2 mb-4"><div class="relative flex-1"><span class="absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground">${ic('search')}</span><input id="q" value="${esc(S.q)}" placeholder="Buscar por nombre, ciudad o dirección..." class="w-full h-10 rounded-md border bg-card pl-9 pr-3 text-sm"></div><button data-act="loc" class="shrink-0 inline-flex items-center gap-2 h-10 px-4 rounded-md bg-primary text-primary-foreground text-sm font-medium">${ic('navigation')}<span class="hidden sm:inline">Cerca de mí</span></button></div><div class="inline-flex rounded-md bg-secondary p-1 mb-5 text-sm">${[['all', 'Todo'], ['grupos', 'Grupos'], ['parroquias', 'Parroquias'], ['actividades', 'Actividades']].map(([k, l]) => `<button data-tab="${k}" class="px-3 py-1.5 rounded-sm font-medium ${S.tab == k ? 'bg-card shadow-sm text-foreground' : 'text-muted-foreground'}">${l}</button>`).join('')}</div><div id="res" class="space-y-8">${dirRes()}</div></div></div>`;

const profile = () => window.PF ? PF.view() : '';

const PRAYER_TYPES = '<select id="mc" aria-label="Tipo de intención" class="w-full h-10 rounded-md border bg-card text-foreground px-3 text-sm mb-3"><option value="">Tipo de intención</option><option value="gratitud">Gratitud</option><option value="familia">Familia</option><option value="sanacion">Sanación</option><option value="vocacion">Vocación</option><option value="otros">Otro</option></select><input id="mo" maxlength="30" class="hidden w-full h-10 rounded-md border bg-transparent px-3 text-sm mb-3" placeholder="Escribe el tipo de intención">';
const modal = () => {
  if (!S.modal) return '';
  const k = S.modal,
    cfg = { prayer: ['Pedir oración', 'Tu intención', 'Publicar intención', 0], testimony: ['Compartir testimonio', 'Cuéntanos qué hizo el Señor en tu vida', 'Publicar testimonio', 1], circle: ['Iniciar Rosario', 'Nombre y descripción del círculo', 'Crear círculo', 1] }[k];
  return `<div class="fixed inset-0 z-50 bg-black/60 flex items-center justify-center p-4" data-act="close" data-ov="1"><div class="bg-card rounded-2xl border w-full max-w-md p-6"><h2 class="font-display text-2xl mb-4">${cfg[0]}</h2>${k == 'prayer' ? PRAYER_TYPES : ''}${k != 'prayer' ? '<input id="mt" class="w-full h-10 rounded-md border bg-transparent px-3 text-sm mb-3" placeholder="Título o nombre">' : ''}<textarea id="mx" rows="4" class="w-full rounded-md border bg-transparent p-3 text-sm" placeholder="${cfg[1]}"></textarea>${k == 'testimony' ? '<div class="mt-3"><button type="button" data-act="tphoto" class="rounded-full border px-4 py-2 text-sm">📷 Añadir foto (opcional)</button><div id="mph" class="mt-2"></div></div>' : ''}<div class="flex justify-end gap-2 mt-4"><button data-act="close" class="rounded-full border px-5 py-2 text-sm font-medium">Cancelar</button><button data-act="submit" class="rounded-full bg-primary text-primary-foreground px-5 py-2 text-sm font-semibold">${cfg[2]}</button></div></div></div>`;
};

const toast = t => {
  const e = document.createElement('div');
  e.className = 'fixed left-1/2 -translate-x-1/2 z-[60] bg-card border rounded-xl shadow-lg px-4 py-3 text-sm font-medium';
  e.style.bottom = 'calc(6rem + env(safe-area-inset-bottom,0px))';
  e.textContent = t;
  document.body.appendChild(e);
  setTimeout(() => e.remove(), 2500);
};
const reelsPage = () => window.PF ? PF.reelsView() : '';
const searchPage = () => window.PF ? PF.searchView() : '';
const userPage = () => window.PF ? PF.userView() : '';
const glowI = id => id == 'oraciones' && window.PF && PF.wallNew ? ' pf-glow' : '';
const wallPage = () => shell('Muro de intenciones', 'Ora por quienes lo necesitan', `<div class="mb-5">${quick('prayer', 'hand', 'Pedir Oración', 'bg-primary/10 text-primary')}</div><div id="feed" class="space-y-4">${S.prayers.length ? S.prayers.map(prayerCard).join('') : '<p class="text-sm text-muted-foreground">Aún no hay intenciones. Sé la primera persona en pedir oración.</p>'}</div>`);
function syncWall() {
  if (!window.PF) return;
  S.prayers = S.prayers.filter(p => !p.fb);
  S.prayers.unshift(...(PF.wall || []).map(i => ({ id: 'f' + i.id, fb: 1, uid: i.uid, author: i.autor || 'Usuario', cat: i.cat || 'otros', catTxt: i.cat == 'otros' ? i.catTxt : '', text: i.texto, oran: i.oran || [], n: (i.oran || []).length })));
}
function render() {
  const p = S.page;
  document.getElementById('app').innerHTML = `<div class="min-h-screen flex">${navHtml()}${p == 'home' ? home() : p == 'dir' ? dir() : p == 'perfil' ? profile() : p == 'oraciones' ? wallPage() : p == 'usuario' ? userPage() : p == 'buscar' ? searchPage() : p == 'reels' ? reelsPage() : p == 'evangelio' ? evPage() : stPage()}</div>${modal()}${window.PF ? PF.bell() : ''}`;
  lucide.createIcons();
}
function go() {
  const pg = document.body.dataset.page;
  let id = pg == 'index' ? (location.hash.slice(1) || 'inicio') : pg;
  S.nav = id;
  S.page = pg != 'index' ? pg : id == 'directorio' ? 'dir' : id == 'perfil' ? 'perfil' : id == 'oraciones' ? 'oraciones' : id == 'buscar' ? 'buscar' : id == 'reels' ? 'reels' : /^u-[A-Za-z0-9]+$/.test(id) ? 'usuario' : 'home';
  if (S.page == 'usuario') window.PF?.showUser(id.slice(2));
  if (S.page == 'oraciones') window.PF?.markWallSeen();
  render();
  if (id == 'comunidad') (document.getElementById('circles')?.offsetParent ? document.getElementById('circles') : document.getElementById('circles-m'))?.scrollIntoView({ behavior: 'smooth' });
  else scrollTo({ top: 0 });
}

// ── Cambio automático al cruzar las 12:00 a. m. en Colombia ──
setInterval(() => {
  const actual = hoyCO();
  if (actual && actual !== S.hoy) {
    S.hoy = actual;
    render();
  }
}, 30000);

document.addEventListener('click', e => {
  const t = e.target.closest('[data-nav],[data-join],[data-circ],[data-open],[data-act],[data-tab]');
  if (!t) return;
  const d = t.dataset;
  if (d.ov && e.target !== t) return;
  if (d.join) {
    const p = S.prayers.find(x => x.id == d.join);
    if (!p) return;
    if (p.fb) {
      const me = window.Auth?.user?.uid;
      if (!me || (p.oran || []).includes(me)) return;
      p.oran = [...(p.oran || []), me];
      p.n = p.oran.length;
      render();
      window.PF?.join(p.id.slice(1), p.uid).then(r => {
        if (r && r.error) {
          p.oran = p.oran.filter(x => x !== me);
          p.n = p.oran.length;
          render();
          toast(r.error);
        }
      });
      return;
    }
    if (!S.joined.has(p.id)) {
      S.joined.add(p.id);
      p.n++;
      render();
    }
    return;
  }
  if (d.circ) {
    const c = S.circles.find(x => x.id == d.circ);
    c.n++;
    S.myc = (S.myc || 0) + 1;
    render();
    return toast('Te uniste al círculo: ' + c.name);
  }
  if (d.open) {
    if (window.CP) {
      CP.open(d.open);
      return;
    }
    S.modal = d.open;
    S.tphoto = null;
    render();
    return;
  }
  if (d.tab) {
    S.tab = d.tab;
    render();
    return;
  }
  if (d.act == 'tphoto') {
    window.PF?.pickPhoto(data => {
      S.tphoto = data;
      const m = document.getElementById('mph');
      if (m) m.innerHTML = '<div class="relative inline-block"><img src="' + data + '" alt="" class="h-24 rounded-lg"><button type="button" data-act="tphoto-x" aria-label="Quitar foto" class="absolute -top-2 -right-2 w-6 h-6 rounded-full bg-card border text-xs">✕</button></div>';
    });
    return;
  }
  if (d.act == 'tphoto-x') {
    S.tphoto = null;
    const m = document.getElementById('mph');
    if (m) m.innerHTML = '';
    return;
  }
  if (d.act == 'close') {
    S.modal = null;
    S.tphoto = null;
    render();
  }
  if (d.act == 'comments') {
    S.comments = !S.comments;
    render();
  }
  if (d.act == 'addc') {
    const v = document.getElementById('cin').value.trim();
    if (v) {
      (S.cm = S.cm || []).push(v);
      render();
    }
  }
  if (d.act == 'speak') {
    if (!('speechSynthesis' in window)) {
      S.comments = true;
      return render();
    }
    if (S.playing) {
      speechSynthesis.cancel();
      S.playing = false;
    } else {
      const u = new SpeechSynthesisUtterance(S.reflection.title + '. ' + S.reflection.text);
      u.lang = 'es-ES';
      u.onend = u.onerror = () => {
        S.playing = false;
        render();
      };
      speechSynthesis.speak(u);
      S.playing = true;
    }
    render();
  }
  if (d.act == 'loc') toast('Ubicación disponible solo en la app instalada');
  if (d.act == 'submit') {
    const x = document.getElementById('mx').value.trim(),
      ti = document.getElementById('mt')?.value.trim(),
      k = S.modal;
    if (!x) return;
    const mc = document.getElementById('mc')?.value,
      mo = document.getElementById('mo')?.value.trim();
    if (k == 'prayer' && !mc) return toast('Elige el tipo de intención');
    if (k == 'prayer' && mc == 'otros' && !mo) return toast('Escribe el tipo de intención');
    const id = Date.now();
    if (k == 'prayer') {
      if (window.PF && window.Auth?.user) PF.add('intencion', x, '', { cat: mc, catTxt: mo }).then(r => { if (r && r.error) toast(r.error); });
      else S.prayers.unshift({ id, author: 'Invitado', cat: mc || 'otros', catTxt: mc == 'otros' ? mo : '', text: x, n: 0 });
    }
    if (k == 'testimony') {
      window.PF?.add('post', x, S.tphoto || '', { sub: 'testimonio', titulo: ti || 'Mi testimonio' }).then(r => { if (r && r.error) toast(r.error); });
      S.tphoto = null;
    }
    if (k == 'circle') S.circles.unshift({ id, name: ti || 'Nuevo rosario', cat: 'rosario', desc: x, time: 'Por definir', n: 1, city: '' });
    S.modal = null;
    render();
    toast(k == 'testimony' ? 'Testimonio publicado en Publicaciones' : 'Publicado en la comunidad');
  }
});
document.addEventListener('change', e => {
  if (e.target.id == 'mc') document.getElementById('mo')?.classList.toggle('hidden', e.target.value != 'otros');
});
document.addEventListener('input', e => {
  if (e.target.id == 'q') {
    S.q = e.target.value;
    document.getElementById('res').innerHTML = dirRes();
    lucide.createIcons();
  }
});
addEventListener('pf-update', () => {
  syncWall();
  if (S.page != 'dir' && !S.modal && !(S.page == 'buscar' && document.activeElement?.id == 'qs')) render();
});
addEventListener('pf-circle', e => {
  const c = e.detail || {};
  S.circles.unshift({ id: Date.now(), name: c.name || 'Nuevo rosario', cat: 'rosario', desc: c.desc || '', time: c.time || 'Por definir', n: 1, city: c.city || '' });
  if (S.page != 'dir') render();
});
addEventListener('hashchange', go);
go();
})();
