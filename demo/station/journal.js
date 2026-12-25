import * as THREE from 'three';
import { AXIS } from './pump.js';
import { group, part } from './shapes.js';
import { createCanvas, printed, surface } from './surfaces.js';

/** Place of the hole below the upper edge of the tag, and the ring in it */
const HOLE_HEIGHT = -0.0417;
const RING_RADIUS = 0.028;

const DATES = [
  'March 12',
  'June 11',
  'September 10',
  'December 9',
];

/**
 * The service tag on the bearing housing
 *
 * @param {number} doneCount Number of dates with a tick
 */
function drawTag(doneCount) {
  let { canvas, ctx } = createCanvas(900, 1200, '#f0e6c4');
  ctx.fillStyle = '#2b2b2b';
  ctx.strokeStyle = '#2b2b2b';
  ctx.beginPath();
  ctx.arc(450, 95, 34, 0, Math.PI * 2);
  ctx.fill();
  ctx.textBaseline = 'alphabetic';
  ctx.font = '600 92px "Instrument Sans"';
  ctx.fillText('P-102 bearing', 70, 270);
  ctx.font = '400 60px "Instrument Sans"';
  ctx.fillText('Grease every 3 months', 70, 355);
  DATES.forEach((date, i) => {
    let top = 420 + i * 180;
    ctx.lineWidth = 6;
    ctx.beginPath();
    ctx.moveTo(70, top);
    ctx.lineTo(830, top);
    ctx.stroke();
    ctx.font = '500 72px "Instrument Sans"';
    ctx.fillText(date, 70, top + 115);
    ctx.strokeRect(710, top + 40, 100, 100);
    if (i < doneCount) {
      ctx.strokeStyle = '#1b3f8f';
      ctx.lineWidth = 17;
      ctx.lineCap = 'round';
      ctx.lineJoin = 'round';
      ctx.beginPath();
      ctx.moveTo(722, top + 88 + i * 3);
      ctx.lineTo(752 + i * 2, top + 124);
      ctx.lineTo(832 - i * 5, top + 16 + i * 4);
      ctx.stroke();
      ctx.lineCap = 'butt';
      ctx.strokeStyle = '#2b2b2b';
    }
  });
  return canvas;
}

/**
 * A wire from the ring around the grease nipple of the housing
 *
 * @param {any} tag
 */
function createWire(tag) {
  tag.updateMatrixWorld(true);
  let around = Array.from({
    length: 9,
  }, (_, i) => {
    let angle = Math.PI * (0.12 + i / 8 * 1.76);
    return new THREE.Vector3(0.02 + Math.sin(-angle) * 0.071, AXIS + 0.268, Math.cos(angle) * 0.071);
  });
  let points = around.map((point) => tag.worldToLocal(point));
  let curve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(0, HOLE_HEIGHT + RING_RADIUS * 2 - 0.006, 0),
    ...points,
  ], true);
  return new THREE.TubeGeometry(curve, 160, 0.0024, 8, true);
}

/** @param {number} doneCount */
export function createTag(doneCount) {
  let shape = new THREE.BoxGeometry(0.3, 0.4, 0.004);
  let side = surface('card');
  let print = printed('tag', drawTag(doneCount));
  let tag = part(shape, [side, side, side, side, print, side], [0, -0.21, 0]);
  // A ring through the hole of the tag
  let ring = part(new THREE.TorusGeometry(RING_RADIUS, 0.003, 8, 48), surface('steel'), [0, HOLE_HEIGHT + RING_RADIUS, 0]);
  ring.rotation.y = Math.PI / 2;
  let result = group([tag, ring], [0.05, AXIS + 0.2, 0.29]);
  result.rotation.set(-0.06, 0.14, 0.05);
  result.add(part(createWire(result), surface('steel')));
  result.name = `tag-${doneCount}`;
  return result;
}
