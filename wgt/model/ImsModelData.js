import { VERSION } from '../../lib/version.js';

export class ImsModelData {
  imsType = 'model';
  version = VERSION;
  hideUi = false;
  urlTemplate = '';
  /** @type {String[]} */
  variants = [];
  maxVariantName = '';
  autoplay = true;
  /** @type {String[]} */
  cdnIdList = [];
  /** @type {String[]} */
  srcList = [];
  dispatchEvents = false;
  fov = 45;
  bgColor = '';
  envMapUrl = '';
  envMapIntensity = 1;

  /**
   * @param {Partial<ImsModelData>} initObject
   */
  constructor(initObject = {}) {
    Object.assign(this, initObject);
  }
}
