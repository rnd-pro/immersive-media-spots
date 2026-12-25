import { test, expect } from '@playwright/test';
import { FIXTURE_ORIGIN, imageList, openFixture } from './fixtures.js';

const ADAPTIVE_IMAGES = {
  urlTemplate: `${FIXTURE_ORIGIN}/fixture/img/{UID}/{VARIANT}`,
  variants: [
    '400',
    '1600',
  ],
  cdnIdList: [
    '0',
    '1',
  ],
};

/** @param {import('@playwright/test').Page} page */
function collectPageErrors(page) {
  /** @type {string[]} */
  let errors = [];
  page.on('pageerror', (error) => {
    errors.push(error.message);
  });
  return errors;
}

test.describe('shared lifecycle', () => {

  test('lazy widgets below the viewport survive a resize before their data is loaded', async ({ page }) => {
    let errors = collectPageErrors(page);
    let srcList = imageList(3);
    await openFixture(page, {
      widgets: [
        'spinner',
        'gallery',
        'diff',
        'pano',
      ],
      body: `<div style="height: 5000px"></div>
        <ims-spinner lazy src-data="spinner.json"></ims-spinner>
        <ims-gallery lazy src-data="gallery.json"></ims-gallery>
        <ims-diff lazy src-data="diff.json"></ims-diff>
        <ims-pano lazy src-data="pano.json"></ims-pano>`,
      data: {
        'spinner.json': { imsType: 'spinner', srcList },
        'gallery.json': { imsType: 'gallery', srcList },
        'diff.json': { imsType: 'diff', srcList },
        'pano.json': { imsType: 'pano', srcList },
      },
    });
    await page.waitForTimeout(1000);
    expect(errors).toEqual([]);
  });

  for (let type of ['gallery', 'diff']) {
    test(`ims-${type} emits ims-destroy when removed`, async ({ page }) => {
      await openFixture(page, {
        widgets: [type],
        body: `<ims-${type} src-data="data.json"></ims-${type}>`,
        data: {
          'data.json': { imsType: type, dispatchEvents: true, srcList: imageList(2) },
        },
      });
      await page.waitForSelector(`ims-${type}[active]`);
      let destroyed = await page.evaluate((tag) => {
        return new Promise((resolve) => {
          let el = document.querySelector(tag);
          el.addEventListener('ims-destroy', () => resolve(true));
          el.remove();
          setTimeout(() => resolve(false), 1000);
        });
      }, `ims-${type}`);
      expect(destroyed).toBe(true);
    });
  }

  test('hideUi hides the toolbar of every widget', async ({ page }) => {
    let types = [
      'spinner',
      'gallery',
      'diff',
      'pano',
      'model',
      'video',
      'audio',
      'map',
    ];
    let data = Object.fromEntries(types.map((type) => {
      return [
        `${type}.json`,
        {
          imsType: type,
          hideUi: true,
          srcList: ['model', 'audio'].includes(type) ? [] : imageList(2),
          sources: [],
        },
      ];
    }));
    await openFixture(page, {
      widgets: types,
      body: types.map((type) => `<ims-${type} src-data="${type}.json"></ims-${type}>`).join('\n'),
      data,
    });
    let visible = [];
    for (let type of types) {
      await page.waitForSelector(`ims-${type}[active]`, { state: 'attached' });
      if (await page.locator(`ims-${type}-toolbar`).isVisible()) {
        visible.push(type);
      }
    }
    expect(visible).toEqual([]);
  });

  test('no-preloader does not keep an autoplay widget from becoming ready', async ({ page }) => {
    await openFixture(page, {
      widgets: ['spinner'],
      body: '<ims-spinner no-preloader src-data="data.json"></ims-spinner>',
      data: {
        'data.json': { imsType: 'spinner', autoplay: true, speed: 50, srcList: imageList(3) },
      },
    });
    await expect.poll(() => page.evaluate(() => {
      return /** @type {any} */ (document.querySelector('ims-spinner')).$.ready;
    })).toBe(true);
  });

  test('an empty boolean attribute turns the option on', async ({ page }) => {
    await openFixture(page, {
      widgets: ['spinner'],
      body: '<ims-spinner autoplay src-data="data.json"></ims-spinner>',
      data: {
        'data.json': { imsType: 'spinner', showCover: true, speed: 50, srcList: imageList(3) },
      },
    });
    await page.waitForSelector('ims-spinner[active]');
    let autoplay = await page.evaluate(() => {
      return /** @type {any} */ (document.querySelector('ims-spinner')).srcData.autoplay;
    });
    expect(autoplay).toBe(true);
  });

  test('a failed data request is reported as an HTTP error', async ({ page }) => {
    await openFixture(page, {
      widgets: ['gallery'],
      body: `<script>
          document.addEventListener('ims-error', (e) => { window.imsError = e.detail.error.message; });
        </script>
        <ims-gallery src-data="missing.json" dispatch-events></ims-gallery>`,
    });
    await expect.poll(() => page.evaluate(() => window['imsError'])).toContain('404');
  });

  test('options come from HTML attributes, then the config, then the defaults', async ({ page }) => {
    await openFixture(page, {
      widgets: ['gallery'],
      body: `<ims-gallery id="defaults" src-data="short.json"></ims-gallery>
        <ims-gallery id="config" src-data="no-loop.json"></ims-gallery>
        <ims-gallery id="attribute" src-data="no-loop.json" loop="true"></ims-gallery>`,
      data: {
        'short.json': { imsType: 'gallery', srcList: imageList(3) },
        'no-loop.json': { imsType: 'gallery', loop: false, srcList: imageList(3) },
      },
    });
    let ids = [
      'defaults',
      'config',
      'attribute',
    ];
    for (let id of ids) {
      await page.waitForSelector(`#${id}[active]`);
    }
    /** @param {boolean} fromScript */
    let imageBeforeFirst = (fromScript) => page.evaluate(({ ids, fromScript }) => {
      return ids.map((id) => {
        /** @type {any} */
        let gallery = document.getElementById(id);
        if (fromScript) {
          let { srcList } = gallery.srcData;
          gallery.srcData = id === 'defaults' ? { srcList } : { srcList, loop: false };
        }
        gallery.prev();
        return gallery.hotspotState.image;
      });
    }, { ids, fromScript });
    expect(await imageBeforeFirst(false)).toEqual([2, 0, 2]);
    expect(await imageBeforeFirst(true)).toEqual([2, 0, 2]);
  });

  test('src-data can be changed after the first load', async ({ page }) => {
    let errors = collectPageErrors(page);
    let types = [
      'map',
      'gallery',
      'video',
    ];
    await openFixture(page, {
      widgets: types,
      body: `<script>
          window.imsErrors = [];
          document.addEventListener('ims-error', (e) => { window.imsErrors.push(e.detail.error.message); });
        </script>
        ${types.map((type) => `<ims-${type} src-data="${type}.json" dispatch-events></ims-${type}>`).join('\n')}`,
      data: {
        'map.json': { imsType: 'map', center: [0, 0], zoom: 3, tileUrl: '/fixture/img/0/256' },
        'map-next.json': { imsType: 'map', center: [10, 10], zoom: 4, tileUrl: '/fixture/img/0/256' },
        'gallery.json': { imsType: 'gallery', srcList: imageList(4) },
        'gallery-next.json': { imsType: 'gallery', srcList: imageList(2, 200) },
        'video.json': { imsType: 'video', sources: [{ src: 'a.mp4' }] },
        'video-next.json': { imsType: 'video', sources: [{ src: 'b.mp4' }] },
      },
    });
    for (let type of types) {
      await page.waitForSelector(`ims-${type}[active]`);
    }
    let state = await page.evaluate(async (tags) => {
      await Promise.all(tags.map((tag) => {
        return new Promise((resolve) => {
          let el = document.querySelector(tag);
          el.addEventListener('ims-ready', resolve, { once: true });
          el.addEventListener('ims-error', resolve, { once: true });
          el.setAttribute('src-data', tag.replace('ims-', '') + '-next.json');
        });
      }));
      /** @type {any} */
      let gallery = document.querySelector('ims-gallery');
      gallery.goTo(100);
      return {
        errors: window['imsErrors'],
        lastImage: gallery.$.current,
        videoSources: document.querySelector('ims-video').shadowRoot.querySelectorAll('source').length,
      };
    }, types.map((type) => `ims-${type}`));
    expect(state).toEqual({
      errors: [],
      lastImage: 1,
      videoSources: 1,
    });
    expect(errors).toEqual([]);
  });

});

