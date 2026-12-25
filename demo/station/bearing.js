import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { turned } from './shapes.js';

const HALF_WIDTH = 0.27;
const BALL_COUNT = 9;
const BALL_TRACK = 0.67;
const BALL_RADIUS = 0.155;
const BALL_SHIFT = 0.2;
export const CRACK_ANGLE = 0.8;

const STEEL = [0.76, 0.77, 0.78];
const BRASS = [0.83, 0.58, 0.27];

/**
 * Colors that steel gets from heat: distance from the crack and color
 *
 * @type {[number, number[]][]}
 */
const TEMPER = [
  [0.05, [0.1, 0.13, 0.3]],
  [0.2, [0.16, 0.2, 0.52]],
  [0.34, [0.42, 0.22, 0.42]],
  [0.5, [0.7, 0.42, 0.16]],
  [0.72, [0.84, 0.7, 0.42]],
  [1, STEEL],
];

/** Radius, angle and position along the axis. The crack runs over the side and the outside of the outer ring */
const CRACK = [
  [0.8, 0.86, HALF_WIDTH],
  [0.825, 0.825, HALF_WIDTH],
  [0.87, 0.84, HALF_WIDTH],
  [0.895, 0.79, HALF_WIDTH],
  [0.96, 0.805, HALF_WIDTH],
  [0.985, 0.785, HALF_WIDTH - 0.01],
  [1, 0.79, 0.21],
  [1, 0.82, 0.15],
  [1, 0.775, 0.02],
  [1, 0.79, -0.05],
  [1, 0.75, -0.1],
  [1, 0.765, -0.19],
];

let steel = new THREE.MeshStandardMaterial({
  name: 'bearing-steel',
  vertexColors: true,
  roughness: 0.24,
  metalness: 1,
});

let dark = new THREE.MeshStandardMaterial({
  name: 'bearing-crack',
  color: '#060505',
  roughness: 1,
  metalness: 0,
});

/**
 * @param {number} radius
 * @param {number} side 1 for the outer ring, -1 for the inner ring
 * @returns {[number, number][]}
 */
function createGroove(radius, side) {
  return Array.from({
    length: 21,
  }, (_, i) => {
    let angle = -0.95 + i * 0.095;
    return [Math.sin(angle) * 0.17, radius + side * (Math.cos(angle) - Math.cos(0.95)) * 0.17];
  });
}

/**
 * Points between two radii, so that the side can have different colors
 *
 * @param {number} x
 * @param {number} from
 * @param {number} to
 * @returns {[number, number][]}
 */
function createSide(x, from, to) {
  return Array.from({
    length: 7,
  }, (_, i) => [x, from + (to - from) * i / 6]);
}

/** @returns {any} Positions of a thin line that follows the crack */
function createCrackGeometry() {
  let points = CRACK.map(([radius, angle, x]) => {
    return new THREE.Vector3(x, Math.sin(angle) * radius, -Math.cos(angle) * radius);
  });
  return mergeGeometries(points.slice(1).map((to, i) => {
    let from = points[i];
    let direction = to.clone().sub(from);
    let radius = 0.012 * (1 - i / points.length * 0.6);
    let piece = new THREE.CapsuleGeometry(radius, direction.length(), 3, 6);
    piece.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(
      new THREE.Vector3(0, 1, 0),
      direction.clone().normalize()
    ));
    return piece.translate(...from.addScaledVector(direction, 0.5).toArray());
  }));
}

/**
 * One half of the cage: a brass band that goes around every ball
 *
 * @param {number} side
 */
