/**
 * The smallest variant that is not smaller than the size, or the largest one
 *
 * @param {String[]} variants
 * @param {Number} size
 */
export function fitVariant(variants, size) {
  let numberVars = variants.filter((vnt) => {
    return !Number.isNaN(parseFloat(vnt));
  }).map((v) => {
    return parseFloat(v);
  }).sort((a, b) => {
    return b - a;
  });
  let variantFit = numberVars.pop();
  while (numberVars.length && (variantFit < size)) {
    variantFit = numberVars.pop();
  }
  return variantFit;
}

/**
 * 
 * @param {String[]} variants 
 * @param {Element} element 
 * @param {Number} [dpr] Device pixel ratio
 */
export function getVariantFit(variants, element, dpr = window.devicePixelRatio || 1) {
  /** @type {DOMRect} */
  let rect = element.getBoundingClientRect();
  return fitVariant(variants, Math.max(rect.width, rect.height) * dpr);
}