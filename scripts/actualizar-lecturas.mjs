import fs from 'node:fs/promises';
import path from 'node:path';

const BASE_URL = 'https://feed.evangelizo.org/v2/reader.php';
const RUTA_LECTURAS = path.join('data', 'lecturas.json');
const RUTA_SANTO = path.join('data', 'santo.json');
const RUTA_TIEMPOS = path.join('data', 'tiempos.json');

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

  await esperar(350);

  const texto = limpiarHtml(await res.text());
  return texto === '-' ? '' : texto;
}

// Busca imagen y resumen breve del santo en Wikipedia ES para mantener la proporción de la tarjeta
async function buscarFichaSantoWikipedia(nombreSanto) {
  if (!nombreSanto || /feria|domingo|lunes|martes|miércoles|jueves|viernes|sábado/i.test(nombreSanto)) {
    return { imagenUrl: null, resumenWiki: '' };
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
    if (!tituloPagina) return { imagenUrl: null, resumenWiki: '' };

    const infoUrl = new URL('https://es.wikipedia.org/w/api.php');
    infoUrl.searchParams.set('action', 'query');
    infoUrl.searchParams.set('titles', tituloPagina);
    infoUrl.searchParams.set('prop', 'pageimages|extracts');
    infoUrl.searchParams.set('pithumbsize', '800');
    infoUrl.searchParams.set('exsentences', '2');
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

    return {
      imagenUrl: pagina?.thumbnail?.source || null,
      resumenWiki: (pagina?.extract || '').trim(),
    };
  } catch {
    return { imagenUrl: null, resumenWiki: '' };
  }
}

function resumirDescripcion(textoLargo, fallback = '') {
  const base = (textoLargo || fallback || '').replace(/\s+/g, ' ').trim();
  if (!base) return '';
  if (base.length <= 220) return base;
  const corte = base.slice(0, 217);
  const ultimoPunto = corte.lastIndexOf('.');
  return ultimoPunto > 90 ? corte.slice(0, ultimoPunto + 1) : `${corte.trim()}...`;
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
    const fechaCorta = cortaFormatter.format(fecha); // Ej: "18 de diciembre"
    lista.push({ iso, compacta, fechaTexto, fechaCorta });
  }
  return lista;
}

