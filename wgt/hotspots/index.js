import Symbiote, { html, css } from '@symbiotejs/symbiote';
import { loadSourceData } from '../../lib/loadSourceData.js';
import { openUrl } from '../../lib/openUrl.js';
import { styles } from './styles.js';

/** The whole overlay */
const FULL_AREA = {
  x: 0,
  y: 0,
  width: 1,
  height: 1,
};

export class ImsHotspots extends Symbiote {

  init$ = {
    /** The viewer collects links from it */
    spots: [],
  };

  /** @type {HotspotSpot[]} */
  #spotDefs = [];

  /** @type {HTMLElement} */
  #hostWidget = null;

  /** @type {number} */
  #rafId = 0;

  initCallback() {
    this.hidden = true;
    this.sub('^ready', (val) => {
      this.hidden = !val;
    });
    this.sub('srcData', async (url) => {
      if (!url) return;
      try {
        let data = await loadSourceData(url);
        if (!this.isConnected || url !== this.$['srcData']) return;
        this.#spotDefs = data.spots || [];
        this.$.spots = this.#spotDefs;
        this.#render();
        this.#startStateLoop();
      } catch (error) {
        console.error(`[IMS] Error in <${this.localName}>:`, error);
        this.#emit('ims-error', { error });
      }
    });
  }

  /**
   * @param {string} eventName
   * @param {any} detail
   */
  #emit(eventName, detail) {
    this.dispatchEvent(new CustomEvent(eventName, {
      detail,
      bubbles: true,
      composed: true,
    }));
  }

  #render() {
    let container = this.shadowRoot;
    container.querySelectorAll('.spot').forEach((el) => el.remove());
    for (let spot of this.#spotDefs) {
      let el = document.createElement('button');
      el.type = 'button';
      el.className = 'spot';
      el.part = 'spot';
      el.dataset.id = spot.id;
      el.textContent = spot.label || '';
      if (spot.color) {
        el.style.setProperty('--spot-accent', spot.color);
      }
      el.addEventListener('click', () => this.#onSpotClick(spot));
      container.appendChild(el);
    }
  }

  /**
   * @param {HotspotSpot} spot
   */
  #onSpotClick(spot) {
    this.#emit('ims-hotspot-click', spot);
    if (spot.emit) {
      this.#emit(spot.emit, spot);
    }
    if (spot.action) {
      let bound = this.$['^' + spot.action];
      if (typeof bound === 'function') {
        bound();
      } else {
        let host = this.#getHostWidget();
        if (host && typeof host[spot.action] === 'function') {
          host[spot.action]();
        }
      }
    }
    if (spot.targetSrcData) {
      this.$['^onHotspotNavigate']?.(spot);
    }
    if (spot.url) {
      openUrl(spot.url);
    }
  }

  #getHostWidget() {
    if (this.#hostWidget) return this.#hostWidget;
    let parent = this.parentElement;
    if (parent && parent.tagName.startsWith('IMS-')) {
      this.#hostWidget = parent;
    }
    return this.#hostWidget;
  }

  /** Place of the host picture inside the overlay, in shares of the overlay size */
  #getPictureArea() {
    let picture = /** @type {any} */ (this.#getHostWidget())?.pictureRect;
    let box = this.getBoundingClientRect();
    if (!picture || !box.width || !box.height) return FULL_AREA;
    return {
      x: (picture.x - box.x) / box.width,
      y: (picture.y - box.y) / box.height,
      width: picture.width / box.width,
      height: picture.height / box.height,
    };
  }

  /** @returns {Record<string, number>} */
  #getHostState() {
    let host = this.#getHostWidget();
    if (!host || !host.isConnected) return {};
    return /** @type {any} */ (host).hotspotState || {};
  }

  #startStateLoop() {
    cancelAnimationFrame(this.#rafId);
    let update = () => {
      this.#updateSpots();
      this.#rafId = requestAnimationFrame(update);
    };
    this.#rafId = requestAnimationFrame(update);
  }

  #updateSpots() {
    let state = this.#getHostState();
    let area = this.#getPictureArea();
    /** @type {NodeListOf<HTMLElement>} */
    let spotEls = this.shadowRoot.querySelectorAll('.spot');
    spotEls.forEach((el, i) => {
      let def = this.#spotDefs[i];
      if (!def) return;
      let position = this.#getPosition(def, state);
      el.toggleAttribute('visible', !!position && this.#checkVisibility(def, state));
      if (position) {
        el.style.left = `${(area.x + position.x * area.width) * 100}%`;
        el.style.top = `${(area.y + position.y * area.height) * 100}%`;
      }
    });
  }

  /**
   * @param {HotspotSpot} def
   * @param {Record<string, number>} state
   * @returns {{ x: number, y: number } | null} - shares of the picture size, null when there is no place for the spot
   */
  #getPosition(def, state) {
    let host = /** @type {any} */ (this.#getHostWidget());
    if (def.anchor && host?.getAnchorPosition) {
      return host.getAnchorPosition(def.anchor);
    }
    if (def.keyframes) {
      let stateKey = def.stateKey || Object.keys(state)[0] || 'frame';
      return this.#interpolateKeyframes(def.keyframes, state[stateKey] ?? 0);
    }
    return def.x === undefined ? null : {
      x: def.x,
      y: def.y,
    };
  }

  /**
   * @param {HotspotSpot} def
   * @param {Record<string, number>} state
   * @returns {boolean}
   */
  #checkVisibility(def, state) {
    if (!def.visible) return true;

    for (let [key, val] of Object.entries(def.visible)) {
      let stateVal = state[key];
      if (stateVal === undefined) continue;
      if (Array.isArray(val)) {
        if (stateVal < val[0] || stateVal > val[1]) return false;
      } else {
        if (Math.round(stateVal) !== val) return false;
      }
    }
    return true;
  }

  /**
   * @param {HotspotKeyframes} keyframes
   * @param {number} stateVal
   * @returns {{ x: number, y: number }}
   */
  #interpolateKeyframes(keyframes, stateVal) {
    /** @type {Map<number, { x: number, y: number }>} */
    let map = new Map();
    for (let [k, v] of Object.entries(keyframes)) {
      map.set(Number(k), v);
    }
    let keys = [...map.keys()].sort((a, b) => a - b);
    if (!keys.length) return { x: 0, y: 0 };

    if (stateVal <= keys[0]) return map.get(keys[0]);
    if (stateVal >= keys[keys.length - 1]) return map.get(keys[keys.length - 1]);

    let lo = keys[0];
    let hi = keys[keys.length - 1];
    for (let i = 0; i < keys.length - 1; i++) {
      if (stateVal >= keys[i] && stateVal <= keys[i + 1]) {
        lo = keys[i];
        hi = keys[i + 1];
        break;
      }
    }

    let t = (stateVal - lo) / (hi - lo);
    let from = map.get(lo);
    let to = map.get(hi);
    return {
      x: from.x + (to.x - from.x) * t,
      y: from.y + (to.y - from.y) * t,
    };
  }

  destroyCallback() {
    cancelAnimationFrame(this.#rafId);
    this.#hostWidget = null;
  }
}

ImsHotspots.bindAttributes({
  'src-data': 'srcData',
});

ImsHotspots.shadowStyles = styles;
ImsHotspots.template = html`<slot></slot>`;

ImsHotspots.reg('ims-hotspots');

export default ImsHotspots;
