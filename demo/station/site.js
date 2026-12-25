import * as THREE from 'three';
import { block, group, part, pipe } from './shapes.js';
import { surface } from './surfaces.js';

/** Size of the square site picture in meters */
export const SITE_SIZE = 112;

/** Zero of the hall (pump P-102) on the site */
export const HALL_ON_SITE = [-19.5, 6];

/** One kind for all trees, because every kind has more than a million polygons */
export const TREE = 'island_tree_02';

/** Trees that stand around the works, always in the same places */
const TREE_COUNT = 190;

/** @param {number} radius */
function createTank(radius) {
  let ribs = Array.from({
    length: 16,
  }, (_, i) => {
    let rib = part(block(radius - 0.6, 0.07, 0.1, 0.02), surface('tank'));
    let angle = i * Math.PI / 8;
    rib.position.set(Math.cos(angle) * (radius + 0.6) / 2, 6.24, Math.sin(angle) * (radius + 0.6) / 2);
    rib.rotation.y = -angle;
    return rib;
  });
  let posts = Array.from({
    length: 40,
  }, (_, i) => {
    let angle = i * Math.PI / 20;
    return part(new THREE.CylinderGeometry(0.03, 0.03, 1, 8), surface('steel'), [
      Math.cos(angle) * (radius - 0.15),
      6.7,
      Math.sin(angle) * (radius - 0.15),
    ]);
  });
  let rail = part(new THREE.TorusGeometry(radius - 0.15, 0.035, 8, 96).rotateX(Math.PI / 2), surface('steel'), [0, 7.2, 0]);
  return group([
    part(new THREE.CylinderGeometry(radius, radius, 6, 128), surface('tank'), [0, 3, 0]),
    part(new THREE.CylinderGeometry(radius * 0.98, radius + 0.12, 0.24, 128), surface('tank'), [0, 6.12, 0]),
    part(new THREE.CylinderGeometry(radius + 1, radius + 1, 0.16, 96), surface('plinth'), [0, 0.06, 0]),
    ...ribs,
    ...posts,
    rail,
    part(new THREE.CylinderGeometry(0.75, 0.75, 0.7, 48), surface('steel-dark'), [0, 6.5, 0]),
    part(block(1.1, 0.14, 1.1), surface('hatch'), [radius * 0.62, 6.32, 1.4]),
  ]);
}

/** An open round basin with a bridge that turns slowly over the water */
function createClarifier() {
  let radius = 8;
  let bridge = group([
    part(block(radius + 0.5, 0.14, 1.1, 0.03), surface('grating'), [radius / 2, 1.5, 0]),
    ...[-0.5, 0.5].map((z) => part(block(radius + 0.5, 0.06, 0.05, 0.02), surface('guard'), [radius / 2, 2.4, z])),
    ...[-0.5, 0.5].flatMap((z) => Array.from({
      length: 8,
    }, (_, i) => part(block(0.05, 0.9, 0.05, 0.01), surface('guard'), [0.6 + i * 1.08, 1.95, z]))),
    part(block(1.1, 0.7, 1.6, 0.06), surface('paint'), [radius + 0.2, 1.8, 0]),
  ]);
  bridge.rotation.y = 0.55;
  let ring = (/** @type {number} */ outer, /** @type {number} */ inner, /** @type {number} */ height, /** @type {string} */ name) => {
    let shape = new THREE.Shape().absarc(0, 0, outer, 0, Math.PI * 2, false);
    shape.holes = [new THREE.Path().absarc(0, 0, inner, 0, Math.PI * 2, true)];
    let geometry = new THREE.ExtrudeGeometry(shape, {
      depth: height,
      bevelEnabled: false,
      curveSegments: 96,
    });
    return part(geometry.rotateX(-Math.PI / 2), surface(name));
  };
  return group([
    ring(radius + 0.4, radius, 1.4, 'plinth'),
    ring(radius - 0.75, radius - 0.95, 1.12, 'plinth'),
    ring(radius + 1.6, radius + 0.4, 0.1, 'gravel'),
    part(new THREE.CircleGeometry(radius, 96).rotateX(-Math.PI / 2), surface('water'), [0, 1.02, 0]),
    part(new THREE.CylinderGeometry(1.3, 1.3, 1.7, 64), surface('plinth'), [0, 0.85, 0]),
    bridge,
  ]);
}

function createFilters() {
  let basins = [-10.5, -3.5, 3.5, 10.5].map((x) => {
    return part(new THREE.PlaneGeometry(6.2, 9.4).rotateX(-Math.PI / 2), surface(x === 3.5 ? 'sand' : 'water'), [x, x === 3.5 ? 0.6 : 1.05, 0]);
  });
  let walls = [-14, -7, 0, 7, 14].map((x) => part(block(0.7, 1.5, 10.8, 0.05), surface('plinth'), [x, 0.75, 0]));
  let ends = [-5.05, 5.05].map((z) => part(block(28.7, 1.5, 0.7, 0.05), surface('plinth'), [0, 0.75, z]));
  let rails = [-5.3, 5.3].map((z) => part(block(28.7, 0.05, 0.05, 0.01), surface('guard'), [0, 2.4, z]));
  return group([
    ...basins,
    ...walls,
    ...ends,
    ...rails,
    part(block(28.6, 0.12, 1.1, 0.02), surface('grating'), [0, 1.56, 0]),
    part(block(30, 0.12, 12.2, 0.03), surface('gravel'), [0, 0.03, 0]),
  ]);
}

