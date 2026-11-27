// Convierte el texto de la página del Ordo en { primera, salmo, evangelio }.
// No depende de Playwright, así que se puede probar con cualquier texto.

const sinAcentos = s => s.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().trim();
export const MESES = ['enero', 'febrero', 'marzo', 'abril', 'mayo', 'junio', 'julio', 'agosto', 'septiembre', 'octubre', 'noviembre', 'diciembre'];

export const lineas = t => String(t || '').replace(/\r/g, '').split('\n').map(l => l.replace(/\s+/g, ' ').trim()).filter(Boolean);

const TITULOS = [
  ['primera', /^(1\s*\.?\s*)?primera lectura\b/],
  ['salmo', /^salmo\b/],
  ['segunda', /^segunda lectura\b/],
  ['aleluya', /^(aleluya|aclamacion|versiculo antes del evangelio)\b/],
  ['evangelio', /^(evangelio\b|lectura del santo evangelio|santo evangelio)/]
];
const FIN_PRIMERA = /^palabra de dios\b/;
const FIN_EVANGELIO = /^(palabra del senor|te alabamos,? senor|gloria a ti,? senor)/;
const PIE = /^(compartir|oracion|comentario|reflexion|santo del dia|calendario|ordo|siguiente|anterior)\b/;
const INTRO = /^(lectura (del|de la|de los|de)\b|del santo evangelio|lectura del santo evangelio|comienzo del santo evangelio)/;
const NUM = /(\d{1,3}\s*[,:]\s*\d{1,3}[a-z]?(?:\s*[-–.,;]\s*\d{1,3}[a-z]?)*)/;
const LIBRO = /((?:[1-3]\s?)?[A-ZÁÉÍÓÚÑ][\wáéíóúñ]+(?:\s(?:de|del|los|las|la)\s[A-ZÁÉÍÓÚÑ][\wáéíóúñ]+)?)\s*$/;

function buscarCita(textos) {
  for (const t of textos) {
    const m = t.match(NUM);
    if (!m) continue;
    const antes = t.slice(0, m.index).trim();
    const libro = antes.match(LIBRO);
    return { cita: ((libro ? libro[1] + ' ' : '') + m[1]).replace(/\s+/g, ' ').trim(), antes: antes, num: m[0], linea: t };
  }
  return null;
}

function localizar(L) {
  const hits = [];
  L.forEach((l, i) => { if (l.length > 90) return; const n = sinAcentos(l); for (const [k, re] of TITULOS) if (re.test(n)) { hits.push({ k, i }); break; } });
  // La primera "primera lectura" que va seguida de salmo y evangelio (evita los botones del menú).
  for (const p of hits.filter(h => h.k === 'primera')) {
    const s = hits.find(h => h.k === 'salmo' && h.i > p.i);
    if (!s) continue;
    const sg = hits.find(h => h.k === 'segunda' && h.i > s.i), al = hits.find(h => h.k === 'aleluya' && h.i > s.i);
    const desde = Math.max(s.i, sg ? sg.i : 0, al ? al.i : 0);
    const e = hits.find(h => h.k === 'evangelio' && h.i > desde) || hits.find(h => h.k === 'evangelio' && h.i > s.i);
    if (e) return { p, s, sg, al, e };
  }
  // Sin rótulo "Primera lectura": se usa la primera línea "Lectura del…" antes del salmo.
  const s = hits.find(h => h.k === 'salmo');
  if (s) {
    const i = L.findIndex((l, n) => n < s.i && INTRO.test(sinAcentos(l)));
    const e = hits.find(h => h.k === 'evangelio' && h.i > s.i);
    if (i >= 0 && e) return { p: { k: 'primera', i: i - 1 }, s, sg: hits.find(h => h.k === 'segunda' && h.i > s.i), al: hits.find(h => h.k === 'aleluya' && h.i > s.i), e };
  }
  return null;
}

