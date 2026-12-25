import { css } from '@symbiotejs/symbiote';

export const styles = css`
:host {
  position: absolute;
  inset: 0;
  pointer-events: none;
  z-index: 1000;
}

.spot {
  position: absolute;
  pointer-events: none;
  cursor: pointer;
  display: flex;
  align-items: center;
  gap: 6px;
  margin: 0;
  padding: 6px 10px;
  border: none;
  border-radius: 20px;
  background: var(--ims-hotspot-bg, rgba(0, 0, 0, 0.6));
  backdrop-filter: blur(4px);
  color: var(--ims-hotspot-color, #fff);
  font: inherit;
  font-size: var(--ims-hotspot-font-size, 13px);
  font-family: var(--ims-font, system-ui, sans-serif);
  letter-spacing: inherit;
  white-space: nowrap;
  transform: translate(-50%, -50%);
  transition: opacity 0.2s, visibility 0.2s, transform 0.15s;
  opacity: 0;
  visibility: hidden;
  user-select: none;

  &[visible] {
    opacity: 1;
    visibility: visible;
    pointer-events: auto;
  }

  &::before {
    content: '';
    width: 8px;
    height: 8px;
    border-radius: 50%;
    background: var(--spot-accent, var(--ims-accent, #08f));
    flex-shrink: 0;
  }

  &:hover {
    transform: translate(-50%, -50%) scale(1.08);
    background: var(--ims-hotspot-bg-hover, rgba(0, 0, 0, 0.8));
  }

  &:focus-visible {
    outline: var(--ims-focus-outline, 2px solid currentColor);
    outline-offset: -3px;
  }

  &:active {
    transform: translate(-50%, -50%) scale(0.96);
  }
}
`;
