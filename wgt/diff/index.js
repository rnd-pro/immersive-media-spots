import { ImsBaseClass } from '../../lib/ImsBaseClass.js';
import { DIFF_STYLES } from './styles.js';
import { DIFF_TPL } from './template.js';
import { ImsDiffData } from './ImsDiffData.js';
import { ImageReader } from '../../lib/ImageReader.js';

class ImsDiff extends ImsBaseClass {

  dataClass = ImsDiffData;

  /** @type {HTMLImageElement[]} */
  #images = [];

  init$ = {
    mode: 'slider',
    hasPairs: false,
    animating: false,
    isVertical: false,
    toggleMode: () => {
      this.toggleMode();
    },
    toggleOrientation: () => {
      this.toggleOrientation();
    },
    toggleAnimate: () => {
      this.toggleAnimate();
    },
    prevPair: () => {
      if (this.#currentIdx > 0) {
        this.goTo(this.#currentIdx - 1);
      }
    },
    nextPair: () => {
      let max = Math.max(0, this.#images.length - 2);
      if (this.#currentIdx < max) {
        this.goTo(this.#currentIdx + 1);
      }
    },
  };

  /** @type {number} */
  #currentIdx = 0;
  /** @type {number} */
  #share = 0.5;
  /** @type {number} */
  #animRafId = 0;

  #imageReader = new ImageReader();

  #loadImages() {
    this.#imageReader.read(this.#images, this.srcData.srcList, (progress) => {
      this.$.progress = progress;
      if (progress === 100) {
        this.#start();
      }
    });
  }

  onResize() {
    super.onResize();
    this.#loadImages();
  }

  init() {
    this.stopAnimate();
    this.#imageReader.clear();
    this.#currentIdx = 0;
    this.$.progress = 0;
    this.$.mode = this.srcData.mode || 'slider';
    this.$.isVertical = this.srcData.orientation === 'vertical';
    this.#share = (this.srcData.startPosition ?? 50) / 100;
    this.$.hasPairs = this.srcData.srcList.length > 2;
    this.toggleAttribute('vertical', this.$.isVertical);
    this.#loadImages();
  }

