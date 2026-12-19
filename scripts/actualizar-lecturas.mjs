import fs from 'node:fs/promises';
import path from 'node:path';

const BASE_URL = 'https://feed.evangelizo.org/v2/reader.php';
const RUTA_LECTURAS = path.join('data', 'lecturas.json');
const RUTA_SANTO = path.join('data', 'santo.json');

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
    .replace(/&#171;/g, '«')
    .replace(/&#187;/g, '»')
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

  await esperar(350);

  const texto = limpiarHtml(await res.text());
  if (!texto || texto === '-' || /Reader Evangelizo Error/i.test(texto)) {
    return '';
  }
  return texto;
}

// Separa el santo principal del resto del santoral concatenado por Evangelizo
function parsearSantoral(raw) {
  if (!raw) return { principal: '', otros: [] };
  const partes = raw
    .split(/(?=\b(?:San|Santa|Santos|Santas|Beato|Beata|Beatos|Beatas|Venerable|Siervo de Dios|Sierva de Dios)\s+[A-ZÁÉÍÓÚÑ])/g)
    .map((s) => s.replace(/,\s*(AT|A T)$/i, '').trim())
    .filter(Boolean);

  if (partes.length === 0) return { principal: raw.trim(), otros: [] };
  return {
    principal: partes[0],
    otros: partes.slice(1),
  };
}

// Obtiene biografía completa e imagen libre desde Wikipedia en español
async function buscarFichaSantoWikipedia(nombreSanto) {
  if (!nombreSanto || /feria|domingo|lunes|martes|miércoles|jueves|viernes|sábado/i.test(nombreSanto)) {
    return { imagenUrl: null, biografia: '' };
  }

  const limpio = nombreSanto
    .replace(/\(.*?\)/g, '')
    .split(',')[0]
    .trim();

  try {
    const searchUrl = new URL('https://es.wikipedia.org/w/api.php');
    searchUrl.searchParams.set('action', 'query');
    searchUrl.searchParams.set('list', 'search');
    searchUrl.searchParams.set('srsearch', limpio);
    searchUrl.searchParams.set('format', 'json');
    searchUrl.searchParams.set('origin', '*');

    const searchRes = await fetch(searchUrl, {
      headers: { 'User-Agent': 'ComunionWeb/1.0 (+https://github.com/NebulaWeb-Innovations/Comunion)' },
    });
    const searchData = await searchRes.json();
    const tituloPagina = searchData?.query?.search?.[0]?.title;
    if (!tituloPagina) return { imagenUrl: null, biografia: '' };

    const infoUrl = new URL('https://es.wikipedia.org/w/api.php');
    infoUrl.searchParams.set('action', 'query');
    infoUrl.searchParams.set('titles', tituloPagina);
    infoUrl.searchParams.set('prop', 'pageimages|extracts');
    infoUrl.searchParams.set('pithumbsize', '900');
    infoUrl.searchParams.set('exintro', '1');
    infoUrl.searchParams.set('explaintext', '1');
    infoUrl.searchParams.set('format', 'json');
    infoUrl.searchParams.set('origin', '*');

    const infoRes = await fetch(infoUrl, {
      headers: { 'User-Agent': 'ComunionWeb/1.0 (+https://github.com/NebulaWeb-Innovations/Comunion)' },
    });
    const infoData = await infoRes.json();
    const pages = infoData?.query?.pages || {};
    const pagina = Object.values(pages)[0];

    const bio = (pagina?.extract || '')
      .replace(/Reader Evangelizo Error[^\n]*/gi, '')
      .trim();

    return {
      imagenUrl: pagina?.thumbnail?.source || null,
      biografia: bio,
    };
  } catch {
    return { imagenUrl: null, biografia: '' };
  }
}

function extraerPatrono(texto) {
  if (!texto) return '';
  const match = texto.match(/patron[oa]\s+de\s+([^.;\n]+)/i);
  if (match) {
    const limpio = match[1].trim();
    return limpio.charAt(0).toUpperCase() + limpio.slice(1);
  }
  return '';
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

  const cortaFormatter = new Intl.DateTimeFormat('es-CO', {
    timeZone: 'America/Bogota',
    day: 'numeric',
    month: 'long',
  });

  const ahora = new Date();
  const lista = [];

  for (let i = 0; i < cantidadDias; i++) {
    const fecha = new Date(ahora.getTime() + i * 24 * 60 * 60 * 1000);
    const iso = isoFormatter.format(fecha);
    const compacta = iso.replace(/-/g, '');
    const fechaTexto = textoFormatter.format(fecha);
    const fechaCorta = cortaFormatter.format(fecha);
    lista.push({ iso, compacta, fechaTexto, fechaCorta });
  }
  return lista;
}

function extraerNombreLibro(titulo) {
  return titulo
    .replace(
      /^(Lectura del |Lectura de la |Lectura de los |Santo |Evangelio según San |Evangelio según san |Libro del profeta |Libro de los |Libro de la |Libro de |Primera carta del apóstol san |Segunda carta del apóstol san |Carta del apóstol san |Primera carta de san |Segunda carta de san |Carta de san |Hechos de los )/i,
      ''
    )
    .trim();
}

function separarTituloYCita(tituloLargo, fallback) {
  const match = tituloLargo.match(/^(.*?)(\s+\d+,\s*[\d\-a-zA-Z.,\s]+)$/);
  if (match) {
    const titulo = match[1].trim();
    const numeros = match[2].trim().replace(/\.$/, '');
    const libro = extraerNombreLibro(titulo);
    return { titulo, cita: libro ? `${libro} ${numeros}` : numeros };
  }
  return { titulo: tituloLargo || fallback, cita: '' };
}

function normalizarBloqueCache(bloque) {
  if (!bloque || !bloque.cita) return bloque;
  if (/^\d/.test(bloque.cita.trim()) && bloque.titulo) {
    const libro = extraerNombreLibro(bloque.titulo);
    const numeros = bloque.cita.trim().replace(/\.$/, '');
    return { ...bloque, cita: libro ? `${libro} ${numeros}` : numeros };
  }
  return bloque;
}

async function leerJsonSeguro(ruta) {
  try {
    return JSON.parse(await fs.readFile(ruta, 'utf-8'));
  } catch {
    return {};
  }
}

async function main() {
  const fechas = obtenerFechasColombia(7);
  const cacheLecturas = (await leerJsonSeguro(RUTA_LECTURAS)).dias || {};
  const cacheSantos = (await leerJsonSeguro(RUTA_SANTO)).dias || {};

  const diasLecturas = {};
  const diasSantos = {};

  for (const { iso, compacta, fechaTexto, fechaCorta } of fechas) {
    let tiempoLiturgico = cacheSantos[iso]?.tiempoLiturgico || '';

    // 1. LECTURAS
    if (cacheLecturas[iso]?.evangelio?.texto) {
      const prev = cacheLecturas[iso];
      diasLecturas[iso] = {
        fecha: iso,
        fechaTexto,
        lectura: normalizarBloqueCache(prev.lectura),
        salmo: normalizarBloqueCache(prev.salmo),
        segundaLectura: prev.segundaLectura ? normalizarBloqueCache(prev.segundaLectura) : null,
        evangelio: normalizarBloqueCache(prev.evangelio),
      };
      console.log(`CACHE LECTURAS -> ${iso}`);
    } else {
      tiempoLiturgico = await obtenerCampo(compacta, 'liturgic_t');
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

      diasLecturas[iso] = {
        fecha: iso,
        fechaTexto,
        lectura: { titulo: lec.titulo, cita: lec.cita, texto: textoLectura },
        salmo: { titulo: sal.titulo, cita: sal.cita, texto: textoSalmo },
        segundaLectura: textoSegunda ? { titulo: seg.titulo, cita: seg.cita, texto: textoSegunda } : null,
        evangelio: { titulo: eva.titulo, cita: eva.cita, texto: textoEvangelio },
      };
      console.log(`OK LECTURAS -> ${iso} (${eva.cita})`);
    }

    // 2. SANTO DEL DÍA (solo usa caché si ya está limpio y sin error de Evangelizo)
    const cachedSanto = cacheSantos[iso];
    const cacheValido =
      cachedSanto?.nombre &&
      cachedSanto?.fechaCorta &&
      !cachedSanto?.otrosSantos === false &&
      !/Reader Evangelizo Error/i.test(cachedSanto?.biografia || cachedSanto?.descripcion || '');

    if (cacheValido) {
      diasSantos[iso] = cachedSanto;
      console.log(`CACHE SANTO -> ${iso} (${cachedSanto.nombre})`);
    } else {
      if (!tiempoLiturgico) {
        tiempoLiturgico = await obtenerCampo(compacta, 'liturgic_t');
      }
      const santoralRaw = await obtenerCampo(compacta, 'saint');
      const { principal, otros } = parsearSantoral(santoralRaw);
      const { imagenUrl, biografia } = await buscarFichaSantoWikipedia(principal);

      const nombreFinal = principal || tiempoLiturgico || 'Feria del tiempo litúrgico';
      const patrono = extraerPatrono(biografia);
      const biografiaFinal =
        biografia ||
        (tiempoLiturgico
          ? `Memoria litúrgica correspondiente a ${tiempoLiturgico.toLowerCase()}.`
          : 'Jornada de oración y reflexión en el calendario litúrgico de la Iglesia.');

      diasSantos[iso] = {
        fecha: iso,
        fechaCorta,
        nombre: nombreFinal,
        otrosSantos: otros,
        patrono: patrono || null,
        tiempoLiturgico: tiempoLiturgico || '',
        biografia: biografiaFinal,
        imagenUrl,
      };
      console.log(`OK SANTO -> ${iso} (${nombreFinal} | img: ${imagenUrl ? 'SÍ' : 'CRUZ'})`);
    }
  }

  const hoyIso = fechas[0].iso;
  const actualizado = new Date().toISOString();

  await fs.mkdir('data', { recursive: true });

  await fs.writeFile(
    RUTA_LECTURAS,
    JSON.stringify(
      {
        ...diasLecturas[hoyIso],
        fuente: { nombre: 'Evangelizo', url: 'https://evangeliodeldia.org' },
        actualizado,
        dias: diasLecturas,
      },
      null,
      2
    ),
    'utf-8'
  );

  await fs.writeFile(
    RUTA_SANTO,
    JSON.stringify({ ...diasSantos[hoyIso], actualizado, dias: diasSantos }, null, 2),
    'utf-8'
  );

  console.log('Archivos actualizados: data/lecturas.json y data/santo.json');
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
