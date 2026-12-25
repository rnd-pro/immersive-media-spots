import * as THREE from 'three';
import { createBearing } from './bearing.js';
import { block, bolts, drum, flange, group, part, pipe, turned } from './shapes.js';
import { createCanvas, printed, surface } from './surfaces.js';

/** Height of the shaft above the floor */
export const AXIS = 1.02;

const BEARING_SCALE = 0.2;

/** The ring on the motor for the crane */
export const EYE = {
  x: 0.8,
  y: 0.56,
  radius: 0.065,
  thickness: 0.014,
};

let paint = () => surface('paint');
let steel = () => surface('steel');

/** @param {string} text */
function drawNumber(text) {
  let { canvas, ctx } = createCanvas(512, 160, '#e9e7df');
  ctx.fillStyle = '#1d1f1e';
  ctx.font = '600 128px "Instrument Sans"';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(text, canvas.width / 2, canvas.height / 2 + 6);
  return printed('number', canvas);
}

/** The metal plate on the motor */
function drawMotorPlate() {
  let { canvas, ctx } = createCanvas(600, 400, '#b9bab6');
  ctx.fillStyle = '#1d1f1e';
  ctx.strokeStyle = '#1d1f1e';
  ctx.lineWidth = 4;
  ctx.strokeRect(20, 20, 560, 360);
  ctx.font = '600 56px "Instrument Sans"';
  ctx.fillText('3~ Motor', 48, 96);
  ctx.font = '500 42px "Instrument Sans"';
  [['75 kW', '1480 rpm'], ['400 V', '132 A'], ['50 Hz', 'IP 55']].forEach((row, i) => {
    let y = 178 + i * 76;
    ctx.beginPath();
    ctx.moveTo(20, y - 54);
    ctx.lineTo(580, y - 54);
    ctx.stroke();
    ctx.fillText(row[0], 48, y);
    ctx.fillText(row[1], 320, y);
  });
  return printed('plate', canvas);
}

function drawGauge() {
  let { canvas, ctx } = createCanvas(512, 512, '#f4f3ee');
  ctx.strokeStyle = '#1d1f1e';
  ctx.fillStyle = '#1d1f1e';
  ctx.translate(256, 256);
  for (let i = 0; i <= 20; i++) {
    let angle = (-225 + i * 13.5) * Math.PI / 180;
    let isLong = i % 5 === 0;
    ctx.lineWidth = isLong ? 9 : 4;
    ctx.beginPath();
    ctx.moveTo(Math.cos(angle) * 205, Math.sin(angle) * 205);
    ctx.lineTo(Math.cos(angle) * (isLong ? 160 : 180), Math.sin(angle) * (isLong ? 160 : 180));
    ctx.stroke();
    if (isLong) {
      ctx.font = '600 44px "Instrument Sans"';
      ctx.textAlign = 'center';
      ctx.fillText(String(i / 2), Math.cos(angle) * 120, Math.sin(angle) * 120 + 16);
    }
  }
  ctx.font = '500 40px "Instrument Sans"';
  ctx.fillText('bar', 0, 110);
  ctx.rotate((-225 + 6.2 * 27) * Math.PI / 180);
  ctx.lineWidth = 11;
  ctx.beginPath();
  ctx.moveTo(-45, 0);
  ctx.lineTo(180, 0);
  ctx.stroke();
  ctx.beginPath();
  ctx.arc(0, 0, 18, 0, Math.PI * 2);
  ctx.fill();
  return printed('gauge', canvas);
}

function createCasing() {
  let volute = turned([
    [-0.34, 0],
    [-0.34, 0.3],
    [-0.24, 0.42],
    [-0.21, 0.54],
    [-0.14, 0.61],
    [0, 0.635],
    [0.14, 0.61],
    [0.21, 0.54],
    [0.24, 0.44],
    [0.3, 0.4],
    [0.36, 0.31],
    [0.36, 0],
  ], 256);
  let outlet = turned([
    [0.1, 0],
    [0.1, 0.15],
    [0.46, 0.155],
    [0.62, 0.168],
    [0.78, 0.192],
    [0.86, 0.2],
  ], 128);
  outlet.rotateZ(Math.PI / 2);
  let outletFlange = flange(0.33, [-0.85, AXIS + 0.95, 0.3]);
  outletFlange.rotation.z = Math.PI / 2;
  // The joint of the two halves of the casing
  let joint = group([
    part(drum(0.5, 0.05, 0.012), paint(), [0.25, 0, 0]),
    ...bolts(12, 0.46, 0.06, 0.022).map((bolt) => {
      bolt.position.x = 0.29;
      return bolt;
    }),
  ], [-0.85, AXIS, 0]);
  let plug = part(drum(0.035, 0.09, 0.008), surface('bolt'), [-0.85, 0.42, 0.24]);
  plug.rotation.y = Math.PI / 2;
  return group([
    part(volute, paint(), [-0.85, AXIS, 0]),
    part(outlet, paint(), [-0.85, AXIS + 0.05, 0.3]),
    part(drum(0.26, 0.34), paint(), [-1.27, AXIS, 0]),
    flange(0.38, [-1.45, AXIS, 0]),
    outletFlange,
    joint,
    plug,
    part(block(0.34, 0.24, 0.8), paint(), [-0.85, 0.38, 0]),
    part(block(0.46, 0.05, 0.94, 0.012), paint(), [-0.85, 0.325, 0]),
  ]);
}

