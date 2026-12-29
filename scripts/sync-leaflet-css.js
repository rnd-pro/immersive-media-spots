import { readFile, writeFile } from 'node:fs/promises';

/** Browsers cannot import CSS from npm packages without a build, so the map keeps it in a module. */
export async function buildLeafletCss() {
  let [css, license] = await Promise.all([
    'dist/leaflet.css',
    'LICENSE',
  ].map((path) => readFile(new URL(`../node_modules/leaflet/${path}`, import.meta.url), 'utf8')));
  return `/*!
Leaflet styles, copied by scripts/sync-leaflet-css.js

${license.trim()}
*/

export const LEAFLET_CSS = ${JSON.stringify(css)};
`;
}

if (import.meta.main) {
  await writeFile(new URL('../wgt/map/leafletCss.js', import.meta.url), await buildLeafletCss());
}
