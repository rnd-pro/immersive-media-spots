import Symbiote, { css } from '@symbiotejs/symbiote';
import { kebabToCamel, UID } from '@symbiotejs/symbiote/utils';
import { ResizeController } from './ResizeController.js';
import { FullscreenMgr } from './FullscreenMgr.js';
import { loadSourceData } from './loadSourceData.js';
import { getVariantFit } from './getVariantFit.js';
import { validateConfig } from './validateConfig.js';
import { ImsPreloader } from './ims-preloader.js';
import { imsCtxName } from './imsCtxName.js';
export * from './globalDataCtx.js';

/**
 * @typedef {Partial<import('../wgt/diff/ImsDiffData.js').ImsDiffData 
 * & import('../wgt/gallery/ImsGalleryData.js').ImsGalleryData 
 * & import('../wgt/pano/ImsPanoData.js').ImsPanoData 
 * & import('../wgt/spinner/ImsSpinnerData.js').ImsSpinnerData
 * & import('../wgt/video/ImsVideoData.js').ImsVideoData
 * & import('../wgt/model/ImsModelData.js').ImsModelData
 * & import('../wgt/audio/ImsAudioData.js').ImsAudioData
 * & import('../wgt/map/ImsMapData.js').ImsMapData>} ImsData
 */

/** @enum {string} */
export const ImsEvents = {
  LOAD: 'ims-load',
  READY: 'ims-ready',
  ERROR: 'ims-error',
  RESIZE: 'ims-resize',
  DESTROY: 'ims-destroy',
};

/**
 * @typedef {Object} ImsPlugin
 * @property {string} name
 * @property {(widget: ImsBaseClass) => void} [onInit]
 * @property {(widget: ImsBaseClass) => void} [onReady]
 * @property {(widget: ImsBaseClass) => void} [onResize]
 * @property {(widget: ImsBaseClass) => void} [onDestroy]
 * @property {(widget: ImsBaseClass, canvas: HTMLCanvasElement, ctx: CanvasRenderingContext2D) => void} [onRender]
 */

const COMMON_STYLES = css`
:host {
  -webkit-tap-highlight-color: transparent;
}
`;

export class ImsBaseClass extends Symbiote {

  /** @param {string | CSSStyleSheet} styles */
  static set shadowStyles(styles) {
    super.shadowStyles = COMMON_STYLES;
    this.addShadowStyles(styles);
  }

  /** @type {ImsPlugin[]} */
  static plugins = [];

  /**
   * Register a plugin for this widget class
   * @param {ImsPlugin} plugin
   */
  static use(plugin) {
    if (!this.plugins.includes(plugin)) {
      this.plugins = [...this.plugins, plugin];
    }
  }