function createHousing() {
  let shell = turned([
    [-0.5, 0],
    [-0.5, 0.29],
    [-0.48, 0.31],
    [-0.34, 0.31],
    [-0.32, 0.29],
    [-0.3, 0.25],
    [0.3, 0.25],
    [0.32, 0.29],
    [0.33, 0.31],
    [0.39, 0.31],
    [0.39, 0.205],
    [0.1, 0.205],
    [0.1, 0],
  ]);
  let ribs = [-0.09, 0.19].flatMap((x) => [-1, 1].map((side) => {
    let rib = part(block(0.035, 0.42, 0.12, 0.008), paint(), [x, 0.6, side * 0.19]);
    rib.rotation.x = side * 0.28;
    return rib;
  }));
  // The dry nipple is the reason of the fault
  let nipple = group([
    part(new THREE.CylinderGeometry(0.06, 0.066, 0.05, 32), paint(), [0, 0, 0]),
    part(new THREE.CylinderGeometry(0.026, 0.026, 0.04, 6), surface('brass'), [0, 0.04, 0]),
    part(new THREE.CylinderGeometry(0.011, 0.017, 0.05, 24), surface('brass'), [0, 0.08, 0]),
    part(new THREE.SphereGeometry(0.014, 24, 16), surface('brass'), [0, 0.108, 0]),
  ], [0.02, AXIS + 0.262, 0]);
  return group([
    part(shell, paint(), [0, AXIS, 0]),
    part(block(0.36, 0.5, 0.3), paint(), [0.05, 0.54, 0]),
    part(block(0.5, 0.05, 0.52, 0.012), paint(), [0.05, 0.325, 0]),
    ...ribs,
    nipple,
  ]);
}

function createCover() {
  return group([
    part(turned([
      [0, 0.08],
      [0, 0.31],
      [0.05, 0.31],
      [0.07, 0.29],
      [0.07, 0.17],
      [0.11, 0.15],
      [0.11, 0.08],
      [0, 0.08],
    ]), paint()),
    // The gasket between the cover and the housing
    part(turned([
      [-0.009, 0.21],
      [-0.009, 0.3],
      [0, 0.3],
      [0, 0.21],
      [-0.009, 0.21],
    ]), surface('rubber')),
    ...bolts(6, 0.25, 0.05, 0.022).map((bolt) => {
      bolt.position.x = 0.085;
      return bolt;
    }),
  ], [0.4, AXIS, 0]);
}

/** Yellow mesh over the coupling. It is open at the bottom, so it can be lifted from the shaft */
function createGuard() {
  let opening = Math.PI / 2;
  let bars = Array.from({
    length: 9,
  }, (_, i) => {
    return part(turned([
      [-0.012, 0.272],
      [-0.012, 0.29],
      [0.012, 0.29],
      [0.012, 0.272],
      [-0.012, 0.272],
    ], 96, [Math.PI / 2 + opening / 2, Math.PI * 2 - opening]), surface('guard'), [-0.148 + i * 0.037, AXIS, 0]);
  });
  let count = 22;
  let rails = Array.from({
    length: count,
  }, (_, i) => {
    let angle = -Math.PI / 2 + opening / 2 + i / (count - 1) * (Math.PI * 2 - opening);
    return part(
      new THREE.BoxGeometry(0.32, 0.012, 0.012),
      surface('guard'),
      [0, AXIS + Math.sin(angle) * 0.281, Math.cos(angle) * 0.281]
    );
  });
  return group([
    ...bars,
    ...rails,
    ...[-1, 1].flatMap((side) => [
      part(block(0.32, 0.52, 0.03, 0.01), surface('guard'), [0, 0.58, side * 0.215]),
      part(block(0.32, 0.03, 0.13, 0.008), surface('guard'), [0, 0.326, side * 0.265]),
    ]),
  ], [0.8, 0, 0]);
}

function createShaft() {
  return group([
    part(drum(0.071, 0.95, 0.01), steel(), [0.05, 0, 0]),
  ], [0.28, AXIS, 0]);
}

