import fs from 'node:fs/promises';
import path from 'node:path';

const BASE_URL = 'https://feed.evangelizo.org/v2/reader.php';
const RUTA_ARCHIVO = path.join('data', 'lecturas.json');

const esperar = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

function limpiarHtml(html) {
  return html
    .replace(/<br\s*\/?>/gi, '\n')
    .replace(/<\/p>/gi, '\n\n')
    .replace(/<[^>]+>/g, '')
    .replace(/&nbsp;/g, ' ')
    .replace(/&quot;/g, '"')
    .replace(/&amp;/g, '&')
    .replace(/&#039;/g, "'")
    .replace(/\n{3,}/g, '\n\n')
    .trim();
}

async function obtenerCampo(fechaCompacta, type, content = '', intento = 1) {
  const params = new URLSearchParams({
    date: fechaCompacta,
    lang: 'SP',
    type,
    ...(content ? { content } : {}),
  });

  const res = await fetch(`${BASE_URL}?${params.toString()}`, {
    headers: {
      'User-Agent': 'ComunionWeb/1.0 (+https://github.com/NebulaWeb-Innovations/Comunion)',
    },
  });

  if (res.status === 429 && intento <= 4) {
    const retryAfter = Number(res.headers.get('retry-after')) || 3 * intento;
    console.warn(`Rate limit (429) en ${fechaCompacta} (${type}/${content}), esperando ${retryAfter}s...`);
    await esperar(retryAfter * 1000);
    return obtenerCampo(fechaCompacta, type, content, intento + 1);
  }

  if (!res.ok) {
    throw new Error(`HTTP ${res.status} en ${fechaCompacta} (${type}/${content})`);
  }

  // Pausa suave entre peticiones para evitar bloqueos por ráfaga
  await esperar(350);

  const texto = limpiarHtml(await res.text());
  return texto === '-' ? '' : texto;
}

function obtenerFechasColombia(cantidadDias = 7) {
  const isoFormatter = new Intl.DateTimeFormat('en-CA', {
    timeZone: 'America/Bogota',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  });

  const textoFormatter = new Intl.DateTimeFormat('es-CO', {
    timeZone: 'America/Bogota',
    weekday: 'long',
    day: 'numeric',
    month: 'long',
    year: 'numeric',
  });

  const ahora = new Date();
  const lista = [];

  for (let i = 0; i < cantidadDias; i++) {
    const fecha = new Date(ahora.getTime() + i * 24 * 60 * 60 * 1000);
    const iso = isoFormatter.format(fecha);
    const compacta = iso.replace(/-/g, '');
    const fechaTexto = textoFormatter.format(fecha);
    lista.push({ iso, compacta, fechaTexto });
  }
  return lista;
}

function separarTituloYCita(tituloLargo, fallback) {
  const match = tituloLargo.match(/^(.*?)(\s+\d+,\s*[\d\-a-zA-Z.,\s]+)$/);
  if (match) {
    return { titulo: match[1].trim(), cita: match[2].trim() };
  }
  return { titulo: tituloLargo || fallback, cita: '' };
}

async function leerCacheExistente() {
  try {
    const contenido = await fs.readFile(RUTA_ARCHIVO, 'utf-8');
    const json = JSON.parse(contenido);
    return json.dias || {};
  } catch {
    return {};
  }
}

async function main() {
  const fechas = obtenerFechasColombia(7);
  const cacheDias = await leerCacheExistente();
  const dias = {};

  for (const { iso, compacta, fechaTexto } of fechas) {
    // Si el día ya está guardado y tiene evangelio válido, lo reutilizamos sin gastar peticiones
    if (cacheDias[iso]?.evangelio?.texto) {
      dias[iso] = cacheDias[iso];
      console.log(`CACHE -> ${iso} (${dias[iso].evangelio.cita || dias[iso].evangelio.titulo})`);
      continue;
    }

    const tituloLecturaRaw = await obtenerCampo(compacta, 'reading_lt', 'FR');
    const textoLectura = await obtenerCampo(compacta, 'reading', 'FR');
    const tituloSalmoRaw = await obtenerCampo(compacta, 'reading_lt', 'PS');
    const textoSalmo = await obtenerCampo(compacta, 'reading', 'PS');
    const tituloSegundaRaw = await obtenerCampo(compacta, 'reading_lt', 'SR');
    const textoSegunda = await obtenerCampo(compacta, 'reading', 'SR');
    const tituloEvangelioRaw = await obtenerCampo(compacta, 'reading_lt', 'GSP');
    const textoEvangelio = await obtenerCampo(compacta, 'reading', 'GSP');

    const lec = separarTituloYCita(tituloLecturaRaw, 'Primera lectura');
    const sal = separarTituloYCita(tituloSalmoRaw, 'Salmo responsorial');
    const seg = separarTituloYCita(tituloSegundaRaw, 'Segunda lectura');
    const eva = separarTituloYCita(tituloEvangelioRaw, 'Santo Evangelio');

    dias[iso] = {
      fecha: iso,
      fechaTexto,
      lectura: {
        titulo: lec.titulo,
        cita: lec.cita,
        texto: textoLectura,
      },
      salmo: {
        titulo: sal.titulo,
        cita: sal.cita,
        texto: textoSalmo,
      },
      segundaLectura: textoSegunda
        ? {
            titulo: seg.titulo,
            cita: seg.cita,
            texto: textoSegunda,
          }
        : null,
      evangelio: {
        titulo: eva.titulo,
        cita: eva.cita,
        texto: textoEvangelio,
      },
    };

    console.log(`OK -> ${iso} (${eva.cita || eva.titulo})`);
  }

  const hoy = dias[fechas[0].iso];

  const salida = {
    ...hoy,
    fuente: {
      nombre: 'Evangelizo',
      url: 'https://evangeliodeldia.org',
    },
    actualizado: new Date().toISOString(),
    dias,
  };

  await fs.mkdir(path.dirname(RUTA_ARCHIVO), { recursive: true });
  await fs.writeFile(RUTA_ARCHIVO, JSON.stringify(salida, null, 2), 'utf-8');
  console.log(`Guardado ${RUTA_ARCHIVO} con ${fechas.length} días.`);
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
