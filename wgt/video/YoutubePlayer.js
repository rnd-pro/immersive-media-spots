const ORIGIN = 'https://www.youtube-nocookie.com';

/** @enum {number} */
const STATE = {
  ENDED: 0,
  PLAYING: 1,
};

/**
 * Talks to the player with the messages of the YouTube IFrame API, so no script of YouTube runs on the page.
 * Without the answers the video still plays, only `onEnd` is not called.
 */
export class YoutubePlayer {

  isPlaying = false;

  #iframe = document.createElement('iframe');

  /** @type {() => void} */
  #onEnd;

  /** @param {MessageEvent} e */
  #onMessage = (e) => {
    if (e.origin !== ORIGIN || e.source !== this.#iframe.contentWindow) {
      return;
    }
    let { event, info } = JSON.parse(e.data);
    if (event !== 'onStateChange') {
      return;
    }
    this.isPlaying = info === STATE.PLAYING;
    if (info === STATE.ENDED) {
      this.#onEnd();
    }
  };

  /**
   * @param {HTMLElement} container
   * @param {string} videoId
   * @param {() => void} onEnd
   */
  constructor(container, videoId, onEnd) {
    this.#onEnd = onEnd;
    let url = new URL(`/embed/${encodeURIComponent(videoId)}`, ORIGIN);
    url.search = new URLSearchParams({
      autoplay: '1',
      playsinline: '1',
      rel: '0',
      enablejsapi: '1',
      origin: window.location.origin,
    }).toString();
    this.#iframe.allow = 'autoplay; encrypted-media; fullscreen; picture-in-picture';
    // YouTube does not play videos for pages that hide their address
    this.#iframe.referrerPolicy = 'strict-origin-when-cross-origin';
    this.#iframe.src = url.href;
    this.#iframe.addEventListener('load', () => {
      this.#send('listening');
      this.command('addEventListener', 'onStateChange');
    });
    window.addEventListener('message', this.#onMessage);
    container.replaceChildren(this.#iframe);
    this.#iframe.focus();
  }

  /**
   * @param {string} event
   * @param {Object<string, any>} [data]
   */
  #send(event, data) {
    this.#iframe.contentWindow?.postMessage(JSON.stringify({
      event,
      ...data,
      id: 1,
      channel: 'widget',
    }), ORIGIN);
  }

  /**
   * @param {string} func - function of the YouTube IFrame API
   * @param {...any} args
   */
  command(func, ...args) {
    this.#send('command', {
      func,
      args,
    });
  }

  destroy() {
    window.removeEventListener('message', this.#onMessage);
    this.#iframe.remove();
  }
}

export default YoutubePlayer;
