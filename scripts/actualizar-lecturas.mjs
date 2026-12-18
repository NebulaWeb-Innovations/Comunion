import fs from 'node:fs/promises';
import path from 'node:path';

const BASE_URL = 'https://feed.evangelizo.org/v2/reader.php';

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

async function obtenerCampo(fechaCompacta, type, content = '') {
  const params = new URLSearchParams({
    date: fechaCompacta,
    lang: 'SP',
    type,
    ...(content ? { content } : {}),
  });

  const res = await fetch(`${BASE_URL}?${params.toString()}`);
  if (!res.ok) {
    throw new Error(`HTTP ${res.status} en ${fechaCompacta} (${type}/${content})`);
  }

  const texto = limpiarHtml(await res.text());
  return texto === '-' ? '' : texto;
}

function obtenerFechasColombia(dias = 7) {
  const formatter = new Intl.DateTimeFormat('en-CA', {
    timeZone: 'America/Bogota',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  });

  const ahora = new Date();
  const lista = [];

  for (let i = 0; i < dias; i++) {
    const fecha = new Date(ahora.getTime() + i * 24 * 60 * 60 * 1000);
    const iso = formatter.format(fecha); // Ej: "2026-12-18"
    const compacta = iso.replace(/-/g, ''); // Ej: "20261218"
    lista.push({ iso, compacta });
  }
  return lista;
}

async function main() {
  const fechas = obtenerFechasColombia(7);
  const dias = {};

  for (const { iso, compacta } of fechas) {
    const [
      tiempoLiturgico,
      santo,
      citaLectura,
      textoLectura,
      citaSalmo,
      textoSalmo,
      citaSegunda,
      textoSegunda,
      citaEvangelio,
      textoEvangelio,
    ] = await Promise.all([
      obtenerCampo(compacta, 'liturgic_t'),
      obtenerCampo(compacta, 'saint'),
      obtenerCampo(compacta, 'reading_lt', 'FR'),
      obtenerCampo(compacta, 'reading', 'FR'),
      obtenerCampo(compacta, 'reading_lt', 'PS'),
      obtenerCampo(compacta, 'reading', 'PS'),
      obtenerCampo(compacta, 'reading_lt', 'SR'),
      obtenerCampo(compacta, 'reading', 'SR'),
      obtenerCampo(compacta, 'reading_lt', 'GSP'),
      obtenerCampo(compacta, 'reading', 'GSP'),
    ]);

    dias[iso] = {
      fecha: iso,
      tiempoLiturgico,
      santo,
      primeraLectura: {
        cita: citaLectura,
        texto: textoLectura,
      },
      salmo: {
        cita: citaSalmo,
        texto: textoSalmo,
      },
      segundaLectura: textoSegunda
        ? { cita: citaSegunda, texto: textoSegunda }
        : null,
      evangelio: {
        cita: citaEvangelio,
        texto: textoEvangelio,
      },
    };

    console.log(`OK -> ${iso} (${citaEvangelio})`);
  }

  const salida = {
    actualizadoEn: new Date().toISOString(),
    dias,
  };

  const rutaArchivo = path.join('public', 'data', 'lecturas.json');
  await fs.mkdir(path.dirname(rutaArchivo), { recursive: true });
  await fs.writeFile(rutaArchivo, JSON.stringify(salida, null, 2), 'utf-8');
  console.log(`Guardado ${rutaArchivo} con ${fechas.length} días.`);
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