test.describe('fullscreen', () => {

  test('leaving native fullscreen with the browser restores the widget', async ({ page }) => {
    await openFixture(page, {
      widgets: ['gallery'],
      body: '<ims-gallery src-data="data.json"></ims-gallery>',
      data: {
        'data.json': { imsType: 'gallery', srcList: imageList(2) },
      },
    });
    await page.waitForSelector('ims-gallery[active]');
    let fsButton = page.locator('ims-gallery-toolbar ims-button').last();
    await fsButton.click();
    await page.waitForFunction(() => !!document.fullscreenElement);
    await expect(page.locator('ims-gallery')).toHaveAttribute('fullscreen', '');

    // Same effect as pressing Esc:
    await page.evaluate(() => document.exitFullscreen());
    await expect(page.locator('ims-gallery')).not.toHaveAttribute('fullscreen');
    await expect(fsButton).toHaveAttribute('icon', 'fs_on');
  });

  test('ims-video fills the viewport in the CSS fallback', async ({ page }) => {
    await openFixture(page, {
      widgets: ['video'],
      body: '<ims-video fullscreen src-data="data.json"></ims-video>',
      data: {
        'data.json': { imsType: 'video', sources: [] },
      },
    });
    await page.waitForSelector('ims-video[active]');
    let box = await page.locator('ims-video').boundingBox();
    let viewport = page.viewportSize();
    expect(box).toEqual({
      x: 0,
      y: 0,
      width: viewport.width,
      height: viewport.height,
    });
  });

  test('ims-pano zooms with the wheel in fullscreen', async ({ page }) => {
    await openFixture(page, {
      widgets: ['pano'],
      body: '<ims-pano src-data="data.json"></ims-pano>',
      data: {
        'data.json': { imsType: 'pano', srcList: imageList(1) },
      },
    });
    await page.waitForSelector('ims-pano[active]');
    let handled = await page.evaluate(() => {
      /** @type {any} */
      let el = document.querySelector('ims-pano');
      let wheel = () => {
        let event = new WheelEvent('wheel', { deltaY: -100, cancelable: true });
        el.dispatchEvent(event);
        return event.defaultPrevented;
      };
      let inline = wheel();
      el.$.onFs();
      let fullscreen = wheel();
      el.$.onFs();
      return { inline, fullscreen };
    });
    expect(handled).toEqual({
      inline: false,
      fullscreen: true,
    });
  });

});

