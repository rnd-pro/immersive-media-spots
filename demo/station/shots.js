/**
 * Runs in a browser page: turns the station into files for Blender
 */
import * as THREE from 'three';
import { GLTFExporter } from 'three/addons/exporters/GLTFExporter.js';
import { mergeVertices } from 'three/addons/utils/BufferGeometryUtils.js';
import { createBearing } from './bearing.js';
import { PROPS } from './furniture.js';
import { PUMP_STEP, createCrane, createHall } from './hall.js';
import { createTag } from './journal.js';
import { AXIS, createPump } from './pump.js';
import { COVER_TIME, DURATION, NORMAL, PEAK, THERMAL_PARTS, createCaptions, createRepair } from './repair.js';
import { writeScenes } from './scenes.js';
import { drum, group, part, pipe } from './shapes.js';
import { HALL_ON_SITE, SITE_SIZE, TREE, createSite, getTrees } from './site.js';
import { SOUNDS, createSound, createVideoSound, encodeWav } from './sound.js';
import { surface } from './surfaces.js';
import { writeSpots } from './spots.js';
import * as views from './views.js';

const { WIDTH, HEIGHT } = views;
export const FPS = 25;
const VIDEO_WIDTH = 1080;
const TILE_SIZE = 512;

/**
 * @param {string} path Inside of the demo folder
 * @param {Blob} blob
 */
async function save(path, blob) {
  let response = await fetch(`../${path}`, {
    method: 'PUT',
    body: blob,
  });
  if (!response.ok) {
    throw new Error(`Not saved: ${path}`);
  }
}

/**
 * @param {string} path
 * @param {any} model
 */
async function saveModel(path, model) {
  let data = await new GLTFExporter().parseAsync(model, {
    binary: true,
    onlyVisible: false,
  });
  await save(path, new Blob([/** @type {ArrayBuffer} */ (data)]));
}

/** @param {any} value */
let toJson = (value) => new Blob([JSON.stringify(value)]);

/**
 * The tip of a stethoscope on the bearing housing
 *
 * @param {{ pump: number, side: number }} place
 * @param {number} index
 */
function createProbe({ pump, side }, index) {
  let rod = part(drum(0.01, 0.42, 0.004), surface('steel'), [0.21, 0, 0]);
  let handle = part(drum(0.032, 0.2, 0.02), surface('plastic-dark'), [0.5, 0, 0]);
  let collar = part(drum(0.024, 0.04, 0.008), surface('brass'), [0.4, 0, 0]);
  let cable = part(pipe([
    [0.59, 0, 0],
    [0.95, 0, 0],
    [1.05, 0.9, side * 0.2],
  ], 0.012, 0.3), surface('rubber'));
  let probe = group([rod, collar, handle, cable], [0.1, AXIS + 0.19, pump * PUMP_STEP + side * 0.16]);
  probe.rotation.set(0, side * -0.8, 0.62);
  probe.name = `probe-${index}`;
  return probe;
}

/** The hall with everything that can be shown in it */
function createStation() {
  let pumps = [1, 2, 3].map((number) => {
    let { model } = createPump(`P-10${number}`);
    model.name = `pump-10${number}`;
    model.position.z = (number - 2) * PUMP_STEP;
    return model;
  });
  let newBearing = createRepair().newBearing;
  return group([
    createHall(),
    createCrane(2.4).model,
    ...pumps,
    ...[1, 2, 3].map(createTag),
    newBearing,
    ...views.SOUND_PLACES.map(createProbe),
  ]);
}

/**
 * @param {any} camera
 * @param {Object<string, any>} [options]
 */
function getView(camera, options = {}) {
  camera.updateMatrixWorld();
  return {
    matrix: camera.matrixWorld.toArray(),
    fov: camera.fov,
    width: WIDTH,
    height: HEIGHT,
    ...options,
  };
}

