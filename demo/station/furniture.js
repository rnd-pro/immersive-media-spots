import * as THREE from 'three';
import { createBearing } from './bearing.js';
import { block, drum, group, part } from './shapes.js';
import { createCanvas, printed, surface } from './surfaces.js';

/** Places in the hall that open other scenes */
export const BENCH = [4.2, 0, -7.1];
export const WALL_SCREEN = [4.2, 1.98, -7.56];
export const NEW_BEARING = [3.95, 1.15, -6.98];
export const CABINET = [9.95, 0, 0.5];
export const CABINET_SCREEN = [9.62, 1.66, 0.5];
export const DESK = [9.7, 0, -5.3];
export const LOGBOOK = [9.55, 0.805, -5.2];

/**
 * Things from the Poly Haven library
 *
 * @typedef {Object} Prop
 * @property {string} id
 * @property {number[]} position
 * @property {number[]} [rotation] Degrees around X, Y and Z
 * @property {number} [scale]
 */

/** @type {Prop[]} */
export const PROPS = [
  {
    id: 'metal_tool_chest',
    position: [3.3, 0.93, -7.2],
  },
  {
    id: 'bench_vice_01',
    position: [5.15, 0.932, -6.81],
  },
  {
    id: 'small_oil_can_01',
    position: [4.6, 0.93, -7.2],
  },
  {
    id: 'cross_pein_hammer',
    position: [4.62, 0.962, -6.87],
    rotation: [90, 0, 25],
  },
  {
    id: 'combination_wrench',
    position: [4.36, 0.937, -6.86],
    rotation: [0, 35, 0],
  },
  {
    id: 'garden_gloves_01',
    position: [4.82, 0.93, -7.02],
    rotation: [0, -30, 0],
  },
  {
    id: 'metal_stool_02',
    position: [5.0, 0, -6.2],
  },
  {
    id: 'tool_cart',
    position: [2.2, 0.004, -6.95],
  },
  {
    id: 'metal_office_desk',
    position: DESK,
    rotation: [0, -90, 0],
  },
  {
    id: 'desk_lamp_arm_01',
    position: [9.95, 0.794, -4.284],
  },
  {
    id: 'modified_thermos',
    position: [9.9, 0.79, -5.75],
  },
  {
    id: 'clipboard',
    position: [9.5, 0.79, -5.85],
    rotation: [0, 100, 0],
  },
  {
    id: 'worn_metal_rack',
    position: [9.9, 0, 7.24],
    rotation: [0, 180, 0],
  },
  {
    id: 'cardboard_box_01',
    position: [9.0, 0.008, 7.2],
  },
  {
    id: 'plastic_crate_02',
    position: [9.03, 0.342, 7.2],
  },
  {
    id: 'plastic_crate_02',
    position: [9.75, 0.923, 7.24],
  },
  {
    id: 'cardboard_box_01',
    position: [9.95, 0.437, 7.22],
    scale: 0.8,
  },
  {
    id: 'barrel_03',
    position: [3.1, 0, 7.05],
  },
  {
    id: 'barrel_03',
    position: [2.4, 0, 7.1],
    rotation: [0, 70, 0],
  },
  {
    id: 'ladder_sectioned_01',
    position: [7.4, 0.002, -7.28],
    rotation: [-5, 0, 0],
  },
  {
    id: 'power_box_01',
    position: [6.6, 1.5, -7.55],
  },
  ...[-3.2, 1.2, 5.6].flatMap((x) => [-2.5, 2.5].map((z) => ({
    id: 'hanging_industrial_lamp',
    position: [x, 5.38, z],
  }))),
];

function createBench() {
  let [x, , z] = BENCH;
  let legs = [-1.12, 1.12].flatMap((side) => [-0.3, 0.3].map((depth) => {
    return part(block(0.06, 0.86, 0.06, 0.006), surface('frame'), [side, 0.43, depth]);
  }));
  // Leans on two wooden blocks and looks to the visitor. After the repair the cracked one is here
  let bearings = [false, true].map((isCracked) => {
    let bearing = createBearing({
      isCracked,
    });
    bearing.name = isCracked ? 'bench-cracked' : 'bench-new';
    bearing.scale.setScalar(0.2);
    bearing.position.set(NEW_BEARING[0] - x, NEW_BEARING[1], NEW_BEARING[2] - z);
    bearing.rotation.set(0, -Math.PI / 2 + 0.55, 0);
    return bearing;
  });
  let blocks = [-0.184, 0.184].map((offset) => {
    let chock = part(block(0.1, 0.07, 0.2, 0.006), surface('wood'), [
      NEW_BEARING[0] - x + offset * Math.cos(0.55),
      0.965,
      NEW_BEARING[2] - z - offset * Math.sin(0.55),
    ]);
    chock.rotation.y = 0.55;
    return chock;
  });
  return group([
    part(block(2.5, 0.07, 0.8, 0.008), surface('wood'), [0, 0.895, 0]),
    part(block(2.3, 0.03, 0.66, 0.005), surface('wood'), [0, 0.25, 0]),
    part(block(2.3, 0.07, 0.04, 0.005), surface('frame'), [0, 0.8, 0.3]),
    part(block(2.3, 0.07, 0.04, 0.005), surface('frame'), [0, 0.8, -0.3]),
    ...legs,
    ...blocks,
    ...bearings,
  ], [x, 0, z]);
}

/** Shows the cover of the repair video */
function createWallScreen() {
  return group([
    part(block(1.32, 1.12, 0.06, 0.012), surface('plastic-dark')),
    part(new THREE.PlaneGeometry(1.26, 1.05), surface('screen-repair'), [0, 0, 0.032]),
  ], /** @type {[number, number, number]} */ (WALL_SCREEN));
}

