/**
 * The story: what the visitor finds in each scene and where it leads.
 * The spots are saved as IMS hotspot configs next to the scene configs.
 */
import * as THREE from 'three';
import { CRACK_ANGLE } from './bearing.js';
import { inHall, inVideo, onBearing, onPicture, onPump } from './follow.js';
import { CABINET_SCREEN, LOGBOOK, NEW_BEARING, WALL_SCREEN } from './furniture.js';
import { PUMP_STEP } from './hall.js';
import { createTag } from './journal.js';
import { getSceneLinks } from './links.js';
import { AXIS, createPump } from './pump.js';
import { COVER_TIME, DURATION, NORMAL, PEAK, createRepair } from './repair.js';
import { group } from './shapes.js';
import { SOUND_LENGTH } from './sound.js';
import * as views from './views.js';

/** Above the bearing housing */
const HOUSING = [0.02, AXIS + 0.48, 0];

/** Above the motor */
const MOTOR = [1.45, AXIS + 0.75, 0];

/** The water pipe over the pump */
const PIPE = [-0.85, AXIS + 1.14, 0.3];

/** On top of the pump body */
const BODY = [-1, AXIS + 0.6, 0];

/** Below the service tag */
const TAG = [0.06, AXIS - 0.3, 0.33];

/** On the bearing housing, between the dry nipple and the service tag */
const DRY_PLACE = [0.02, AXIS + 0.18, 0];

/** In the middle of the gate */
const GATE = [6.65, 1.5, 7.5];

/** @param {number} degrees */
let format = (degrees) => `${degrees}\u00a0°C`;

/**
 * The same place on another pump, or higher
 *
 * @param {number[]} point
 * @param {number} up
 * @param {number} [pump] Steps from P-102
 */
let shift = ([x, y, z], up, pump = 0) => [x, y + up, z + pump * PUMP_STEP];

function createTaggedPump() {
  return group([
    createPump('P-102').model,
    createTag(3),
  ]);
}

/**
 * Without a scene and an action the spot only names the object
 *
 * @typedef {Object} Result
 * @property {string} [scene]
 * @property {string} [action] Method of the widget
 */

/**
 * @param {string} label
 * @param {any[]} places
 * @param {Result} [result]
 */
function createSpots(label, places, { scene, action } = {}) {
  let id = label.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/-$/, '');
  return places.map((place, i) => {
    return {
      id: i ? `${id}-${i + 1}` : id,
      label,
      action,
      ...(scene && getSceneLinks(scene)),
      ...place,
    };
  });
}

/** @param {number[]} point */
let toVector = (point) => new THREE.Vector3().fromArray(point);

/**
 * The bearing has the same shape on both sides, only one of them is visible
 *
 * @param {number[]} point
 */
let onBothSides = ([x, y, z]) => [1, -1].flatMap((side) => onBearing([side * x, y, z], side));

/**
 * First the visitor listens, then the result shows up
 *
 * @param {number} index Picture
 * @param {string} label The result of listening
 * @param {string} [scene]
 * @param {{ label: string, pump: number, up: number, scene: string }} [neighbor] Another pump behind this one
 */
function createSoundSpots(index, label, scene, neighbor) {
  let camera = views.createSoundCamera(index);
  let { pump } = views.SOUND_PLACES[index];
  let place = shift(DRY_PLACE, 0, pump);
  let after = {
    time: [1, SOUND_LENGTH + 1],
  };
  return [
    createSpots('Listen', onPicture(camera, place, {
      time: [0, 0.1],
    }), {
      action: 'play',
    }),
    createSpots(label, onPicture(camera, place, after), {
      scene,
    }),
    neighbor
      ? createSpots(neighbor.label, onPicture(camera, shift(BODY, neighbor.up, pump + neighbor.pump), after), {
        scene: neighbor.scene,
      })
      : [],
  ];
}

