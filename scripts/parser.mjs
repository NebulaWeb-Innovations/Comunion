// Convierte el texto de la página en { lectura, evangelio } (lectura del día y evangelio del día).
// No depende de Playwright, así que se puede probar con cualquier texto.

const sinAcentos = s => s.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().trim();
export const MESES = ['enero', 'febrero', 'marzo', 'abril', 'mayo', 'junio', 'julio', 'agosto', 'septiembre', 'octubre', 'noviembre', 'diciembre'];

export const lineas = t => String(t || '').replace(/\r/g, '').replace(/\u03af/g, 'í').split('\n').map(l => l.replace(/\s+/g, ' ').trim()).filter(Boolean);

const TITULOS = [
  ['primera', /^(primera lectura\b|lectura del dia$|lectura$)/],
  ['salmo', /^salmo\b/],
  ['segunda', /^segunda lectura\b/],
  ['aleluya', /^(aleluya|aclamacion|versiculo antes del evangelio)\b/],
  ['evangelio', /^evangelio( del dia)?\b(?!\s*(y |de hoy))/]
];
const FIN_LECTURA = /^palabra de dios\b/;
const FIN_EVANGELIO = /^(palabra del senor|te alabamos,? senor|gloria a ti,? senor)/;
<<<<<<< HEAD
const PIE = /^(compartir|oracion|oraciones|comentario|reflexion|el pensamiento|pensamiento del dia|santo del dia|fiestas liturgicas|otros eventos|inscribete|su contribucion|vatican news|actividad del papa|nuestra fe|informaciones utiles|copyright|calendario|siguiente|anterior)\b/;
=======
const PIE = /^(las palabras de los papas|palabras de los papas|compartir|oracion|oraciones|comentario|reflexion|el pensamiento|pensamiento del dia|santo del dia|fiestas liturgicas|otros eventos|inscribete|su contribucion|vatican news|actividad del papa|nuestra fe|informaciones utiles|copyright|calendario|siguiente|anterior)\b/;
>>>>>>> 74a6958 (Videos tipo reels instagram y cambios)
const INTRO = /^(lectura (del|de la|de los|de)\b|del santo evangelio|lectura del santo evangelio|comienzo del santo evangelio|santo evangelio)/;
const NUM = /(\d{1,3}\s*[,:]\s*\d{1,3}[a-z]?(?:\s*[-–.,;]\s*\d{1,3}[a-z]?)*)/;
const LIBRO = /((?:[1-3]\s?)?\p{Lu}\p{L}+(?:\s(?:de|del|los|las|la)\s\p{Lu}\p{L}+)?)\s*$/u;

function buscarCita(textos) {
  for (const t of textos) {
    const m = t.match(NUM);
    if (!m) continue;
    const antes = t.slice(0, m.index).trim();
    const libro = antes.match(LIBRO);
    return { cita: ((libro ? libro[1] + ' ' : '') + m[1]).replace(/\s+/g, ' ').trim(), num: m[0], linea: t };
  }
  return null;
}

function localizar(L) {
  const hits = [];
  L.forEach((l, i) => { if (l.length > 90) return; const n = sinAcentos(l); for (const [k, re] of TITULOS) if (re.test(n)) { hits.push({ k, i }); break; } });
  const evCand = L.map((l, i) => i).filter(i => {
    const n = sinAcentos(L[i]);
    return hits.some(h => h.k === 'evangelio' && h.i === i) || (L[i].length <= 140 && /santo evangelio/.test(n) && INTRO.test(n));
  });
  // 1) Lectura con rótulo ("Primera lectura" / "Lectura del día") seguida de un evangelio
  let ini = null;
  for (const p of hits.filter(h => h.k === 'primera')) if (evCand.some(e => e > p.i)) { ini = { i: p.i, rotulo: true }; break; }
  // 2) Sin rótulo: primera línea "Lectura del libro de…" que tenga un evangelio después
  if (!ini) {
    const i = L.findIndex((l, n) => { const x = sinAcentos(l); return INTRO.test(x) && !/evangelio/.test(x) && evCand.some(e => e > n); });
    if (i >= 0) ini = { i, rotulo: false };
  }
  if (!ini) return null;
  const al = hits.find(h => h.k === 'aleluya' && h.i > ini.i);
  const eIni = evCand.find(i => i > (al ? al.i : ini.i)) ?? evCand.find(i => i > ini.i);
  if (eIni === undefined) return null;
  const corte = hits.filter(h => ['salmo', 'segunda', 'aleluya'].includes(h.k) && h.i > ini.i && h.i < eIni).map(h => h.i);
  return { ini, eIni, finLectura: corte.length ? Math.min(...corte) : eIni };
}