function createCage(side) {
  let steps = 432;
  let corners = [[0.605, 0], [0.735, 0], [0.735, 0.016], [0.605, 0.016]];
  let rings = corners.map(([radius, thickness]) => Array.from({
    length: steps + 1,
  }, (_, i) => {
    let angle = i / steps * Math.PI * 2;
    let step = Math.PI * 2 / BALL_COUNT;
    let offset = THREE.MathUtils.euclideanModulo(angle - BALL_SHIFT + step / 2, step) - step / 2;
    let distance = offset * BALL_TRACK;
    let around = Math.sqrt(Math.max(0, (BALL_RADIUS + 0.008) ** 2 - distance ** 2));
    let x = side * (Math.max(0.004, around) + thickness);
    return new THREE.Vector3(x, Math.sin(angle) * radius, Math.cos(angle) * radius);
  }));
  let positions = [];
  rings.forEach((ring, i) => {
    let next = rings[(i + 1) % rings.length];
    for (let j = 0; j < steps; j++) {
      let faces = [ring[j], next[j], ring[j + 1], next[j], next[j + 1], ring[j + 1]];
      positions.push(...(side > 0 ? faces : faces.reverse()).flatMap((point) => point.toArray()));
    }
  });
  let geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geometry.computeVertexNormals();
  return geometry;
}

/** @returns {any[]} Rivets between the balls */
function createRivets() {
  return Array.from({
    length: BALL_COUNT,
  }, (_, i) => {
    let angle = (i + 0.5) * Math.PI * 2 / BALL_COUNT + BALL_SHIFT;
    let rivet = new THREE.CapsuleGeometry(0.02, 0.045, 4, 16);
    rivet.rotateZ(Math.PI / 2);
    return rivet.translate(0, Math.sin(angle) * BALL_TRACK, Math.cos(angle) * BALL_TRACK);
  });
}

/** The same uneven spots on every build */
function getStain(/** @type {any} */ { x, y, z }) {
  return 0.5 + 0.25 * Math.sin(x * 17 + y * 9 + Math.sin(z * 13) * 2) + 0.25 * Math.sin(z * 21 - y * 14 + x * 5);
}

/**
 * Colors are stored in the geometry, so they survive the export to a model file
 *
 * @param {any} geometry
 * @param {number[]} base
 * @param {boolean} isWorn With burnt grease and colors from the heat
 */
function paint(geometry, base, isWorn) {
  let position = geometry.getAttribute('position');
  let colors = new Float32Array(position.count * 3);
  let hot = new THREE.Vector3(0.26, Math.sin(CRACK_ANGLE) * 0.9, -Math.cos(CRACK_ANGLE) * 0.9);
  let point = new THREE.Vector3();
  for (let i = 0; i < position.count; i++) {
    point.fromBufferAttribute(position, i);
    let color = new THREE.Color(...base);
    if (isWorn) {
      let distance = point.distanceTo(hot) / 1.25 + (getStain(point) - 0.5) * 0.12;
      if (base === STEEL && distance < 1) {
        let index = Math.max(1, TEMPER.findIndex(([limit]) => limit > distance));
        let [from, fromColor] = TEMPER[index - 1];
        let [to, toColor] = TEMPER[index];
        color.setRGB(...fromColor).lerp(
          new THREE.Color(...toColor),
          THREE.MathUtils.clamp((distance - from) / (to - from), 0, 1)
        );
      }
      // Burnt grease stays close to the balls
      let radius = Math.hypot(point.y, point.z);
      let grease = 1 - THREE.MathUtils.smoothstep(Math.abs(radius - BALL_TRACK), 0.1, 0.24);
      color.lerp(new THREE.Color(0.07, 0.04, 0.02), grease * THREE.MathUtils.smoothstep(getStain(point), 0.3, 0.85) * 0.85);
    }
    color.toArray(colors, i * 3);
  }
  geometry.setAttribute('color', new THREE.BufferAttribute(colors, 3));
  return geometry;
}

/**
 * The type of the bearing, engraved on both sides of the outer ring
 *
 * @param {number} side
 */