test.describe('ims-spinner', () => {

  test('autoplay starts when the frames load slower than the first resize event', async ({ page }) => {
    await openFixture(page, {
      widgets: ['spinner'],
      body: '<ims-spinner src-data="data.json"></ims-spinner>',
      data: {
        'data.json': { imsType: 'spinner', autoplay: true, speed: 50, srcList: imageList(6) },
      },
      imageDelay: (url) => Number(url.pathname.split('/')[3]) * 250,
    });
    await expect.poll(() => page.evaluate(() => {
      return /** @type {any} */ (document.querySelector('ims-spinner')).$.progress;
    })).toBe(100);
    let frames = await page.evaluate(async () => {
      /** @type {any} */
      let el = document.querySelector('ims-spinner');
      let seen = new Set();
      for (let i = 0; i < 10; i++) {
        seen.add(el.currentFrame);
        await new Promise((resolve) => setTimeout(resolve, 50));
      }
      return seen.size;
    });
    expect(frames).toBeGreaterThan(2);
  });

  test('the default speed is used when the config has none', async ({ page }) => {
    await openFixture(page, {
      widgets: ['spinner'],
      body: '<ims-spinner src-data="data.json"></ims-spinner>',
      data: {
        'data.json': { imsType: 'spinner', srcList: imageList(100) },
      },
    });
    await page.waitForSelector('ims-spinner[active]');
    let delay = await page.evaluate(() => {
      /** @type {any} */
      let el = document.querySelector('ims-spinner');
      let used;
      let origin = window.setInterval;
      window['setInterval'] = /** @type {any} */ ((fn, ms) => {
        used = ms;
        return origin(fn, ms);
      });
      el.play();
      window.setInterval = origin;
      return used;
    });
    expect(delay).toBe(50);
  });

  test('hideUi starts playback, since there is no play button', async ({ page }) => {
    await openFixture(page, {
      widgets: ['spinner'],
      body: '<ims-spinner src-data="data.json"></ims-spinner>',
      data: {
        'data.json': { imsType: 'spinner', hideUi: true, showCover: true, speed: 50, srcList: imageList(20) },
      },
    });
    await page.waitForSelector('ims-spinner[no-ui]');
    let moved = await page.evaluate(async () => {
      /** @type {any} */
      let el = document.querySelector('ims-spinner');
      let start = el.currentFrame;
      await new Promise((resolve) => setTimeout(resolve, 600));
      return el.currentFrame !== start;
    });
    expect(moved).toBe(true);
  });

  test('Space in a page input does not toggle the spinner, and page handlers stay intact', async ({ page }) => {
    await openFixture(page, {
      widgets: ['spinner'],
      body: `<input>
        <script>window.onkeyup = () => { window.pageKeyups = (window.pageKeyups || 0) + 1; };</script>
        <ims-spinner src-data="data.json"></ims-spinner>`,
      data: {
        'data.json': { imsType: 'spinner', speed: 50, srcList: imageList(3) },
      },
    });
    await page.waitForSelector('ims-spinner[active]');
    let isPlaying = () => page.locator('ims-spinner-toolbar ims-button[icon="manual"]').count();
    await page.locator('input').press('Space');
    expect(await isPlaying()).toBe(0);
    expect(await page.evaluate(() => window['pageKeyups'])).toBe(1);
    await page.evaluate(() => /** @type {HTMLElement} */ (document.activeElement).blur());
    await page.keyboard.press('Space');
    expect(await isPlaying()).toBe(1);
  });

  test('a slow drag turns the spinner frame by frame, also over the first frame', async ({ page }) => {
    await openFixture(page, {
      widgets: ['spinner'],
      body: '<ims-spinner src-data="data.json"></ims-spinner>',
      data: {
        'data.json': { imsType: 'spinner', srcList: imageList(36) },
      },
    });
    await page.waitForSelector('ims-spinner[active]');
    await page.evaluate(() => {
      /** @type {any} */
      let spinner = document.querySelector('ims-spinner');
      let frames = window['shownFrames'] = [0];
      setInterval(() => {
        if (frames.at(-1) !== spinner.currentFrame) {
          frames.push(spinner.currentFrame);
        }
      }, 5);
    });
    let { x, y } = await page.locator('ims-spinner').boundingBox();
    let drag = async (from, to) => {
      await page.mouse.move(x + from, y + 50);
      await page.mouse.down();
      for (let step = 1; step <= 50; step++) {
        await page.mouse.move(x + from + (to - from) * step / 50, y + 50);
        await page.waitForTimeout(16);
      }
      await page.waitForTimeout(100);
      await page.mouse.up();
      return page.evaluate(() => window['shownFrames'].splice(0, window['shownFrames'].length - 1));
    };
    // A full turn takes 500px, so 100px are 7 frames of 36
    expect([...await drag(100, 200), 7]).toEqual([0, 1, 2, 3, 4, 5, 6, 7]);
    expect([...await drag(300, 157), 33]).toEqual([7, 6, 5, 4, 3, 2, 1, 0, 35, 34, 33]);
  });

  test('a resize neither resumes a paused spinner nor stops a playing one', async ({ page }) => {
    let config = {
      imsType: 'spinner',
      autoplay: true,
      speed: 50,
      ...ADAPTIVE_IMAGES,
    };
    await openFixture(page, {
      widgets: ['spinner'],
      body: `<ims-spinner id="paused" src-data="paused.json"></ims-spinner>
        <ims-spinner id="playing" src-data="playing.json"></ims-spinner>`,
      data: {
        'paused.json': config,
        'playing.json': { ...config, multiplePlay: false },
      },
    });
    await page.waitForTimeout(1000);
    let states = await page.evaluate(async () => {
      /** @type {any} */
      let paused = document.querySelector('#paused');
      /** @type {any} */
      let playing = document.querySelector('#playing');
      let icon = (el) => el.ref.toolbar.$.playStateIcon;
      paused.pause();
      playing.play();
      paused.style.width = '1000px';
      await new Promise((resolve) => setTimeout(resolve, 1500));
      return {
        paused: icon(paused),
        playing: icon(playing),
      };
    });
    expect(states).toEqual({
      paused: 'play',
      playing: 'manual',
    });
  });

});