/** @param {number} width */
function getHallView(width) {
  let camera = new THREE.PerspectiveCamera();
  camera.position.copy(views.HALL_POSITION);
  // The middle of the panorama looks along the X axis
  camera.rotation.y = -Math.PI / 2;
  return getView(camera, {
    kind: 'pano',
    width,
    height: width / 2,
  });
}

/** @returns {any[]} Everything that moves in the repair video, for every frame */
function getRepairFrames() {
  let { actors, setTime } = createRepair();
  let camera = views.createRepairCamera();
  return Array.from({
    length: DURATION * FPS,
  }, (_, i) => {
    setTime(i / FPS, camera);
    return {
      view: getView(camera, {
        width: VIDEO_WIDTH,
        height: VIDEO_WIDTH / WIDTH * HEIGHT,
      }),
      frame: {
        actors: Object.fromEntries(actors.map((/** @type {any} */ actor) => [
          actor.name,
          [actor.position.toArray(), actor.quaternion.toArray(), actor.visible],
        ])),
      },
      show: ['tag-3'],
      hide: ['P-102-cable'],
    };
  });
}

/** @param {any[]} frames */
function getVideoPictures(frames) {
  let options = {
    isDraft: true,
  };
  let pictures = frames.map((frame, i) => ({
    path: `repair/${String(i + 1).padStart(4, '0')}.webp`,
    ...options,
    ...frame,
  }));
  // The encoder repeats the last picture while nothing moves
  let moving = pictures.filter((_, i) => JSON.stringify(frames[i]) !== JSON.stringify(frames[i - 1]));
  let thermal = THERMAL_PARTS.map(({ name, time, peak }) => ({
    path: `repair/${name}.webp`,
    peak,
    ...options,
    ...frames[Math.min(time * FPS, frames.length - 1)],
  }));
  return [...moving, ...thermal];
}

function getShots() {
  let housing = [0.05, AXIS + 0.1, 0.25];
  let frames = getRepairFrames();
  let cover = frames[Math.round(COVER_TIME * FPS)];
  let heat = getView(views.createHeatCamera());
  return {
    heat: {
      samples: 192,
      pictures: [
        {
          path: 'heat/normal.webp',
          view: heat,
          show: ['tag-3'],
        },
        {
          path: 'heat/hot.webp',
          view: heat,
          show: ['tag-3'],
          peak: PEAK,
        },
        // For the screen in the hall
        {
          path: 'heat-fixed.webp',
          isDraft: true,
          view: heat,
          show: ['tag-3'],
          peak: NORMAL,
        },
      ],
    },
    journal: {
      samples: 192,
      pictures: views.PHOTOS.map(({ doneCount }, i) => ({
        path: `journal/${i + 1}.webp`,
        view: getView(views.createPhotoCamera(i), {
          focus: [0.05, AXIS, 0.31],
          stop: 1.6,
        }),
        show: [`tag-${doneCount}`],
      })),
    },
    listen: {
      samples: 192,
      pictures: views.SOUND_PLACES.map(({ pump, side }, i) => ({
        path: `sound/${i + 1}.webp`,
        view: getView(views.createSoundCamera(i), {
          focus: [0.1, AXIS + 0.19, pump * PUMP_STEP + side * 0.16],
          stop: 1.4,
        }),
        show: [`probe-${i}`, 'tag-3'],
      })),
    },
    cover: {
      samples: 192,
      pictures: [
        {
          path: 'repair.webp',
          ...cover,
          view: {
            ...cover.view,
            width: WIDTH,
            height: HEIGHT,
          },
        },
      ],
    },
    hall: {
      samples: 256,
      quality: 84,
      pictures: [
        {
          path: 'hall.webp',
          view: getHallView(6144),
          show: ['tag-3'],
        },
        {
          path: 'hall-hot.webp',
          view: getHallView(4096),
          show: ['tag-3'],
          peak: PEAK,
        },
        {
          path: 'hall-fixed.webp',
          view: getHallView(6144),
          show: ['tag-3', 'bench-cracked'],
          hide: ['bench-new'],
          looks: {
            'lamp-fault': 'lamp-off',
            'lamp-run': 'lamp-green',
            'screen-heat': 'screen-heat-fixed',
          },
        },
        {
          path: 'hall-reflection.webp',
          view: getHallView(1024),
          show: ['tag-3'],
        },
      ],
    },
    pump: {
      samples: 64,
      quality: 80,
      pictures: Array.from({
        length: views.TURN_FRAMES,
      }, (_, i) => ({
        path: `pump/${String(i + 1).padStart(2, '0')}.webp`,
        view: getView(views.createTurnCamera(i), {
          focus: housing,
          stop: 2.4,
        }),
        show: ['tag-3'],
      })),
    },
    repair: {
      samples: 16,
      quality: 96,
      pictures: getVideoPictures(frames),
    },
  };
}