  /** @returns {ImsPlugin[]} */
  get #plugins() {
    return /** @type {typeof ImsBaseClass} */ (this.constructor).plugins;
  }

  /**
   * @param {String} uid 
   * @param {String | Number} variant 
   */
  #makeUrl(uid, variant) {
    return this.srcData.urlTemplate.replaceAll('{UID}', uid)
    .replaceAll('{VARIANT}', variant.toString());
  }

  constructor() {
    super();
    this.add$({
      progress: 0,
      ready: false,
      onFs: () => {
        let fsTarget = this.closest('ims-viewer') || this;
        this.$[imsCtxName + '/fsTarget'] = fsTarget;
        this.$[imsCtxName + '/fullscreen'] = !this.$[imsCtxName + '/fullscreen'];
      },
    });
  }

  /** @type {ImsData} */
  override = {};

  /** @type {Object} */
  #srcData = {};
  set srcData(srcData) {
    // Programmatic setter: if there is something to replace, reinit with new data
    if (this.#hasData && srcData) {
      let data = this.#mergeData(srcData);
      this.#applyData(data).catch((error) => {
        if (data === this.srcData && !this.#isDestroyed) {
          this.#reportError(error);
        }
      });
    } else {
      this.#srcData = srcData;
    }
  }

  /** @type {ImsData} */
  get srcData() {
    return this.#srcData;
  }

  /** @type {boolean} */
  #initialized = false;

  /** @type {boolean} */
  #hasData = false;

  /** A removed widget cannot be used again: Symbiote drops its state */
  #isDestroyed = false;

  /** @type {ImsPreloader} */
  #preloader = null;

  // --- Events ---

  /**
   * Events are off until the `dispatchEvents` option turns them on.
   *
   * @param {string} eventName
   * @param {any} [detail]
   */
  emit(eventName, detail) {
    // The HTML attribute also covers errors that happen before the config is read
    let isEnabled = this.override.dispatchEvents ?? this.srcData?.dispatchEvents;
    if (!isEnabled) {
      return;
    }
    this.dispatchEvent(new CustomEvent(eventName, {
      detail,
      bubbles: true,
      composed: true,
    }));
  }

  // --- Lifecycle hooks ---

  /** Called before data loading starts */
  beforeLoad() {}

  /** Called after srcData is loaded and init() completes */
  onReady() {}

  /**
   * Called on error during data loading
   * @param {Error} error
   */
  onError(error) {
    console.error(`[IMS] Error in <${this.localName}>:`, error);
  }

  onResize() {
    this.#updateRect();
    this.fillSrcVariantList();
    this.#plugins.forEach((p) => p.onResize?.(this));
    this.emit(ImsEvents.RESIZE, { rect: this.rect });
  }

  /** Widgets call it after each draw pass on a 2D canvas */
  onRender() {
    this.#plugins.forEach((p) => p.onRender?.(this, this.canvas, this.ctx2d));
  }

  #updateRect() {
    this.rect = (this.canvas || this).getBoundingClientRect();
  }

  dataClass = null;

  /** @returns {Record<string, number>} */
  get hotspotState() {
    return {};
  }

  /**
   * Place of the picture on the page. Hotspots are placed relative to it, or to the whole widget without it.
   *
   * @returns {DOMRect | null}
   */
  get pictureRect() {
    return null;
  }

  init() {}

  /** @type {CanvasRenderingContext2D} */
  #ctx2d;
  get ctx2d() {
    this.#ctx2d = this.#ctx2d || this.canvas.getContext('2d');
    return this.#ctx2d;
  }

  fillSrcVariantList() {
    if (this.srcData?.urlTemplate && this.srcData?.cdnIdList?.length) {
      let variant = this.srcData.maxVariantName || 'max';
      if (this.srcData.imsType !== 'pano' && this.srcData.variants?.length) {
        if (this.srcData.imsType === 'spinner') {
          variant = getVariantFit(this.srcData.variants, this, 1).toString();
        } else {
          variant = getVariantFit(this.srcData.variants, this).toString();
        }
      }
      this.srcData.srcList = this.srcData.cdnIdList.map((uid) => {
        return this.#makeUrl(uid, variant);
      });
    }
  }

  // --- Lazy loading ---

  /** @type {IntersectionObserver | null} */
  #lazyObserver = null;

  #setupLazy() {
    this.#lazyObserver?.disconnect();
    this.#lazyObserver = new IntersectionObserver((entries) => {
      if (entries[0].isIntersecting) {
        this.#lazyObserver.disconnect();
        this.#lazyObserver = null;
        this.#loadData();
      }
    }, { rootMargin: '200px' });
    this.#lazyObserver.observe(this);
  }

  #showPreloader() {
    if (this.#preloader) {
      this.#preloader.removeAttribute('hidden');
    }
  }

  #hidePreloader() {
    if (this.#preloader) {
      this.#preloader.setAttribute('hidden', '');
      let onEnd = () => {
        this.#preloader?.remove();
        this.#preloader = null;
      };
      this.#preloader.addEventListener('transitionend', onEnd, { once: true });
      // Fallback if transition doesn't fire:
      setTimeout(onEnd, 400);
    }
  }

  /**
   * HTML attributes override the config, and the config overrides the defaults of the data class.
   *
   * @param {ImsData} srcData
   * @returns {ImsData}
   */
  #mergeData(srcData) {
    let data = {
      ...srcData,
      ...this.override,
    };
    return this.dataClass ? new this.dataClass(data) : data;
  }

  /** @param {ImsData} srcData */
  async #applyData(srcData) {
    this.#srcData = srcData;
    this.#hasData = true;
    this.#updateRect();
    if (srcData.hideUi) {
      this.setAttribute('no-ui', '');
    }
    this.fillSrcVariantList();
    await this.init();
  }

  async #loadData() {
    let dataUrl = this.$['srcDataUrl'];
    if (!dataUrl) {
      return;
    }
    // Loading and init() take time, the widget can be removed or get another URL meanwhile
    let isOutdated = () => this.#isDestroyed || dataUrl !== this.$['srcDataUrl'];
    this.#showPreloader();
    this.beforeLoad();
    try {
      let srcData = this.#mergeData(await loadSourceData(dataUrl));
      if (isOutdated()) {
        return;
      }
      if (this.dataClass) {
        validateConfig(srcData, new this.dataClass(), this.localName);
      }
      this.#srcData = srcData;
      this.emit(ImsEvents.LOAD, { progress: 0 });
      await this.#applyData(srcData);
      if (isOutdated()) {
        return;
      }
      if (!srcData.autoplay) {
        this.#hidePreloader();
        this.$.ready = true;
      }
      this.#initialized = true;
      this.#plugins.forEach((p) => p.onInit?.(this));
      this.setAttribute('active', '');
      this.onReady();
      this.#plugins.forEach((p) => p.onReady?.(this));
      this.emit(ImsEvents.READY, { srcData });
    } catch (error) {
      if (!isOutdated()) {
        this.#reportError(error);
      }
    }
  }

  /** @param {Error} error */
  #reportError(error) {
    this.#hidePreloader();
    this.onError(error);
    this.emit(ImsEvents.ERROR, { error });
  }

  overrideDataAttrs() {
    if (!this.dataClass) {
      return;
    }
    let dataRef = new this.dataClass();
    [...this.attributes].forEach((attr) => {
      let prop = kebabToCamel(attr.name);
      if (dataRef.hasOwnProperty(prop)) {
        let propVal;
        let attrVal = this.getAttribute(attr.name);
        try {
          propVal = JSON.parse(attrVal);
        } catch(err) {
          let isFlag = attrVal === '' && typeof dataRef[prop] === 'boolean';
          propVal = isFlag || attrVal;
        }
        this.override[prop] = propVal;
      }
    });
  }

  initCallback() {
    /** @type {HTMLCanvasElement} */
    this.canvas = this.ref.canvas || null;
    this.#updateRect();
    this.overrideDataAttrs();
    window.requestAnimationFrame(() => {
      this.overrideDataAttrs();
    });
    
    // Inject preloader unless disabled
    if (!this.hasAttribute('no-preloader')) {
      this.#preloader = /** @type {ImsPreloader} */ (document.createElement('ims-preloader'));
      this.#preloader.setAttribute('hidden', '');
      this.shadowRoot.appendChild(this.#preloader);
    }
    this.sub('progress', (val) => {
      if (val > 0) {
        this.#hidePreloader();
      }
      if (val === 100) {
        this.$.ready = true;
      }
    });

    let isLazy = this.hasAttribute('lazy');
    this.sub('srcDataUrl', (dataUrl) => {
      if (!dataUrl) {
        return;
      }
      if (isLazy && !this.#initialized) {
        this.#setupLazy();
      } else {
        this.#loadData();
      }
    });

    ResizeController.add(this, () => {
      if (this.#hasData) {
        this.onResize();
      }
    });

    if (!FullscreenMgr.supported()) {
      let fsTarget = /** @type {HTMLElement} */ (this.closest('ims-viewer') || this);
      if (FullscreenMgr.cssFallbackBlocked(fsTarget)) {
        this.$[imsCtxName + '/fsHideUnsupported'] = true;
      }
    }
  }

  destroyCallback() {
    ResizeController.remove(this);
    this.#lazyObserver?.disconnect();
    this.#plugins.forEach((p) => p.onDestroy?.(this));
    this.emit(ImsEvents.DESTROY);
    this.#isDestroyed = true;
  }

}

ImsBaseClass.bindAttributes({
  'src-data': 'srcDataUrl',
});

export { UID }
export default ImsBaseClass;