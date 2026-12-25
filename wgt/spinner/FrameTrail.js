/** Shares of the current frame and the frames shown before it */
const WEIGHTS = [
  0.4,
  0.3,
  0.2,
  0.1,
];

/** Motion blur: blends the current frame with the frames shown before it */
export class FrameTrail {

  /**
   * The newest first
   * @type {HTMLImageElement[]}
   */
  #frames = [];
  #timer;

  get isEmpty() {
    return !this.#frames.length;
  }

  /**
   * @param {HTMLImageElement} img - the frame that is about to be replaced
   * @param {number} timeout - the movement is over when no frame comes within this time, ms
   * @param {() => void} onStop - called with the trail already empty, to draw a sharp frame
   */
  push(img, timeout, onStop) {
    clearTimeout(this.#timer);
    this.#frames = [
      img,
      ...this.#frames,
    ].slice(0, WEIGHTS.length - 1);
    this.#timer = setTimeout(() => {
      this.clear();
      onStop();
    }, timeout);
  }

  /**
   * @param {CanvasRenderingContext2D} ctx - context of an empty canvas
   * @param {HTMLImageElement} img
   */
  draw(ctx, img) {
    let frames = [
      img,
      ...this.#frames,
    ];
    ctx.save();
    // The shares add up to 1, so the colors and the transparency are averaged without losses
    ctx.globalCompositeOperation = 'lighter';
    WEIGHTS.forEach((weight, idx) => {
      ctx.globalAlpha = weight;
      ctx.drawImage(frames[idx] || frames.at(-1), 0, 0, img.width, img.height);
    });
    ctx.restore();
  }

  clear() {
    clearTimeout(this.#timer);
    this.#frames = [];
  }
}
