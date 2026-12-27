import { css } from '@symbiotejs/symbiote';

export const shadowCss = css`
:host {
  display: block;
  position: relative;
  overflow: hidden;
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

  ::slotted(*) {
    width: 100% !important;
    height: 100% !important;
    max-width: none !important;
    max-height: none !important;
  }
}

::slotted(*) {
  width: 100%;
  height: 100%;
  transition: opacity var(--ims-transition, .3s);
}

/* The toolbar is a bar above the player, so it does not lie over it */
:host([player]) {
  display: flex !important;
  flex-direction: column;

  ::slotted(*) {
    flex: 1 1 auto;
    min-height: 0;
  }
}

::slotted([fading-out]) {
  opacity: 0;
}

::slotted([fading-in]) {
  opacity: 0;
}
`;
