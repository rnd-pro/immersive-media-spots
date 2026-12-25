/**
 * Fits a picture into a box and keeps its proportions, as `object-fit: contain` does.
 *
 * @param {{ width: number, height: number }} picture
 * @param {number} w - box width
 * @param {number} h - box height
 * @returns {[number, number, number, number]} - x, y, width and height inside the box
 */
export function fitPicture(picture, w, h) {
  let scale = Math.min(w / picture.width, h / picture.height);
  let width = picture.width * scale;
  let height = picture.height * scale;
  return [
    (w - width) / 2,
    (h - height) / 2,
    width,
    height,
  ];
}

/**
 * Place of a picture on the page when its element has `object-fit: contain`.
 *
 * @param {Element} el
 * @param {{ width: number, height: number }} picture
 * @returns {DOMRect | null}
 */
export function getPictureRect(el, picture) {
  if (!picture.width || !picture.height) {
    return null;
  }
  let box = el.getBoundingClientRect();
  let [x, y, width, height] = fitPicture(picture, box.width, box.height);
  return new DOMRect(box.x + x, box.y + y, width, height);
}
