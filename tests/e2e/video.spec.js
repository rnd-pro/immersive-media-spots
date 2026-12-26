import { test, expect } from '@playwright/test';
import { openFixture } from './fixtures.js';

test.describe('ims-video', () => {
  test.beforeEach(async ({ page }) => {
    await page.goto('/wgt/video/test.html');
    await page.waitForSelector('ims-video');
  });

  test('renders custom element', async ({ page }) => {
    let el = page.locator('ims-video');
    await expect(el).toBeVisible();
  });

  test('toolbar is visible', async ({ page }) => {
    let toolbar = page.locator('ims-video').locator('ims-video-toolbar');
    await expect(toolbar).toBeVisible();
  });

  test('setVolume() API', async ({ page }) => {
    await page.evaluate(() => {
      /** @type {any} */
      let el = document.querySelector('ims-video');
      el.setVolume(50);
    });
  });

  test('hotspotState returns { time }', async ({ page }) => {
    let state = await page.evaluate(() => {
      /** @type {any} */
      let el = document.querySelector('ims-video');
      return el.hotspotState;
    });
    expect(state).toHaveProperty('time');
    expect(typeof state.time).toBe('number');
  });
});

/**
 * The box of the shown captions: the browser keeps them in its own closed tree
 *
 * @param {import('@playwright/test').Page} page
 */
async function getCaptionsBox(page) {
  let session = await page.context().newCDPSession(page);
  await session.send('DOM.enable');
  let { nodes } = await session.send('DOM.getFlattenedDocument', {
    depth: -1,
    pierce: true,
  });
  let captions = nodes.find((node) => node.attributes?.includes('-webkit-media-text-track-display'));
  if (!captions) {
    return null;
  }
  let { model } = await session.send('DOM.getBoxModel', {
    nodeId: captions.nodeId,
  });
  return {
    top: model.border[1],
    bottom: model.border[5],
  };
}

test('long captions stay above the toolbar of a small player', async ({ page }) => {
  await openFixture(page, {
    widgets: ['video'],
    body: '',
  });
  await page.evaluate(async () => {
    let canvas = document.createElement('canvas');
    canvas.getContext('2d').fillRect(0, 0, 1, 1);
    let recorder = new MediaRecorder(canvas.captureStream(10));
    let recorded = new Promise((resolve) => {
      recorder.ondataavailable = ({ data }) => resolve(data);
    });
    recorder.start();
    setTimeout(() => recorder.stop(), 500);
    let captions = `WEBVTT\n\n00:00.000 --> 00:10.000\n${'Long captions '.repeat(9)}`;
    let config = {
      imsType: 'video',
      sources: [{ src: URL.createObjectURL(await recorded) }],
      tracks: [{ src: URL.createObjectURL(new Blob([captions])), kind: 'subtitles' }],
    };
    localStorage.setItem('ims-video:captions', '1');
    let player = document.createElement('ims-video');
    player.setAttribute('src-data', URL.createObjectURL(new Blob([JSON.stringify(config)])));
    document.body.append(player);
  });
  await page.waitForFunction(() => {
    /** @type {any} */
    let player = document.querySelector('ims-video');
    return player.ref.video?.readyState > 1 && player.ref.video.textTracks[0]?.cues?.length;
  });
  await page.evaluate(() => {
    /** @type {any} */
    let player = document.querySelector('ims-video');
    player.seek(1);
  });
  let toolbar = await page.locator('ims-video-toolbar').boundingBox();
  await expect.poll(async () => (await getCaptionsBox(page))?.bottom).toBeLessThanOrEqual(toolbar.y);
});
