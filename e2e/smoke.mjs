/*
 * Prueba de extremo a extremo en un Chromium real (sin pantalla).
 * Uso: npm run build && npm run e2e
 * Arranca `vite preview`, usa la app como lo haría una persona y comprueba los criterios del Hito 1:
 * arranca, guarda sistemas/componentes, los edita, conserva los datos al cerrar y funciona sin conexión.
 */
import { spawn } from 'node:child_process';
import { mkdirSync, readFileSync, readdirSync, rmSync, mkdtempSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import chromium from '@sparticuz/chromium';
import puppeteer from 'puppeteer-core';

const PORT = 4173;
const BASE = `http://localhost:${PORT}/`;
const SHOTS = process.env.SHOTS_DIR ?? join(process.cwd(), 'e2e', 'screens');
mkdirSync(SHOTS, { recursive: true });

const results = [];
const check = (name, ok, detail = '') => {
  results.push({ name, ok });
  console.log(`${ok ? '  ✓' : '  ✗'} ${name}${!ok && detail ? ` — ${detail}` : ''}`);
};
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

const server = spawn('npx', ['vite', 'preview', '--port', String(PORT), '--strictPort'], { stdio: 'ignore' });
const stopServer = () => server.kill();
for (let i = 0; i < 50; i++) {
  try { if ((await fetch(BASE)).ok) break; } catch { /* aún no */ }
  await sleep(200);
}

const browser = await puppeteer.launch({
  args: [...chromium.args, '--no-sandbox'],
  executablePath: await chromium.executablePath(),
  headless: 'shell',
});
const context = browser.defaultBrowserContext();
const downloads = mkdtempSync(join(tmpdir(), 'nit-dl-'));

async function newPage() {
  const page = await browser.newPage();
  await page.setViewport({ width: 390, height: 844, deviceScaleFactor: 2, isMobile: true, hasTouch: true });
  page.on('pageerror', (e) => check('sin errores de página', false, e.message));
  const cdp = await page.createCDPSession();
  await cdp.send('Browser.setDownloadBehavior', { behavior: 'allow', downloadPath: downloads, eventsEnabled: true }).catch(() => {});
  return page;
}

const text = (page) => page.evaluate(() => document.body.innerText);
const go = async (page, hash) => { await page.evaluate((h) => { location.hash = h; }, hash); await sleep(250); };
const shot = (page, name) => page.screenshot({ path: join(SHOTS, `${name}.png`) });
const fill = async (page, name, value) => {
  const sel = `[name="${name}"]`;
  await page.waitForSelector(sel);
  await page.$eval(sel, (el) => { el.value = ''; });
  await page.type(sel, value);
};
// Los <input type=date> dependen del idioma del navegador al teclear: se fija el valor como lo haría el selector nativo.
const setDate = (page, name, iso) => page.$eval(`[name="${name}"]`, (el, v) => {
  Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value').set.call(el, v);
  el.dispatchEvent(new Event('input', { bubbles: true }));
}, iso);
const selectByLabel = async (page, name, label) => {
  const value = await page.$eval(`select[name="${name}"]`, (s, l) => [...s.options].find((o) => o.textContent.replace(/ /g, '').trim() === l)?.value, label);
  if (value === undefined) throw new Error(`No hay opción «${label}» en ${name}`);
  await page.select(`select[name="${name}"]`, value);
};
const clickText = async (page, selector, label) => {
  await page.locator(`${selector}::-p-text(${label})`).click();
  await sleep(250);
};

async function addSystem(page, name, category) {
  await go(page, '#/sistemas/nuevo');
  await fill(page, 'name', name);
  if (category) await fill(page, 'category', category);
  await clickText(page, 'button', 'Guardar');
  await page.waitForSelector('.values');
}
async function addLocation(page, name) {
  await go(page, '#/ubicaciones/nueva');
  await fill(page, 'name', name);
  await clickText(page, 'button', 'Guardar');
  await sleep(200);
}
async function addComponent(page, c) {
  await go(page, '#/componentes/nuevo');
  await fill(page, 'name', c.name);
  if (c.system) await selectByLabel(page, 'systemId', c.system);
  if (c.location) await selectByLabel(page, 'locationId', c.location);
  if (c.status) await selectByLabel(page, 'operationalStatus', c.status);
  if (c.verification) await selectByLabel(page, 'verificationStatus', c.verification);
  if (c.manufacturer) await fill(page, 'manufacturer', c.manufacturer);
  if (c.model) await fill(page, 'model', c.model);
  if (c.specs) await fill(page, 'specifications', c.specs);
  await clickText(page, 'button', 'Guardar');
  await page.waitForSelector('.values');
}

try {
  console.log('\n— Arranque');
  let t;
  const page = await newPage();
  await page.goto(BASE, { waitUntil: 'networkidle0' });
  await page.waitForSelector('input[name="name"]');
  t = await text(page);
  check('primer arranque: pide el nombre del barco (sin nombre fijo)', t.includes('Nombre de tu barco') && t.includes('Bienvenido a bordo'));
  check('el código no impone ningún nombre de barco', !(await page.$eval('input[name="name"]', (el) => el.value)));
  await shot(page, '00-bienvenida');
  await clickText(page, 'button', 'Empezar');
  check('validación: el nombre del barco es obligatorio', (await text(page)).includes('Obligatorio'));
  await fill(page, 'name', 'Brisa de Prueba');
  await clickText(page, 'button', 'Empezar');
  await page.waitForSelector('.hero');
  t = await text(page);
  check('tras ponerle nombre, la app muestra ese barco', t.includes('Brisa de Prueba'));
  check('la ficha del barco no inventa datos', t.includes('Ficha del barco sin completar'));
  check('estado inicial vacío con guía', t.includes('Empieza por lo que sabes'));
  await shot(page, '01-inicio-vacio');

  console.log('\n— Crear sistemas, ubicaciones y componentes');
  await go(page, '#/sistemas/nuevo');
  await clickText(page, 'button', 'Guardar');
  check('validación: nombre obligatorio', (await text(page)).includes('Obligatorio'));
  await shot(page, '02-validacion');

  await addSystem(page, 'Propulsión', 'Mecánica');
  await addSystem(page, 'Electricidad 12 V', 'Electricidad');
  await addSystem(page, 'Agua dulce', 'Fontanería');
  await addLocation(page, 'Sala de máquinas');
  await addLocation(page, 'Pañol de proa');
  await addComponent(page, { name: 'Motor principal', system: 'Propulsión', location: 'Sala de máquinas', status: 'Operativo', verification: 'Confirmado', manufacturer: 'Ejemplo S.A.', model: 'X-30', specs: 'Potencia: 30 CV\nCombustible: gasóleo' });
  await addComponent(page, { name: 'Batería de servicios', system: 'Electricidad 12 V', location: 'Sala de máquinas', status: 'Operativo', specs: 'Capacidad: 100 Ah' });
  await addComponent(page, { name: 'Bomba de achique', system: 'Agua dulce', location: 'Pañol de proa', status: 'Averiado', verification: 'Referido' });
  await addComponent(page, { name: 'Inversor 1500 W', system: 'Electricidad 12 V', status: 'Desconocido', verification: 'Propuesto' });

  await go(page, '#/componentes');
  t = await text(page);
  check('los 4 componentes aparecen en la lista', ['Motor principal', 'Batería de servicios', 'Bomba de achique', 'Inversor 1500 W'].every((n) => t.includes(n)));
  check('la lista muestra sistema y ubicación', t.includes('Propulsión · Sala de máquinas'));
  await shot(page, '03-componentes');

  await go(page, '#/sistemas');
  t = await text(page);
  check('los 3 sistemas aparecen en la lista', ['Propulsión', 'Electricidad 12 V', 'Agua dulce'].every((n) => t.includes(n)));
  await shot(page, '04-sistemas');

  await go(page, '#/');
  await page.waitForSelector('.stats');
  const stats = await page.$$eval('.stat strong', (els) => els.map((e) => e.textContent));
  check('contadores de inicio = 3 sistemas, 4 componentes, 2 ubicaciones', stats.join(',') === '3,4,2', stats.join(','));
  check('aviso de copia de seguridad cuando hay datos y nunca se exportó', (await text(page)).includes('Haz una copia de seguridad'));
  await shot(page, '05-inicio-con-datos');

  console.log('\n— Detalle y edición');
  await go(page, '#/componentes');
  await clickText(page, 'a', 'Motor principal');
  await page.waitForSelector('.values');
  t = await text(page);
  check('detalle: datos y especificaciones', t.includes('Ejemplo S.A.') && t.includes('Potencia') && t.includes('30 CV') && t.includes('Confirmado'));
  await shot(page, '06-detalle-componente');
  await page.locator('a[aria-label="Editar componente"]').click();
  await fill(page, 'name', 'Motor principal Yanmar (editado)');
  await fill(page, 'serialNumber', 'SN-12345');
  await shot(page, '07-formulario-edicion');
  await clickText(page, 'button', 'Guardar');
  await page.waitForSelector('.values');
  t = await text(page);
  check('la edición se guarda', t.includes('Motor principal Yanmar (editado)') && t.includes('SN-12345'));

  await go(page, '#/componentes');
  await clickText(page, 'a', 'Inversor 1500 W');
  await page.waitForSelector('.notice.info');
  check('una propuesta se señala como NO instalada', (await text(page)).includes('no se considera instalado'));

  await go(page, '#/componentes/nuevo');
  await fill(page, 'name', 'Fechas mal');
  await setDate(page, 'installationDate', '2024-05-01');
  await setDate(page, 'removalDate', '2023-01-01');
  await clickText(page, 'button', 'Guardar');
  check('validación: retirada anterior a instalación', (await text(page)).includes('no puede ser anterior'));
  await go(page, '#/componentes/nuevo');
  await fill(page, 'name', 'Specs mal');
  await fill(page, 'specifications', 'sin dos puntos');
  await clickText(page, 'button', 'Guardar');
  check('validación: especificaciones con formato incorrecto', (await text(page)).includes('Formato no válido'));

  console.log('\n— Búsqueda');
  await go(page, '#/buscar');
  await page.type('input[name="q"]', 'MAQUINAS');
  await sleep(600);
  t = await text(page);
  check('búsqueda sin acentos ni mayúsculas (ubicación)', t.includes('Motor principal Yanmar') && t.includes('Batería de servicios') && t.includes('Sala de máquinas'));
  check('la búsqueda no devuelve lo que no coincide', !t.includes('Bomba de achique'));
  await shot(page, '08-busqueda');

  console.log('\n— Persistencia: cerrar y volver a abrir');
  await page.close();
  const reopened = await newPage();
  await reopened.goto(BASE + '#/componentes', { waitUntil: 'networkidle0' });
  await reopened.waitForSelector('.list');
  t = await text(reopened);
  check('los datos siguen ahí tras cerrar y reabrir la pestaña', t.includes('Motor principal Yanmar (editado)') && t.includes('Bomba de achique'));
  await reopened.reload({ waitUntil: 'networkidle0' });
  await reopened.waitForSelector('.list');
  check('y tras recargar', (await text(reopened)).includes('Batería de servicios'));

  console.log('\n— Reglas de borrado');
  await go(reopened, '#/sistemas');
  await clickText(reopened, 'a', 'Agua dulce');
  await reopened.waitForSelector('.values');
  await clickText(reopened, 'button', 'Eliminar sistema');
  await clickText(reopened, 'button[name="confirm-delete"]', 'Eliminar');
  await sleep(300);
  t = await text(reopened);
  check('no deja eliminar un sistema con componentes', t.includes('tiene componentes asignados'));
  await shot(reopened, '09-borrado-bloqueado');
  await clickText(reopened, 'button', 'Cancelar');
  await go(reopened, '#/componentes');
  await clickText(reopened, 'a', 'Bomba de achique');
  await reopened.waitForSelector('.values');
  await clickText(reopened, 'button', 'Eliminar componente');
  await reopened.locator('button[name="confirm-delete"]').click();
  await reopened.waitForSelector('.list');
  await sleep(300);
  check('un componente eliminado desaparece de la lista', !(await text(reopened)).includes('Bomba de achique'));
  await go(reopened, '#/sistemas');
  await clickText(reopened, 'a', 'Agua dulce');
  await reopened.waitForSelector('.values');
  await clickText(reopened, 'button', 'Eliminar sistema');
  await reopened.locator('button[name="confirm-delete"]').click();
  await sleep(400);
  await reopened.waitForSelector('.list');
  check('ahora sí se puede eliminar el sistema vacío', !(await text(reopened)).includes('Agua dulce'));

  console.log('\n— Copia de seguridad');
  await go(reopened, '#/copia');
  await reopened.locator('button[name="export"]').click();
  let file;
  for (let i = 0; i < 30 && !file; i++) { await sleep(200); file = readdirSync(downloads).find((f) => f.endsWith('.json')); }
  check('se descarga un archivo .json', !!file);
  const backup = JSON.parse(readFileSync(join(downloads, file), 'utf8'));
  check('la copia contiene los datos y el componente borrado lógicamente', backup.components.length === 4 && backup.components.some((c) => c.deletedAt) && backup.systems.length === 2);
  await sleep(300);
  check('se registra la fecha de la última copia', (await text(reopened)).includes('Última copia'));
  await shot(reopened, '10-copia-seguridad');

  // Simula pérdida de datos y restaura desde la copia.
  await reopened.evaluate(() => new Promise((res) => { indexedDB.databases().then(async (dbs) => { for (const d of dbs) await new Promise((r) => { const q = indexedDB.deleteDatabase(d.name); q.onsuccess = q.onerror = q.onblocked = () => r(); }); res(); }); }));
  await reopened.close();
  const fresh = await newPage();
  await fresh.goto(BASE + '#/componentes', { waitUntil: 'networkidle0' });
  await fresh.waitForSelector('input[name="name"]');
  check('tras borrar los datos del navegador vuelve la bienvenida (instalación nueva)', (await text(fresh)).includes('Nombre de tu barco'));
  const input = await fresh.waitForSelector('input[name="restore-file"]');
  await input.uploadFile(join(downloads, file));
  await fresh.waitForSelector('.tabbar', { timeout: 8000 }); // solo existe dentro de la app, no en la bienvenida
  await go(fresh, '#/');
  await fresh.waitForSelector('.stats');
  check('restaurar la copia en una instalación nueva recupera el barco con su nombre', (await text(fresh)).includes('Brisa de Prueba'));
  await go(fresh, '#/componentes');
  await fresh.waitForSelector('.list');
  t = await text(fresh);
  check('y todos sus datos', t.includes('Motor principal Yanmar (editado)') && t.includes('Batería de servicios') && !t.includes('Bomba de achique'));
  await go(fresh, '#/copia');
  const input2 = await fresh.waitForSelector('input[name="import-file"]');
  await input2.uploadFile(join(downloads, file));
  await fresh.waitForSelector('[data-testid="import-plan"]');
  t = await text(fresh);
  check('importar la misma copia otra vez: 0 nuevos y 0 conflictos (nada se sobrescribe)', /0\s*nuevos/.test(t) && /0\s*en conflicto/.test(t), t.slice(0, 200));
  await shot(fresh, '11-importar-plan');
  await fresh.locator('button[name="apply-new"]').click();
  await sleep(500);
  check('importación terminada', (await text(fresh)).includes('Importación terminada'));

  console.log('\n— Sin conexión');
  await go(fresh, '#/');
  await fresh.evaluate(() => navigator.serviceWorker.ready);
  await fresh.reload({ waitUntil: 'networkidle0' });
  const controlled = await fresh.evaluate(() => !!navigator.serviceWorker.controller);
  check('el service worker controla la página', controlled);
  await fresh.setOfflineMode(true);
  await fresh.reload({ waitUntil: 'load' });
  await fresh.waitForSelector('.stats', { timeout: 8000 });
  t = await text(fresh);
  check('sin conexión la app sigue arrancando y muestra el barco y sus datos', t.includes('Brisa de Prueba') && t.includes('Componentes'));
  await go(fresh, '#/sistemas/nuevo');
  await fill(fresh, 'name', 'Creado sin conexión');
  await clickText(fresh, 'button', 'Guardar');
  await fresh.waitForSelector('.values');
  await go(fresh, '#/sistemas');
  check('sin conexión se pueden crear datos', (await text(fresh)).includes('Creado sin conexión'));
  await fresh.setOfflineMode(false);

  console.log('\n— Manifiesto');
  const manifest = await (await fetch(BASE + 'manifest.webmanifest')).json();
  check('manifiesto instalable (nombre, standalone, iconos 192/512/maskable)', manifest.name === 'Asistente de barco' && manifest.display === 'standalone' && manifest.icons.length === 3);
} catch (e) {
  check('la prueba terminó sin excepciones', false, e.stack ?? String(e));
} finally {
  await browser.close();
  stopServer();
  rmSync(downloads, { recursive: true, force: true });
}

const failed = results.filter((r) => !r.ok);
console.log(`\n${results.length - failed.length}/${results.length} comprobaciones correctas`);
process.exit(failed.length ? 1 : 0);
