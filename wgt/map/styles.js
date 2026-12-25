import { css } from '@symbiotejs/symbiote';

export const styles = css`
  :host {
    position: relative;
    display: flex;
    justify-content: center;
    align-items: center;
    height: 100%;
    max-height: 100vh;
    width: 100%;
    max-width: 100vw;
    user-select: none;
    overflow: hidden;
    background-color: var(--color-bg);
    color: var(--color-fg);
  }
  :host([no-ui]) {
    ims-map-toolbar {
      display: none;
    }
  }
  :host([fullscreen]) {
    position: fixed !important;
    top: 0 !important;
    left: 0 !important;
    width: 100% !important;
    height: 100% !important;
    max-width: none !important;
    max-height: none !important;
    z-index: 999999;
  }
  :host([active]:active) ims-map-toolbar {
    opacity: .2;
  }

  [ref="mapContainer"] {
    width: 100%;
    height: 100%;
  }

  .leaflet-container {
    width: 100%;
    height: 100%;
  }

  details[credit] {
    position: absolute;
    top: 10px;
    right: 10px;
    z-index: 10000;
    box-sizing: content-box;
    min-height: 20px;
    margin-left: 10px;
    padding: 2px 24px 2px 0;
    border-radius: 12px;
    background-color: #fff;
    color: #000;
    font: 12px/20px var(--ims-font, system-ui, sans-serif);

    summary {
      position: absolute;
      top: 0;
      right: 0;
      width: 24px;
      height: 24px;
      border-radius: 12px;
      background-image: url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='24' height='24' fill-rule='evenodd' viewBox='0 0 20 20'%3E%3Cpath d='M4 10a6 6 0 1 0 12 0 6 6 0 1 0-12 0m5-3a1 1 0 1 0 2 0 1 1 0 1 0-2 0m0 3a1 1 0 1 1 2 0v3a1 1 0 1 1-2 0'/%3E%3C/svg%3E");
      list-style: none;
      cursor: pointer;

      &::-webkit-details-marker {
        display: none;
      }
    }

    a {
      color: rgba(0, 0, 0, .75);
      text-decoration: none;

      &:hover {
        color: inherit;
        text-decoration: underline;
      }
    }

    &[open] {
      padding: 2px 28px 2px 8px;

      summary {
        background-color: rgba(0, 0, 0, .05);
      }
    }
  }

  .ims-map-pin {
    background: none !important;
    border: none !important;
  }

  .leaflet-popup {
    .leaflet-popup-content-wrapper {
      padding: 0;
      background: none;
      box-shadow: none;
    }

    .leaflet-popup-content {
      margin: 0;
    }

    .leaflet-popup-tip-container {
      display: none;
    }
  }

  .ims-map-popup {
    --color-fg: var(--ims-hotspot-color, #fff);
    --ui-bg: color-mix(in srgb, currentColor 15%, transparent);
    --ui-bg-hover: color-mix(in srgb, currentColor 30%, transparent);
    display: flex;
    justify-content: center;
    align-items: center;
    gap: 10px;
    padding: 8px 14px;
    border-radius: 20px;
    background: var(--ims-hotspot-bg, rgba(0, 0, 0, .6));
    backdrop-filter: blur(4px);
    color: var(--ims-hotspot-color, #fff);
    font: var(--ims-hotspot-font-size, 13px)/1.3 var(--ims-font, system-ui, sans-serif);
    transition: background-color .2s;

    &:has(ims-button) {
      padding: 4px 4px 4px 14px;
      cursor: pointer;

      &:hover {
        --ui-bg: var(--ui-bg-hover);
        background: var(--ims-hotspot-bg-hover, rgba(0, 0, 0, .8));
      }
    }

    &:has(ims-button:only-child) {
      padding: 4px;
    }

    ims-button {
      flex-shrink: 0;
      /* Animated visibility keeps Leaflet from focusing the button when the popup opens */
      transition-property: background-color, transform;
    }
  }
`;
