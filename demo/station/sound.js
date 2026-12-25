/** Every sound is calculated, so there are no recordings with a license */
import { DURATION } from './repair.js';

const SAMPLE_RATE = 44100;

/** Seconds of the sounds that the visitor listens to */
export const SOUND_LENGTH = 8;

/** Turns per second at 1480 rpm */
const SHAFT_RATE = 24.67;

/** Hits per turn when the balls roll over a crack in the outer ring */
const HITS_PER_TURN = 3.57;

export const SOUNDS = ['sound-healthy', 'sound-damaged'];

/**
 * The same noise in every build
 *
 * @param {number} seed
 */
function createRandom(seed) {
  let state = seed;
  return () => {
    state = (state * 48271) % 2147483647;
    return state / 2147483647 * 2 - 1;
  };
}

/**
 * A filter that keeps the sounds around one pitch
 *
 * @param {number} frequency
 * @param {number} sharpness
 */
function createResonator(frequency, sharpness) {
  let radius = Math.exp(-Math.PI * frequency / sharpness / SAMPLE_RATE);
  let turn = 2 * radius * Math.cos(2 * Math.PI * frequency / SAMPLE_RATE);
  let gain = 1 - radius;
  let last = 0;
  let before = 0;
  return (/** @type {number} */ input) => {
    let output = gain * input + turn * last - radius * radius * before;
    before = last;
    last = output;
    return output;
  };
}

/** @param {number} frequency */
function createLowPass(frequency) {
  let share = 1 - Math.exp(-2 * Math.PI * frequency / SAMPLE_RATE);
  let value = 0;
  return (/** @type {number} */ input) => {
    value += (input - value) * share;
    return value;
  };
}

/**
 * A pump that can be slower than usual, for the start and the stop in the video
 *
 * @param {number} seed
 * @param {boolean} isDamaged
 */
function createPump(seed, isDamaged) {
  let random = createRandom(seed);
  let body = [
    [86, 4, 1.5],
    [212, 7, 1],
    [540, 9, 0.7],
    [1130, 10, 0.36],
  ].map(([frequency, sharpness, level]) => ({
    filter: createResonator(frequency, sharpness),
    level,
  }));
  // The rings of the bearing sing when a ball hits the crack
  let bell = [
    [2380, 34, 7],
    [3710, 44, 5.5],
    [5240, 40, 3],
  ].map(([frequency, sharpness, level]) => ({
    filter: createResonator(frequency, sharpness),
    level,
  }));
  let water = createLowPass(900);
  let deep = createLowPass(120);
  let grind = createLowPass(5200);
  let turn = random() * 0.2;
  let hit = 0;
  let force = 1;
  let wobble = 0;
  return (/** @type {number} */ speed) => {
    turn += SHAFT_RATE * speed / SAMPLE_RATE;
    wobble += (random() * 0.5 - wobble) * 0.0004;
    let noise = random();
    let angle = turn * Math.PI * 2;
    let vanes = Math.sin(angle * 6 + wobble * 9) * 0.4 + Math.sin(angle * 12) * 0.16;
    let hum = Math.sin(angle * 4.054) * 0.5 + Math.sin(angle * 8.108) * 0.24 + Math.sin(angle * 12.16) * 0.1;
    let flow = water(noise) * 1.6 + deep(noise) * 3.2;
    let drive = vanes * 0.5 + noise * 0.42;
    let sample = (Math.sin(angle) * 0.1 + hum * 0.13 + flow * 0.16) * speed;
    for (let { filter, level } of body) {
      sample += filter(drive * speed) * level * 0.5;
    }
    if (isDamaged) {
      let impulse = 0;
      hit += SHAFT_RATE * speed * HITS_PER_TURN / SAMPLE_RATE * (1 + random() * 0.05);
      // The crack is under load for a half of the turn
      let load = 0.45 + 0.55 * Math.max(0, Math.sin(angle * 0.98));
      if (hit >= 1) {
        hit -= 1;
        force = 0.55 + Math.abs(random()) * 0.45;
        impulse = force * load * 9;
      }
      for (let { filter, level } of bell) {
        sample += filter(impulse + noise * 0.035 * load) * level * speed;
      }
      sample += (noise - grind(noise)) * 0.05 * load * speed;
    }
    return sample;
  };
}

