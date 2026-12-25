import * as THREE from 'three';
import { createBearing } from './bearing.js';
import { CRANE_X, HOOK_REST, createCrane } from './hall.js';
import { createTag } from './journal.js';
import { AXIS, EYE, createPump } from './pump.js';
import { group } from './shapes.js';

/** Length of the video in seconds */
export const DURATION = 18;

/** The cracked bearing is out, the cover image shows this moment */
export const COVER_TIME = 8.9;

/** Temperature of the bearing housing before and after the repair */
export const PEAK = 86;
export const NORMAL = 52;

/** Start of each step in seconds and its caption */
export const STEPS = [
  {
    start: 0,
    text: 'Stop the pump and let the bearing cool down',
  },
  {
    start: 2.5,
    text: 'Take off the coupling guard and lift out the motor',
  },
  {
    start: 5,
    text: 'Open the bearing housing',
  },
  {
    start: 6.8,
    text: 'Pull off the cracked bearing',
  },
  {
    start: 9.8,
    text: 'Fit the new bearing',
  },
  {
    start: 12.4,
    text: 'Close the housing, put back the motor and the guard',
  },
  {
    start: 15.6,
    text: 'Start the pump and check the temperature',
  },
];

/**
 * The thermal camera at the start and at the end. The pictures lie over the video in this order.
 * Peak: temperature of the bearing housing. Opacity: time and value
 *
 * @type {{ name: string, time: number, peak: number, opacity: [number, number][] }[]}
 */
export const THERMAL_PARTS = [
  {
    name: 'cool',
    time: 0,
    peak: 46,
    opacity: [
      [0, 1],
      [1.6, 1],
      [2.5, 0],
    ],
  },
  {
    name: 'hot',
    time: 0,
    peak: PEAK,
    opacity: [
      [0, 1],
      [0.5, 1],
      [1.6, 0],
    ],
  },
  {
    name: 'fixed',
    time: DURATION,
    peak: NORMAL,
    opacity: [
      [16.4, 0],
      [17.1, 1],
    ],
  },
];

/**
 * Time, position and target of the camera
 *
 * @type {[number, number[], number[]][]}
 */
const CAMERA_PATH = [
  [2.5, [3.9, 2.2, 3.7], [0.55, 1.15, 0]],
  [5.6, [3.4, 1.9, 2.9], [0.7, 1.1, 0]],
  [7.8, [2.75, 1.55, 2.1], [0.78, 1.03, 0]],
  [12.2, [2.6, 1.5, 2.2], [0.72, 1.03, 0]],
  [15.6, [3.9, 2.2, 3.7], [0.55, 1.15, 0]],
];

/** The place on the free end of the shaft */
const OUTSIDE = 1.12;

/** Out of the picture */
const ABOVE = 1.5;

/** Where the crane keeps the motor */
const MOTOR_PLACE = {
  height: 0.95,
  z: -2.6,
};

/** The hook holds the ring on the motor. It comes in from the side, a bit lower */
const HOOK = {
  down: AXIS + EYE.y + EYE.radius - EYE.thickness + 0.094,
  dip: 0.065,
  side: 0.12,
};

/** The guard goes up over the shaft, to the side and down to the floor */
const GUARD = {
  up: 1.16,
  x: -1.1,
  floor: -0.31,
  z: 1.4,
};

let move = THREE.MathUtils.smootherstep;

/**
 * 0 while the part is in its place, 1 while it is away
 *
 * @param {number} time
 * @param {[number, number]} leave
 * @param {[number, number]} back
 */
function getAway(time, leave, back) {
  return move(time, ...leave) - move(time, ...back);
}

/**
 * @param {any} camera
 * @param {number} time
 */
