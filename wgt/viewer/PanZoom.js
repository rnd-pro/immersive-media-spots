const MAX_SCALE = 2;

/** Shorter moves of a pointer are clicks, in pixels */
const DRAG_START = 4;

/**
 * @param {number} value
 * @param {number} min
 * @param {number} max
 */
let clamp = (value, min, max) => Math.min(Math.max(value, min), max);

/**
 * Shows the whole content of a view, then the visitor can zoom it with the wheel or a pinch, and drag it.
 * The content stays inside of the paddings of the view.
 */
export class PanZoom {

  #x = 0;
  #y = 0;
  #scale = 1;
  #isFitted = true;

  /** @type {HTMLElement} */
  #view;

  /** @type {HTMLElement} */
  #content;

  /** @type {ResizeObserver} */
  #observer;

  /** @type {Map<number, { x: number, y: number }>} */
  #pointers = new Map();

  /** The last press moved the content, so it is not a click */
  isDragged = false;

  /**
   * @param {HTMLElement} view
   * @param {HTMLElement} content
   */
  constructor(view, content) {
    this.#view = view;
    this.#content = content;
    view.addEventListener('wheel', this.#onWheel);
    view.addEventListener('pointerdown', this.#onPointerDown);
    view.addEventListener('pointermove', this.#onPointerMove);
    view.addEventListener('pointerup', this.#onPointerUp);
    view.addEventListener('pointercancel', this.#onPointerUp);
    this.#observer = new ResizeObserver(() => {
      if (this.#isFitted) {
        this.fit();
      } else {
        this.#place(this.#scale, this.#x, this.#y);
      }
    });
    this.#observer.observe(view);
    this.#observer.observe(content);
  }

  /** Shows the whole content, but not larger than its normal size */
  fit() {
    this.#place(0, 0, 0);
  }

  destroy() {
    this.#observer.disconnect();
  }

  /**
   * @param {number} scale
   * @param {number} x
   * @param {number} y
   */
  #place(scale, x, y) {
    let { paddingTop, paddingRight, paddingBottom, paddingLeft } = getComputedStyle(this.#view);
    let left = parseFloat(paddingLeft);
    let top = parseFloat(paddingTop);
    let width = this.#view.clientWidth - left - parseFloat(paddingRight);
    let height = this.#view.clientHeight - top - parseFloat(paddingBottom);
    let fitScale = Math.min(1, width / this.#content.offsetWidth, height / this.#content.offsetHeight);
    this.#isFitted = scale <= fitScale;
    this.#scale = clamp(scale, fitScale, MAX_SCALE);
    let freeX = width - this.#content.offsetWidth * this.#scale;
    let freeY = height - this.#content.offsetHeight * this.#scale;
    this.#x = this.#isFitted ? left + freeX / 2 : clamp(x, left + Math.min(0, freeX), left + Math.max(0, freeX));
    this.#y = this.#isFitted ? top + freeY / 2 : clamp(y, top + Math.min(0, freeY), top + Math.max(0, freeY));
    this.#content.style.transform = `translate(${this.#x}px, ${this.#y}px) scale(${this.#scale})`;
  }

  /**
   * Zooms the content and moves its point from one place of the view to another
   *
   * @param {number} factor
   * @param {{ x: number, y: number }} from
   * @param {{ x: number, y: number }} [to]
   */
  #change(factor, from, to = from) {
    let rect = this.#view.getBoundingClientRect();
    let scale = Math.min(this.#scale * factor, MAX_SCALE);
    let change = scale / this.#scale;
    this.#place(
      scale,
      to.x - rect.x - (from.x - rect.x - this.#x) * change,
      to.y - rect.y - (from.y - rect.y - this.#y) * change,
    );
  }

  /** @param {WheelEvent} e */
  #onWheel = (e) => {
    e.preventDefault();
    // A pinch on a touchpad comes as a wheel with the Ctrl key and small steps
    this.#change(Math.exp(-e.deltaY * (e.ctrlKey ? 0.01 : 0.002)), e);
  };

  /** Middle point of the pressed pointers and the distance between them */
  #getGrip() {
    let [a, b = a] = this.#pointers.values();
    return {
      x: (a.x + b.x) / 2,
      y: (a.y + b.y) / 2,
      size: Math.hypot(a.x - b.x, a.y - b.y) || 1,
    };
  }

  /** @param {PointerEvent} e */
  #onPointerDown = (e) => {
    if (e.button) return;
    this.#pointers.set(e.pointerId, {
      x: e.x,
      y: e.y,
    });
    this.isDragged = this.#pointers.size > 1;
  };

  /** @param {PointerEvent} e */
  #onPointerMove = (e) => {
    let start = this.#pointers.get(e.pointerId);
    if (!start) return;
    if (!e.buttons) {
      // The release outside of the window can be lost
      this.#pointers.delete(e.pointerId);
      return;
    }
    if (!this.isDragged && Math.hypot(e.x - start.x, e.y - start.y) < DRAG_START) return;
    this.isDragged = true;
    this.#view.setPointerCapture(e.pointerId);
    let from = this.#getGrip();
    this.#pointers.set(e.pointerId, {
      x: e.x,
      y: e.y,
    });
    let to = this.#getGrip();
    this.#change(to.size / from.size, from, to);
  };

  /** @param {PointerEvent} e */
  #onPointerUp = (e) => {
    this.#pointers.delete(e.pointerId);
  };
}
