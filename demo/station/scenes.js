/**
 * The IMS config of every scene. The hotspots are in `spots.js`
 */
import * as THREE from 'three';
import { getPanorama, getPictureList, getPictureUrl } from './cdn.js';
import { HALL_ON_SITE, SITE_SIZE } from './site.js';
import * as views from './views.js';

const MAP_ZOOM = 3;

/**
 * Meters on the site to degrees on the map. The site picture fills the whole world of the map
 *
 * @param {number} x
 * @param {number} z
 * @returns {[number, number]} Latitude and longitude
 */
function toDegrees(x, z) {
  let latitude = Math.atan(Math.sinh(-z / SITE_SIZE * 2 * Math.PI));
  let round = (/** @type {number} */ angle) => Math.round(THREE.MathUtils.radToDeg(angle) * 1000) / 1000;
  return [round(latitude), round(x / SITE_SIZE * 2 * Math.PI)];
}

/**
 * @param {string} label
 * @param {[number, number]} place Meters from pump P-102
 * @param {string} [scene]
 */
function createMarker(label, [x, z], scene) {
  let [lat, lng] = toDegrees(HALL_ON_SITE[0] + x, HALL_ON_SITE[1] + z);
  return {
    lat,
    lng,
    label,
    ...(scene && {
      targetSrcData: `./scenes/${scene}.json`,
      targetHotspotsData: `./scenes/${scene}-hotspots.json`,
    }),
  };
}

/** @param {any[]} markers */
function createMap(markers) {
  return {
    imsType: 'map',
    center: toDegrees(HALL_ON_SITE[0] + 4, HALL_ON_SITE[1] + 1),
    zoom: MAP_ZOOM,
    minZoom: MAP_ZOOM - 1,
    maxZoom: MAP_ZOOM,
    tileUrl: './media/map/{z}/{x}/{y}.webp',
    markers,
  };
}

/** @param {Parameters<typeof getPanorama>[0]} picture */
function createPano(picture) {
  return {
    imsType: 'pano',
    startPosition: Math.round((50 + views.HALL_START_YAW / 3.6) * 10) / 10,
    fov: 74,
    ...getPanorama(picture),
  };
}

/** @param {string} file */
function createModel(file) {
  return {
    imsType: 'model',
    autoplay: false,
    fov: 40,
    bgColor: '#1a1b1b',
    envMapUrl: getPictureUrl('hall-reflection'),
    envMapIntensity: 1.5,
    srcList: [`./media/${file}.glb`],
  };
}

/**
 * @param {string} file
 * @param {Parameters<typeof getPictureUrl>[0]} picture
 */
function createAudio(file, picture) {
  return {
    imsType: 'audio',
    coverUrl: getPictureUrl(picture),
    srcList: [`./media/${file}.m4a`],
  };
}

const PUMP = /** @type {[number, number]} */ ([0.6, 0]);
const DOOR = /** @type {[number, number]} */ ([6.65, 5.6]);

/** @type {Record<string, any>} */
export const scenes = {
  map: createMap([
    createMarker('P-102 vibrates', PUMP, 'pump'),
    createMarker('Pump hall', DOOR, 'hall'),
  ]),
  'map-fixed': createMap([
    createMarker('All pumps run', PUMP),
    createMarker('Pump hall', DOOR, 'hall-fixed'),
  ]),
  hall: createPano('hall'),
  'hall-hot': createPano('hall-hot'),
  'hall-fixed': createPano('hall-fixed'),
  pump: {
    imsType: 'spinner',
    speed: 90,
    ...getPictureList(Array.from({
      length: views.TURN_FRAMES,
    }, (_, i) => `pump/${String(i + 1).padStart(2, '0')}`)),
  },
  heat: {
    imsType: 'diff',
    startPosition: 34,
    ...getPictureList([
      'heat/normal',
      'heat/hot',
    ]),
  },
  bearing: createModel('bearing'),
  'bearing-new': createModel('bearing-new'),
  journal: {
    imsType: 'gallery',
    loop: false,
    captions: [
      'March 12',
      'June 11',
      'September 10',
      'December 22',
    ],
    ...getPictureList(views.PHOTOS.map((_, i) => `journal/${i + 1}`)),
  },
  'sound-101': createAudio('sound-healthy', 'sound/1'),
  'sound-102': createAudio('sound-damaged', 'sound/2'),
  'sound-fixed': createAudio('sound-healthy', 'sound/2'),
  repair: {
    imsType: 'video',
    coverUrl: getPictureUrl('repair'),
    sources: [
      {
        src: './media/repair.mp4',
        type: 'video/mp4',
      },
    ],
    tracks: [
      {
        kind: 'subtitles',
        src: './media/repair.vtt',
        srclang: 'en',
        label: 'English',
        default: true,
      },
    ],
  },
};

/** @param {(path: string, blob: Blob) => Promise<void>} save */
export async function writeScenes(save) {
  for (let [name, config] of Object.entries(scenes)) {
    await save(`scenes/${name}.json`, new Blob([`${JSON.stringify(config, null, 2)}\n`]));
  }
}
