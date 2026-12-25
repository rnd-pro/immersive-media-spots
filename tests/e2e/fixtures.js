/**
 * Self-contained pages for the browser tests: installed packages, generated media, no CDN.
 */

const IMPORT_MAP = {
  imports: {
    '@symbiotejs/symbiote': '/node_modules/@symbiotejs/symbiote/core/index.js',
    '@symbiotejs/symbiote/utils': '/node_modules/@symbiotejs/symbiote/utils/index.js',
    'three': '/node_modules/three/build/three.module.js',
    'three/addons/': '/node_modules/three/examples/jsm/',
    'hls.js/dist/hls.mjs': '/node_modules/hls.js/dist/hls.mjs',
    'leaflet': '/node_modules/leaflet/dist/leaflet.js',
  },
};

/** Absolute, as in real configs: the widgets must recognize an already loaded URL. */
export const FIXTURE_ORIGIN = 'http://localhost:3999';

const COLORS = [
  '#f00',
  '#0f0',
  '#00f',
  '#ff0',
];

/**
 * @param {string} uid
 * @param {number} width
 * @param {number} height
 */
function svgImage(uid, width, height) {
  let color = COLORS[Number(uid) % COLORS.length];
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}">
    <rect width="100%" height="100%" fill="${color}"/>
  </svg>`;
}

/**
 * Image URLs: `/fixture/img/{index}/{width}` or `/fixture/img/{index}/{width}x{height}`.
 *
 * @param {import('@playwright/test').Page} page
 * @param {Object} options
 * @param {string} options.body
 * @param {string[]} options.widgets
 * @param {Record<string, any>} [options.data] - JSON responses by file name
 * @param {(url: URL) => number} [options.imageDelay] - response delay in ms
 */
export async function openFixture(page, { body, widgets, data = {}, imageDelay }) {
  await page.route('**/fixture/**', async (route) => {
    let url = new URL(route.request().url());
    let path = url.pathname.replace('/fixture/', '');
    if (path === 'index.html') {
      let scripts = widgets.map((name) => {
        return `<script type="module" src="/wgt/${name}/index.js"></script>`;
      }).join('\n');
      return route.fulfill({
        contentType: 'text/html',
        body: `<!DOCTYPE html>
          <script type="importmap">${JSON.stringify(IMPORT_MAP)}</script>
          <style>body > * { width: 400px; height: 300px; }</style>
          ${scripts}
          ${body}`,
      });
    }
    if (path.startsWith('img/')) {
      let [, uid, size] = path.split('/');
      let [width, height = width * 0.75] = size.split('x').map(Number);
      let delay = imageDelay?.(url) || 0;
      if (delay) {
        await new Promise((resolve) => {
          setTimeout(resolve, delay);
        });
      }
      return route.fulfill({
        contentType: 'image/svg+xml',
        body: svgImage(uid, width, height),
      }).catch(() => {});
    }
    if (path in data) {
      return route.fulfill({
        json: data[path],
      });
    }
    return route.fulfill({
      status: 404,
      contentType: 'text/html',
      body: 'Not found',
    });
  });
  await page.goto('/fixture/index.html');
}

/**
 * @param {number} count
 * @param {string | number} [size]
 */
export function imageList(count, size = 400) {
  return Array.from({ length: count }, (_, idx) => `${FIXTURE_ORIGIN}/fixture/img/${idx}/${size}`);
}

/**
 * A glTF model made of triangles
 *
 * @param {number[][]} [points] - three points for each triangle
 */
export function createModel(points = [[0, 0, 0], [1, 0, 0], [0, 1, 0]]) {
  let positions = Buffer.from(new Float32Array(points.flat()).buffer);
  let getLimits = (/** @type {(...values: number[]) => number} */ getLimit) => {
    return [0, 1, 2].map((axis) => Math.fround(getLimit(...points.map((point) => point[axis]))));
  };
  return {
    asset: { version: '2.0' },
    scenes: [{ nodes: [0] }],
    nodes: [{ mesh: 0 }],
    meshes: [{ primitives: [{ attributes: { POSITION: 0 } }] }],
    accessors: [{
      bufferView: 0,
      componentType: 5126,
      count: points.length,
      type: 'VEC3',
      min: getLimits(Math.min),
      max: getLimits(Math.max),
    }],
    bufferViews: [{ buffer: 0, byteLength: positions.length }],
    buffers: [{
      byteLength: positions.length,
      uri: `data:application/octet-stream;base64,${positions.toString('base64')}`,
    }],
  };
}
