import * as THREE from 'three';
import { createFurniture } from './furniture.js';
import { block, drum, group, panel, part, pipe, turned } from './shapes.js';
import { surface } from './surfaces.js';

/** The hall in meters. Pump P-102 stands in the origin, its motor looks to the positive X */
export const HALL = {
  left: -5.6,
  right: 10.6,
  back: -7.6,
  front: 7.6,
  height: 5.4,
};

/** Distance between the pumps, wide enough to walk around one of them */
export const PUMP_STEP = 5;

/** The crane stands over the motors */
export const CRANE_X = 1.84;

/** Height of the hook while the crane is not used */
export const HOOK_REST = 3.7;

const GATE = {
  x: 6.65,
  width: 3,
  height: 3,
};

const WALL = 0.24;

/**
 * @param {number} width
 * @param {number} height
 */
function createWindow(width, height) {
  let bars = [
    part(block(width + 0.1, 0.08, 0.12, 0.01), surface('window'), [0, -height / 2, 0]),
    part(block(width + 0.1, 0.08, 0.12, 0.01), surface('window'), [0, height / 2, 0]),
    part(block(width, 0.045, 0.06, 0.008), surface('window'), [0, height / 6, 0]),
    part(block(width, 0.045, 0.06, 0.008), surface('window'), [0, -height / 6, 0]),
  ];
  for (let i = 0; i <= 4; i++) {
    let isEdge = i % 4 === 0;
    let x = -width / 2 + width * i / 4;
    bars.push(part(block(isEdge ? 0.08 : 0.045, height, isEdge ? 0.12 : 0.06, 0.008), surface('window'), [x, 0, 0]));
  }
  return group([
    ...bars,
    part(new THREE.PlaneGeometry(width, height), surface('glass')),
  ]);
}

/**
 * A wall that looks to the inside of the hall
 *
 * @param {number} length
 * @param {number[]} windows Centers along the wall
 * @param {any} [gate]
 */
function createWall(length, windows, gate) {
  let { height } = HALL;
  let size = {
    width: 2.8,
    height: 1.9,
  };
  let y = 3.72 - height / 2;
  let openings = windows.map((x) => ({
    x,
    y,
    ...size,
  }));
  let frames = windows.map((x) => {
    let frame = createWindow(size.width, size.height);
    frame.position.set(x, y, 0);
    return frame;
  });
  let sills = windows.map((x) => part(block(size.width + 0.2, 0.05, 0.36, 0.01), surface('plinth'), [x, y - size.height / 2 - 0.03, 0.06]));
  if (gate) {
    openings.push({
      x: gate.x,
      y: gate.height / 2 - height / 2,
      width: gate.width,
      height: gate.height,
    });
  }
  let ends = gate ? [gate.x - gate.width / 2 - 0.11, gate.x + gate.width / 2 + 0.11] : [];
  let skirting = [-length / 2, ...ends, length / 2];
  let boards = [];
  for (let i = 0; i < skirting.length; i += 2) {
    let [from, to] = [skirting[i], skirting[i + 1]];
    boards.push(part(block(to - from, 0.14, 0.03, 0.006), surface('skirting'), [(from + to) / 2, 0.07 - height / 2, WALL / 2 + 0.01]));
  }
  return group([
    part(panel(length, height, WALL, openings), surface('wall')),
    ...boards,
    ...frames,
    ...sills,
  ]);
}

function createGate() {
  let { width, height } = GATE;
  let leaves = [-1, 1].map((side) => {
    let leaf = width / 2 - 0.02;
    return group([
      part(block(leaf, height - 0.04, 0.06, 0.01), surface('door')),
      part(block(leaf - 0.16, 0.9, 0.03, 0.008), surface('door'), [0, -0.92, 0.035]),
      part(block(leaf - 0.16, 0.5, 0.03, 0.008), surface('door'), [0, -0.12, 0.035]),
      part(block(leaf - 0.3, 0.72, 0.075, 0.01), surface('window'), [0, 0.72, 0]),
      part(new THREE.BoxGeometry(leaf - 0.4, 0.62, 0.08), surface('daylight'), [0, 0.72, 0]),
      part(block(0.04, 0.34, 0.05, 0.015), surface('steel'), [-side * (leaf / 2 - 0.1), -0.35, 0.08]),
    ], [side * width / 4, height / 2, 0]);
  });
  return group([
    ...leaves,
    part(block(0.12, height + 0.1, 0.3, 0.01), surface('frame'), [-width / 2 - 0.05, height / 2, 0]),
    part(block(0.12, height + 0.1, 0.3, 0.01), surface('frame'), [width / 2 + 0.05, height / 2, 0]),
    part(block(width + 0.22, 0.12, 0.3, 0.01), surface('frame'), [0, height + 0.05, 0]),
    part(block(0.5, 0.2, 0.05, 0.01), surface('exit'), [0, height + 0.3, 0.12]),
  ], [GATE.x, 0, HALL.front + WALL / 2]);
}