/**
 * An echo of a large hall: many quiet copies that come later
 *
 * @param {Float32Array} dry
 * @param {number} seed
 * @param {number} level
 */
function addHall(dry, seed, level) {
  let random = createRandom(seed);
  let result = Float32Array.from(dry);
  let combs = [1557, 1617, 1491, 1422, 1277, 1356].map((size) => ({
    line: new Float32Array(size * 2 + Math.floor(Math.abs(random()) * 300)),
    index: 0,
    damp: 0,
  }));
  let allPass = [225, 556, 441].map((size) => ({
    line: new Float32Array(size * 2),
    index: 0,
  }));
  for (let i = 0; i < dry.length; i++) {
    let echo = 0;
    for (let comb of combs) {
      let value = comb.line[comb.index];
      comb.damp = value * 0.62 + comb.damp * 0.38;
      comb.line[comb.index] = dry[i] + comb.damp * 0.8;
      comb.index = (comb.index + 1) % comb.line.length;
      echo += value;
    }
    for (let pass of allPass) {
      let value = pass.line[pass.index];
      let output = value - echo;
      pass.line[pass.index] = echo + value * 0.5;
      pass.index = (pass.index + 1) % pass.line.length;
      echo = output;
    }
    result[i] += echo * level;
  }
  return result;
}

/**
 * @param {Float32Array[]} channels
 * @param {number} peak
 * @param {number} fade Seconds
 */
function finish(channels, peak, fade) {
  let highest = 0;
  channels.forEach((channel) => channel.forEach((value) => {
    highest = Math.max(highest, Math.abs(value));
  }));
  channels.forEach((channel) => {
    for (let i = 0; i < channel.length; i++) {
      let edge = Math.min(i, channel.length - 1 - i) / SAMPLE_RATE;
      channel[i] = Math.tanh(channel[i] / highest * 1.25) / Math.tanh(1.25) * peak * Math.min(1, edge / fade);
    }
  });
  return channels;
}

/**
 * @param {string} name
 * @returns {Float32Array[]} Left and right
 */
export function createSound(name) {
  let isDamaged = name === 'sound-damaged';
  // Both ears hear the same pump, but different water and echo
  let pump = createPump(1, isDamaged);
  let sides = [2, 3].map((seed) => createPump(seed, false));
  let length = SAMPLE_RATE * SOUND_LENGTH;
  let channels = [0, 1].map(() => new Float32Array(length));
  for (let i = 0; i < length; i++) {
    let middle = pump(1);
    sides.forEach((side, j) => {
      channels[j][i] = middle * 0.75 + side(1) * 0.3;
    });
  }
  let wet = channels.map((channel, i) => addHall(channel, 11 + i, 0.028));
  return finish(wet, isDamaged ? 0.9 : 0.55, 0.12);
}

/**
 * Metal parts that touch each other, or a tool
 *
 * @param {Float32Array} channel
 * @param {number} time
 * @param {number} pitch
 * @param {number} level
 * @param {number} length
 */
function addClank(channel, time, pitch, level, length) {
  let random = createRandom(Math.round(time * 1000) + 7);
  let partials = [1, 1.47, 2.09, 2.76, 4.1].map((ratio, i) => ({
    ratio,
    level: 1 / (i + 1.4),
    decay: length / (1 + i * 0.6),
  }));
  let start = Math.floor(time * SAMPLE_RATE);
  for (let i = 0; i < SAMPLE_RATE * length * 3 && start + i < channel.length; i++) {
    let passed = i / SAMPLE_RATE;
    let sample = random() * Math.exp(-passed * 160) * 0.7;
    for (let partial of partials) {
      sample += Math.sin(2 * Math.PI * pitch * partial.ratio * passed) * partial.level * Math.exp(-passed / partial.decay * 3);
    }
    channel[start + i] += sample * level;
  }
}

