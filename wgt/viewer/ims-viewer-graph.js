import Symbiote, { html, css } from '@symbiotejs/symbiote';
import { loadSourceData } from '../../lib/loadSourceData.js';
import { PanZoom } from './PanZoom.js';

/** How far a line between two objects of one column goes to the side, in pixels */
const LOOP_SIZE = 30;

/**
 * @param {HTMLElement} from
 * @param {HTMLElement} to
 */
function createLine(from, to) {
  let [left, right] = from.offsetLeft <= to.offsetLeft ? [from, to] : [to, from];
  let isLoop = left.offsetLeft === right.offsetLeft;
  let x1 = left.offsetLeft + left.offsetWidth;
  let y1 = left.offsetTop + left.offsetHeight / 2;
  let x2 = isLoop ? right.offsetLeft + right.offsetWidth : right.offsetLeft;
  let y2 = right.offsetTop + right.offsetHeight / 2;
  let middle = isLoop ? Math.max(x1, x2) + LOOP_SIZE : (x1 + x2) / 2;
  return `M${x1} ${y1}C${middle} ${y1} ${middle} ${y2} ${x2} ${y2}`;
}

export class ImsViewerGraph extends Symbiote {

  init$ = {
    items: [],
    lines: '',
    currentLines: '',
  };

  /** Objects whose type is loaded or on the way @type {Set<import('./NavGraph.js').NavGraphNode>} */
  #requested = new Set();

  /** @type {PanZoom} */
  #panZoom;

  /** @returns {import('./NavGraph.js').NavGraph} */
  get #graph() {
    return this.$['^navGraph'];
  }

  get #buttons() {
    return [...this.querySelectorAll('button')];
  }

  initCallback() {
    this.#panZoom = new PanZoom(this, this.ref.content);
    this.sub('^isGraphOpen', (isOpen) => {
      this.hidden = !isOpen;
      this.#update();
      if (isOpen) {
        this.#panZoom.fit();
      }
    });
    this.sub('^navGraph', () => this.#update());
    this.addEventListener('click', (e) => {
      // A press of a key is a click without a pointer
      if (this.#panZoom.isDragged && e.detail) return;
      let button = /** @type {HTMLElement} */ (e.target).closest('button');
      let node = this.#graph.nodes[this.#buttons.indexOf(button)];
      this.$['^isGraphOpen'] = false;
      if (node) {
        this.$['^onHotspotNavigate']({
          targetSrcData: node.srcData,
          targetHotspotsData: node.hotspots,
        });
      }
    });
  }

  #update() {
    if (this.hidden) return;
    this.#render();
    this.#loadTypes();
  }

  #render() {
    let { nodes, current } = this.#graph;
    let columns = this.#graph.getColumns();
    let maxLength = Math.max(...columns.map((column) => column.length));
    this.$.items = nodes.map((node) => {
      let column = columns[node.depth];
      // Each object takes two rows, so shorter columns can be centered
      let row = maxLength - column.length + column.indexOf(node) * 2 + 1;
      return {
        label: node.label,
        imsType: node.imsType,
        place: `${row} / ${node.depth + 1} / span 2`,
        isVisited: node.isVisited,
        isCurrent: node === current && 'true',
      };
    });
    this.#drawLines();
  }

  #drawLines() {
    let { nodes, current } = this.#graph;
    let buttons = this.#buttons;
    /** @param {import('./NavGraph.js').NavGraphNode} node */
    let getLines = (node) => [...node.links].map((target) => {
      return createLine(buttons[nodes.indexOf(node)], buttons[nodes.indexOf(target)]);
    });
    // Links in both directions give the same line
    this.$.lines = [...new Set(nodes.flatMap(getLines))].join('');
    this.$.currentLines = current ? getLines(current).join('') : '';
  }

  /** Hotspots do not tell the type of their target, only its config does */
  #loadTypes() {
    for (let node of this.#graph.nodes) {
      if (node.imsType || this.#requested.has(node)) continue;
      this.#requested.add(node);
      loadSourceData(node.srcData).then(({ imsType }) => {
        node.imsType = imsType;
        if (!this.hidden) {
          this.#render();
        }
      }).catch(() => {
        // The viewer reports the error when the visitor opens this object
        this.#requested.delete(node);
      });
    }
  }

  destroyCallback() {
    this.#panZoom.destroy();
  }
}