test.describe('ims-gallery and ims-diff images', () => {

  test('the gallery shows the larger variant after a resize', async ({ page }) => {
    await openFixture(page, {
      widgets: ['gallery'],
      body: '<ims-gallery src-data="data.json"></ims-gallery>',
      data: {
        'data.json': { imsType: 'gallery', ...ADAPTIVE_IMAGES },
      },
    });
    let canvasWidth = () => page.evaluate(() => {
      return /** @type {any} */ (document.querySelector('ims-gallery')).canvas.width;
    });
    await expect.poll(canvasWidth).toBe(400);
    await page.evaluate(() => {
      /** @type {HTMLElement} */ (document.querySelector('ims-gallery')).style.width = '1000px';
    });
    await expect.poll(canvasWidth, { timeout: 3000 }).toBe(1600);
  });

  test('the gallery shows the current image without waiting for the others', async ({ page }) => {
    await openFixture(page, {
      widgets: ['gallery'],
      body: '<ims-gallery src-data="data.json"></ims-gallery>',
      data: {
        'data.json': { imsType: 'gallery', srcList: imageList(2) },
      },
      imageDelay: (url) => url.pathname.includes('/img/1/') ? 5000 : 0,
    });
    await expect.poll(() => page.evaluate(() => {
      return /** @type {any} */ (document.querySelector('ims-gallery')).canvas.width;
    }), { timeout: 2000 }).toBe(400);
  });

  test('ims-diff covers the full height and width with images of different sizes', async ({ page }) => {
    await openFixture(page, {
      widgets: ['diff'],
      body: '<ims-diff src-data="data.json"></ims-diff>',
      data: {
        'data.json': {
          imsType: 'diff',
          srcList: [
            '/fixture/img/0/800x600',
            '/fixture/img/1/400x300',
          ],
        },
      },
    });
    await expect.poll(() => page.evaluate(() => {
      return /** @type {any} */ (document.querySelector('ims-diff')).canvas.width;
    })).toBe(800);
    let pixels = await page.evaluate(() => {
      /** @type {any} */
      let el = document.querySelector('ims-diff');
      let read = (x, y) => [...el.ctx2d.getImageData(x, y, 1, 1).data].join();
      el.setShare(50);
      let horizontal = [read(200, 300), read(600, 100), read(780, 580)];
      el.toggleOrientation();
      let vertical = [read(400, 100), read(100, 500), read(780, 580)];
      return { horizontal, vertical };
    });
    let expected = [
      '255,0,0,255',
      '0,255,0,255',
      '0,255,0,255',
    ];
    expect(pixels).toEqual({
      horizontal: expected,
      vertical: expected,
    });
  });

  test('ims-diff stays usable when one image fails to load', async ({ page }) => {
    await openFixture(page, {
      widgets: ['diff'],
      body: '<ims-diff src-data="data.json"></ims-diff>',
      data: {
        'data.json': {
          imsType: 'diff',
          srcList: [
            '/fixture/img/0/400',
            '/fixture/missing.png',
          ],
        },
      },
    });
    await expect.poll(() => page.evaluate(() => {
      return /** @type {any} */ (document.querySelector('ims-diff')).$.progress;
    })).toBe(100);
  });

  test('the watermark stays on the canvas after a redraw', async ({ page }) => {
    await openFixture(page, {
      widgets: ['gallery'],
      body: `<script type="module">
          import { ImsGallery } from '/wgt/gallery/index.js';
          import { watermark } from '/lib/plugins/watermark.js';
          ImsGallery.use(watermark({
            text: '████',
            font: '80px sans-serif',
            color: '#fff',
            opacity: 1,
            position: 'center',
          }));
        </script>
        <ims-gallery src-data="data.json"></ims-gallery>`,
      data: {
        'data.json': { imsType: 'gallery', transitionDuration: 50, srcList: imageList(2) },
      },
    });
    await page.waitForSelector('ims-gallery[active]');
    await page.waitForTimeout(500);
    let hasWatermark = await page.evaluate(async () => {
      /** @type {any} */
      let el = document.querySelector('ims-gallery');
      el.next();
      await new Promise((resolve) => setTimeout(resolve, 500));
      let { width, height } = el.canvas;
      return el.ctx2d.getImageData(width / 2 - 60, height / 2, 1, 1).data[0] === 255;
    });
    expect(hasWatermark).toBe(true);
  });

});

