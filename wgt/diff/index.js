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
    hasFilters: false,
    filtersOn: false,
    toggleFilters: () => {
      this.toggleFilters();
    },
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
    this.$.hasFilters = !!this.srcData.filters?.some(Boolean);
    this.$.filtersOn = this.$.hasFilters;
    this.toggleAttribute('vertical', this.$.isVertical);
    this.#loadImages();
  }

  #redraw() {
    this.#layers.forEach((layer) => {
      layer.hidden = !this.$.filtersOn;
    });
    if (this.$.filtersOn) {
      this.#drawFiltered(this.#currentIdx, this.#share);
    } else if (this.$.mode === 'onion') {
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
    ctx.save();
    ctx.beginPath();
    ctx.rect(splitX, splitY, w - splitX, h - splitY);
    ctx.clip();
    ctx.clearRect(0, 0, w, h);
    ctx.drawImage(img2, ...this.#fitRect(img2, w, h));
    ctx.restore();
  }

  /**
   * Keeps the image proportions inside the canvas
   *
   * @param {HTMLImageElement} img
   * @param {number} w
   * @param {number} h
   * @returns {[number, number, number, number]}
   */
  #fitRect(img, w, h) {
    let scale = Math.min(w / img.width, h / img.height);
    let width = img.width * scale;
    let height = img.height * scale;
    return [
      (w - width) / 2,
      (h - height) / 2,
      width,
      height,
    ];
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

  /** @type {HTMLCanvasElement[]} */
  #layers = [];

  #createLayers() {
    this.#layers = [
      document.createElement('canvas'),
      document.createElement('canvas'),
    ];
    this.#layers.forEach((layer) => {
      layer.setAttribute('layer', '');
    });
    this.shadowRoot.prepend(...this.#layers);
  }

  /**
   * Safari has no filters inside a canvas, so each image gets its own element with a CSS filter.
   * The main canvas stays above them for the pointer events and the plugins.
   *
   * @param {number} idx
   * @param {number} k - share coefficient 0..1
   */
  #drawFiltered(idx, k) {
    let images = this.#images.slice(idx, idx + 2);
    if (images.length < 2) return;
    if (!this.#layers.length) {
      this.#createLayers();
    }

    let { width, height } = images[0];
    this.canvas.width = width;
    this.canvas.height = height;
    this.#layers.forEach((layer, layerIdx) => {
      let img = images[layerIdx];
      let rect = this.#fitRect(img, width, height);
      if (this.$.mode === 'onion') {
        rect = [0, 0, width, height];
      }
      layer.width = width;
      layer.height = height;
      layer.getContext('2d').drawImage(img, ...rect);
      layer.style.filter = this.srcData.filters[idx + layerIdx] || '';
    });

    let [first, second] = this.#layers;
    let split = `${k * 100}%`;
    let rest = `${100 - k * 100}%`;
    if (this.$.mode === 'onion') {
      first.style.clipPath = 'inset(0)';
      second.style.clipPath = 'inset(0)';
    } else if (this.$.isVertical) {
      first.style.clipPath = `inset(0 0 ${rest} 0)`;
      second.style.clipPath = `inset(${split} 0 0 0)`;
    } else {
      first.style.clipPath = `inset(0 ${rest} 0 0)`;
      second.style.clipPath = `inset(0 0 0 ${split})`;
    }
    second.style.opacity = this.$.mode === 'onion' ? `${k}` : '';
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

  /** Toggle between the filtered and the original images */
  toggleFilters() {
    this.$.filtersOn = this.$.hasFilters && !this.$.filtersOn;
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
