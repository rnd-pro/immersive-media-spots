import Symbiote, { html, css } from '@symbiotejs/symbiote';
export { ImsButton } from '../../lib/ims-button.js';

export class ImsViewerToolbar extends Symbiote {

  init$ = {
    graphIcon: 'graph',
  };

  initCallback() {
    let update = () => {
      this.hidden = !this.$['^hasHistory'] && !this.$['^hasLinks'];
    };
    this.sub('^hasHistory', update);
    this.sub('^hasLinks', update);
    this.sub('^isPlayerOpen', (isOpen) => {
      this.toggleAttribute('bar', isOpen);
    });
    this.sub('^isGraphOpen', (isOpen) => {
      this.$.graphIcon = isOpen ? 'close' : 'graph';
    });
  }
}

ImsViewerToolbar.rootStyles = css`
ims-viewer-toolbar {
  position: absolute;
  display: inline-flex;
  gap: var(--ims-toolbar-gap, 5px);
  padding: var(--ims-toolbar-padding, 5px);
  /* Over the navigation graph */
  z-index: 10001;
  top: var(--ims-viewer-toolbar-top, 10px);
  left: var(--ims-viewer-toolbar-left, 10px);
  transition: var(--ims-transition, 0.5s);
  background-color: var(--ims-toolbar-bg, rgba(0, 0, 0, .3));
  color: var(--color-fg, #fff);
  backdrop-filter: blur(4px);
  border-radius: var(--ims-toolbar-radius, 22px);
  /* Over the graph and above a player the toolbar has its colors in every theme */
  &[bar],
  &:has(+ ims-viewer-graph:not([hidden])) {
    --color-fg: var(--ims-hotspot-color, #fff);
    --ui-bg: color-mix(in srgb, currentColor 15%, transparent);
    --ui-bg-hover: color-mix(in srgb, currentColor 30%, transparent);
  }
  &[hidden] {
    opacity: 0;
    visibility: hidden;
    pointer-events: none;
  }
  &[bar] {
    position: static;
    order: -1;
    display: flex;
    background-color: #141414;
    border-radius: 0;
    transition: none;

    [icon="close"]:last-child {
      margin-left: auto;
    }
    &[hidden] {
      display: none;
    }
  }
}
`;

ImsViewerToolbar.template = html`
<ims-button ${{onclick: '^onBack', '@hidden': '!^hasHistory'}} icon="arrow_left"></ims-button>
<ims-button ${{onclick: '^onHome', '@hidden': '!^hasHistory'}} icon="home"></ims-button>
<ims-button ${{onclick: '^toggleGraph', '@icon': 'graphIcon', '@hidden': '!^hasLinks'}}></ims-button>
<ims-button ${{onclick: '^onClosePlayer', '@hidden': '!^isPlayerOpen'}} icon="close"></ims-button>
`;

ImsViewerToolbar.reg('ims-viewer-toolbar');
