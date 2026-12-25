import { ImsBaseClass, UID } from '../../lib/ImsBaseClass.js';
import { ImageReader } from '../../lib/ImageReader.js';
import { template } from './template.js';
import { shadowCss } from './styles.js';
import { ImsSpinnerData } from './ImsSpinnerData.js';
import { FrameTrail } from './FrameTrail.js';
import { getPictureRect } from '../../lib/fitPicture.js';

const CURRENT_PLAY_EVENT_NAME = 'ims-current-play';
const DEFAULT_SPEED = new ImsSpinnerData().speed;
/** Drag length for the full turn, px */
const DRAG_LENGTH = 500;
const KEYBOARD_CONTROLS = 'input, textarea, select, button, a, video, audio, [role="button"]';

class ImsSpinner extends ImsBaseClass {

  dataClass = ImsSpinnerData;

  /**
   * The spinner that reacts to the Space key: the last one rendered or played
   * @type {ImsSpinner | null}
   */
  static #keyTarget = null;

  init$ = {
    onPlayPause: () => {
      this.togglePlay();
    },
    onStop: () => {
      this.#showCover();
      this.#currentFrame = this.#startFrameIdx;
      this.#playStatusFlag = false;
      this.ref.toolbar.$.stopIconDisabled = true;
    },
    onZoomIn: () => {
      this.#zoomStepIn();
    },
    onZoomOut: () => {
      this.#zoomOut();
    },
    pause: () => {
      this.pause();
    },
    play: () => {
      this.play();
    },
  }

  /** @type {HTMLImageElement[]} */
  #imgArray = [];
  #imageReader = new ImageReader();
  #trail = new FrameTrail();

  /** @type {CanvasRenderingContext2D} */
  #ctx2d;

  init() {
    if (!this.srcData) return;

    this.#pause();
    this.kill();
    this.#ctx2d = this.canvas.getContext('2d');
    this.currentFrame = this.#startFrameIdx;
    this._directionStep = this.srcData.invertDirection ? -1 : 1;

    if (this.srcData.hideUi) {
      // No play button in this mode, so the playback starts right away
      this.#startLoading();
      this.play();
    } else if (!this.srcData.showCover) {
      this.#startLoading();
      this.setAttribute('active', '');
    } else if (this.srcData.autoplay) {
      this.#startLoading();
    } else {
      this.#showCover();
    }
  }

