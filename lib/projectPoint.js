/**
 * Place of a scene point on the rendered picture.
 *
 * @param {import('three').PerspectiveCamera} camera
 * @param {import('three').Vector3} point - gets changed
 * @returns {{ x: number, y: number } | null} - shares of the picture size, null for a point outside of the picture
 */
export function projectPoint(camera, point) {
  camera.updateMatrixWorld();
  let { x, y, z } = point.project(camera);
  // The depth is out of range for the points behind the camera
  if ([x, y, z].some((value) => Math.abs(value) > 1)) {
    return null;
  }
  return {
    x: (x + 1) / 2,
    y: (1 - y) / 2,
  };
}