ImsViewerGraph.rootStyles = css`
ims-viewer-graph {
  --toolbar-height: calc(var(--ui-size, 32px) + 2 * var(--ims-toolbar-padding, 5px));
  position: absolute;
  inset: 0;
  z-index: 10000;
  box-sizing: border-box;
  padding: 12px;
  padding-top: calc(var(--ims-viewer-toolbar-top, 10px) + var(--toolbar-height) + 10px);
  overflow: clip;
  touch-action: none;
  user-select: none;
  background-color: var(--ims-hotspot-bg-hover, rgba(0, 0, 0, .8));
  backdrop-filter: blur(10px);
  color: var(--ims-hotspot-color, #fff);
  font: var(--ims-hotspot-font-size, 13px)/1.2 var(--ims-font, system-ui, sans-serif);
  transition: opacity .2s, visibility .2s;

  &[hidden] {
    opacity: 0;
    visibility: hidden;
  }

  > div {
    position: absolute;
    top: 0;
    left: 0;
    width: max-content;
    transform-origin: 0 0;
  }

  svg {
    position: absolute;
    width: 100%;
    height: 100%;
    overflow: visible;
    fill: none;
    stroke: currentColor;
    stroke-opacity: .3;

    path + path {
      stroke: var(--ims-accent, #08f);
      stroke-width: 2;
      stroke-opacity: 1;
    }
  }

  svg + div {
    display: grid;
    grid-auto-columns: max-content;
    justify-items: start;
    column-gap: 40px;
  }

  button {
    --tint: color-mix(in srgb, currentColor 15%, transparent);
    position: relative;
    display: flex;
    flex-direction: column;
    justify-content: center;
    max-width: 180px;
    margin: 4px 0;
    padding: 6px 14px 6px 26px;
    border: none;
    border-radius: 20px;
    /* The second layer covers the lines behind the object */
    background: linear-gradient(var(--tint), var(--tint)), var(--ims-hotspot-bg-hover, rgba(0, 0, 0, .8));
    color: inherit;
    font: inherit;
    text-align: start;
    cursor: pointer;

    &::before {
      content: '';
      position: absolute;
      top: calc(50% - 4px);
      left: 10px;
      box-sizing: border-box;
      width: 8px;
      height: 8px;
      border: 2px solid var(--ims-accent, #08f);
      border-radius: 50%;
    }

    &[visited]::before {
      background-color: var(--ims-accent, #08f);
    }

    &[aria-current] {
      box-shadow: 0 0 0 2px var(--ims-accent, #08f);
    }

    &:hover {
      --tint: color-mix(in srgb, currentColor 30%, transparent);
    }

    &:focus-visible {
      outline: var(--ims-focus-outline, 2px solid currentColor);
      outline-offset: 2px;
    }

    span + span {
      font-size: .85em;
      opacity: .7;
    }
  }
}
`;

ImsViewerGraph.template = html`
<div ref="content">
  <svg xmlns="http://www.w3.org/2000/svg">
    <path ${{'@d': 'lines'}} />
    <path ${{'@d': 'currentLines'}} />
  </svg>
  <div itemize="items">
    <template>
      <button type="button" ${{'style.gridArea': 'place', '@visited': 'isVisited', '@aria-current': 'isCurrent'}}>
        <span ${{textContent: 'label'}}></span>
        <span ${{textContent: 'imsType'}}></span>
      </button>
    </template>
  </div>
</div>
`;

ImsViewerGraph.reg('ims-viewer-graph');
