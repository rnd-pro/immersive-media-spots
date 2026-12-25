/**
 * Positions of hotspots, calculated from the 3D scene that also makes the pictures.
 * Every function returns the part of a hotspot that keeps it on its object.
 */
import * as THREE from 'three';
import * as views from './views.js';

/**
 * @typedef {Object} Sample
 * @property {number} state
 * @property {number} x
 * @property {number} y
 * @property {boolean} isVisible
 */

/** @param {number} value */
let round = (value) => Math.round(value * 1000) / 1000;

/** @param {number[]} point */
let toVector = (point) => new THREE.Vector3().fromArray(point);

/**
 * @param {number} from
 * @param {number} to
 * @param {number} count
 */
function getSteps(from, to, count) {
  return Array.from({
    length: count + 1,
  }, (_, i) => from + (to - from) * i / count);
}

/**
 * @param {any} camera
 * @param {THREE.Vector3} point
 */
function project(camera, point) {
  camera.updateMatrixWorld();
  let { x, y, z } = point.clone().project(camera);
  let position = {
    x: round((x + 1) / 2),
    y: round((1 - y) / 2),
  };
  return {
    ...position,
    isInside: z < 1 && position.x > 0.07 && position.x < 0.93 && position.y > 0.04 && position.y < 0.9,
  };
}

/**
 * One hotspot for each unbroken range where the object is visible
 *
 * @param {string} stateKey
 * @param {Sample[]} samples
 */
function toSpots(stateKey, samples) {
  /** @type {Sample[][]} */
  let ranges = [];
  samples.forEach((sample, i) => {
    if (!sample.isVisible) {
      return;
    }
    if (!samples[i - 1]?.isVisible) {
      ranges.push([]);
    }
    ranges.at(-1).push(sample);
  });
  return ranges.map((range) => {
    return {
      x: range[0].x,
      y: range[0].y,
      stateKey,
      visible: {
        [stateKey]: [range[0].state, range.at(-1).state],
      },
      keyframes: Object.fromEntries(range.map(({ state, x, y }) => [
        state,
        {
          x,
          y,
        },
      ])),
    };
  });
}

/**
 * A spot on a picture that does not move
 *
 * @param {any} camera
 * @param {number[]} point
 * @param {Record<string, any>} [visible]
 */
export function onPicture(camera, point, visible) {
  let { x, y } = project(camera, toVector(point));
  return [
    {
      x,
      y,
      visible,
    },
  ];
}

/**
 * A spot in the panorama
 *
 * @param {number[]} point
 */
export function inHall(point) {
  let { x, y, z } = toVector(point).sub(views.HALL_POSITION);
  return [
    {
      anchor: {
        yaw: round(THREE.MathUtils.radToDeg(Math.atan2(z, x))),
        pitch: round(THREE.MathUtils.radToDeg(Math.atan2(y, Math.hypot(x, z)))),
      },
    },
  ];
}

/**
 * A spot on the turning pump. It hides when another part of the pump is in front of it
 *
 * @param {any} model
 * @param {number[]} point
 * @param {Object} [options]
 * @param {number[]} [options.normal] The side that has to be visible
 * @param {number} [options.depth] How deep the point is inside of its object
 */
export function onPump(model, point, { normal, depth = 0.1 } = {}) {
  model.updateMatrixWorld(true);
  let raycaster = new THREE.Raycaster();
  let place = toVector(point);
  let samples = getSteps(0, views.TURN_FRAMES - 1, views.TURN_FRAMES - 1).map((frame) => {
    let camera = views.createTurnCamera(frame);
    let { x, y, isInside } = project(camera, place);
    let toPlace = place.clone().sub(camera.position);
    let distance = toPlace.length();
    raycaster.set(camera.position, toPlace.normalize());
    let [hit] = raycaster.intersectObject(model);
    let isCovered = !!hit && hit.distance < distance - depth;
    let isTurnedAway = !!normal && toPlace.dot(toVector(normal)) > -0.3;
    return {
      state: frame,
      x,
      y,
      isVisible: isInside && !isCovered && !isTurnedAway,
    };
  });
  return toSpots('frame', samples);
}

/**
 * A spot on the 3D bearing
 *
 * @param {number[]} point
 * @param {number} side 1 for the cracked side, -1 for the back
 */
export function onBearing(point, side) {
  // The bearing is turned inside the model file
  let turn = new THREE.Euler(0, views.BEARING_ANGLE, 0);
  return [
    {
      anchor: {
        point: toVector(point).applyEuler(turn).toArray().map(round),
        normal: new THREE.Vector3(side, 0, 0).applyEuler(turn).toArray().map(round),
      },
    },
  ];
}

/**
 * A spot that follows a moving part of the video
 *
 * @param {{ setTime: (time: number, camera: any) => void }} repair
 * @param {[number, number]} range Seconds
 * @param {() => THREE.Vector3} getPoint
 */
export function inVideo(repair, [from, to], getPoint) {
  let camera = views.createRepairCamera();
  let samples = getSteps(from, to, Math.round((to - from) * 10)).map((time) => {
    repair.setTime(time, camera);
    let { x, y, isInside } = project(camera, getPoint());
    return {
      state: round(time),
      x,
      y,
      isVisible: isInside,
    };
  });
  return toSpots('time', samples);
}