function cortar(lines, fin) {
  const out = [];
  for (const l of lines) { const n = sinAcentos(l); if ((fin && fin.test(n)) || PIE.test(n)) break; out.push(l); }
  return out;
}

<<<<<<< HEAD
function armar(rotulo, cuerpo, fin) {
  const lines = cortar([...(rotulo ? [rotulo] : []), ...cuerpo], fin);
=======
const ROTULO = /^(del dia|primera lectura|lectura del dia|evangelio del dia|evangelio|lectura)$/;
function unirVersos(lines) {
  const out = [];
  for (const l of lines) {
    const ant = out[out.length - 1];
    if (ant && !/[.:;!?…”»)"]$/.test(ant) && /^\p{Ll}/u.test(l) && ant.length < 160) out[out.length - 1] = ant + ' ' + l;
    else out.push(l);
  }
  return out;
}
function armar(rotulo, cuerpo, fin) {
  let lines = cortar([...(rotulo ? [rotulo] : []), ...cuerpo], fin);
  lines = lines.filter((l, i) => i >= 6 || !ROTULO.test(sinAcentos(l)));
>>>>>>> 74a6958 (Videos tipo reels instagram y cambios)
  const c = buscarCita(lines.slice(0, 4));
  let titulo = '';
  const iIntro = lines.findIndex((l, i) => i < 4 && INTRO.test(sinAcentos(l)));
  if (iIntro >= 0) {
    titulo = lines[iIntro];
    if (c && c.linea === titulo) titulo = titulo.replace(c.num, '').replace(/[\s.,:;]+$/, '').trim() || titulo;
    lines.splice(iIntro, 1);
  } else if (c) { const j = lines.indexOf(c.linea); if (j >= 0 && j < 2 && c.linea.length < 60) lines.splice(j, 1); }
<<<<<<< HEAD
  return { titulo: titulo.replace(/\s*[:.]\s*$/, ''), cita: c ? c.cita : '', lines };
=======
  return { titulo: titulo.replace(/\s*[:.]\s*$/, ''), cita: c ? c.cita : '', lines: unirVersos(lines) };
>>>>>>> 74a6958 (Videos tipo reels instagram y cambios)
}

export function parsearLecturas(texto) {
  const L = lineas(texto), pos = localizar(L);
  if (!pos) return null;
  const { ini, eIni, finLectura } = pos;
  const restoRotulo = ini.rotulo ? L[ini.i].replace(/^.*?(primera lectura|lectura del dia|lectura)\s*[:.\-–]?\s*/i, '') : '';
  const lec = armar(restoRotulo, L.slice(ini.rotulo ? ini.i + 1 : ini.i, finLectura), FIN_LECTURA);
  const eEsIntro = INTRO.test(sinAcentos(L[eIni]));
  const rotE = eEsIntro ? L[eIni] : L[eIni].replace(/^evangelio( del dia)?\s*[:.\-–]?\s*/i, '');
  const ev = armar(rotE, L.slice(eIni + 1, eIni + 120), FIN_EVANGELIO);
  return {
    lectura: { titulo: lec.titulo, cita: lec.cita, texto: lec.lines.join('\n\n') },
    evangelio: { titulo: ev.titulo, cita: ev.cita, texto: ev.lines.join('\n\n') }
  };
}

export function validar(d) {
  const falta = [];
  if (!d || !d.lectura || d.lectura.texto.length < 80) falta.push('lectura del día');
  if (!d || !d.evangelio || d.evangelio.texto.length < 80) falta.push('evangelio del día');
  return falta;
}

// Fechas que muestra la página: "Fecha 27/11/2026" y también "27 de noviembre".
export function fechasEnTexto(texto) {
  const t = sinAcentos(String(texto || '')), out = [];
  let m;
  const a = /fecha\s*(\d{1,2})\s*\/\s*(\d{1,2})\s*\/\s*(\d{4})/g;
  while ((m = a.exec(t))) out.push({ dia: +m[1], mes: +m[2] });
  const b = new RegExp('(\\d{1,2})\\s+de\\s+(' + MESES.join('|') + ')', 'g');
  while ((m = b.exec(t))) out.push({ dia: +m[1], mes: MESES.indexOf(m[2]) + 1 });
  return out;
}