function createWalls() {
  let { left, right, back, front, height } = HALL;
  let width = right - left;
  let depth = front - back;
  let centerX = (left + right) / 2;
  let place = (/** @type {any} */ wall, /** @type {number} */ x, /** @type {number} */ z, /** @type {number} */ angle) => {
    wall.position.set(x, height / 2, z);
    wall.rotation.y = angle;
    return wall;
  };
  let gate = createGate();
  gate.rotation.y = Math.PI;
  return group([
    place(createWall(width, [-6.1, -2.3, 1.5, 5.6]), centerX, back - WALL / 2, 0),
    place(createWall(width, [6.1, 2.4], {
      ...GATE,
      x: centerX - GATE.x,
    }), centerX, front + WALL / 2, Math.PI),
    place(createWall(depth, [-4.4, 0, 4.4]), left - WALL / 2, 0, Math.PI / 2),
    place(createWall(depth, []), right + WALL / 2, 0, -Math.PI / 2),
    gate,
  ]);
}

/** An I-beam along the Z axis */
function createBeam(/** @type {string} */ name, /** @type {number} */ length, /** @type {number} */ height) {
  let width = height * 0.6;
  return group([
    part(block(width, 0.025, length, 0.004), surface(name), [0, height / 2, 0]),
    part(new THREE.BoxGeometry(0.02, height, length), surface(name)),
    part(block(width, 0.025, length, 0.004), surface(name), [0, -height / 2, 0]),
  ]);
}

/**
 * The hoist on the beam over the motors. The repair video moves it
 *
 * @param {number} z Place of the hoist along the beam
 */
export function createCrane(z) {
  let { back, front } = HALL;
  let beam = createBeam('crane', front - back, 0.32);
  beam.position.set(CRANE_X, 4.72, 0);
  beam.name = 'crane-beam';
  let trolley = group([
    part(block(0.3, 0.3, 0.46, 0.03), surface('crane'), [0, -0.36, 0]),
    // Holds the lower edge of the beam from both sides and rolls on it
    ...[-1, 1].flatMap((side) => [
      part(block(0.02, 0.3, 0.36, 0.006), surface('crane'), [side * 0.13, -0.16, 0]),
      ...[-0.11, 0.11].map((offset) => part(drum(0.04, 0.05, 0.006), surface('steel-dark'), [side * 0.09, -0.107, offset])),
    ]),
    part(block(0.18, 0.2, 0.2, 0.03), surface('steel-dark'), [0.2, -0.36, 0]),
  ], [CRANE_X, 4.72, z]);
  trolley.name = 'crane-trolley';
  let throat = part(turned([
    [0, 0.018],
    [0.09, 0.018],
  ], 32), surface('steel-dark'), [0, 0.05, 0]);
  throat.rotation.z = Math.PI / 2;
  let bow = part(new THREE.TorusGeometry(0.075, 0.017, 16, 48, Math.PI * 1.45), surface('steel-dark'), [0, -0.04, 0]);
  bow.rotation.z = -Math.PI * 0.95;
  let links = Array.from({
    length: 150,
  }, (_, i) => {
    let link = part(new THREE.TorusGeometry(0.014, 0.004, 6, 14), surface('chain'), [0, 0.3 + i * 0.024, 0]);
    link.scale.y = 1.3;
    link.rotation.y = i % 2 * Math.PI / 2;
    return link;
  });
  let hook = group([
    throat,
    bow,
    part(block(0.12, 0.16, 0.08, 0.02), surface('crane'), [0, 0.22, 0]),
    ...links,
  ], [CRANE_X, HOOK_REST, z]);
  hook.name = 'crane-hook';
  return {
    model: group([beam, trolley, hook]),
    trolley,
    hook,
  };
}

