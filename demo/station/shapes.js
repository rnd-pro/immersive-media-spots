import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { toCreasedNormals } from 'three/addons/utils/BufferGeometryUtils.js';
import { surface } from './surfaces.js';

/** @typedef {[number, number, number]} Point */

/**
 * @param {any} geometry
 * @param {any} material
 * @param {Point} [position]
 * @returns {any}
 */
export function part(geometry, material, position = [0, 0, 0]) {
  let mesh = new THREE.Mesh(geometry, material);
  mesh.position.set(...position);
  return mesh;
}

/**
 * @param {any[]} parts
 * @param {Point} [position]
 * @returns {any}
 */
export function group(parts, position = [0, 0, 0]) {
  let result = new THREE.Group();
  result.position.set(...position);
  result.add(...parts);
  return result;
}

/**
 * A turned part along the X axis
 *
 * @param {[number, number][]} profile Pairs of position along the axis and radius
 * @param {number} [segments]
 * @param {[number, number]} [arc] Start and length of the angle, for a part that is not closed
 */
export function turned(profile, segments = 96, arc = [0, Math.PI * 2]) {
  let points = profile.map(([x, radius]) => new THREE.Vector2(radius, x));
  let geometry = new THREE.LatheGeometry(points, segments, ...arc);
  geometry.rotateZ(-Math.PI / 2);
  return toCreasedNormals(geometry, 0.6);
}

/**
 * A closed drum along the X axis with rounded edges
 *
 * @param {number} radius
 * @param {number} length
 * @param {number} [edge]
 */
export function drum(radius, length, edge = 0.015) {
  let half = length / 2;
  return turned([
    [-half, 0],
    [-half, radius - edge],
    [-half + edge * 0.3, radius - edge * 0.3],
    [-half + edge, radius],
    [half - edge, radius],
    [half - edge * 0.3, radius - edge * 0.3],
    [half, radius - edge],
    [half, 0],
  ]);
}

/**
 * @param {number} width
 * @param {number} height
 * @param {number} depth
 * @param {number} [edge]
 */
export function block(width, height, depth, edge = 0.02) {
  return new RoundedBoxGeometry(width, height, depth, 3, edge);
}

/**
 * @param {Point[]} points
 * @param {number} radius
 * @param {number} [bend] Distance from a corner to the start of its curve
 */
export function pipe(points, radius, bend = radius * 1.7) {
  let path = new THREE.CurvePath();
  let vectors = points.map((point) => new THREE.Vector3(...point));
  let from = vectors[0];
  for (let i = 1; i < vectors.length - 1; i++) {
    let corner = vectors[i];
    let before = corner.clone().add(vectors[i - 1].clone().sub(corner).setLength(bend));
    let after = corner.clone().add(vectors[i + 1].clone().sub(corner).setLength(bend));
    path.add(new THREE.LineCurve3(from, before));
    path.add(new THREE.QuadraticBezierCurve3(before, corner, after));
    from = after;
  }
  path.add(new THREE.LineCurve3(from, vectors[vectors.length - 1]));
  // @ts-ignore - a path is a curve too
  return new THREE.TubeGeometry(path, Math.max(2, vectors.length * 40), radius, 48);
}

/**
 * Bolts on a circle around the X axis
 *
 * @param {number} count
 * @param {number} radius
 * @param {number} length
 * @param {number} [size]
 */
export function bolts(count, radius, length, size = 0.028) {
  return Array.from({
    length: count,
  }, (_, i) => {
    let angle = (i + 0.5) * Math.PI * 2 / count;
    let bolt = part(new THREE.CylinderGeometry(size, size, length, 6), surface('bolt'));
    bolt.position.set(0, Math.sin(angle) * radius, Math.cos(angle) * radius);
    bolt.rotation.z = Math.PI / 2;
    return bolt;
  });
}

/**
 * Two rings with bolts along the X axis
 *
 * @param {number} radius
 * @param {Point} position
 * @param {string} [name] Surface of the rings
 */
export function flange(radius, position, name = 'paint') {
  return group([
    part(drum(radius, 0.066, 0.01), surface(name), [0.038, 0, 0]),
    part(drum(radius, 0.066, 0.01), surface(name), [-0.038, 0, 0]),
    part(drum(radius - 0.02, 0.012, 0.002), surface('rubber')),
    ...bolts(radius > 0.3 ? 12 : 8, radius - 0.05, 0.2, 0.02),
    ...bolts(radius > 0.3 ? 12 : 8, radius - 0.05, 0.25, 0.011),
  ], position);
}

/**
 * A flat panel with rectangular openings, for walls and roofs
 *
 * @param {number} width
 * @param {number} height
 * @param {number} depth
 * @param {{ x: number, y: number, width: number, height: number }[]} openings Centers and sizes
 */
export function panel(width, height, depth, openings) {
  let draw = (/** @type {any} */ path, /** @type {number} */ x, /** @type {number} */ y, /** @type {number} */ w, /** @type {number} */ h) => {
    path.moveTo(x - w / 2, y - h / 2);
    path.lineTo(x + w / 2, y - h / 2);
    path.lineTo(x + w / 2, y + h / 2);
    path.lineTo(x - w / 2, y + h / 2);
    path.closePath();
    return path;
  };
  let shape = draw(new THREE.Shape(), 0, 0, width, height);
  shape.holes = openings.map((opening) => {
    return draw(new THREE.Path(), opening.x, opening.y, opening.width, opening.height);
  });
  let geometry = new THREE.ExtrudeGeometry(shape, {
    depth,
    bevelEnabled: false,
  });
  return geometry.translate(0, 0, -depth / 2);
}
