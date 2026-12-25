import { createErrorPlaceholder } from './createErrorPlaceholder.js';

// TODO: startFrame support
export class ImageReader {

  /** @type {Map<HTMLImageElement, { url: String, loaded: Boolean }>} */
  #requests = new Map();

  /**
   * Repeated calls reuse the images and request only the changed URLs.
   *
   * @param {HTMLImageElement[]} resultArr
   * @param {String[]} imgSrcArr
   * @param {(progress: number, idx: number) => void} progressHandler - Called once per image, loaded or failed
   */
  read(resultArr, imgSrcArr, progressHandler) {
    let requests = this.#requests;
    let total = imgSrcArr.length;
    let settledCount = 0;
    resultArr.length = total;

    /** @param {number} idx */
    let settle = (idx) => {
      if (requests !== this.#requests) {
        return;
      }
      settledCount++;
      progressHandler?.(Math.floor(100 * settledCount / total), idx);
    };

    imgSrcArr.forEach((url, idx) => {
      let img = resultArr[idx];
      if (!requests.has(img)) {
        img = new Image();
        resultArr[idx] = img;
        requests.set(img, {
          url: '',
          loaded: false,
        });
      }
      let request = requests.get(img);
      img.onload = () => {
        request.loaded = true;
        settle(idx);
      };
      img.onerror = () => {
        console.error(`[IMS ImageReader] Failed to load image: ${url}`);
        requests.delete(img);
        let placeholder = createErrorPlaceholder(idx);
        resultArr[idx] = placeholder;
        placeholder.decode().catch(() => {}).then(() => settle(idx));
      };
      if (request.url !== url) {
        request.url = url;
        request.loaded = false;
        img.src = url;
      } else if (request.loaded) {
        settle(idx);
      }
    });
  }

  clear() {
    this.#requests.forEach((request, img) => {
      img.onload = null;
      img.onerror = null;
      img.src = '';
    });
    this.#requests = new Map();
  }
}
