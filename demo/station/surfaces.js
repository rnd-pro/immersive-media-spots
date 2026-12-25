import * as THREE from 'three';

/** @type {Map<string, any>} */
let surfaces = new Map();

/**
 * Only a name. The look of every surface is in `materials.py`
 *
 * @param {string} name
 * @returns {any}
 */
export function surface(name) {
  if (!surfaces.has(name)) {
    surfaces.set(name, new THREE.MeshStandardMaterial({
      name,
    }));
  }
  return surfaces.get(name);
}

/**
 * A surface with a picture on it
 *
 * @param {string} name
 * @param {HTMLCanvasElement} canvas
 * @returns {any}
 */
export function printed(name, canvas) {
  let map = new THREE.CanvasTexture(canvas);
  map.colorSpace = THREE.SRGBColorSpace;
  return new THREE.MeshStandardMaterial({
    name: `print-${name}`,
    map,
  });
}

/**
 * @param {number} width
 * @param {number} height
 * @param {string} background
 */
export function createCanvas(width, height, background) {
  let canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  let ctx = canvas.getContext('2d');
  ctx.fillStyle = background;
  ctx.fillRect(0, 0, width, height);
  return {
    canvas,
    ctx,
  };
}
