export class FullscreenMgr {

  static #initialized = false;
  /** @type {String} */
  static #fsIsName;
  /** @type {String} */
  static #_fsRequestName;
  /** @type {String} */
  static #_fsExitName;
  /** @type {String} */
  static #fsChangeEvent;
  /** @type {HTMLElement} */
  static #currentEl = null;

  /**
   * 
   * @param {String[]} names 
   * @returns 
   */
  static #getSupported(names) {
    return names.find((name) => {
      if (window['__FULLSCREEN_API_UNSUPPORTED_TEST__']) {
        return false;
      }
      return !!document[name] || !!document.documentElement[name];
    });
  }

  static get #fsRequestName() {
    let names = [
      'requestFullscreen',
      'webkitRequestFullscreen',
      'mozRequestFullScreen',
      'msRequestFullscreen',
    ];
    if (!this.#_fsRequestName) {
      this.#_fsRequestName = this.#getSupported(names);
    }
    return this.#_fsRequestName;
  }

  static get #fsExitName() {
    let names = [
      'exitFullscreen',
      'webkitExitFullscreen',
      'msExitFullscreen',
      'mozCancelFullScreen',
    ];
    if (!this.#_fsExitName) {
      this.#_fsExitName = this.#getSupported(names);
    }
    return this.#_fsExitName;
  }

  static supported() {
    return !!this.#fsRequestName;
  }

  /**
   * Check if CSS fullscreen fallback (position: fixed) would be broken
   * by an ancestor that creates a new containing block.
   * @param {HTMLElement} el
   * @returns {boolean}
   */
  static cssFallbackBlocked(el) {
    let node = el.parentElement;
    while (node && node !== document.body) {
      let style = getComputedStyle(node);
      if (style.transform !== 'none') return true;
      if (style.willChange.includes('transform')) return true;
      if (style.filter !== 'none') return true;
      let contain = style.contain;
      if (contain && (contain.includes('paint') || contain.includes('layout')
        || contain.includes('strict') || contain.includes('content'))) {
        return true;
      }
      node = node.parentElement;
    }
    return false;
  }

  static enable(el) {
    this.#currentEl = el;
    if (this.supported()) {
      try {
        el[this.#fsRequestName]?.()?.catch?.(() => {});
      } catch (e) {}
    }
    // CSS-only fallback
    el.setAttribute('fullscreen', '');
  }

  static disable() {
    if (this.supported() && this.current) {
      document[this.#fsExitName]?.()?.catch?.(() => {});
    }
    // CSS-only fallback
    this.#currentEl?.removeAttribute('fullscreen');
    this.#currentEl = null;
  }

  static get current() {
    return document[this.#fsIsName];
  }

  /**
   * Reports native fullscreen that was closed by the browser: Esc, a system gesture, etc.
   * @param {() => void} callback
   */
  static onNativeExit(callback) {
    if (!this.supported()) {
      return;
    }
    document.addEventListener(this.#fsChangeEvent, () => {
      if (this.#currentEl && !this.current) {
        callback();
      }
    });
  }

  static init() {
    if (!this.supported()) {
      return;
    } else if (this.#initialized) {
      return;
    }

    if (this.#fsRequestName.startsWith('webkit')) {
      this.#fsChangeEvent = 'webkitfullscreenchange';
      this.#fsIsName = 'webkitIsFullScreen';
    } else if (this.#fsRequestName.startsWith('moz')) {
      this.#fsChangeEvent = 'mozfullscreenchange';
      this.#fsIsName = 'mozFullScreen';
    } else if (this.#fsRequestName.startsWith('ms')) {
      this.#fsChangeEvent = 'MSFullscreenChange';
      this.#fsIsName = 'webkitIsFullScreen';
    } else {
      this.#fsChangeEvent = 'fullscreenchange';
      this.#fsIsName = 'fullscreenElement';
    }
    this.#initialized = true;
  }

}

FullscreenMgr.init();