let scenes = {

  hall: () => [
    createSpots('P-102 vibrates', inHall(MOTOR), {
      scene: 'pump',
    }),
    createSpots('Listen to P-101', inHall(shift(MOTOR, 0, -1)), {
      scene: 'sound-101',
    }),
    createSpots('New bearing', inHall(shift(NEW_BEARING, 0.32)), {
      scene: 'bearing-new',
    }),
    createSpots('Repair video', inHall(shift(WALL_SCREEN, 0.62)), {
      scene: 'repair',
    }),
    createSpots('Inspection journal', inHall(shift(LOGBOOK, 0.24)), {
      scene: 'journal',
    }),
    createSpots('Thermal camera', inHall(shift(CABINET_SCREEN, 0.42)), {
      scene: 'heat',
    }),
    createSpots('Go outside', inHall(GATE), {
      scene: 'map',
    }),
  ],

  'hall-hot': () => [
    createSpots(`P-102, ${format(PEAK)}`, inHall(shift(HOUSING, 0.3)), {
      scene: 'heat',
    }),
    createSpots(`P-101, ${format(NORMAL)}`, inHall(shift(HOUSING, 0.3, -1)), {
      scene: 'sound-101',
    }),
    createSpots('Normal view', [WALL_SCREEN, CABINET_SCREEN].flatMap(inHall), {
      scene: 'hall',
    }),
  ],

  'hall-fixed': () => [
    createSpots('Listen to P-102', inHall(MOTOR), {
      scene: 'sound-fixed',
    }),
    createSpots('Cracked bearing', inHall(shift(NEW_BEARING, 0.32)), {
      scene: 'bearing',
    }),
    createSpots('Repair video', inHall(shift(WALL_SCREEN, 0.62)), {
      scene: 'repair',
    }),
    createSpots(`P-102, ${format(NORMAL)}`, inHall(shift(CABINET_SCREEN, 0.42))),
    createSpots('Go outside', inHall(GATE), {
      scene: 'map-fixed',
    }),
  ],

  // The heights keep the labels readable in every frame, also on a phone
  pump: () => [
    createSpots('Listen to the bearing', onPump(createTaggedPump(), DRY_PLACE, {
      depth: 0.6,
    }), {
      scene: 'sound-102',
    }),
    createSpots('Check the heat', onPump(createTaggedPump(), MOTOR, {
      depth: 0.5,
    }), {
      scene: 'heat',
    }),
    createSpots('Service tag', onPump(createTaggedPump(), TAG, {
      normal: [0, 0, 1],
    }), {
      scene: 'journal',
    }),
    createSpots('Pump hall', onPump(createTaggedPump(), PIPE, {
      depth: 0.4,
    }), {
      scene: 'hall',
    }),
  ],

  'sound-102': () => createSoundSpots(1, 'Grinding', 'bearing', {
    label: 'Compare with P-101',
    pump: -1,
    up: 0,
    scene: 'sound-101',
  }),

  'sound-101': () => createSoundSpots(0, 'Even sound', undefined, {
    label: 'Compare with P-102',
    pump: 1,
    // Between the toolbar of a small viewer and the label of P-101
    up: -0.8,
    scene: 'sound-102',
  }),

  'sound-fixed': () => createSoundSpots(1, 'P-102 runs quietly', 'map-fixed'),

  heat: () => {
    let camera = views.createHeatCamera();
    // The slider decides which picture shows the object
    let onSide = (/** @type {number[]} */ point, /** @type {boolean} */ isHot) => {
      let share = Math.round(onPicture(camera, point)[0].x * 100);
      return onPicture(camera, point, {
        share: isHot ? [0, share] : [share, 100],
      });
    };
    return [
      createSpots(`Bearing, ${format(PEAK)}`, onSide(HOUSING, true), {
        scene: 'bearing',
      }),
      createSpots('Other pumps', onSide(shift(BODY, 0.2, -1), true), {
        scene: 'hall-hot',
      }),
      createSpots('Look around the pump', onSide([-0.5, AXIS, 0.3], false), {
        scene: 'pump',
      }),
    ];
  },

  bearing: () => [
    // On the ring next to the crack
    createSpots('Crack in the outer ring', onBearing([
      0.27,
      Math.sin(CRACK_ANGLE + 0.4) * 0.9,
      -Math.cos(CRACK_ANGLE + 0.4) * 0.9,
    ], 1), {
      scene: 'repair',
    }),
    // On the back, over the hottest place
    createSpots('Turn over', onBearing([
      -0.27,
      Math.sin(CRACK_ANGLE) * 0.9,
      -Math.cos(CRACK_ANGLE) * 0.9,
    ], -1), {
      action: 'toggleAutoRotate',
    }),
    // On the balls, but not at the bottom: the toolbar covers it in a small viewer
    createSpots('No grease', onBothSides([0.27, -0.4, 0.54]), {
      scene: 'journal',
    }),
  ],

  'bearing-new': () => [
    createSpots('Fit this bearing', onBothSides([0.27, 0.9, 0]), {
      scene: 'repair',
    }),
    // On the inner ring, so the long label fits into a small viewer
    createSpots('Compare with the old one', onBothSides([0.27, -0.4, 0]), {
      scene: 'bearing',
    }),
  ],

  journal: () => {
    let last = views.PHOTOS.length - 1;
    return views.PHOTOS.map(({ doneCount }, i) => {
      let camera = views.createPhotoCamera(i);
      let image = {
        image: i,
      };
      if (i === last) {
        // The toolbar of a small viewer covers the December row
        return createSpots('No grease in December', onPicture(camera, DRY_PLACE, image), {
          scene: 'bearing',
        });
      }
      // To the right of the first checkbox without a tick
      let row = new THREE.Vector3(0.24, -0.18 - doneCount * 0.06, 0.01);
      return createSpots('Next photo', onPicture(camera, createTag(doneCount).localToWorld(row).toArray(), image), {
        action: 'next',
      });
    }).flat();
  },

  repair: () => {
    let repair = createRepair();
    let above = (/** @type {any} */ part) => () => part.position.clone().add(new THREE.Vector3(0, 0.36, 0));
    let cover = views.createRepairCamera();
    repair.setTime(COVER_TIME, cover);
    return [
      createSpots('Replace the bearing', onPicture(cover, above(repair.oldBearing)().toArray(), {
        time: [0, 0.05],
      }), {
        action: 'play',
      }),
      createSpots('Cracked bearing', inVideo(repair, [7.6, 9.3], above(repair.oldBearing)), {
        scene: 'bearing',
      }),
      createSpots('New bearing', inVideo(repair, [10.8, 12.1], above(repair.newBearing)), {
        scene: 'bearing-new',
      }),
      createSpots('P-102 runs again', inVideo(repair, [15.8, DURATION], () => toVector(HOUSING)), {
        scene: 'hall-fixed',
      }),
    ];
  },
};

/** @param {(path: string, blob: Blob) => Promise<void>} save */
export async function writeSpots(save) {
  for (let [name, getSpots] of Object.entries(scenes)) {
    let config = {
      imsType: 'hotspots',
      spots: getSpots().flat(),
    };
    await save(`scenes/${name}-hotspots.json`, new Blob([`${JSON.stringify(config, null, 2)}\n`]));
  }
}
