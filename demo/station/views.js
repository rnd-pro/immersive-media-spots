import * as THREE from 'three';
import { PUMP_STEP } from './hall.js';

/** Shape of the pictures */
export const WIDTH = 1500;
export const HEIGHT = 1250;

/** Pictures in one turn around the pump */
export const TURN_FRAMES = 36;

/** The place of the visitor in the pump hall */
export const HALL_POSITION = new THREE.Vector3(7.2, 1.65, -2.6);

/** The visitor first looks between P-102 on the left and the workbench on the right */
export const HALL_START_YAW = -166;

/** The bearing shows its back at first, so the visitor has to turn it to find the crack */
export const BEARING_ANGLE = Math.PI / 2 - 0.55;

/** Inspection photos: number of ticks on the service tag and the place of the camera */
export const PHOTOS = [
  {
    doneCount: 1,
    position: [0.95, 1.42, 1.72],
    target: [0.1, 1.06, 0.2],
  },
  {
    doneCount: 2,
    position: [-0.05, 1.62, 1.6],
    target: [0.12, 1.06, 0.2],
  },
  {
    doneCount: 3,
    position: [0.62, 1.12, 1.5],
    target: [0.08, 1.04, 0.2],
  },
  {
    doneCount: 3,
    position: [0.42, 1.42, 1.36],
    target: [0.07, 1.05, 0.2],
  },
];

/** Pictures for the sounds: steps from P-102 and the side of the camera, so that the other pump is in the background */
export const SOUND_PLACES = [
  {
    pump: -1,
    side: -1,
  },
  {
    pump: 0,
    side: 1,
  },
];

/**
 * @param {number[][]} view Position and target
 * @param {number} fov
 */
export function createCamera([position, target], fov) {
  let camera = new THREE.PerspectiveCamera(fov, WIDTH / HEIGHT, 0.05, 100);
  camera.position.fromArray(position);
  camera.lookAt(new THREE.Vector3().fromArray(target));
  camera.updateMatrixWorld();
  return camera;
}

/**
 * The visitor walks around the pump on an oval, between the neighbor pumps
 *
 * @param {number} frame
 */
export function createTurnCamera(frame) {
  let angle = 0.86 + frame * Math.PI * 2 / TURN_FRAMES;
  let target = [0.46, 1.1, 0];
  let position = [target[0] + Math.cos(angle) * 4.2, 2.05, target[2] + Math.sin(angle) * 3.7];
  return createCamera([position, target], 58);
}

export function createHeatCamera() {
  return createCamera([[2.75, 1.9, 3.3], [0.32, 1.06, 0]], 40);
}

/** @param {number} index */
export function createSoundCamera(index) {
  let { pump, side } = SOUND_PLACES[index];
  let z = pump * PUMP_STEP;
  return createCamera([[1.2, 1.72, z + side * 2.3], [0.16, 1.1, z + side * 0.12]], 34);
}

/** @param {number} index */
export function createPhotoCamera(index) {
  let { position, target } = PHOTOS[index];
  return createCamera([position, target], 32);
}

/** The repair animation moves this camera */
export function createRepairCamera() {
  return createCamera([[3.9, 2.2, 3.7], [0.55, 1.15, 0]], 42);
}
