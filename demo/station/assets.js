/**
 * Materials and things from Poly Haven. All of them are CC0: free to use without credit
 */
import { access, mkdir, rename, writeFile } from 'node:fs/promises';
import { dirname, join } from 'node:path';

const API = 'https://api.polyhaven.com/files/';
const SKY = 'kloofendal_48d_partly_cloudy_puresky';

/** Name of a texture and the size of its pictures */
const TEXTURES = {
  aerial_asphalt_01: '2k',
  bitumen: '1k',
  concrete_floor_worn_001: '2k',
  corrugated_iron_03: '1k',
  gravel_floor_02: '1k',
  leafy_grass: '2k',
  white_plaster_02: '2k',
  wood_table_worn: '1k',
};

const TEXTURE_KINDS = {
  diffuse: 'Diffuse',
  rough: 'Rough',
  height: 'Displacement',
};

/** @param {string} path */
let exists = (path) => access(path).then(() => true, () => false);

/** @param {string} url */
async function load(url) {
  let response = await fetch(url);
  if (!response.ok) {
    throw new Error(`${response.status} ${url}`);
  }
  return response;
}

/**
 * @param {string} url
 * @param {string} path
 */
async function download(url, path) {
  if (await exists(path)) {
    return;
  }
  let data = await (await load(url)).arrayBuffer();
  await mkdir(dirname(path), {
    recursive: true,
  });
  await writeFile(`${path}.part`, new Uint8Array(data));
  await rename(`${path}.part`, path);
}

/** @param {string} id */
let getFiles = async (id) => (await load(API + id)).json();

/**
 * @param {string} cache Folder
 * @param {string[]} props
 */
export async function loadAssets(cache, props) {
  let jobs = [];
  if (!await exists(join(cache, 'sky.hdr'))) {
    let files = await getFiles(SKY);
    jobs.push(download(files.hdri['2k'].hdr.url, join(cache, 'sky.hdr')));
  }
  for (let [id, size] of Object.entries(TEXTURES)) {
    let folder = join(cache, 'textures', id);
    if (await exists(join(folder, 'height.jpg'))) {
      continue;
    }
    let files = await getFiles(id);
    for (let [kind, key] of Object.entries(TEXTURE_KINDS)) {
      jobs.push(download(files[key][size].jpg.url, join(folder, `${kind}.jpg`)));
    }
  }
  for (let id of new Set(props)) {
    let folder = join(cache, 'props', id);
    if (await exists(join(folder, `${id}.gltf`))) {
      continue;
    }
    let { url, include } = (await getFiles(id)).gltf['1k'].gltf;
    await Promise.all(Object.entries(include).map(([path, file]) => download(file.url, join(folder, path))));
    // The main file comes last, so a broken download starts again
    jobs.push(download(url, join(folder, `${id}.gltf`)));
  }
  await Promise.all(jobs);
}
