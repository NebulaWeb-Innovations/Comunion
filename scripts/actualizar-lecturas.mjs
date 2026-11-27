// Lee la primera lectura, el salmo y el evangelio del día en el Ordo Colombiano (Conferencia Episcopal de Colombia)
// y los guarda en data/lecturas.json, que es lo que muestra la sección Evangelio.
// Uso:  node scripts/actualizar-lecturas.mjs [--debug]
import fs from 'node:fs/promises';
import { parsearLecturas, validar, fechasEnTexto } from './parser.mjs';

const URL_ORDO = 'https://web-ordo-colombiano.cec.org.co/lectura-dia';
const SALIDA = 'data/lecturas.json';
const TZ = 'America/Bogota';
const DEBUG = process.argv.includes('--debug');
const dormir = ms => new Promise(r => setTimeout(r, ms));

const ahora = new Date();
const fecha = new Intl.DateTimeFormat('en-CA', { timeZone: TZ }).format(ahora);            // 2026-11-20
const fechaTexto = new Intl.DateTimeFormat('es-CO', { timeZone: TZ, weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' }).format(ahora);
const [, mesHoy, diaHoy] = fecha.split('-').map(Number);

async function leerPagina(browser) {
  const ctx = await browser.newContext({ locale: 'es-CO', timezoneId: TZ, viewport: { width: 1280, height: 2000 } });
  const page = await ctx.newPage();
  const red = [];
  page.on('response', async r => {
    try { const ct = r.headers()['content-type'] || ''; if (ct.includes('json')) red.push({ url: r.url(), estado: r.status(), muestra: (await r.text()).slice(0, 400) }); } catch { /* ignorar */ }
  });
  await page.goto(URL_ORDO, { waitUntil: 'networkidle', timeout: 60000 });
  await page.waitForFunction(() => /evangelio/i.test(document.body.innerText), null, { timeout: 45000 }).catch(() => {});
  await page.waitForTimeout(2500);
  const simple = await page.evaluate(() => document.body.innerText);
  const profundo = await page.evaluate(() => {          // también entra a los "shadow DOM" de Ionic
    const BLOQUE = /^(DIV|P|H[1-6]|LI|SECTION|ARTICLE|BR|TR|ION-.*)$/;
    const rec = n => {
      let t = '';
      if (n.shadowRoot) t += rec(n.shadowRoot);
      for (const c of n.childNodes) {
        if (c.nodeType === 3) t += c.textContent;
        else if (c.nodeType === 1 && !['SCRIPT', 'STYLE', 'NOSCRIPT'].includes(c.tagName)) { const b = BLOQUE.test(c.tagName); t += (b ? '\n' : '') + rec(c) + (b ? '\n' : ''); }
      }
      return t;
    };
    return rec(document.body);
  });
  const html = await page.content();
  const png = await page.screenshot({ fullPage: true }).catch(() => null);
  await ctx.close();
  return { simple, profundo, html, png, red };
}

async function guardarDebug(p, motivo) {
  await fs.mkdir('debug', { recursive: true });
  await fs.writeFile('debug/motivo.txt', motivo + '\n');
  await fs.writeFile('debug/pagina-texto.txt', p.simple);
  await fs.writeFile('debug/pagina-texto-profundo.txt', p.profundo);
  await fs.writeFile('debug/pagina.html', p.html);
  await fs.writeFile('debug/red.json', JSON.stringify(p.red, null, 2));
  if (p.png) await fs.writeFile('debug/pagina.png', p.png);
}

const { chromium } = await import('playwright');
const browser = await chromium.launch();
let ultimo = null, motivo = '';
try {
  for (let intento = 1; intento <= 3; intento++) {
    const p = await leerPagina(browser);
    ultimo = p;
    let datos = null;
    for (const t of [p.simple, p.profundo]) { const d = parsearLecturas(t); if (d && validar(d).length === 0) { datos = d; break; } }
    if (!datos) { motivo = `Intento ${intento}: no se encontraron las tres lecturas en el texto de la página.`; console.warn(motivo); await dormir(60000); continue; }
    const fechas = fechasEnTexto(p.simple + '\n' + p.profundo);
    if (fechas.length && !fechas.some(f => f.dia === diaHoy && f.mes === mesHoy)) {
      motivo = `Intento ${intento}: la página muestra otra fecha (${JSON.stringify(fechas.slice(0, 3))}) y hoy es ${fecha}.`; console.warn(motivo); await dormir(60000); continue;
    }
    const nuevo = { fecha, fechaTexto, ...datos, fuente: { nombre: 'Ordo Colombiano · Conferencia Episcopal de Colombia', url: URL_ORDO } };
    let previo = null; try { previo = JSON.parse(await fs.readFile(SALIDA, 'utf8')); } catch { /* primera vez */ }
    const igual = previo && JSON.stringify({ ...previo, actualizado: 0 }) === JSON.stringify({ ...nuevo, actualizado: 0 });
    if (igual) console.log('Las lecturas ya estaban al día. Sin cambios.');
    else {
      await fs.mkdir('data', { recursive: true });
      await fs.writeFile(SALIDA, JSON.stringify({ ...nuevo, actualizado: new Date().toISOString() }, null, 2) + '\n');
      console.log('Lecturas guardadas para', fecha);
    }
    if (DEBUG) await guardarDebug(p, 'modo --debug');
    await browser.close();
    process.exit(0);
  }
} catch (e) { motivo = 'Error: ' + (e && e.message); console.error(motivo); }
if (ultimo) await guardarDebug(ultimo, motivo);
await browser.close();
console.error('No se actualizó data/lecturas.json (se conserva el anterior).');
process.exit(1);
