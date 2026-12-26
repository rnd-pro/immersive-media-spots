import { Raycaster, Vector2 } from 'three';

/**
 * The reverse of `projectPoint()`: a ray from the camera through a place of the rendered picture.
 *
 * @param {import('three').PerspectiveCamera} camera
 * @param {{ x: number, y: number }} place - shares of the picture size
 * @returns {Raycaster}
 */
export function castRay(camera, { x, y }) {
  let raycaster = new Raycaster();
  camera.updateMatrixWorld();
  raycaster.setFromCamera(new Vector2(x * 2 - 1, 1 - y * 2), camera);
  return raycaster;
}