function calcularTiemposEspeciales(isoDate, fechaCorta, tiempoLiturgico = '') {
  const [year, month, day] = isoDate.split('-').map(Number);
  const fechaUTC = new Date(Date.UTC(year, month - 1, day));
  const esDomingo = fechaUTC.getUTCDay() === 0;

  const temasNovena = {
    16: { dia: 1, titulo: 'Día 1 · La espera de la Promesa', descripcion: 'Preparamos el corazón con humildad y esperanza para recibir al Salvador que viene.' },
    17: { dia: 2, titulo: 'Día 2 · La fidelidad de Dios', descripcion: 'Contemplamos cómo Dios cumple sus promesas a lo largo de la historia.' },
    18: { dia: 3, titulo: 'Día 3 · La obediencia de José', descripcion: 'Aprendemos de San José a confiar en los planes de Dios incluso en el silencio.' },
    19: { dia: 4, titulo: 'Día 4 · El camino hacia Belén', descripcion: 'Acompañamos a María y a José en su peregrinar llenos de fe.' },
    20: { dia: 5, titulo: 'Día 5 · La pequeñez del pesebre', descripcion: 'Dios elige la sencillez y la pobreza para manifestar su grandeza.' },
    21: { dia: 6, titulo: 'Día 6 · La alegría del encuentro', descripcion: 'Como Isabel y Juan el Bautista, saltamos de gozo ante la cercanía del Señor.' },
    22: { dia: 7, titulo: 'Día 7 · El Magnificat de María', descripcion: 'Alabamos al Señor con el corazón agradecido de la Virgen María.' },
    23: { dia: 8, titulo: 'Día 8 · El anuncio a los humildes', descripcion: 'Abrimos las puertas de nuestra casa para que no falte posada al Niño Dios.' },
    24: { dia: 9, titulo: 'Día 9 · Nochebuena: El nacimiento del Salvador', descripcion: 'Con alegría y paz celebramos la llegada de Jesús al mundo.' },
  };

  const novena =
    month === 12 && day >= 16 && day <= 24
      ? {
          activa: true,
          etiqueta: `NOVENA DEL NIÑO JESÚS · DÍA ${temasNovena[day].dia} DE 9`,
          fechaCorta,
          ...temasNovena[day],
        }
      : { activa: false };

  const navidadUTC = new Date(Date.UTC(year, 11, 25));
  const diaSemanaNavidad = navidadUTC.getUTCDay();
  const diasHastaCuartoDomingo = diaSemanaNavidad === 0 ? 7 : diaSemanaNavidad;
  const cuartoDomingoUTC = new Date(Date.UTC(year, 11, 25 - diasHastaCuartoDomingo));
  const primerDomingoUTC = new Date(cuartoDomingoUTC.getTime() - 21 * 24 * 60 * 60 * 1000);
  const enPeriodoAdviento = fechaUTC >= primerDomingoUTC && fechaUTC < navidadUTC;

  const infoVelas = {
    1: {
      semana: 1,
      etiqueta: 'TIEMPO DE ADVIENTO · 1.ª SEMANA',
      titulo: 'Primer Domingo de Adviento',
      subtitulo: 'Vela morada: La Esperanza y la Profecía',
      descripcion: 'Encendemos la primera vela de la corona recordando la vigilancia y la promesa de los profetas.',
    },
    2: {
      semana: 2,
      etiqueta: 'TIEMPO DE ADVIENTO · 2.ª SEMANA',
      titulo: 'Segundo Domingo de Adviento',
      subtitulo: 'Vela morada: La Paz y el Camino de Belén',
      descripcion: 'Encendemos la segunda vela preparando los caminos del Señor con conversión y paz.',
    },
    3: {
      semana: 3,
      etiqueta: 'TIEMPO DE ADVIENTO · 3.ª SEMANA',
      titulo: 'Tercer Domingo de Adviento (Gaudete)',
      subtitulo: 'Vela rosada: La Alegría del Señor cercano',
      descripcion: 'Domingo de Gaudete: encendemos la vela rosada porque el nacimiento de Jesús está cerca.',
    },
    4: {
      semana: 4,
      etiqueta: 'TIEMPO DE ADVIENTO · 4.ª SEMANA',
      titulo: 'Cuarto Domingo de Adviento',
      subtitulo: 'Vela morada: El Amor y el Sí de María',
      descripcion: 'Encendemos las cuatro velas de la corona contemplando el amor de María y José.',
    },
  };

  let adviento = { activo: false, esDomingoAdviento: false };

  if (enPeriodoAdviento) {
    const diffDias = Math.floor((fechaUTC - primerDomingoUTC) / (24 * 60 * 60 * 1000));
    const semanaActual = Math.min(4, Math.floor(diffDias / 7) + 1);
    const detalle = infoVelas[semanaActual];

    adviento = {
      activo: true,
      esDomingoAdviento: esDomingo,
      fechaCorta,
      tiempoLiturgico: tiempoLiturgico || detalle.titulo,
      ...detalle,
    };
  }

  return { fecha: isoDate, fechaCorta, esDomingo, novena, adviento };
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
  const diasTiempos = {};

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

    // 2. SANTO DEL DÍA (con estructura exacta de la tarjeta visual)
    if (cacheSantos[iso]?.nombre && cacheSantos[iso]?.fechaCorta) {
      diasSantos[iso] = cacheSantos[iso];
      console.log(`CACHE SANTO -> ${iso} (${diasSantos[iso].nombre})`);
    } else {
      if (!tiempoLiturgico) {
        tiempoLiturgico = await obtenerCampo(compacta, 'liturgic_t');
      }
      const nombreSantoRaw = await obtenerCampo(compacta, 'saint');
      const biografiaRaw = nombreSantoRaw ? await obtenerCampo(compacta, 'saint_life') : '';
      const { imagenUrl, resumenWiki } = await buscarFichaSantoWikipedia(nombreSantoRaw);

      const nombreFinal = nombreSantoRaw || tiempoLiturgico || 'Feria del tiempo litúrgico';
      const textoCompleto = biografiaRaw || resumenWiki;
      const patrono = extraerPatrono(textoCompleto);
      const descripcion = resumirDescripcion(
        textoCompleto,
        tiempoLiturgico ? `Celebración litúrgica correspondiente a ${tiempoLiturgico.toLowerCase()}.` : ''
      );

      diasSantos[iso] = {
        fecha: iso,
        fechaCorta,
        etiqueta: 'SANTO DEL DÍA',
        nombre: nombreFinal,
        patrono: patrono || null,
        tiempoLiturgico: tiempoLiturgico || '',
        descripcion,
        imagenUrl,
      };
      console.log(`OK SANTO -> ${iso} (${nombreFinal} | img: ${imagenUrl ? 'SÍ' : 'CRUZ'})`);
    }

    // 3. NOVENA Y DOMINGOS DE ADVIENTO
    diasTiempos[iso] = {
      fechaTexto,
      ...calcularTiemposEspeciales(iso, fechaCorta, diasSantos[iso].tiempoLiturgico),
    };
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

  await fs.writeFile(
    RUTA_TIEMPOS,
    JSON.stringify({ ...diasTiempos[hoyIso], actualizado, dias: diasTiempos }, null, 2),
    'utf-8'
  );

  console.log('Archivos actualizados: data/lecturas.json, data/santo.json y data/tiempos.json');
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