function moveCamera(camera, time) {
  let next = CAMERA_PATH.findIndex(([start]) => start > time);
  let to = CAMERA_PATH.at(next);
  let from = CAMERA_PATH[Math.max(0, next - 1)] || to;
  if (next < 0) {
    from = to;
  }
  let share = from === to ? 0 : move(time, from[0], to[0]);
  let [position, target] = [1, 2].map((key) => {
    return new THREE.Vector3(.../** @type {any} */ (from[key]))
      .lerp(new THREE.Vector3(.../** @type {any} */ (to[key])), share);
  });
  camera.position.copy(position);
  camera.lookAt(target);
  camera.updateMatrixWorld();
}

/** The pump and the function that sets it to a moment of the video */
export function createRepair() {
  let { parts, model } = createPump('P-102');
  let crane = createCrane(0);
  let newBearing = createBearing({
    isCracked: false,
  });
  newBearing.name = 'new-bearing';
  newBearing.scale.copy(parts.bearing.scale);
  newBearing.position.copy(parts.bearing.position);
  let place = parts.bearing.position.x;
  let guardX = parts.guard.position.x;
  parts.cable.visible = false;

  /**
   * @param {number} time
   * @param {any} camera
   */
  let setTime = (time, camera) => {
    let guard = getAway(time, [2.5, 4.6], [13.9, 15.7]);
    let aside = THREE.MathUtils.smoothstep(guard, 0.36, 0.78);
    let landing = THREE.MathUtils.smoothstep(guard, 0.72, 1);
    parts.guard.position.set(
      guardX + GUARD.x * aside,
      GUARD.up * THREE.MathUtils.smoothstep(guard, 0, 0.4) + (GUARD.floor - GUARD.up) * landing,
      GUARD.z * aside
    );

    // The crane takes the motor
    let raise = getAway(time, [4, 5], [13.3, 14.3]);
    let travel = getAway(time, [4.5, 6.2], [12.3, 13.7]);
    let reach = getAway(time, [1.6, 3.2], [14.9, 16.4]);
    let slide = getAway(time, [3.1, 3.6], [14.5, 15]);
    let lift = getAway(time, [3.4, 3.8], [14.4, 14.7]);
    parts.motor.position.set(1.04, AXIS + MOTOR_PLACE.height * raise, MOTOR_PLACE.z * travel);
    crane.trolley.position.z = MOTOR_PLACE.z * travel;
    crane.hook.position.set(
      CRANE_X + HOOK.side * (1 - slide),
      HOOK_REST + (HOOK.down - HOOK.dip - HOOK_REST) * reach + HOOK.dip * lift + MOTOR_PLACE.height * raise,
      MOTOR_PLACE.z * travel
    );

    parts.cover.position.x = 0.4 + 1.15 * getAway(time, [5.4, 6.8], [12, 13]);
    parts.bearing.position.x = place + (OUTSIDE - place) * move(time, 6.8, 8.2);
    // Turns the crack to the camera
    parts.bearing.rotation.x = move(time, 7.6, 8.8) * Math.PI / 2;
    parts.bearing.position.y = AXIS + ABOVE * move(time, 9.2, 10.1);
    parts.bearing.visible = time < 10.1;
    newBearing.position.x = OUTSIDE + (place - OUTSIDE) * move(time, 11.2, 12.2);
    newBearing.position.y = AXIS + ABOVE * (1 - move(time, 10.2, 11.1));
    newBearing.visible = time > 10.2;
    moveCamera(camera, time);
  };

  return {
    model: group([
      model,
      newBearing,
      createTag(3),
      crane.model,
    ]),
    /** Everything that moves */
    actors: [...Object.values(parts), newBearing, crane.trolley, crane.hook],
    oldBearing: parts.bearing,
    newBearing,
    setTime,
  };
}

/** @returns {string} WebVTT */
export function createCaptions() {
  let format = (/** @type {number} */ seconds) => `00:00:${seconds.toFixed(3).padStart(6, '0')}`;
  let cues = STEPS.map(({ start, text }, i) => {
    let end = STEPS[i + 1]?.start ?? DURATION;
    return `${format(start)} --> ${format(end)}\n${text}\n`;
  });
  return `WEBVTT\n\n${cues.join('\n')}`;
}
