import { ImsBaseClass, ImsEvents } from '../../lib/ImsBaseClass.js';
import { template } from './template.js';
import { shadowCss } from './styles.js';
import { loadSourceData } from '../../lib/loadSourceData.js';
import { ResizeController } from '../../lib/ResizeController.js';
import { imsCtxName } from '../../lib/imsCtxName.js';
import '../../lib/globalDataCtx.js';
import '../hotspots/index.js';

export class ImsViewer extends ImsBaseClass {

  /** The only option of the viewer itself, the rest belongs to the loaded widget */
  dataClass = class {
    dispatchEvents = false;
  };

  init$ = {
    urlTpl: 'https://cdn.jsdelivr.net/npm/immersive-media-spots@{{version}}/{{imsType}}/+esm',
    hasHistory: false,
    fullscreen: false,
    onBack: () => this.goBack(),
    onHome: () => this.goHome(),
    onFs: () => {
      this.$[imsCtxName + '/fullscreen'] = !this.$[imsCtxName + '/fullscreen'];
    },
    onHotspotNavigate: (/** @type {HotspotSpot} */ spot) => {
      let hotspots = spot.targetHotspotsData || '';
      if (spot.targetSrcData === this.$.srcData && hotspots === (this.$.hotspots || '')) {
        return;
      }
      this.#history.push({
        srcData: this.$.srcData,
        hotspots: this.$.hotspots || '',
      });
      this.$.hasHistory = true;
      this.$.hotspots = hotspots;
      this.$.srcData = spot.targetSrcData;
    },
  };

  /** @type {{ srcData: string, hotspots: string }[]} */
  #history = [];

  initCallback() {
    // Skip super.initCallback() — viewer has its own loading flow
    this.overrideDataAttrs();
    ResizeController.add(this, () => this.onResize());
    this.sub('srcData', async (srcDataUrl) => {
      if (!srcDataUrl) return;
      await this.#loadWidget(srcDataUrl, this.$.hotspots);
    });
  }

  /** Only the last requested widget is shown */
  #loadId = 0;

  /**
   * @param {string} srcDataUrl
   * @param {string} [hotspotsUrl]
   */
  async #loadWidget(srcDataUrl, hotspotsUrl) {
    let loadId = ++this.#loadId;
    let oldWidget = this.querySelector(':scope > *');
    if (oldWidget) {
      await this.#fadeOut(oldWidget);
      if (loadId !== this.#loadId) return;
    }
    this.innerHTML = '';

    try {
      let srcData = await loadSourceData(srcDataUrl);
      this.srcData = {
        dispatchEvents: srcData.dispatchEvents,
      };
      let overrideVersion = this.getAttribute('version');
      let urlStr = this.$.urlTpl
        .replaceAll('{{version}}', overrideVersion || srcData.version || 'latest')
        .replaceAll('{{imsType}}', srcData.imsType);
      await import(urlStr);
      if (loadId !== this.#loadId) return;
      this.#showWidget(srcData, hotspotsUrl, !!oldWidget);
    } catch (error) {
      if (loadId !== this.#loadId) return;
      this.onError(error);
      this.emit(ImsEvents.ERROR, { error });
    }
  }

  /**
   * @param {any} srcData
   * @param {string} hotspotsUrl
   * @param {boolean} fadeIn
   */
  #showWidget(srcData, hotspotsUrl, fadeIn) {
    let imsTypeEl = document.createElement(`ims-${srcData.imsType}`);
    let elAttributes = [...this.attributes];
    let castAttr = elAttributes.find(attr => attr.name === 'cast-next');
    if (castAttr) {
      let castAttrIndex = elAttributes.indexOf(castAttr);
      elAttributes = elAttributes.slice(castAttrIndex + 1, elAttributes.length);
      elAttributes.forEach(attr => {
        imsTypeEl.setAttribute(attr.name, attr.value);
      });
    }
    let blob = new Blob([JSON.stringify(srcData)], {
      type: 'application/json',
    });
    let url = URL.createObjectURL(blob);
    imsTypeEl.setAttribute('src-data', url);

    if (fadeIn) {
      imsTypeEl.setAttribute('fading-in', '');
    }
    this.appendChild(imsTypeEl);

    if (hotspotsUrl) {
      let hotEl = document.createElement('ims-hotspots');
      hotEl.setAttribute('src-data', hotspotsUrl);
      imsTypeEl.appendChild(hotEl);
    }

    if (fadeIn) {
      requestAnimationFrame(() => {
        imsTypeEl.removeAttribute('fading-in');
      });
    }
  }

  /**
   * @param {Element} el
   * @returns {Promise<void>}
   */
  #fadeOut(el) {
    return new Promise((resolve) => {
      el.addEventListener('transitionend', () => resolve(), { once: true });
      el.setAttribute('fading-out', '');
      setTimeout(resolve, 500);
    });
  }

  goBack() {
    let prev = this.#history.pop();
    if (!prev) return;
    this.$.hasHistory = this.#history.length > 0;
    this.$.hotspots = prev.hotspots;
    this.$.srcData = prev.srcData;
  }

  goHome() {
    if (!this.#history.length) return;
    let first = this.#history[0];
    this.#history.length = 0;
    this.$.hasHistory = false;
    this.$.hotspots = first.hotspots;
    this.$.srcData = first.srcData;
  }

  destroyCallback() {
    this.#loadId++;
    ResizeController.remove(this);
  }
}

ImsViewer.template = template;
ImsViewer.shadowStyles = shadowCss;

ImsViewer.bindAttributes({
  'src-data': 'srcData',
  'url-template': 'urlTpl',
  'hotspots': 'hotspots',
});

ImsViewer.reg('ims-viewer');

export default ImsViewer;