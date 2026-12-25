import Symbiote, { html, css } from '@symbiotejs/symbiote';

/**
 * @typedef {Object} PlanPump
 * @property {string} id
 * @property {string} name
 * @property {boolean} hot
 */

/**
 * @typedef {Object} PlanView
 * @property {number} x
 * @property {number} y
 * @property {number} heading Degrees, 0 looks up
 */

/** The pump hall from above: the pumps and where the visitor looks */
export class SitePlan extends Symbiote {

  init$ = {
    /** @type {PlanPump[]} */
    pumps: [],
    /** @type {PlanView} */
    view: {
      x: 250,
      y: 150,
      heading: -73,
    },
    '+viewTransform': () => {
      let { x, y, heading } = this.$.view;
      return `translate(${x} ${y}) rotate(${heading})`;
    },
    onSelect: (/** @type {MouseEvent & { currentTarget: HTMLElement }} */ e) => {
      this.dispatchEvent(new CustomEvent('plan-select', {
        detail: e.currentTarget.dataset.id,
        bubbles: true,
      }));
    },
  };
}

SitePlan.rootStyles = css`
  site-plan {
    position: relative;
    display: block;
    flex: none;
    aspect-ratio: 320 / 196;

    svg {
      display: block;
      width: 100%;
      fill: var(--shade);
      stroke: var(--contour);
      stroke-width: 2;
    }

    [walls] {
      fill: none;
      stroke: var(--ink);
    }

    [pipe] {
      fill: none;
      stroke: var(--shade);
      stroke-width: 6;
    }

    [view] {
      stroke: none;
      fill: var(--ink);

      path {
        opacity: 0.12;
      }
    }

    > div {
      position: absolute;
      inset: 7.1% 32% 7.1% 7.5%;
      display: grid;
      grid-auto-rows: minmax(0, 1fr);
    }

    button {
      display: grid;
      grid-template-columns: minmax(0, 142fr) minmax(0, 52fr);
      align-items: center;
      padding: 0;
      border: 0;
      background: none;
      color: inherit;
      font: inherit;
      font-size: 0.8125rem;
      font-weight: 500;
      text-align: left;
      cursor: pointer;

      span {
        padding-left: var(--gap-s);
      }

      &:hover {
        text-decoration: underline;
      }

      &[hot] {
        font-weight: 700;

        svg {
          background: radial-gradient(closest-side circle at 65% 50%, var(--heat-spot));
        }

        circle,
        rect {
          fill: none;
          stroke: var(--ink);
        }
      }
    }
  }
`;

SitePlan.template = html`
<svg viewBox="0 0 320 196">
  <path walls d="M214 190H6V6H314V190H262"/>
  <path pipe d="M24 22V174"/>
  <rect x="284" y="66" width="16" height="64"/>
  <g view ${{'@transform': '+viewTransform'}}>
    <path d="M0 0L-38 -160H38Z"/>
    <circle r="6"/>
  </g>
</svg>
<div itemize="pumps">
  <template>
    <button ${{onclick: '^onSelect', '@data-id': 'id', '@hot': 'hot'}}>
      <svg viewBox="0 0 142 56">
        <path pipe d="M0 28H72M72 22V8"/>
        <circle cx="72" cy="28" r="11"/>
        <rect x="83" y="23.5" width="18" height="9"/>
        <rect x="101" y="19" width="36" height="18"/>
      </svg>
      <span>{{name}}</span>
    </button>
  </template>
</div>
`;

SitePlan.reg('site-plan');