function createHeaders() {
  let { back, front } = HALL;
  return group([
    part(pipe([
      [-4.6, 3.7, back],
      [-4.6, 3.7, front],
    ], 0.3), surface('pipe')),
    part(pipe([
      [-4.6, 1.02, back],
      [-4.6, 1.02, front],
    ], 0.34), surface('pipe')),
    ...[-6.4, -2.5, 2.5, 6.4].map((z) => group([
      part(block(0.5, 0.66, 0.22, 0.02), surface('plinth'), [0, 0.33, 0]),
      part(block(0.09, 4.9, 0.09, 0.01), surface('frame'), [-0.62, 2.45, 0]),
      part(block(1.1, 0.08, 0.1, 0.01), surface('frame'), [-0.15, 3.36, 0]),
    ], [-4.6, 0, z])),
  ]);
}

/** Yellow lines, and a grating over the drain */
function createFloor() {
  let { left, right, back, front } = HALL;
  let width = right - left;
  let depth = front - back;
  let line = (/** @type {number} */ x, /** @type {number} */ z, /** @type {number} */ w, /** @type {number} */ d) => {
    return part(new THREE.BoxGeometry(w, 0.002, d), surface('line'), [x, 0.001, z]);
  };
  let frames = [-1, 0, 1].flatMap((i) => {
    let z = i * PUMP_STEP;
    return [
      line(0.45, z - 1.35, 5.3, 0.08),
      line(0.45, z + 1.35, 5.3, 0.08),
      line(3.06, z, 0.08, 2.62),
    ];
  });
  let drain = 12.6;
  let bars = Array.from({
    length: 318,
  }, (_, i) => part(new THREE.BoxGeometry(0.3, 0.02, 0.012), surface('bolt'), [3.7, 0, 0.02 - drain / 2 + i * 0.0396]));
  return group([
    part(new THREE.BoxGeometry(width, 0.2, depth), surface('floor'), [(left + right) / 2, -0.1, 0]),
    ...frames,
    part(new THREE.BoxGeometry(0.3, 0.004, drain), surface('drain'), [3.7, 0, 0]),
    part(new THREE.BoxGeometry(0.03, 0.012, drain), surface('bolt'), [3.54, 0, 0]),
    part(new THREE.BoxGeometry(0.03, 0.012, drain), surface('bolt'), [3.86, 0, 0]),
    ...bars,
  ]);
}

function createCeiling() {
  let { left, right, back, front, height } = HALL;
  let width = right - left;
  let depth = front - back;
  let center = (left + right) / 2;
  let skylights = [-3.6, 2.2].flatMap((x) => [-3.9, 0.4, 4.7].map((y) => ({
    x,
    y,
    width: 1.3,
    height: 3.2,
  })));
  let roof = part(panel(width, depth, 0.1, skylights), surface('ceiling'), [center, height + 0.05, 0]);
  roof.rotation.x = Math.PI / 2;
  let glass = skylights.map(({ x, y, width: w, height: h }) => {
    let pane = part(new THREE.PlaneGeometry(w, h), surface('glass'), [center + x, height + 0.08, y]);
    pane.rotation.x = Math.PI / 2;
    return group([
      pane,
      ...[-1, 0, 1].map((i) => part(block(w, 0.06, 0.05, 0.008), surface('window'), [center + x, height + 0.04, y + i * h / 2.05])),
    ]);
  });
  let beams = [0.06, 0.28, 0.5, 0.72, 0.94].map((share) => {
    let beam = createBeam('beam', depth, 0.36);
    beam.position.set(left + width * share, height - 0.2, 0);
    return beam;
  });
  return group([
    roof,
    ...glass,
    ...beams,
  ]);
}

/** The building with everything that does not move */
export function createHall() {
  let ceiling = createCeiling();
  ceiling.name = 'ceiling';
  let building = group([
    createWalls(),
    createFloor(),
    createHeaders(),
    createFurniture(),
  ]);
  building.name = 'building';
  return group([
    building,
    ceiling,
  ]);
}
