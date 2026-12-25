import { test, expect } from '@playwright/test';
import { createModel, imageList, openFixture } from './fixtures.js';

const SPOTS = '<ims-hotspots src-data="spots.json"></ims-hotspots>';

/**
 * Center of the visible spot relative to the widget, in pixels
 *
 * @param {import('@playwright/test').Page} page
 */
function getSpotPosition(page) {
  return page.evaluate(() => {
    let overlay = document.querySelector('ims-hotspots');
    let spot = overlay.shadowRoot.querySelector('.spot[visible]');
    if (!spot) {
      return null;
    }
    let box = overlay.parentElement.getBoundingClientRect();
    let { x, y, width, height } = spot.getBoundingClientRect();
    return [
      Math.round(x + width / 2 - box.x),
      Math.round(y + height / 2 - box.y),
    ];
  });
}

/**
 * Turns the widget and reads the rendered pixel under the spot. The canvas keeps its pixels until the end of the frame.
 *
 * @param {import('@playwright/test').Page} page
 * @param {string} method
 * @param {number[]} args
 * @returns {Promise<number[] | null>}
 */
function getPixelUnderSpot(page, method, args) {
  return page.evaluate(async ([method, args]) => {
    let overlay = document.querySelector('ims-hotspots');
    /** @type {any} */
    let widget = overlay.parentElement;
    widget[method](...args);
    for (let i = 0; i < 3; i++) {
      await new Promise(requestAnimationFrame);
    }
    /** @type {HTMLElement} */
    let spot = overlay.shadowRoot.querySelector('.spot[visible]');
    if (!spot) {
      return null;
    }
    let canvas = document.createElement('canvas');
    canvas.width = widget.canvas.width;
    canvas.height = widget.canvas.height;
    let ctx = canvas.getContext('2d');
    ctx.drawImage(widget.canvas, 0, 0);
    let x = parseFloat(spot.style.left) / 100 * canvas.width;
    let y = parseFloat(spot.style.top) / 100 * canvas.height;
    return [...ctx.getImageData(x, y, 1, 1).data];
  }, /** @type {const} */ ([method, args]));
}

// The widget is 400x300, so a square picture takes 300x300 in the middle
for (let type of ['spinner', 'gallery', 'diff']) {
  test(`spots of ims-${type} are placed relative to the picture`, async ({ page }) => {
    await openFixture(page, {
      widgets: [
        type,
        'hotspots',
      ],
      body: `<ims-${type} src-data="data.json">${SPOTS}</ims-${type}>`,
      data: {
        'data.json': { imsType: type, srcList: imageList(2, '900x900') },
        'spots.json': { imsType: 'hotspots', spots: [{ id: 'a', label: 'A', x: 0.2, y: 0.4 }] },
      },
    });
    await expect.poll(() => getSpotPosition(page)).toEqual([110, 120]);

    await page.evaluate((type) => {
      /** @type {HTMLElement} */
      let widget = document.querySelector(`ims-${type}`);
      widget.style.cssText = 'width: 300px; height: 500px';
    }, type);
    await expect.poll(() => getSpotPosition(page)).toEqual([60, 220]);
  });
}

test('spots of ims-video are placed relative to the picture', async ({ page }) => {
  await openFixture(page, {
    widgets: [
      'video',
      'hotspots',
    ],
    body: `<ims-video src-data="data.json">${SPOTS}</ims-video>`,
    data: {
      'data.json': { imsType: 'video', sources: [] },
      'spots.json': {
        imsType: 'hotspots',
        spots: [{ id: 'a', label: 'A', x: 0, y: 0, keyframes: { 0: { x: 0.2, y: 0.4 } } }],
      },
    },
  });
  await expect.poll(() => getSpotPosition(page)).toEqual([80, 120]);
  await page.evaluate(() => {
    let video = document.querySelector('ims-video').shadowRoot.querySelector('video');
    Object.defineProperties(video, {
      videoWidth: { value: 900 },
      videoHeight: { value: 900 },
    });
  });
  await expect.poll(() => getSpotPosition(page)).toEqual([110, 120]);
});