function createEngraving(side) {
  let canvas = document.createElement('canvas');
  canvas.width = 1024;
  canvas.height = 128;
  let ctx = canvas.getContext('2d');
  ctx.fillStyle = '#17181a';
  ctx.font = '600 92px "Instrument Sans"';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText('6312 C3', canvas.width / 2, canvas.height / 2 + 6);
  let map = new THREE.CanvasTexture(canvas);
  map.colorSpace = THREE.SRGBColorSpace;
  let material = new THREE.MeshStandardMaterial({
    name: 'bearing-print',
    map,
    transparent: true,
    roughness: 0.6,
    metalness: 0.4,
  });
  let steps = 48;
  let arc = 1.24;
  let middle = Math.PI * 1.5;
  let positions = [];
  let uvs = [];
  let index = [];
  for (let i = 0; i <= steps; i++) {
    let share = i / steps;
    let angle = middle + (share - 0.5) * arc * -side;
    for (let [radius, v] of [[0.832, 0], [0.945, 1]]) {
      positions.push(side * (HALF_WIDTH + 0.0012), Math.sin(angle) * radius, Math.cos(angle) * radius);
      uvs.push(share, 1 - v);
    }
    if (i < steps) {
      let first = i * 2;
      index.push(first, first + 1, first + 2, first + 1, first + 3, first + 2);
    }
  }
  let geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geometry.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  geometry.setIndex(index);
  geometry.computeVertexNormals();
  material.side = THREE.DoubleSide;
  return new THREE.Mesh(geometry, material);
}

/**
 * A ball bearing with the radius 1 along the X axis
 *
 * @param {Object} options
 * @param {boolean} options.isCracked
 * @returns {any}
 */
export function createBearing({ isCracked }) {
  let outer = turned([
    ...createSide(-HALF_WIDTH, 0.815, 0.965),
    [-HALF_WIDTH + 0.008, 0.985],
    [-HALF_WIDTH + 0.03, 1],
    [0, 1],
    [HALF_WIDTH - 0.03, 1],
    [HALF_WIDTH - 0.008, 0.985],
    ...createSide(HALF_WIDTH, 0.965, 0.815),
    [HALF_WIDTH - 0.015, 0.8],
    ...createGroove(0.8, 1).reverse(),
    [-HALF_WIDTH + 0.015, 0.8],
    [-HALF_WIDTH, 0.815],
  ], 256);
  let inner = turned([
    [-HALF_WIDTH + 0.015, 0.54],
    ...createGroove(0.54, -1),
    [HALF_WIDTH - 0.015, 0.54],
    ...createSide(HALF_WIDTH, 0.525, 0.385),
    [HALF_WIDTH - 0.02, 0.36],
    [-HALF_WIDTH + 0.02, 0.36],
    ...createSide(-HALF_WIDTH, 0.385, 0.525),
    [-HALF_WIDTH + 0.015, 0.54],
  ], 192);
  let balls = Array.from({
    length: BALL_COUNT,
  }, (_, i) => {
    let angle = i * Math.PI * 2 / BALL_COUNT + BALL_SHIFT;
    let ball = new THREE.SphereGeometry(BALL_RADIUS, 40, 28);
    return ball.translate(0, Math.sin(angle) * BALL_TRACK, Math.cos(angle) * BALL_TRACK);
  });
  let merge = (/** @type {any[]} */ geometries, /** @type {number[]} */ color) => {
    return mergeGeometries(geometries.map((geometry) => {
      let result = geometry.index ? geometry.toNonIndexed() : geometry;
      result.deleteAttribute('uv');
      return paint(result, color, isCracked);
    }));
  };
  let bearing = new THREE.Group();
  bearing.add(
    new THREE.Mesh(merge([outer, inner, ...balls], STEEL), steel),
    new THREE.Mesh(merge([createCage(1), createCage(-1), ...createRivets()], BRASS), steel),
    createEngraving(1),
    createEngraving(-1),
  );
  if (isCracked) {
    let crack = createCrackGeometry();
    crack.deleteAttribute('uv');
    bearing.add(new THREE.Mesh(crack, dark));
  }
  return bearing;
}
