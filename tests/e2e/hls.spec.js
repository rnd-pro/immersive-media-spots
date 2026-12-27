import { test, expect } from '@playwright/test';
import { FIXTURE_ORIGIN, openFixture } from './fixtures.js';

const LIBRARY = '**/hls.js/dist/hls.mjs';
const HLS = {
  imsType: 'video',
  dispatchEvents: true,
  hlsSrc: `${FIXTURE_ORIGIN}/fixture/stream.m3u8`,
};
const MP4 = {
  imsType: 'video',
  dispatchEvents: true,
  sources: [{ src: `${FIXTURE_ORIGIN}/fixture/video.mp4` }],
};

/**
 * @param {import('@playwright/test').Page} page
 * @param {Object<string, any>} config
 */
async function openVideo(page, config) {
  /** @type {{ requests: string[], errors: string[] }} */
  let log = { requests: [], errors: [] };
  page.on('request', (request) => {
    let name = request.url().match(/(hls\.mjs|stream\.m3u8)$/)?.[1];
    if (name) {
      log.requests.push(name);
    }
  });
  page.on('pageerror', (error) => {
    log.errors.push(error.message);
  });
  await openFixture(page, {
    widgets: ['video'],
    body: `<script>
        window.imsEvents = [];
        ['ims-load', 'ims-ready', 'ims-error'].forEach((type) => {
          document.addEventListener(type, () => window.imsEvents.push(type));
        });
      </script>
      <ims-video src-data="data.json"></ims-video>`,
    data: {
      'data.json': config,
      'mp4.json': MP4,
    },
  });
  return log;
}

/** @param {import('@playwright/test').Page} page */
function getEvents(page) {
  return page.evaluate(() => window['imsEvents'].join());
}

/** @param {import('@playwright/test').Page} page */
function delayLibrary(page) {
  return page.route(LIBRARY, async (route) => {
    await new Promise((resolve) => {
      setTimeout(resolve, 600);
    });
    await route.continue().catch(() => {});
  });
}

test.describe('hls.js', () => {

  test('is not requested for MP4 videos', async ({ page }) => {
    let log = await openVideo(page, MP4);
    await expect.poll(() => getEvents(page)).toBe('ims-load,ims-ready');
    await page.waitForTimeout(300);
    expect(log).toEqual({ requests: [], errors: [] });
  });

  test('is requested for HLS videos and gets the stream', async ({ page }) => {
    let log = await openVideo(page, HLS);
    await expect.poll(() => getEvents(page)).toBe('ims-load,ims-ready');
    await expect.poll(() => log.requests).toEqual(['hls.mjs', 'stream.m3u8']);
  });

  test('plays the stream together with the files of subtitles', async ({ page }) => {
    let src = `data:text/vtt,${encodeURIComponent('WEBVTT\n\n00:00.000 --> 00:02.000\nHello')}`;
    let log = await openVideo(page, {
      ...HLS,
      tracks: [{ src, kind: 'subtitles', srclang: 'en' }],
    });
    await expect.poll(() => log.requests).toEqual(['hls.mjs', 'stream.m3u8']);
    let getCues = () => page.evaluate(() => {
      let [track] = document.querySelector('ims-video').shadowRoot.querySelector('video').textTracks;
      return [...track?.cues || []].map((/** @type {any} */ cue) => cue.text);
    });
    await expect.poll(getCues).toEqual(['Hello']);
    expect(await page.evaluate(() => /** @type {any} */ (document.querySelector('ims-video')).$.noSubtitles)).toBe(false);
  });

  test('is ignored when the widget is removed before it loads', async ({ page }) => {
    await delayLibrary(page);
    let log = await openVideo(page, HLS);
    await expect.poll(() => getEvents(page)).toBe('ims-load');
    await page.evaluate(() => document.querySelector('ims-video').remove());
    await page.waitForTimeout(1200);
    expect(await getEvents(page)).toBe('ims-load');
    expect(log).toEqual({ requests: ['hls.mjs'], errors: [] });
  });

  for (let way of ['src-data', 'script']) {
    test(`is ignored when the widget gets an MP4 video before it loads: ${way}`, async ({ page }) => {
      await delayLibrary(page);
      let log = await openVideo(page, HLS);
      await expect.poll(() => getEvents(page)).toBe('ims-load');
      await page.evaluate(({ way, config }) => {
        /** @type {any} */
        let video = document.querySelector('ims-video');
        if (way === 'script') {
          video.srcData = config;
        } else {
          video.setAttribute('src-data', 'mp4.json');
        }
      }, { way, config: MP4 });
      await page.waitForTimeout(1200);
      let sources = await page.evaluate(() => {
        let video = document.querySelector('ims-video').shadowRoot.querySelector('video');
        return [...video.children].map((/** @type {any} */ el) => el.src);
      });
      expect(sources).toEqual([MP4.sources[0].src]);
      expect((await getEvents(page)).match(/ims-ready/g)).toHaveLength(1);
      expect(log).toEqual({ requests: ['hls.mjs'], errors: [] });
    });
  }

  test('is reported when it fails to load', async ({ page }) => {
    await page.route(LIBRARY, (route) => route.abort());
    let log = await openVideo(page, HLS);
    await expect.poll(() => getEvents(page)).toBe('ims-load,ims-error');
    expect(log.errors).toEqual([]);
  });

  test('is reported when it fails to load for data set from a script', async ({ page }) => {
    await page.route(LIBRARY, (route) => route.abort());
    let log = await openVideo(page, MP4);
    await expect.poll(() => getEvents(page)).toBe('ims-load,ims-ready');
    await page.evaluate((config) => {
      /** @type {any} */ (document.querySelector('ims-video')).srcData = config;
    }, HLS);
    await expect.poll(() => getEvents(page)).toBe('ims-load,ims-ready,ims-error');
    expect(log.errors).toEqual([]);
  });

});
