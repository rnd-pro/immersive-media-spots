import { ImsBaseClass, ImsEvents } from '../../lib/ImsBaseClass.js';
import { ImsPanoData } from './ImsPanoData.js';
import { PanoRenderer } from './PanoRenderer.js';
import { getPanoWidth } from './getPanoWidth.js';
import { template } from './template.js';
import { styles } from './styles.js';
import { imsCtxName } from '../../lib/imsCtxName.js';
import { fitVariant } from '../../lib/getVariantFit.js';

/**
 * @param {string} url
 * @returns {Promise<HTMLImageElement>}
 */
function loadImage(url) {
  return new Promise((resolve, reject) => {
    let image = new Image();
    // WebGL draws only the images that the page may read
    image.crossOrigin = 'anonymous';
    image.onload = () => resolve(image);
    image.onerror = reject;
    image.src = url;
  });
}

export class ImsPano extends ImsBaseClass {

  dataClass = ImsPanoData;

  init$ = {
    manual: false,
    onPlayPause: () => {
      this.$.manual = !this.$.manual;
      this.ref.toolbar.$.playStateIcon = this.$.manual ? 'play' : 'manual';
    },
  }

  /** @type {PanoRenderer} */
  #renderer = null;
  #frameId = 0;
  #fov = 0;
  /** Width of the picture for the sharpest view so far */
  #neededWidth = 0;
  #sharpenTimer = 0;

  #userInteracting = false;
  #onPointerDownMouseX = 0;
  #onPointerDownMouseY = 0;
  #lon = 0;
  #lat = 0;

