import { ImsBaseClass, ImsEvents } from '../../lib/ImsBaseClass.js';
import { template } from './template.js';
import { shadowCss } from './styles.js';
import { loadSourceData } from '../../lib/loadSourceData.js';
import { ResizeController } from '../../lib/ResizeController.js';
import { imsCtxName } from '../../lib/imsCtxName.js';
import { NavGraph } from './NavGraph.js';
import '../../lib/globalDataCtx.js';
import '../hotspots/index.js';

/** With a path in these values the module URL would lead to other code */
const MODULE_URL_VALUE = /^[\w.^~-]+$/;

/**
 * @param {any} srcData
 * @param {'version' | 'imsType'} key
 * @returns {string}
 */
function getModuleUrlValue(srcData, key) {
  let value = String(srcData[key]);
  if (!MODULE_URL_VALUE.test(value)) {
    throw new Error(`Wrong "${key}" in the config: ${value}`);
  }
  return value;
}

export class ImsViewer extends ImsBaseClass {

  /** The only option of the viewer itself, the rest belongs to the loaded widget */
  dataClass = class {
    dispatchEvents = false;
  };

  init$ = {
    urlTpl: 'https://cdn.jsdelivr.net/npm/immersive-media-spots@{{version}}/{{imsType}}/+esm',
    hasHistory: false,
    hasLinks: false,
    isGraphOpen: false,
    /** The player of a video service is shown, nothing may lie over it */
    isPlayerOpen: false,
    navGraph: new NavGraph(),
    fullscreen: false,
    onBack: () => this.goBack(),
    onHome: () => this.goHome(),
    toggleGraph: () => this.toggleGraph(),
    onClosePlayer: () => this.#closePlayer(),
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
      this.$.isGraphOpen = false;
      await this.#loadWidget(srcDataUrl, this.$.hotspots);
    });
    this.sub('isGraphOpen', (isOpen) => {
      if (isOpen) {
        this.#closePlayer();
      }
    });
    this.sub('isPlayerOpen', (isOpen) => {
      this.toggleAttribute('player', isOpen);
    });
    this.addEventListener('keydown', (e) => {
      if (e.key === 'Escape') {
        this.$.isGraphOpen = false;
      }
    });
  }

  #closePlayer() {
    /** @type {any} */ (this.firstElementChild)?.closePlayer?.();
  }

  /** Only the last requested widget is shown */
  #loadId = 0;

  /**
   * @param {string} srcDataUrl
   * @param {string} [hotspotsUrl]
   */
  async #loadWidget(srcDataUrl, hotspotsUrl) {
    let loadId = ++this.#loadId;
    let node = this.$.navGraph.open(srcDataUrl, hotspotsUrl);
    this.#closePlayer();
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
      let version = this.getAttribute('version')
        || (srcData.version ? getModuleUrlValue(srcData, 'version') : 'latest');
      let urlStr = this.$.urlTpl
        .replaceAll('{{version}}', version)
        .replaceAll('{{imsType}}', getModuleUrlValue(srcData, 'imsType'));
      await import(urlStr);
      if (loadId !== this.#loadId) return;
      node.imsType = srcData.imsType;
      node.isVisited = true;
      this.#addLinks(node, srcData.markers);
      this.#showWidget(srcData, node, !!oldWidget);
    } catch (error) {
      if (loadId !== this.#loadId) return;
      this.onError(error);
      this.emit(ImsEvents.ERROR, { error });
    }
  }

  /**
   * @param {import('./NavGraph.js').NavGraphNode} node
   * @param {(HotspotSpot | ImsMapMarker)[]} links
   */
  #addLinks(node, links) {
    this.$.navGraph.addLinks(node, links);
    this.$.hasLinks ||= node.links.size > 0;
    this.notify('navGraph');
  }

  /**
   * @param {any} srcData
   * @param {import('./NavGraph.js').NavGraphNode} node
   * @param {boolean} fadeIn
   */
  #showWidget(srcData, node, fadeIn) {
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
    imsTypeEl.addEventListener('ims-player-toggle', (/** @type {CustomEvent<boolean>} */ e) => {
      this.$.isPlayerOpen = e.detail;
    });
    this.appendChild(imsTypeEl);

    if (node.hotspots) {
      let hotEl = /** @type {import('../hotspots/index.js').ImsHotspots} */ (document.createElement('ims-hotspots'));
      hotEl.setAttribute('src-data', node.hotspots);
      imsTypeEl.appendChild(hotEl);
      hotEl.sub('spots', (spots) => this.#addLinks(node, spots));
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

  toggleGraph() {
    this.$.isGraphOpen = !this.$.isGraphOpen;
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