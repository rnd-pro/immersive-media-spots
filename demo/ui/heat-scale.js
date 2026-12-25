import Symbiote, { html, css } from '@symbiotejs/symbiote';

/** Divides the view from the panel and shows the current temperature. Grey until it is active. */
export class HeatScale extends Symbiote {

  init$ = {
    max: '',
    min: '',
    reading: '',
    /** Position of the reading in percent, 0 is the cold end */
    level: 0,
  };

  initCallback() {
    this.sub('level', (val) => {
      this.style.setProperty('--level', val);
    });
  }
}

HeatScale.rootStyles = css`
  heat-scale {
    position: relative;
    z-index: 1;
    background: var(--shade);
    font-weight: 600;
    font-variant-numeric: tabular-nums;
    white-space: nowrap;

    > * {
      position: absolute;
      right: calc(100% + 10px);
      visibility: hidden;
    }

    > :first-child {
      top: 10px;
    }

    > :nth-child(2) {
      bottom: 10px;
    }

    output {
      right: 0;
      bottom: calc(var(--level) * 1%);
      padding: 4px calc(var(--scale-size) + 10px) 4px 10px;
      border-bottom: var(--line) solid var(--ink);
    }

    &[active] {
      background: linear-gradient(to top, var(--heat-ramp));

      > * {
        visibility: visible;
      }
    }

    @media (max-width: 800px) {
      &[active] {
        background: linear-gradient(to right, var(--heat-ramp));
      }

      &[active] > * {
        visibility: hidden;
      }
    }
  }
`;

HeatScale.template = html`
<span>{{max}}</span>
<span>{{min}}</span>
<output>{{reading}}</output>
`;

HeatScale.bindAttributes({
  max: 'max',
  min: 'min',
  reading: 'reading',
  level: 'level',
});

HeatScale.reg('heat-scale');