/** @param {HTMLCanvasElement} canvas */
let toWebp = (canvas) => new Promise((resolve) => canvas.toBlob(resolve, 'image/webp', 0.82));

/** @type {Record<string, () => Promise<void>>} */
export const exports = {
  async station() {
    await saveModel('station/cache/station.glb', createStation());
    await saveModel('station/cache/site.glb', createSite());
    await save('station/cache/repair.json', toJson({
      fps: FPS,
      frameCount: DURATION * FPS,
      thermal: THERMAL_PARTS,
      width: VIDEO_WIDTH,
      height: VIDEO_WIDTH / WIDTH * HEIGHT,
    }));
    await save('station/cache/station.json', toJson({
      props: PROPS,
      /** Hidden unless a picture shows them */
      extras: ['tag-1', 'tag-2', 'tag-3', 'probe-0', 'probe-1', 'new-bearing', 'bench-cracked'],
      sky: {
        hall: 200,
        site: 140,
      },
      exposure: {
        hall: 2.9,
        site: 0.25,
      },
      site: {
        size: SITE_SIZE,
        hall: HALL_ON_SITE,
        tree: TREE,
        trees: getTrees(),
      },
      shots: getShots(),
    }));
  },

  /** Cuts the picture of the site into map tiles */
  async tiles() {
    let image = new Image();
    image.src = './cache/site.png';
    await image.decode();
    let canvas = document.createElement('canvas');
    canvas.width = canvas.height = TILE_SIZE;
    let ctx = canvas.getContext('2d');
    ctx.imageSmoothingQuality = 'high';
    for (let zoom of [2, 3]) {
      let count = 2 ** zoom;
      let size = image.width / count;
      for (let i = 0; i < count * count; i++) {
        let x = i % count;
        let y = Math.floor(i / count);
        ctx.drawImage(image, x * size, y * size, size, size, 0, 0, TILE_SIZE, TILE_SIZE);
        await save(`media/map/${zoom}/${x}/${y}.webp`, await toWebp(canvas));
      }
    }
  },

  /** The crack is on the back at first, so the visitor has to turn the bearing */
  async bearing() {
    for (let isCracked of [true, false]) {
      let bearing = createBearing({
        isCracked,
      });
      bearing.traverse((/** @type {any} */ node) => {
        if (node.geometry) {
          node.geometry = mergeVertices(node.geometry);
        }
      });
      bearing.rotation.y = views.BEARING_ANGLE;
      await saveModel(isCracked ? 'media/bearing.glb' : 'media/bearing-new.glb', group([bearing]));
    }
  },

  async sound() {
    for (let name of SOUNDS) {
      await save(`station/cache/${name}.wav`, encodeWav(createSound(name)));
    }
    await save('station/cache/repair.wav', encodeWav(createVideoSound()));
    await save('media/repair.vtt', new Blob([createCaptions()]));
  },

  async spots() {
    await writeScenes(save);
    await writeSpots(save);
  },
};