function cortar(lines, fin) {
  const out = [];
  for (const l of lines) {
    const n = sinAcentos(l);
    if (fin && fin.test(n)) break;
    if (PIE.test(n)) break;
    out.push(l);
  }
  return out;
}

function armar(tituloLinea, cuerpo, fin) {
  let lines = [...(tituloLinea ? [tituloLinea] : []), ...cuerpo];
  lines = cortar(lines, fin);
  const c = buscarCita(lines.slice(0, 4));
  let titulo = '';
  const iIntro = lines.findIndex((l, i) => i < 4 && INTRO.test(sinAcentos(l)));
  if (iIntro >= 0) {
    titulo = lines[iIntro];
    if (c && c.linea === titulo) titulo = titulo.replace(c.num, '').replace(/[\s.,:;]+$/, '').trim() || titulo;
    lines.splice(iIntro, 1);
  }
  if (c && !iIntro && c.linea && lines[0] === c.linea && c.linea.length < 60) lines.shift();
  else if (c && iIntro < 0) { const j = lines.indexOf(c.linea); if (j >= 0 && j < 2 && c.linea.length < 60) lines.splice(j, 1); }
  return { titulo: titulo.replace(/\s*[:.]\s*$/, ''), cita: c ? c.cita : '', lines };
}

export function parsearLecturas(texto) {
  const L = lineas(texto), pos = localizar(L);
  if (!pos) return null;
  const { p, s, sg, al, e } = pos;
  const finP = sg ? sg.i : s.i < e.i ? s.i : e.i;
  // Primera lectura: entre su rótulo y el salmo
  const rotP = L[p.i] ? L[p.i].replace(/^.*?lectura\s*[:.\-–]?\s*/i, '') : '';
  const pr = armar(rotP, L.slice(p.i + 1, s.i), FIN_PRIMERA);
  // Salmo: entre su rótulo y lo que siga (segunda lectura, aleluya o evangelio)
  const finS = Math.min(...[sg && sg.i, al && al.i, e.i].filter(x => x > s.i));
  const rotS = L[s.i].replace(/^salmo( responsorial)?\s*[:.\-–]?\s*/i, '');
  const sa = armar(rotS ? 'Salmo ' + rotS : '', L.slice(s.i + 1, finS), null);
  const resp = sa.lines.find(l => /^R\s*[.\/:)]/.test(l));
  const respuesta = resp ? resp.replace(/^R\s*[.\/:)]\s*/, '') : '';
  const salmoLineas = sa.lines.filter(l => !(resp && l === resp));
  // Evangelio
  const rotE = L[e.i].replace(/^.*?evangelio\s*[:.\-–]?\s*/i, '');
  const ev = armar(/^(santo\s)?$/i.test(rotE) ? '' : (INTRO.test(sinAcentos(L[e.i])) ? L[e.i] : rotE), L.slice(e.i + 1, e.i + 120), FIN_EVANGELIO);
  const salida = {
    primera: { titulo: pr.titulo, cita: pr.cita, texto: pr.lines.join('\n\n') },
    salmo: { cita: sa.cita, respuesta, texto: salmoLineas.join('\n') },
    evangelio: { titulo: ev.titulo, cita: ev.cita, texto: ev.lines.join('\n\n') }
  };
  return salida;
}

export function validar(d) {
  const falta = [];
  if (!d || !d.primera || d.primera.texto.length < 80) falta.push('primera lectura');
  if (!d || !d.salmo || d.salmo.texto.length < 30) falta.push('salmo');
  if (!d || !d.evangelio || d.evangelio.texto.length < 80) falta.push('evangelio');
  return falta;
}

// ¿Qué fechas "12 de noviembre" aparecen en la página?
export function fechasEnTexto(texto) {
  const out = [], re = new RegExp('(\\d{1,2})\\s+de\\s+(' + MESES.join('|') + ')', 'gi');
  let m; while ((m = re.exec(sinAcentos(texto)))) out.push({ dia: +m[1], mes: MESES.indexOf(m[2]) + 1 });
  return out;
}
