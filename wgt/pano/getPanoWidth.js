/** Sizes of a picture usually double, so the nearest one has at least 70% of the needed width */
const SHARPNESS = 0.7;

/** More pixels are hardly visible on phones, but the picture is several times heavier */
const MAX_DENSITY = 2;

/**
 * Width of a 360° picture that looks sharp in the center of the view
 *
 * @param {number} height - of the view in CSS pixels
 * @param {number} fov - vertical angle of the view in degrees
 * @param {number} [dpr] - device pixel ratio
 */
export function getPanoWidth(height, fov, dpr = window.devicePixelRatio || 1) {
  let fullTurn = Math.PI * height / Math.tan(fov * Math.PI / 360);
  return fullTurn * Math.min(dpr, MAX_DENSITY) * SHARPNESS;
}