function createMotor() {
  let fins = Array.from({
    length: 40,
  }, (_, i) => {
    let angle = i / 40 * Math.PI * 2;
    let fin = part(block(0.98, 0.09, 0.012, 0.004), paint());
    fin.position.set(0.56, Math.sin(angle) * 0.42, Math.cos(angle) * 0.42);
    fin.rotation.x = Math.PI / 2 - angle;
    return fin;
  });
  let grille = Array.from({
    length: 9,
  }, (_, i) => {
    let ring = part(new THREE.TorusGeometry(0.05 + i * 0.036, 0.005, 8, 64), surface('steel-dark'), [1.425, 0, 0]);
    ring.rotation.y = Math.PI / 2;
    return ring;
  });
  let spokes = [0, 1, 2, 3].map((i) => {
    let spoke = part(new THREE.BoxGeometry(0.01, 0.7, 0.014), surface('steel-dark'), [1.418, 0, 0]);
    spoke.rotation.x = i * Math.PI / 4;
    return spoke;
  });
  let blades = Array.from({
    length: 7,
  }, (_, i) => {
    let blade = part(new THREE.BoxGeometry(0.05, 0.27, 0.09), surface('steel-dark'));
    let angle = i / 7 * Math.PI * 2;
    blade.position.set(1.36, Math.sin(angle) * 0.19, Math.cos(angle) * 0.19);
    blade.rotation.set(Math.PI / 2 - angle, 0.7, 0, 'XYZ');
    return blade;
  });
  // Across the hook of the crane
  let eye = part(new THREE.TorusGeometry(EYE.radius, EYE.thickness, 12, 40), surface('bolt'), [EYE.x, EYE.y, 0]);
  eye.rotation.y = Math.PI / 2;
  let plate = part(new THREE.PlaneGeometry(0.27, 0.18), drawMotorPlate(), [0.75, 0.12, 0.482]);
  let plateBack = part(block(0.3, 0.21, 0.03, 0.005), surface('steel'), [0.75, 0.12, 0.465]);
  let gland = part(drum(0.03, 0.09, 0.006), surface('brass'), [0.4, 0.48, -0.24]);
  gland.rotation.y = Math.PI / 2;
  return group([
    part(drum(0.072, 0.24, 0.01), steel(), [-0.07, 0, 0]),
    part(drum(0.16, 0.12, 0.012), surface('steel-dark'), [-0.17, 0, 0]),
    part(drum(0.39, 1.12), paint(), [0.56, 0, 0]),
    ...fins,
    part(drum(0.48, 0.06, 0.012), paint(), [-0.02, 0, 0]),
    ...bolts(8, 0.44, 0.09, 0.02).map((bolt) => {
      bolt.position.x = -0.03;
      return bolt;
    }),
    part(turned([
      [1.06, 0.4],
      [1.06, 0.45],
      [1.08, 0.47],
      [1.32, 0.47],
      [1.4, 0.43],
      [1.42, 0.37],
      [1.405, 0.36],
      [1.38, 0.42],
      [1.3, 0.44],
      [1.06, 0.4],
    ]), paint()),
    part(drum(0.38, 0.04), surface('steel-dark'), [1.12, 0, 0]),
    part(drum(0.06, 0.05, 0.01), surface('steel-dark'), [1.4, 0, 0]),
    ...grille,
    ...spokes,
    ...blades,
    eye,
    part(block(0.12, 0.09, 0.12, 0.01), paint(), [EYE.x, 0.465, 0]),
    part(block(0.42, 0.22, 0.4), paint(), [0.4, 0.5, 0]),
    part(block(0.45, 0.03, 0.43, 0.01), paint(), [0.4, 0.625, 0]),
    gland,
    plateBack,
    plate,
    part(block(0.84, 0.36, 0.1), paint(), [0.56, -0.54, 0.3]),
    part(block(0.84, 0.36, 0.1), paint(), [0.56, -0.54, -0.3]),
    part(block(0.92, 0.05, 0.84, 0.012), paint(), [0.56, -0.7, 0]),
  ], [1.04, AXIS, 0]);
}

/** A gate valve with a red handwheel above the pump */
function createValve() {
  let wheel = part(new THREE.TorusGeometry(0.17, 0.018, 16, 64), surface('red'), [0, 0, 0.62]);
  let spokes = [0, 1, 2].map((i) => {
    let spoke = part(new THREE.CylinderGeometry(0.011, 0.011, 0.34, 12), surface('red'), [0, 0, 0.62]);
    spoke.rotation.z = i * Math.PI / 3;
    return spoke;
  });
  let toFront = (/** @type {any} */ mesh) => {
    mesh.rotation.y = Math.PI / 2;
    return mesh;
  };
  let flanges = [-0.24, 0.24].map((y) => {
    let ring = flange(0.31, [0, y, 0]);
    ring.rotation.z = Math.PI / 2;
    return ring;
  });
  return group([
    ...flanges,
    part(new THREE.CylinderGeometry(0.23, 0.23, 0.42, 64), paint()),
    toFront(part(drum(0.19, 0.34, 0.03), paint(), [0, 0, 0.2])),
    toFront(part(drum(0.225, 0.05, 0.01), paint(), [0, 0, 0.36])),
    toFront(part(drum(0.022, 0.42, 0.004), steel(), [0, 0, 0.5])),
    wheel,
    ...spokes,
  ], [-0.85, 2.72, 0.3]);
}