  #redraw() {
    if (this.$.mode === 'onion') {
      this.#drawOnion(this.#currentIdx, this.#share);
    } else {
      this.#drawSlider(this.#currentIdx, this.#share);
    }
    // The canvas size depends on the drawn image, so the slider goes last
    this.#updateSlider();
    this.onRender();
  }

  #updateSlider() {
    if (!this.ref.slider) return;
    if (this.$.mode === 'onion') {
      this.ref.slider.style.display = 'none';
    } else {
      this.ref.slider.style.display = '';
      if (this.$.isVertical) {
        this.ref.slider.style.left = '';
        this.ref.slider.style.top = `${this.#share * this.canvas.clientHeight + this.canvas.offsetTop}px`;
      } else {
        this.ref.slider.style.top = '';
        this.ref.slider.style.left = `${this.#share * this.canvas.clientWidth + this.canvas.offsetLeft}px`;
      }
    }
  }

  // --- Interaction handlers ---

  #mMoveHandler = (e) => {
    e.preventDefault();
    if (e.type === 'touchmove') {
      e = e.touches[0];
    }
    let rect = this.canvas.getBoundingClientRect();
    let share = this.$.isVertical
      ? (e.clientY - rect.top) / rect.height
      : (e.clientX - rect.left) / rect.width;
    this.#share = Math.max(0, Math.min(1, share));
    this.#redraw();
  }

  #mUpHandler = () => {
    this.canvas.removeEventListener('mousemove', this.#mMoveHandler);
    this.canvas.removeEventListener('touchmove', this.#mMoveHandler);
  }

  #mDownHandler = () => {
    this.canvas.addEventListener('mousemove', this.#mMoveHandler);
    this.canvas.addEventListener('mouseup', this.#mUpHandler);
    this.canvas.addEventListener('touchmove', this.#mMoveHandler);
    this.canvas.addEventListener('touchend', this.#mUpHandler);
  }

  #mOutHandler = () => {
    this.canvas.removeEventListener('mousemove', this.#mMoveHandler);
    this.canvas.removeEventListener('touchmove', this.#mMoveHandler);
  }

  #start() {
    this.#redraw();
    this.canvas.addEventListener('mousedown', this.#mDownHandler);
    this.canvas.addEventListener('mouseout', this.#mOutHandler);
    this.canvas.addEventListener('touchstart', this.#mDownHandler);
    this.canvas.addEventListener('touchend', this.#mUpHandler);
  }

  // --- Draw methods ---

  /**
   * @param {number} idx
   * @param {number} k - share coefficient 0..1
   */
  #drawSlider(idx, k) {
    let img1 = this.#images[idx];
    let img2 = this.#images[idx + 1];
    if (!img1 || !img2) return;

    let w = img1.width;
    let h = img1.height;
    this.canvas.width = w;
    this.canvas.height = h;

    let ctx = this.ctx2d;
    ctx.drawImage(img1, 0, 0, w, h);

    let splitX = this.$.isVertical ? 0 : Math.round(w * k);
    let splitY = this.$.isVertical ? Math.round(h * k) : 0;
    let scale = Math.min(w / img2.width, h / img2.height);
    let w2 = img2.width * scale;
    let h2 = img2.height * scale;
    ctx.save();
    ctx.beginPath();
    ctx.rect(splitX, splitY, w - splitX, h - splitY);
    ctx.clip();
    ctx.clearRect(0, 0, w, h);
    ctx.drawImage(img2, (w - w2) / 2, (h - h2) / 2, w2, h2);
    ctx.restore();
  }

  /**
   * @param {number} idx
   * @param {number} opacity - 0..1
   */
  #drawOnion(idx, opacity) {
    let img1 = this.#images[idx];
    let img2 = this.#images[idx + 1];
    if (!img1 || !img2) return;

    let w = img1.width;
    let h = img1.height;
    this.canvas.width = w;
    this.canvas.height = h;

    this.ctx2d.globalAlpha = 1;
    this.ctx2d.drawImage(img1, 0, 0, w, h);
    this.ctx2d.globalAlpha = opacity;
    this.ctx2d.drawImage(img2, 0, 0, w, h);
    this.ctx2d.globalAlpha = 1;
  }

  // --- Animation ---

  #animStartTime = 0;

  #animLoop = (timestamp) => {
    if (!this.$.animating) return;
    if (!this.#animStartTime) this.#animStartTime = timestamp;
    let elapsed = timestamp - this.#animStartTime;
    let speed = this.srcData.animateSpeed || 2000;
    let cycle = (elapsed % (speed * 2)) / speed;
    this.#share = cycle <= 1 ? cycle : 2 - cycle;
    this.#redraw();
    this.#animRafId = requestAnimationFrame(this.#animLoop);
  }

  /** Start animated sweep */
  startAnimate() {
    this.$.animating = true;
    this.#animStartTime = 0;
    this.#animRafId = requestAnimationFrame(this.#animLoop);
  }

  /** Stop animated sweep */
  stopAnimate() {
    this.$.animating = false;
    cancelAnimationFrame(this.#animRafId);
  }

  /** Toggle animated sweep */
  toggleAnimate() {
    if (this.$.animating) {
      this.stopAnimate();
    } else {
      this.startAnimate();
    }
  }

  // --- Public API ---

  get hotspotState() {
    return { share: this.#share * 100 };
  }

  /**
   * Set the diff split position
   * @param {number} percent - share percentage (0-100)
   */
  setShare(percent) {
    let k = Math.max(0, Math.min(100, percent)) / 100;
    this.#share = k;
    this.#redraw();
  }

  /**
   * Go to a specific diff pair
   * @param {number} index - pair index (0-based)
   */
  goTo(index) {
    let max = Math.max(0, this.#images.length - 2);
    this.#currentIdx = Math.max(0, Math.min(index, max));
    this.#share = 0.5;
    this.#redraw();
  }

  /**
   * Set comparison mode
   * @param {'slider' | 'onion'} mode
   */
  setMode(mode) {
    this.$.mode = mode;
    this.#redraw();
  }

  /** Toggle between slider and onion modes */
  toggleMode() {
    this.$.mode = this.$.mode === 'slider' ? 'onion' : 'slider';
    this.#redraw();
  }

  /** Toggle orientation between horizontal and vertical */
  toggleOrientation() {
    this.$.isVertical = !this.$.isVertical;
    this.toggleAttribute('vertical', this.$.isVertical);
    this.#redraw();
  }

  destroyCallback() {
    super.destroyCallback();
    this.stopAnimate();
    this.#imageReader.clear();
    this.canvas.removeEventListener('mousedown', this.#mDownHandler);
    this.canvas.removeEventListener('mouseout', this.#mOutHandler);
    this.canvas.removeEventListener('touchstart', this.#mDownHandler);
    this.canvas.removeEventListener('touchend', this.#mUpHandler);
    this.canvas.removeEventListener('touchmove', this.#mMoveHandler);
  }

}

ImsDiff.shadowStyles = DIFF_STYLES;
ImsDiff.template = DIFF_TPL;

ImsDiff.reg('ims-diff');

export default ImsDiff;
export { ImsDiff, ImsDiffData }