test.describe('ims-video and ims-audio', () => {

  test('the volume slider and the mute button match the player state', async ({ page }) => {
    await openFixture(page, {
      widgets: ['video'],
      body: `<ims-video id="default" src-data="data.json"></ims-video>
        <ims-video id="muted" muted src-data="data.json"></ims-video>`,
      data: {
        'data.json': { imsType: 'video', sources: [] },
      },
    });
    await page.waitForSelector('ims-video#muted[active]');
    let state = await page.evaluate(() => {
      let read = (selector) => {
        /** @type {any} */
        let el = document.querySelector(selector);
        return {
          slider: el.$.volumeValue,
          volume: el.ref.video.volume * 100,
          icon: el.$.volIcon,
          muted: el.ref.video.muted,
        };
      };
      let initial = read('#default');
      let muted = read('#muted');
      /** @type {any} */ (document.querySelector('#default')).setVolume(30);
      return { initial, muted, changed: read('#default') };
    });
    expect(state.initial.slider).toBe(state.initial.volume);
    expect(state.muted.muted).toBe(true);
    expect(state.muted.icon).toBe('mute');
    expect(state.changed.slider).toBe(30);
  });

  test('autoplay from the video config reaches the player', async ({ page }) => {
    await openFixture(page, {
      widgets: ['video'],
      body: '<ims-video src-data="data.json"></ims-video>',
      data: {
        'data.json': { imsType: 'video', autoplay: true, sources: [] },
      },
    });
    await page.waitForSelector('ims-video[active]');
    let autoplay = await page.evaluate(() => {
      return /** @type {any} */ (document.querySelector('ims-video')).ref.video.autoplay;
    });
    expect(autoplay).toBe(true);
  });

  test('audio without CORS headers plays directly, not through a muted audio graph', async ({ page }) => {
    let warnings = [];
    page.on('console', (message) => {
      warnings.push(message.text());
    });
    await page.route('http://media.test/**', async (route) => {
      let response = await route.fetch({ url: 'http://localhost:3999/wgt/audio/test-audio.wav' });
      await route.fulfill({
        status: 200,
        contentType: 'audio/wav',
        body: await response.body(),
      });
    });
    await openFixture(page, {
      widgets: ['audio'],
      body: '<ims-audio src-data="data.json"></ims-audio>',
      data: {
        'data.json': { imsType: 'audio', srcList: ['http://media.test/audio.wav'] },
      },
    });
    await expect.poll(() => page.evaluate(() => {
      return /** @type {any} */ (document.querySelector('ims-audio')).$.totalTime;
    })).not.toBe('00:00');
    await page.locator('ims-audio-toolbar ims-button').first().click();
    await expect.poll(() => page.evaluate(() => {
      return /** @type {any} */ (document.querySelector('ims-audio')).hotspotState.time;
    })).toBeGreaterThan(0.2);
    expect(warnings.filter((text) => text.includes('outputs zeroes'))).toEqual([]);
  });

});

