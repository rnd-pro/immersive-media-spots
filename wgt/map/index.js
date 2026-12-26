import { ImsBaseClass } from '../../lib/ImsBaseClass.js';
import { ImsMapData } from './ImsMapData.js';
import { template } from './template.js';
import { styles } from './styles.js';
import '../../lib/ims-button.js';
import { LeafletMap, TileLayer, Marker, DivIcon } from 'leaflet';

// Keep in sync with the exact leaflet version in package.json.
const LEAFLET_CSS_URL = 'https://cdn.jsdelivr.net/npm/leaflet@2.0.0-beta.6/dist/leaflet.css';

/** @type {CSSStyleSheet | null} */
let leafletSheet = null;

async function getLeafletSheet() {
  if (leafletSheet) return leafletSheet;
  let res = await fetch(LEAFLET_CSS_URL);
  let cssText = await res.text();
  leafletSheet = new CSSStyleSheet();
  leafletSheet.replaceSync(cssText);
  return leafletSheet;
}

const PIN_SVG = `<svg xmlns="http://www.w3.org/2000/svg" width="25" height="41" viewBox="0 0 25 41">
  <path d="M12.5 0C5.6 0 0 5.6 0 12.5C0 21.9 12.5 41 12.5 41S25 21.9 25 12.5C25 5.6 19.4 0 12.5 0Z" fill="currentColor" stroke="#fff" stroke-width="1.5"/>
  <circle cx="12.5" cy="12.5" r="5" fill="#fff"/>
</svg>`;

/**
 * @param {string} color
 * @returns {DivIcon}
 */
function createPinIcon(color) {
  let pin = document.createElement('div');
  pin.innerHTML = PIN_SVG;
  pin.style.color = color;
  return new DivIcon({
    html: pin,
    className: 'ims-map-pin',
    iconSize: [25, 41],
    iconAnchor: [12, 41],
    popupAnchor: [1, -34],
  });
}

/**
 * @param {ImsMapCredit} credit
 * @returns {string} HTML with the text escaped
 */
function buildCreditHtml({ text, url }) {
  let link = document.createElement('a');
  link.textContent = text;
  link.href = url || '';
  let isWebLink = url && ['http:', 'https:'].includes(link.protocol);
  return isWebLink ? link.outerHTML : link.innerHTML;
}

export class ImsMap extends ImsBaseClass {

  dataClass = ImsMapData;

  init$ = {
    credit: '',
    onZoomIn: () => this.onZoomIn(),
    onZoomOut: () => this.onZoomOut(),
  }

  /** @type {any} */
  #map = null;

  /** Invisible markers at the places of anchored spots, Leaflet moves them also while the zoom is animated @type {Map<string, any>} */
  #anchorMarkers = new Map();