  /** The config counts frames from 1 */
  get #startFrameIdx() {
    return Math.max(0, (this.srcData?.startFrame || 1) - 1);
  }

  get #speed() {
    return this.srcData.speed || DEFAULT_SPEED;
  }

  #playOnLoad = false;

  #startLoading() {
    window.localStorage.setItem('IMS_CURRENT_PLAY', this.#localUid);
    window.dispatchEvent(new CustomEvent(CURRENT_PLAY_EVENT_NAME, {
      detail: {
        uid: this.#localUid,
      },
    }));
    this.#playOnLoad = !!this.srcData.autoplay;
    this.#loadFrames();
  }

  #loadFrames() {
    this.preview = false;
    this.#trail.clear();
    this.fillSrcVariantList();
    this.#imageReader.read(this.#imgArray, this.srcData.srcList, (progress, idx) => {
      this.$.progress = progress;
      if (idx === this.#currentFrame) {
        this.#showCurrentFrame();
      }
      if (progress === 100 && this.#playOnLoad) {
        this.#play();
      }
    });
  }

  /** @type {HTMLImageElement | null} */
  #picture = null;

  clear() {
    this.#ctx2d.clearRect(0, 0, this.canvas.width, this.canvas.height);
  }

  /**
   * 
   * @param {HTMLImageElement} img 
   */
  drawFrame(img) {
    if (!img.complete) {
      return;
    }
    this.clear();
    this.#picture = img;
    this.canvas.height = img.height;
    this.canvas.width = img.width;
    if (this.#trail.isEmpty) {
      this.#ctx2d.drawImage(img, 0, 0, img.width, img.height);
    } else {
      this.#trail.draw(this.#ctx2d, img);
    }
    this.onRender();
  }

  /** @type {Number} */
  #currentFrame;
  set currentFrame(/** @type {Number} **/ num) {
    if (num === this.#currentFrame) {
      return;
    }

    if (this.srcData.motionBlur && this._lastLoadedFrame) {
      this.#trail.push(this._lastLoadedFrame, this.#speed * 2, () => this.#showCurrentFrame());
    }
    /** @type {Number} */
    this.#currentFrame = num;
    this.#showCurrentFrame();
  }

  get currentFrame() {
    return this.#currentFrame;
  }

  #showCurrentFrame() {
    let img = this.#imgArray[this.#currentFrame];
    if (img && img.complete) {
      this.removeAttribute('loading');
      this.drawFrame(img);
      this._lastLoadedFrame = img;
    } else {
      this.setAttribute('loading', '');
      if (this._lastLoadedFrame) {
        this.drawFrame(this._lastLoadedFrame);
      }
    }
  }

  get hotspotState() {
    return { frame: this.#currentFrame };
  }

  get pictureRect() {
    return this.#picture && getPictureRect(this.canvas, this.#picture);
  }

  #drawPreviewImage() {
    let src = this.srcData?.coverUrl || this.srcData?.srcList?.[this.#startFrameIdx] || this.srcData?.srcList?.[0];
    if (!src) {
      return;
    }
    let previewImage = document.createElement('img');
    previewImage.src = src;
    previewImage.onload = () => {
      this.drawFrame(previewImage);
    };
  }

  #showCover() {
    this.preview = true;
    this.#zoomOut();
    this.kill();
    this.$.progress = 0;
    this.removeAttribute('active');
    this.#drawPreviewImage();
  }

  /** @type {Boolean} */
  #_psFlagLoc;

  set #playStatusFlag(/** @type {Boolean} */ val) {
    if (this.#_psFlagLoc === val) {
      return;
    }

    /** @type {Boolean} */
    this.#_psFlagLoc = val;
    if (val) {
      this.ref.toolbar.$.playStateIcon = 'manual';
      this.ref.toolbar.$.stopIconDisabled = false;
      this.setAttribute('active', '');
    } else {
      this.ref.toolbar.$.playStateIcon = 'play';
    }
  }

  get #playStatusFlag() {
    return this.#_psFlagLoc;
  }

  /** @type {Number} */
  #playInterval;

  /** The playback has reached the last frame in its direction */
  get #isTurnOver() {
    return this._directionStep < 0 ? this.currentFrame <= 0 : this.currentFrame >= this.#imgArray.length - 1;
  }

  #rewind() {
    this.currentFrame = this._directionStep < 0 ? this.#imgArray.length - 1 : 0;
  }

  #play() {
    ImsSpinner.#keyTarget = this;
    this.#playStatusFlag = true;
    if (this.preview) {
      this.#startLoading();
    }
    this.#playOnLoad = false;
    if (this.#playInterval) {
      window.clearInterval(this.#playInterval);
    }
    if (!this.srcData.isCycled && this.#imgArray.length && this.#isTurnOver) {
      this.#rewind();
    }
    this.#playInterval = window.setInterval(() => {
      if (!this.#imgArray.length) return;
      if (!this.#isTurnOver) {
        this.currentFrame += this._directionStep;
      } else if (this.srcData.isCycled) {
        this.#rewind();
      } else {
        // Unlike the public pause(), it leaves the dragging on
        this.#pause();
      }
    }, this.#speed);
  }

  togglePlay() {
    if (this.#playStatusFlag) {
      this.#pause();
      this.removeAttribute('active');
    } else {
      this.#play();
      this.setAttribute('active', '');
    }
  }

  #pause() {
    this.#playStatusFlag = false;
    this.#playOnLoad = false;
    clearInterval(this.#playInterval);
  }

  /** Start playback */
  play() {
    this.#play();
    this.setAttribute('active', '');
  }

  /** Pause playback */
  pause() {
    this.#pause();
    this.removeAttribute('active');
  }

  /**
   * Jump to a specific frame
   * @param {number} n - frame index (0-based)
   */
  goToFrame(n) {
    let max = this.#imgArray.length - 1;
    this.currentFrame = Math.max(0, Math.min(n, max));
  }

  #setCanvasTransforms() {
    window.requestAnimationFrame(() => {
      this.canvas.style.transform = `scale(${this._zoomLevel}) translate(${this._panX}px, ${this._panY}px)`;
    });
  }

  #zoomStepIn() {
    if (!this._zoomLevel) {
      this._zoomLevel = 1;
    }
    this._zoomLevel += 0.2;
    this._panX = 0;
    this._panY = 0;
    this.#setCanvasTransforms();
    if (!this._zoomPanHandler) {
      this._zoomPanHandler = (e) => {
        let rect = this.getBoundingClientRect();
        this._panX = Math.round((rect.left + (rect.width / 2) - e.clientX) / (10 / this._zoomLevel));
        this._panY = Math.round((rect.top + (rect.height / 2) - e.clientY) / (10 / this._zoomLevel));
        this.#setCanvasTransforms();
      };
    }
    this.addEventListener('mousemove', this._zoomPanHandler);
  }

  #zoomOut() {
    this._zoomLevel = 1;
    this._panX = 0;
    this._panY = 0;
    this.canvas.style.transform = 'none';
    this.removeEventListener('mousemove', this._zoomPanHandler);
  }

  onResize() {
    super.onResize();
    if (this.preview) {
      if (!this.srcData?.coverUrl) {
        this.#drawPreviewImage();
      }
      return;
    }
    this.#loadFrames();
  }

  #moveHandler = (e) => {
    if (e.touches) {
      e.preventDefault();
      e.movementX = e.touches[ 0 ].clientX - (this._touchStartX || e.touches[ 0 ].clientX);
      e.movementY = e.touches[ 0 ].clientY - (this._touchStartY || e.touches[ 0 ].clientY);
      this._touchStartX = e.touches[ 0 ].clientX;
      this._touchStartY = e.touches[ 0 ].clientY;
    }
    this._collectedMovement += e.movementX;
  };

  #removeMoveListeners() {
    window.removeEventListener('mousemove', this.#moveHandler);
    window.removeEventListener('mouseup', this.#moveEndHandler);
    window.removeEventListener('touchmove', this.#moveHandler);
    window.removeEventListener('touchend', this.#moveEndHandler);
    window.removeEventListener('touchcancel', this.#moveEndHandler);
  }

  #moveEndHandler = () => {
    this.#removeMoveListeners();
    this._moveInProgress = false;
    this._collectedMovement = (this._collectedMovement + this._lastCollectedMovement) / 2;
    this._inertiaFactor = 0.92;
  };

  #intervalInit = () => {
    clearInterval(this._moveInterval);
    // A slow drag moves less than a frame per tick, the rest goes to the next tick
    let rest = 0;
    this._moveInterval = setInterval(() => {
      let count = this.#imgArray.length;
      let shift = (count - 1) * this._collectedMovement / DRAG_LENGTH;
      if (this._moveInProgress) {
        shift += rest;
        rest = shift - Math.round(shift);
      }
      let frame = this.currentFrame + Math.round(shift) * this._directionStep;
      if (this.srcData.isCycled) {
        frame = (frame % count + count) % count || 0;
      }
      this.currentFrame = Math.max(0, Math.min(frame, count - 1));
      if (this._moveInProgress) {
        this._lastCollectedMovement = this._collectedMovement;
        this._collectedMovement = 0;
      } else {
        if (Math.abs(this._collectedMovement) < 0.6) {
          clearInterval(this._moveInterval);
        } else {
          this._collectedMovement = this._collectedMovement * this._inertiaFactor;
        }
      }
    }, this.#speed / 2);
  };

  #moveStartHandler = (e) => {
    if (this.preview) {
      return;
    }
    this.#pause();
    this._moveInProgress = true;
    if (e.touches) {
      this._touchStartX = e.touches[ 0 ].clientX;
      this._touchStartY = e.touches[ 0 ].clientY;
    }

    window.addEventListener('mousemove', this.#moveHandler);
    window.addEventListener('mouseup', this.#moveEndHandler);
    window.addEventListener('touchmove', this.#moveHandler, { passive: false });
    window.addEventListener('touchend', this.#moveEndHandler);
    window.addEventListener('touchcancel', this.#moveEndHandler);

    this._collectedMovement = 0;

    this.#intervalInit();
  };

  #localUid = UID.generate();

  #yieldPlayback() {
    if (this.srcData?.multiplePlay || !this.#playStatusFlag) {
      return;
    }
    this.#showCover();
    this.#playStatusFlag = false;
  }

  #storageHandler = (e) => {
    if (e.key === 'IMS_CURRENT_PLAY' && window.localStorage.getItem('IMS_CURRENT_PLAY') !== this.#localUid) {
      this.#yieldPlayback();
    }
  };

  #currentPlayHandler = (e) => {
    if (e['detail'].uid !== this.#localUid) {
      this.#yieldPlayback();
    }
  };

  /** @param {KeyboardEvent} e */
  #keyHandler = (e) => {
    if (e.code !== 'Space' || ImsSpinner.#keyTarget !== this) {
      return;
    }
    let isPageControl = e.composedPath().some((/** @type {any} */ el) => {
      return el.isContentEditable || el.matches?.(KEYBOARD_CONTROLS);
    });
    if (!isPageControl) {
      this.togglePlay();
    }
  };

  renderCallback() {

    this.ref.sensor.onmousedown = this.#moveStartHandler;
    this.ref.sensor.addEventListener('touchstart', this.#moveStartHandler);

    ImsSpinner.#keyTarget = this;
    window.addEventListener('keyup', this.#keyHandler);
    window.addEventListener('storage', this.#storageHandler);
    window.addEventListener(CURRENT_PLAY_EVENT_NAME, this.#currentPlayHandler);
  }

  kill() {
    this.#imageReader.clear();
    this.#trail.clear();
    this._lastLoadedFrame = null;
    clearInterval(this.#playInterval);
    clearInterval(this._moveInterval);
  }

  destroyCallback() {
    super.destroyCallback();
    this.kill();
    this.#imgArray = [];
    this.#removeMoveListeners();
    if (ImsSpinner.#keyTarget === this) {
      ImsSpinner.#keyTarget = null;
    }
    window.removeEventListener('keyup', this.#keyHandler);
    window.removeEventListener('storage', this.#storageHandler);
    window.removeEventListener(CURRENT_PLAY_EVENT_NAME, this.#currentPlayHandler);
  }
}

ImsSpinner.shadowStyles = shadowCss;
ImsSpinner.template = template;
ImsSpinner.reg('ims-spinner');

export { ImsSpinner, ImsSpinnerData }
export default ImsSpinner;