test.describe('half-hour timezone', () => {
  test.use({
    timezoneId: 'Asia/Kolkata',
  });

  test('the video timer starts from zero', async ({ page }) => {
    await openFixture(page, {
      widgets: ['video'],
      body: '<ims-video src-data="data.json"></ims-video>',
      data: {
        'data.json': { imsType: 'video', sources: [] },
      },
    });
    await page.waitForSelector('ims-video[active]');
    let time = await page.evaluate(() => {
      /** @type {any} */
      let el = document.querySelector('ims-video');
      el.ref.video.dispatchEvent(new Event('timeupdate'));
      return el.$.currentTime;
    });
    expect(time).toBe('00:00');
  });
});

test.describe('hotspots and navigation', () => {

  test('spots of ims-pano wait for the image, and appear also when it fails to load', async ({ page }) => {
    /** @type {string[]} */
    let errors = [];
    page.on('console', (message) => message.type() === 'error' && errors.push(message.text()));
    let [slowUrl] = imageList(1);
    await openFixture(page, {
      widgets: [
        'pano',
        'hotspots',
      ],
      body: `<ims-pano src-data="slow.json"><ims-hotspots src-data="spots.json"></ims-hotspots></ims-pano>
        <ims-pano src-data="missing.json"><ims-hotspots src-data="spots.json"></ims-hotspots></ims-pano>`,
      data: {
        'slow.json': { imsType: 'pano', srcList: [slowUrl] },
        'missing.json': { imsType: 'pano', srcList: ['missing.jpg'] },
        'spots.json': { imsType: 'hotspots', spots: [{ id: 'a', label: 'A', x: 0.5, y: 0.5 }] },
      },
      imageDelay: () => 1000,
    });
    let slow = page.locator('ims-pano').first();
    let missing = page.locator('ims-pano').last();
    await expect(missing.locator('.spot')).toBeVisible();
    expect(errors.some((text) => text.includes('Panorama image failed to load: missing.jpg'))).toBe(true);
    await expect(slow.locator('ims-hotspots')).toBeHidden();
    await expect(slow.locator('ims-preloader')).not.toHaveAttribute('hidden');
    await expect(slow.locator('.spot')).toBeVisible();
    await expect(slow).toHaveAttribute('active');
  });

  test('spots emit the documented events, and hidden spots ignore the pointer', async ({ page }) => {
    await openFixture(page, {
      widgets: [
        'gallery',
        'hotspots',
      ],
      body: `<ims-gallery src-data="data.json">
          <ims-hotspots src-data="spots.json"></ims-hotspots>
        </ims-gallery>`,
      data: {
        'data.json': { imsType: 'gallery', srcList: imageList(2) },
        'spots.json': {
          imsType: 'hotspots',
          spots: [
            { id: 'shown', label: 'Shown', x: 0.3, y: 0.3, emit: 'custom-event' },
            { id: 'hidden', label: 'Hidden', x: 0.7, y: 0.3, visible: { image: 1 } },
          ],
        },
      },
    });
    let spot = (id) => page.locator(`ims-hotspots .spot[data-id="${id}"]`);
    await expect(spot('shown')).toHaveAttribute('visible', '');
    await page.evaluate(() => {
      window['received'] = [];
      for (let name of ['ims-hotspot-click', 'custom-event']) {
        document.addEventListener(name, (e) => {
          window['received'].push([name, /** @type {CustomEvent} */ (e).detail.id]);
        });
      }
    });
    await spot('shown').click();
    expect(await page.evaluate(() => window['received'])).toEqual([
      ['ims-hotspot-click', 'shown'],
      ['custom-event', 'shown'],
    ]);
    await expect(spot('hidden')).toHaveCSS('pointer-events', 'none');
  });

  test('a double click on a navigation spot opens one widget', async ({ page }) => {
    await openFixture(page, {
      widgets: ['viewer'],
      body: '<ims-viewer src-data="gallery.json" url-template="/wgt/{{imsType}}/index.js"></ims-viewer>',
      data: {
        'gallery.json': { imsType: 'gallery', srcList: imageList(2) },
        'diff.json': { imsType: 'diff', srcList: imageList(2) },
      },
    });
    await page.waitForSelector('ims-gallery[active]');
    await page.evaluate(() => {
      /** @type {any} */
      let viewer = document.querySelector('ims-viewer');
      viewer.$.onHotspotNavigate({ targetSrcData: 'diff.json' });
      viewer.$.onHotspotNavigate({ targetSrcData: 'diff.json' });
    });
    await page.waitForSelector('ims-diff[active]');
    await page.waitForTimeout(800);
    let children = await page.evaluate(() => {
      return [...document.querySelector('ims-viewer').children].map((el) => el.localName);
    });
    expect(children).toEqual(['ims-diff']);
  });

  test('ims-viewer reports a failed load', async ({ page }) => {
    let errors = collectPageErrors(page);
    await openFixture(page, {
      widgets: ['viewer'],
      body: `<script>
          document.addEventListener('ims-error', () => { window.imsError = true; });
        </script>
        <ims-viewer src-data="missing.json" dispatch-events></ims-viewer>`,
    });
    await expect.poll(() => page.evaluate(() => window['imsError'])).toBe(true);
    expect(errors).toEqual([]);
  });

});