test('spots of ims-audio are placed relative to the cover', async ({ page }) => {
  let [coverUrl] = imageList(1, '900x900');
  await openFixture(page, {
    widgets: [
      'audio',
      'hotspots',
    ],
    body: `<ims-audio src-data="data.json">${SPOTS}</ims-audio>`,
    data: {
      'data.json': { imsType: 'audio', coverUrl, srcList: ['/wgt/audio/test-audio.wav'] },
      'spots.json': { imsType: 'hotspots', spots: [{ id: 'a', label: 'A', x: 0.2, y: 0.4 }] },
    },
  });
  await expect.poll(() => getSpotPosition(page)).toEqual([110, 120]);

  // Without a height of its own the widget takes the shape of the cover
  await page.evaluate(() => {
    /** @type {HTMLElement} */
    let widget = document.querySelector('ims-audio');
    widget.style.height = 'auto';
  });
  await expect.poll(() => getSpotPosition(page)).toEqual([80, 160]);

  // The player stays usable without the cover
  await page.evaluate(() => {
    /** @type {any} */ (document.querySelector('ims-audio')).srcData = {
      coverUrl: 'missing.jpg',
      srcList: ['/wgt/audio/test-audio.wav'],
    };
  });
  await expect.poll(() => page.evaluate(() => document.querySelector('ims-audio').clientHeight)).toBe(80);
});

test('an anchored spot stays on its object in the panorama', async ({ page }) => {
  // A red circle at 40 degrees to the right and 20 degrees up from the image center
  let image = `<svg xmlns="http://www.w3.org/2000/svg" width="1800" height="900">
    <rect width="100%" height="100%" fill="#00f"/>
    <circle cx="1100" cy="350" r="15" fill="#f00"/>
  </svg>`;
  await openFixture(page, {
    widgets: [
      'pano',
      'hotspots',
    ],
    body: `<ims-pano src-data="data.json">${SPOTS}</ims-pano>`,
    data: {
      'data.json': { imsType: 'pano', srcList: [`data:image/svg+xml,${encodeURIComponent(image)}`] },
      'spots.json': {
        imsType: 'hotspots',
        spots: [{ id: 'a', label: 'A', anchor: { yaw: 40, pitch: 20 } }],
      },
    },
  });
  await page.waitForSelector('ims-pano[active]');
  await expect.poll(() => getPixelUnderSpot(page, 'lookAt', [40, 20])).toEqual([255, 0, 0, 255]);
  for (let direction of [[60, 0], [15, -10], [75, 45], [400, 50]]) {
    expect(await getPixelUnderSpot(page, 'lookAt', direction), `${direction}`).toEqual([255, 0, 0, 255]);
  }
  await page.evaluate(() => /** @type {any} */ (document.querySelector('ims-pano')).lookAt(45, 10));
  expect(await getPixelUnderSpot(page, 'setFov', [30])).toEqual([255, 0, 0, 255]);
  expect(await getPixelUnderSpot(page, 'lookAt', [220, -20])).toBe(null);
});

test('an anchored spot stays on its object on the model', async ({ page }) => {
  let createTriangle = (/** @type {number} */ x, /** @type {number} */ y, /** @type {number} */ z) => [
    [x - 0.04, y - 0.04, z],
    [x + 0.04, y - 0.04, z],
    [x, y + 0.05, z],
  ];
  await openFixture(page, {
    widgets: [
      'model',
      'hotspots',
    ],
    body: `<ims-model src-data="data.json">${SPOTS}</ims-model>`,
    data: {
      'model.gltf': createModel([
        ...createTriangle(0.5, 0.4, 0.2),
        ...createTriangle(-0.5, -0.2, -0.1),
      ]),
      'data.json': { imsType: 'model', autoplay: false, srcList: ['model.gltf'] },
      'spots.json': {
        imsType: 'hotspots',
        spots: [{ id: 'a', label: 'A', anchor: { point: [0.5, 0.4, 0.2], normal: [0, 0, 1] } }],
      },
    },
  });
  await page.waitForSelector('ims-model[active]');
  for (let rotation of [[0, 0], [0.6, 0.7], [-0.5, -0.8], [0.9, 0]]) {
    let [, , , alpha] = await getPixelUnderSpot(page, 'setRotation', rotation);
    expect(alpha, `${rotation}`).toBe(255);
  }
  // The other side of the surface
  expect(await getPixelUnderSpot(page, 'setRotation', [0, Math.PI])).toBe(null);
});
