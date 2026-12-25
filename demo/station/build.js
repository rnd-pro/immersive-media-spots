/**
 * Makes all pictures, sounds, models, the video and the scene configs of the demo
 *
 * node demo/station/build.js              everything
 * node demo/station/build.js hall pump    only these parts
 *
 * The pictures need Blender 4.4. Set BLENDER to its path if it is in an unusual place.
 */
import { spawn } from 'node:child_process';
import { once } from 'node:events';
import { createServer } from 'node:http';
import { mkdir, readFile, rm, writeFile } from 'node:fs/promises';
import { dirname, extname, join, normalize, sep } from 'node:path';
import { fileURLToPath } from 'node:url';
import { chromium } from '@playwright/test';
import { loadAssets } from './assets.js';

const ROOT = fileURLToPath(new URL('../../', import.meta.url));
const CACHE = join(ROOT, 'demo/station/cache');
const RESULTS = [join(ROOT, 'demo/media') + sep, join(ROOT, 'demo/scenes') + sep, CACHE + sep];
const PAGE = 'demo/station/index.html';
const BLENDER = process.env.BLENDER || '/Applications/Blender.app/Contents/MacOS/Blender';

/** Parts that the browser makes. The rest comes from Blender, in this order */
const EXPORTS = ['bearing', 'sound', 'spots'];
const RENDERS = ['heat', 'cover', 'journal', 'listen', 'hall', 'pump', 'map', 'repair'];

const MIME_TYPES = {
  '.css': 'text/css',
  '.html': 'text/html',
  '.js': 'text/javascript',
  '.woff2': 'font/woff2',
};

/** @param {import('node:http').IncomingMessage} request */
async function readBody(request) {
  let chunks = [];
  for await (let chunk of request) {
    chunks.push(chunk);
  }
  return Buffer.concat(chunks);
}

/** The page cannot write files itself, so it sends the results back */
async function openServer() {
  let server = createServer(async (request, response) => {
    let path = join(ROOT, normalize(decodeURIComponent(new URL(request.url, 'http://localhost').pathname)));
    try {
      if (request.method === 'PUT') {
        if (!RESULTS.some((folder) => path.startsWith(folder))) {
          throw new Error('Outside of the folders for results');
        }
        let body = await readBody(request);
        await mkdir(dirname(path), {
          recursive: true,
        });
        await writeFile(path, body);
        response.end();
        return;
      }
      let file = await readFile(path);
      response.setHeader('content-type', MIME_TYPES[extname(path)] || 'application/octet-stream');
      response.end(file);
    } catch {
      response.statusCode = 404;
      response.end();
    }
  });
  server.listen(0, '127.0.0.1');
  await once(server, 'listening');
  return server;
}

/** @param {string[]} names */
async function runInBrowser(names) {
  let server = await openServer();
  let { port } = /** @type {import('node:net').AddressInfo} */ (server.address());
  let browser = await chromium.launch();
  try {
    let page = await browser.newPage();
    page.on('pageerror', (error) => console.error(error));
    await page.goto(`http://127.0.0.1:${port}/${PAGE}`);
    await page.evaluate(async (keys) => {
      await Promise.all([400, 500, 600].map((weight) => document.fonts.load(`${weight} 20px "Instrument Sans"`)));
      let { exports } = await import('./shots.js');
      for (let key of keys) {
        await exports[key]();
      }
    }, names);
  } finally {
    await browser.close();
    server.close();
  }
}

/**
 * Low priority, because a render takes long and the computer has other work too
 *
 * @param {string} script
 * @param {string[]} names
 */
async function runBlender(script, names) {
  let blender = spawn('nice', [
    '-n',
    '10',
    BLENDER,
    '-b',
    '--factory-startup',
    '--python-exit-code',
    '1',
    '--python',
    join(ROOT, 'demo/station', script),
    '--',
    ...names,
  ]);
  let log = '';
  blender.stdout.on('data', (data) => {
    log = (log + data).slice(-6000);
    String(data).split('\n').filter((line) => line.startsWith('SAVED')).forEach((line) => console.log(line));
  });
  blender.stderr.on('data', (data) => {
    log = (log + data).slice(-6000);
  });
  let [code, signal] = await once(blender, 'close');
  if (code !== 0) {
    throw new Error(`Blender stopped with ${signal || `code ${code}`}\n${log}`);
  }
}

let names = process.argv.slice(2);
if (!names.length) {
  names = [...EXPORTS, ...RENDERS];
}
let unknown = names.filter((name) => ![...EXPORTS, ...RENDERS].includes(name));
if (unknown.length) {
  throw new Error(`Unknown parts: ${unknown.join(', ')}. Known: ${[...EXPORTS, ...RENDERS].join(', ')}`);
}

let renders = RENDERS.filter((name) => names.includes(name));
let needsSound = names.includes('sound') || names.includes('repair');
await runInBrowser([
  ...EXPORTS.filter((name) => names.includes(name) || (name === 'sound' && needsSound)),
  ...(renders.length ? ['station'] : []),
]);
if (needsSound) {
  await runBlender('encode.py', ['sound']);
}
if (renders.length) {
  let { props, shots, site } = JSON.parse(await readFile(join(CACHE, 'station.json'), 'utf8'));
  await loadAssets(CACHE, [
    ...props.map((prop) => prop.id),
    ...(renders.includes('map') ? [site.tree] : []),
  ]);
  if (renders.includes('repair')) {
    // The encoder repeats a frame when the next one is missing, so old frames must not stay
    await rm(join(CACHE, 'repair'), {
      recursive: true,
      force: true,
    });
  }
  // Every panorama starts Blender again, because the memory for the one before it stays in use
  let runs = renders.flatMap((name) => (name === 'hall' ? shots.hall.pictures.map((_, i) => `hall:${i}`) : name));
  for (let name of runs) {
    await runBlender('render.py', [name]);
  }
  if (renders.includes('map')) {
    await runInBrowser(['tiles']);
  }
  if (renders.includes('repair')) {
    await runBlender('encode.py', ['repair']);
  }
}