/**
 * The electric hoist of the crane
 *
 * @param {Float32Array} channel
 * @param {number} from
 * @param {number} to
 */
function addHoist(channel, from, to) {
  let random = createRandom(Math.round(from * 100) + 3);
  let filter = createResonator(310, 5);
  let phase = 0;
  for (let i = Math.floor(from * SAMPLE_RATE); i < to * SAMPLE_RATE; i++) {
    let time = i / SAMPLE_RATE;
    let level = Math.min(1, (time - from) / 0.15, (to - time) / 0.2);
    phase += (118 + 20 * level) / SAMPLE_RATE;
    let motor = Math.sign(Math.sin(phase * Math.PI * 2)) * 0.4 + Math.sin(phase * Math.PI * 4) * 0.3;
    channel[i] += (filter(motor + random() * 0.5) * 0.9 + motor * 0.03) * level * 0.22;
  }
}

/** The sound of the repair: the pump stops, the parts come off, and it starts again without the grinding */
export function createVideoSound() {
  let length = SAMPLE_RATE * DURATION;
  let old = createPump(1, true);
  let fixed = createPump(4, false);
  let channel = new Float32Array(length);
  for (let i = 0; i < length; i++) {
    let time = i / SAMPLE_RATE;
    if (time < 2.4) {
      let speed = Math.min(1, Math.max(0, 1 - (time - 0.5) / 1.8)) ** 1.4;
      channel[i] += old(speed) * 0.8;
    }
    if (time > 15.7) {
      let speed = Math.min(1, (time - 15.7) / 1.3) ** 0.8;
      channel[i] += fixed(speed) * 0.7;
    }
  }
  /** @type {[number, number, number, number][]} */
  let clanks = [
    [2.65, 1650, 0.1, 0.16],
    [3.95, 620, 0.2, 0.3],
    [5.45, 1900, 0.09, 0.12],
    [5.62, 2050, 0.08, 0.12],
    [6.85, 2700, 0.12, 0.35],
    [8.2, 2200, 0.1, 0.4],
    [12.2, 1500, 0.22, 0.22],
    [13, 1250, 0.18, 0.2],
    [14.3, 460, 0.24, 0.3],
    [15.45, 640, 0.18, 0.26],
  ];
  clanks.forEach((clank) => addClank(channel, ...clank));
  addHoist(channel, 4, 6.2);
  addHoist(channel, 12.3, 14.3);
  let wet = [21, 22].map((seed) => addHall(channel, seed, 0.05));
  return finish(wet, 0.8, 0.1);
}

/** @param {Float32Array[]} channels */
export function encodeWav(channels) {
  let count = channels[0].length;
  let frame = channels.length * 2;
  let view = new DataView(new ArrayBuffer(44 + count * frame));
  let writeText = (/** @type {number} */ offset, /** @type {string} */ text) => {
    [...text].forEach((char, i) => view.setUint8(offset + i, char.charCodeAt(0)));
  };
  writeText(0, 'RIFF');
  view.setUint32(4, 36 + count * frame, true);
  writeText(8, 'WAVEfmt ');
  view.setUint32(16, 16, true);
  view.setUint16(20, 1, true);
  view.setUint16(22, channels.length, true);
  view.setUint32(24, SAMPLE_RATE, true);
  view.setUint32(28, SAMPLE_RATE * frame, true);
  view.setUint16(32, frame, true);
  view.setUint16(34, 16, true);
  writeText(36, 'data');
  view.setUint32(40, count * frame, true);
  channels.forEach((channel, j) => channel.forEach((sample, i) => {
    view.setInt16(44 + i * frame + j * 2, Math.max(-1, Math.min(1, sample)) * 32767, true);
  }));
  return new Blob([view], {
    type: 'audio/wav',
  });
}