  get #maxFov() {
    return this.srcData.fov || 80;
  }

  #animate = () => {
    this.#frameId = requestAnimationFrame(this.#animate);
    if (!(this.#userInteracting || this.$.manual)) {
      this.#lon += 0.1;
    }

    this.#lat = Math.max( -85, Math.min(85, this.#lat));
    this.#renderer.render(this.#lon, this.#lat, this.#fov);
  }

  #onPointerMove = (e) =>{
    if (!e.isPrimary) return;
    this.#lon = ( this.#onPointerDownMouseX - e.clientX ) * 0.1 + this.#onPointerDownLon;
    this.#lat = ( e.clientY - this.#onPointerDownMouseY ) * 0.1 + this.#onPointerDownLat;
  }

  #onPointerUp = (e) => {
    if (!e.isPrimary) return;
    this.#userInteracting = false;
    document.removeEventListener('pointermove', this.#onPointerMove);
    document.removeEventListener('pointerup', this.#onPointerUp);
  }

  #onPointerDownLon = 0;
  #onPointerDownLat = 0;
  #onPointerDown = (e) => {
    if (!e.isPrimary) return;

    this.#userInteracting = true;

    this.#onPointerDownMouseX = e.clientX;
    this.#onPointerDownMouseY = e.clientY;

    this.#onPointerDownLon = this.#lon;
    this.#onPointerDownLat = this.#lat;

    document.addEventListener('pointermove', this.#onPointerMove);
    document.addEventListener('pointerup', this.#onPointerUp);
  }

  #onDocumentMouseWheel = (e) => {
    if (!this.$[imsCtxName + '/fullscreen']) {
      return;
    }
    e.preventDefault();
    this.setFov(this.#fov + e.deltaY * 0.05);
  }

  #fitCanvas() {
    let { width, height } = this.getBoundingClientRect();
    this.canvas.width = Math.floor(width * window.devicePixelRatio);
    this.canvas.height = Math.floor(height * window.devicePixelRatio);
  }

  onResize = () => {
    this.#fitCanvas();
    super.onResize();
    this.setFov(this.#maxFov);
  }

  getVariant() {
    let width = fitVariant(this.srcData.variants, this.#neededWidth);
    return width >= this.#neededWidth ? width.toString() : '';
  }

  #updateNeededWidth() {
    let width = getPanoWidth(this.getBoundingClientRect().height, this.#fov);
    this.#neededWidth = Math.max(this.#neededWidth, width);
    this.fillSrcVariantList();
  }

  /** Replaces the picture when the view needs a larger one */
  #sharpen = async () => {
    let renderer = this.#renderer;
    let [shownUrl] = this.srcData.srcList;
    this.#updateNeededWidth();
    let [url] = this.srcData.srcList;
    if (url === shownUrl) {
      return;
    }
    let image = await loadImage(url).catch(() => null);
    if (image && renderer === this.#renderer && url === this.srcData.srcList[0]) {
      renderer.setImage(image);
    }
  }

  async init() {
    this.#dispose();
    // The renderer is replaced when the widget gets new data, and cleared when it is removed
    let renderer = new PanoRenderer(this.canvas);
    this.#renderer = renderer;
    this.#fitCanvas();
    this.#fov = this.#maxFov;
    this.#neededWidth = 0;
    this.#updateNeededWidth();
    // The position is a percentage of the image width, and the image center is at 0 degrees
    this.lookAt((this.srcData.startPosition - 50) * 3.6, 0);
    if (this.srcData.autoplay) {
      this.ref.toolbar.$.playStateIcon = 'manual';
    } else {
      this.$.manual = true;
      this.ref.toolbar.$.playStateIcon = 'play';
    }
    this.style.touchAction = 'none';
    this.addEventListener('pointerdown', this.#onPointerDown);
    this.addEventListener('wheel', this.#onDocumentMouseWheel);

    let imageUrl = this.srcData.srcList[0];
    let image = await loadImage(imageUrl).catch(() => null);
    if (renderer !== this.#renderer) {
      return;
    }
    if (image) {
      renderer.setImage(image);
    } else {
      let error = new Error(`Panorama image failed to load: ${imageUrl}`);
      this.onError(error);
      this.emit(ImsEvents.ERROR, { error });
    }
    this.#animate();
    this.#sharpen();
    this.$.progress = 100;
  }

  get hotspotState() {
    return { yaw: ((this.#lon % 360) + 360) % 360, pitch: this.#lat };
  }

  get pictureRect() {
    return this.canvas?.getBoundingClientRect() || null;
  }

  /**
   * @param {HotspotPanoAnchor} anchor
   * @returns {{ x: number, y: number } | null}
   */
  getAnchorPosition({ yaw, pitch }) {
    return this.#renderer?.getPlace(yaw, pitch) ?? null;
  }

  /**
   * @param {{ x: number, y: number }} place - shares of the picture size
   * @returns {HotspotPanoAnchor | null}
   */
  getAnchor(place) {
    if (!this.#renderer) {
      return null;
    }
    let { yaw, pitch } = this.#renderer.getAngles(place);
    return {
      yaw: Number(yaw.toFixed(2)),
      pitch: Number(pitch.toFixed(2)),
    };
  }

  /**
   * Set the camera look direction
   * @param {number} lon - longitude in degrees
   * @param {number} lat - latitude in degrees
   */
  lookAt(lon, lat) {
    this.#lon = lon;
    this.#lat = lat;
  }

  /**
   * Set the field of view
   * @param {number} deg - FOV in degrees
   */
  setFov(deg) {
    this.#fov = Math.max(10, Math.min(this.#maxFov, deg));
    clearTimeout(this.#sharpenTimer);
    if (this.#frameId) {
      this.#sharpenTimer = window.setTimeout(this.#sharpen, 300);
    }
  }

  /** Toggle auto-rotation */
  toggleAutoRotate() {
    this.$.onPlayPause();
  }

  #dispose() {
    cancelAnimationFrame(this.#frameId);
    this.#frameId = 0;
    clearTimeout(this.#sharpenTimer);
    this.#renderer?.destroy();
    this.#renderer = null;
  }

  destroyCallback() {
    super.destroyCallback();
    this.#dispose();
    document.removeEventListener('pointermove', this.#onPointerMove);
    document.removeEventListener('pointerup', this.#onPointerUp);
  }
}

ImsPano.shadowStyles = styles;
ImsPano.template = template;

ImsPano.reg('ims-pano');

export default ImsPano;