function createGauge() {
  let face = part(new THREE.CircleGeometry(0.085, 48), drawGauge(), [0, 0, 0.031]);
  let body = part(drum(0.095, 0.06, 0.01), surface('steel-dark'));
  body.rotation.y = Math.PI / 2;
  let dial = group([body, face], [0, 0.155, 0]);
  dial.rotation.y = 0.5;
  // Stands on a short pipe next to the outlet, clear of the flange
  return group([
    part(drum(0.012, 0.22, 0.002), surface('brass'), [-0.1, 0, 0]),
    part(new THREE.SphereGeometry(0.024, 24, 16), surface('brass')),
    part(new THREE.CylinderGeometry(0.012, 0.012, 0.08, 16), surface('brass'), [0, 0.035, 0]),
    dial,
  ], [-0.5, AXIS + 0.54, 0.3]);
}

/** The cable from the floor to the motor */
function createCable() {
  return group([
    part(pipe([
      [1.44, 0, -0.72],
      [1.44, AXIS + 0.48, -0.72],
      [1.44, AXIS + 0.48, -0.285],
    ], 0.02), surface('rubber')),
    part(new THREE.CylinderGeometry(0.036, 0.042, 0.06, 32), surface('steel-dark'), [1.44, 0.03, -0.72]),
  ]);
}

/** @param {string} number */
function createBase(number) {
  let material = drawNumber(number);
  let geometry = new THREE.PlaneGeometry(0.62, 0.194);
  let sides = [1, -1].map((side) => {
    // On the back the cable would cover it
    let plate = part(geometry, material, [side > 0 ? 1.5 : 0.6, 0.2, side * 0.529]);
    plate.rotation.y = side > 0 ? 0 : Math.PI;
    return plate;
  });
  let end = part(geometry, material, [2.304, 0.2, 0]);
  end.rotation.y = Math.PI / 2;
  let anchors = [-1.35, -0.1, 0.95, 2.15].flatMap((x) => [-0.44, 0.44].map((z) => {
    return group([
      part(new THREE.CylinderGeometry(0.034, 0.034, 0.008, 32), surface('bolt')),
      part(new THREE.CylinderGeometry(0.024, 0.024, 0.026, 6), surface('bolt'), [0, 0.016, 0]),
      part(new THREE.CylinderGeometry(0.012, 0.012, 0.06, 16), surface('bolt'), [0, 0.02, 0]),
    ], [x, 0.314, z]);
  }));
  return group([
    part(block(3.9, 0.2, 1.05, 0.012), surface('frame'), [0.35, 0.21, 0]),
    part(block(4.15, 0.14, 1.3, 0.02), surface('plinth'), [0.35, 0.05, 0]),
    ...anchors,
    ...sides,
    end,
  ]);
}

/**
 * The parts are separate, so that the repair video can move them
 *
 * @param {string} number
 */
export function createPump(number) {
  let bearing = createBearing({
    isCracked: true,
  });
  bearing.scale.setScalar(BEARING_SCALE);
  bearing.position.set(0.28, AXIS, 0);
  let parts = {
    base: createBase(number),
    pipes: group([
      part(pipe([
        [-0.85, AXIS + 1, 0.3],
        [-0.85, 3.7, 0.3],
        [-4.6, 3.7, 0.3],
      ], 0.2), surface('pipe')),
      part(pipe([
        [-1.5, AXIS, 0],
        [-4.6, AXIS, 0],
      ], 0.25), surface('pipe')),
      flange(0.38, [-3.1, AXIS, 0], 'pipe'),
      part(drum(0.235, 0.16), surface('pipe'), [-4.29, 3.7, 0.3]),
      part(drum(0.285, 0.16), surface('pipe'), [-4.25, AXIS, 0]),
      part(block(0.16, 0.76, 0.34, 0.02), surface('frame'), [-2.4, 0.38, 0]),
    ]),
    valve: createValve(),
    gauge: createGauge(),
    casing: createCasing(),
    housing: createHousing(),
    cover: createCover(),
    guard: createGuard(),
    shaft: createShaft(),
    motor: createMotor(),
    cable: createCable(),
    bearing,
  };
  Object.entries(parts).forEach(([name, node]) => {
    node.name = `${number}-${name}`;
  });
  return {
    parts,
    model: group(Object.values(parts)),
  };
}