/** @param {string} text */
function createLabel(text) {
  let { canvas, ctx } = createCanvas(320, 100, '#1d1f1e');
  ctx.fillStyle = '#f0efea';
  ctx.font = '600 72px "Instrument Sans"';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(text, 160, 54);
  let label = part(new THREE.PlaneGeometry(0.2, 0.0625), printed('label', canvas));
  label.rotation.y = -Math.PI / 2;
  return label;
}

/** Three doors, one for each pump. The middle one has the screen of the thermal camera */
function createCabinet() {
  let doors = [-1.12, 0, 1.12].map((z, i) => {
    let isFaulty = i === 1;
    let label = createLabel(`P-10${i + 1}`);
    label.position.set(-0.336, isFaulty ? 1.2 : 1.76, 0);
    let lampHeight = isFaulty ? 1.2 : 1.58;
    let lamps = [
      isFaulty ? 'lamp-run' : 'lamp-green',
      isFaulty ? 'lamp-fault' : 'lamp-off',
    ].flatMap((name, j) => {
      let offset = (j ? 1 : -1) * (isFaulty ? 0.24 : 0.09);
      return [
        part(drum(0.036, 0.03, 0.006), surface('steel'), [-0.335, lampHeight, offset]),
        part(drum(0.027, 0.05, 0.012), surface(name), [-0.345, lampHeight, offset]),
      ];
    });
    let slots = Array.from({
      length: 8,
    }, (_, j) => part(new THREE.BoxGeometry(0.006, 0.012, 0.44), surface('plastic-dark'), [-0.332, 0.34 + j * 0.036, 0]));
    let front = isFaulty
      ? [
        part(block(0.04, 0.64, 0.76, 0.012), surface('plastic-dark'), [-0.33, 1.66, 0]),
        part(new THREE.PlaneGeometry(0.7, 0.583).rotateY(-Math.PI / 2), surface('screen-heat'), [-0.352, 1.66, 0]),
      ]
      : [
        part(block(0.02, 0.2, 0.34, 0.01), surface('plastic-dark'), [-0.33, 1.36, 0]),
        part(new THREE.PlaneGeometry(0.3, 0.16).rotateY(-Math.PI / 2), surface('screen-off'), [-0.3415, 1.36, 0]),
      ];
    return group([
      part(block(0.6, 2.1, 1.1, 0.008), surface('cabinet'), [0, 1.15, 0]),
      part(block(0.03, 2.0, 1.04, 0.01), surface('cabinet'), [-0.313, 1.15, 0]),
      part(block(0.04, 0.2, 0.035, 0.008), surface('steel-dark'), [-0.345, 0.98, 0.44]),
      label,
      ...lamps,
      ...slots,
      ...front,
    ], [0, 0, z]);
  });
  // Cables go up to the ceiling
  let tray = [-0.16, 0.16].map((z) => part(block(0.09, 3.2, 0.02, 0.004), surface('bolt'), [0.5, 3.8, z]));
  let rungs = Array.from({
    length: 11,
  }, (_, i) => part(block(0.03, 0.02, 0.32, 0.004), surface('bolt'), [0.53, 2.35 + i * 0.29, 0]));
  let cables = [-0.11, -0.06, -0.01, 0.045, 0.1].map((z, i) => {
    return part(new THREE.CylinderGeometry(0.02 - i % 2 * 0.006, 0.02 - i % 2 * 0.006, 3.2, 16), surface('rubber'), [0.49, 3.8, z]);
  });
  return group([
    part(block(0.66, 0.1, 3.4, 0.01), surface('plinth'), [0, 0.05, 0]),
    ...tray,
    ...rungs,
    ...cables,
    ...doors,
  ], /** @type {[number, number, number]} */ (CABINET));
}

/** @param {boolean} isLeft */
function drawPage(isLeft) {
  let { canvas, ctx } = createCanvas(600, 840, '#f3efe2');
  ctx.strokeStyle = '#a9b7c4';
  ctx.lineWidth = 2;
  for (let y = 120; y < 800; y += 44) {
    ctx.beginPath();
    ctx.moveTo(40, y);
    ctx.lineTo(560, y);
    ctx.stroke();
  }
  ctx.fillStyle = '#1b3f8f';
  ctx.font = '500 34px "Instrument Sans"';
  let rows = isLeft
    ? ['March 12', 'P-101 greased', 'P-102 greased', 'P-103 greased', '', 'June 11', 'P-101 greased', 'P-102 greased', 'P-103 greased']
    : ['September 10', 'P-101 greased', 'P-102 greased', 'P-103 greased', '', 'December 9', 'P-101 greased', 'P-103 greased'];
  rows.forEach((row, i) => ctx.fillText(row, 60, 152 + i * 44));
  return printed('page', canvas);
}

function createLogbook() {
  let pages = [true, false].map((isLeft) => {
    let side = isLeft ? -1 : 1;
    let page = group([
      part(block(0.21, 0.014, 0.3, 0.004), surface('card'), [side * 0.108, 0, 0]),
      part(new THREE.PlaneGeometry(0.205, 0.29).rotateX(-Math.PI / 2), drawPage(isLeft), [side * 0.108, 0.0075, 0]),
    ]);
    page.rotation.z = side * 0.05;
    return page;
  });
  let book = group([
    part(block(0.45, 0.004, 0.32, 0.002), surface('cover'), [0, -0.0125, 0]),
    ...pages,
  ], /** @type {[number, number, number]} */ (LOGBOOK));
  book.rotation.y = 0.75;
  return book;
}

export function createFurniture() {
  return group([
    createBench(),
    createWallScreen(),
    createCabinet(),
    createLogbook(),
  ]);
}
