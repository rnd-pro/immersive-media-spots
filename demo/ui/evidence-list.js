import Symbiote, { html, css } from '@symbiotejs/symbiote';

/**
 * @typedef {Object} Evidence
 * @property {string} id
 * @property {string} name
 * @property {string} text
 * @property {boolean} found
 * @property {string} strip Image URL, shown when the evidence is found
 */

export class EvidenceList extends Symbiote {

  init$ = {
    /** @type {Evidence[]} */
    items: [],
    onSelect: (/** @type {MouseEvent & { currentTarget: HTMLElement }} */ e) => {
      this.dispatchEvent(new CustomEvent('evidence-select', {
        detail: e.currentTarget.dataset.id,
        bubbles: true,
      }));
    },
  };
}

EvidenceList.rootStyles = css`
  evidence-list {
    > div {
      display: grid;
      gap: var(--gap-m);
    }

    button {
      display: grid;
      grid-template-columns: 74px 1fr;
      row-gap: var(--gap-s);
      align-items: baseline;
      width: 100%;
      padding: 0;
      border: 0;
      background: none;
      color: inherit;
      font: inherit;
      font-size: var(--text-s);
      text-align: left;
      cursor: pointer;
    }

    picture {
      grid-column: 1 / -1;
      display: block;
      height: var(--strip-size-empty);
      overflow: clip;
      background: var(--shade);
      transition: height var(--motion);
    }

    img {
      display: block;
      width: 100%;
      height: 100%;
      object-fit: cover;
      opacity: 0;
      transition: opacity var(--motion);
    }

    [found] {
      picture {
        height: var(--strip-size);
      }

      img {
        opacity: 1;
      }
    }

    button:hover picture {
      outline: var(--line) solid var(--ink);
    }
  }
`;

EvidenceList.template = html`
<div itemize="items">
  <template>
    <button ${{onclick: '^onSelect', '@data-id': 'id', '@found': 'found'}}>
      <picture>
        <img alt="" ${{'@src': 'strip'}}>
      </picture>
      <b>{{name}}</b>
      <span>{{text}}</span>
    </button>
  </template>
</div>
`;

EvidenceList.reg('evidence-list');