function createOffice() {
  return group([
    part(block(11, 3.4, 7, 0.05), surface('wall-outside'), [0, 1.7, 0]),
    part(block(10.4, 0.1, 6.4, 0.02), surface('roof'), [0, 3.38, 0]),
    ...[-3.4, 3.4].map((z) => part(block(11, 0.35, 0.3, 0.02), surface('plinth'), [0, 3.55, z])),
    ...[-5.4, 5.4].map((x) => part(block(0.3, 0.35, 7, 0.02), surface('plinth'), [x, 3.55, 0])),
    part(block(1.6, 0.9, 1.1, 0.04), surface('cabinet'), [-2.6, 3.9, 0.6]),
    part(block(1.6, 0.9, 1.1, 0.04), surface('cabinet'), [-0.4, 3.9, 0.6]),
    ...[2.4, 4].map((x) => part(block(1.1, 0.2, 1.8, 0.03), surface('hatch'), [x, 3.55, -1])),
  ]);
}

function createRoads() {
  // Every road is a bit lower than the one before, so that they do not flicker where they cross
  let level = 0.02;
  let road = (/** @type {number} */ width, /** @type {number} */ depth, /** @type {number} */ x, /** @type {number} */ z) => {
    level -= 0.003;
    return part(new THREE.BoxGeometry(width, 0.1, depth), surface('asphalt'), [x, level, z]);
  };
  let curb = (/** @type {number} */ width, /** @type {number} */ depth, /** @type {number} */ x, /** @type {number} */ z) => {
    return part(block(width, 0.18, depth, 0.03), surface('plinth'), [x, 0.05, z]);
  };
  let dashes = Array.from({
    length: 30,
  }, (_, i) => part(new THREE.BoxGeometry(1.6, 0.01, 0.12), surface('road-line'), [-58 + i * 4, 0.076, 22.5]));
  let bays = Array.from({
    length: 7,
  }, (_, i) => part(new THREE.BoxGeometry(0.1, 0.01, 4.6), surface('road-line'), [11 + i * 2.6, 0.076, 16.6]));
  return group([
    road(140, 6, 0, 22.5),
    road(5, 100, 0.5, -30),
    road(15, 6.6, -12.5, 17.6),
    road(18.6, 6, 18.8, 16.6),
    curb(140, 0.18, 0, 25.6),
    curb(0.18, 99.4, -2.1, -30.3),
    curb(0.18, 99.4, 3.1, -30.3),
    ...dashes,
    ...bays,
  ]);
}

/** Places and sizes of the trees, outside of the works */
export function getTrees() {
  return Array.from({
    length: TREE_COUNT,
  }, (_, i) => {
    let angle = i * 2.39996;
    let distance = 33 + (i * 0.7549 % 1) * 34;
    return {
      x: Math.cos(angle) * distance * 1.05,
      z: Math.sin(angle) * distance - 2,
      turn: i * 77 % 360,
      size: 0.95 + (i * 0.377 % 1) * 0.75,
    };
  }).filter(({ x, z }) => {
    let isOnRoad = Math.abs(z - 22.5) < 8.5 || (Math.abs(x - 0.5) < 8 && z < 24);
    let isAtWorks = Math.abs(x) < 40 && z > -36 && z < 22;
    let isAtOffice = Math.abs(x - 27) < 10.5 && Math.abs(z - 32) < 8.5;
    return !isOnRoad && !isAtWorks && !isAtOffice;
  });
}

/** Without the pump hall */
export function createSite() {
  let place = (/** @type {any} */ model, /** @type {number} */ x, /** @type {number} */ z) => {
    model.position.set(x, 0, z);
    return model;
  };
  return group([
    part(new THREE.PlaneGeometry(400, 400).rotateX(-Math.PI / 2), surface('grass'), [0, 0, 0]),
    createRoads(),
    place(createTank(6), 13, 4),
    place(createTank(6), 27.5, 4),
    place(createClarifier(), 19, -21),
    place(createFilters(), -19.5, -22),
    place(createOffice(), 27, 32),
    part(block(20, 0.08, 19, 0.03), surface('gravel'), [HALL_ON_SITE[0] + 2.5, 0.02, HALL_ON_SITE[1]]),
    // The pipes go under the road
    part(pipe([
      [-5, 0.7, -22],
      [-3.4, 0.7, -22],
      [-3.4, -1.5, -22],
    ], 0.4), surface('pipe')),
    part(pipe([
      [4.6, -1.5, -21],
      [4.6, 0.7, -21],
      [11, 0.7, -21],
    ], 0.4), surface('pipe')),
    part(pipe([
      [19, 0.7, -12.4],
      [19, 0.7, -5],
      [13, 0.7, -5],
      [13, 0.7, -1.8],
    ], 0.4), surface('pipe')),
    part(pipe([
      [7.2, 0.7, 4],
      [4.6, 0.7, 4],
      [4.6, -1.5, 4],
    ], 0.4), surface('pipe')),
    part(pipe([
      [-3.6, -1.5, 11],
      [-3.6, 0.7, 11],
      [-8.8, 0.7, 11],
    ], 0.4), surface('pipe')),
  ]);
}