  async init() {
    let sheet = await getLeafletSheet();
    if (!this.shadowRoot.adoptedStyleSheets.includes(sheet)) {
      this.shadowRoot.adoptedStyleSheets = [
        ...this.shadowRoot.adoptedStyleSheets,
        sheet,
      ];
    }
    this.#map?.remove();
    this.#anchorMarkers.clear();

    let container = this.ref.mapContainer;
    let center = this.srcData.center || [0, 0];
    let zoom = this.srcData.zoom ?? 13;
    let tileUrl = this.srcData.tileUrl || 'https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png';

    this.#map = new LeafletMap(container, {
      center,
      zoom,
      minZoom: this.srcData.minZoom ?? 1,
      maxZoom: this.srcData.maxZoom ?? 18,
      attributionControl: false,
      zoomControl: false,
    });

    let tiles = new TileLayer(tileUrl).addTo(this.#map);
    // Leaflet supplies the credit that the OSM license requires for its tiles
    this.$.credit = [
      tiles.getAttribution(),
      ...this.srcData.attribution.map(buildCreditHtml),
    ].filter(Boolean).join(' | ');

    if (this.srcData.markers?.length) {
      for (let m of this.srcData.markers) {
        let opts = {};
        if (m.color) {
          opts.icon = createPinIcon(m.color);
        }
        /** @type {any} */
        let marker = new Marker([m.lat, m.lng], opts).addTo(this.#map);
        let popup = this.#createPopup(m, () => marker.closePopup());
        if (popup.hasChildNodes()) {
          marker.bindPopup(popup, {
            closeButton: false,
            minWidth: 40,
          });
        }
      }
    }

    this.$.progress = 100;
  }

  /**
   * @param {ImsMapMarker} m
   * @param {() => void} close
   * @returns {HTMLElement} empty when the marker has nothing to show
   */
  #createPopup(m, close) {
    let popup = document.createElement('div');
    popup.className = 'ims-map-popup';
    if (m.label) {
      let label = document.createElement('span');
      label.textContent = m.label;
      popup.append(label);
    }
    if (m.url || m.targetSrcData || m.action || m.api) {
      // On a CDN each widget has its own copy of the class, and only the first copy is registered
      let button = document.createElement('ims-button');
      button.setAttribute('icon', 'right');
      if (m.label) {
        button.setAttribute('aria-label', m.label);
      }
      popup.append(button);
      popup.addEventListener('click', () => {
        this.#onMarkerAction(m);
        close();
      });
    }
    return popup;
  }

  /**
   * @param {ImsMapMarker} m
   */
  #onMarkerAction(m) {
    if (m.action) {
      this.$['^' + m.action]?.();
    }
    if (m.targetSrcData) {
      this.$['^onHotspotNavigate']?.(m);
    }
    if (m.url) {
      window.open(m.url, '_blank');
    }
    if (m.api) {
      for (let [method, args] of Object.entries(m.api)) {
        if (typeof this[method] === 'function') {
          let callArgs = Array.isArray(args) ? args : [args];
          this[method](...callArgs);
        }
      }
    }
  }

  onResize() {
    super.onResize();
    this.#map?.invalidateSize();
  }

  /** @param {HotspotMapAnchor} anchor */
  #getAnchorMarker({ lat, lng }) {
    let key = `${lat} ${lng}`;
    let marker = this.#anchorMarkers.get(key);
    if (!marker) {
      marker = new Marker([lat, lng], {
        icon: new DivIcon({
          className: '',
          iconSize: [0, 0],
        }),
        interactive: false,
        keyboard: false,
      }).addTo(this.#map);
      this.#anchorMarkers.set(key, marker);
    }
    return marker;
  }

  /**
   * @param {HotspotMapAnchor} anchor
   * @returns {{ x: number, y: number } | null}
   */
  getAnchorPosition(anchor) {
    if (!this.#map) {
      return null;
    }
    let box = this.ref.mapContainer.getBoundingClientRect();
    let point = this.#getAnchorMarker(anchor).getElement().getBoundingClientRect();
    let place = {
      x: (point.x - box.x) / box.width,
      y: (point.y - box.y) / box.height,
    };
    return Object.values(place).every((value) => value >= 0 && value <= 1) ? place : null;
  }

  /**
   * @param {{ x: number, y: number }} place - shares of the map size
   * @returns {HotspotMapAnchor | null}
   */
  getAnchor({ x, y }) {
    if (!this.#map) {
      return null;
    }
    let box = this.ref.mapContainer.getBoundingClientRect();
    let { lat, lng } = this.#map.containerPointToLatLng([x * box.width, y * box.height]);
    return {
      lat: Number(lat.toFixed(6)),
      lng: Number(lng.toFixed(6)),
    };
  }

  /**
   * @param {number} lat
   * @param {number} lng
   */
  panTo(lat, lng) {
    this.#map?.panTo([lat, lng]);
  }

  /** @param {number} level */
  setZoom(level) {
    this.#map?.setZoom(level);
  }

  onZoomIn() {
    this.#map?.zoomIn();
  }

  onZoomOut() {
    this.#map?.zoomOut();
  }

  destroyCallback() {
    super.destroyCallback();
    this.#map?.remove();
    this.#map = null;
    this.#anchorMarkers.clear();
  }
}

ImsMap.shadowStyles = styles;
ImsMap.template = template;

ImsMap.reg('ims-map');

export default ImsMap;
