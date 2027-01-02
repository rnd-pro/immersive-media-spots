import { test, expect } from '@playwright/test';
import { FIXTURE_ORIGIN, imageList, openFixture } from './fixtures.js';

test.describe('ims-pano', () => {
  test.beforeEach(async ({ page }) => {
    await page.goto('/wgt/pano/test.html');
    await page.waitForSelector('ims-pano');
  });

  test('renders custom element', async ({ page }) => {
    let el = page.locator('ims-pano');
    await expect(el).toBeVisible();
  });

  test('has canvas (WebGL)', async ({ page }) => {
    let canvas = page.locator('ims-pano').locator('canvas');
    await expect(canvas).toBeVisible();
  });

  test('toolbar is visible', async ({ page }) => {
    let toolbar = page.locator('ims-pano').locator('ims-pano-toolbar');
    await expect(toolbar).toBeVisible();
  });

  test('hotspotState returns { yaw, pitch }', async ({ page }) => {
    await page.waitForTimeout(2000);
    let state = await page.evaluate(() => {
      /** @type {any} */
      let el = document.querySelector('ims-pano');
      el.lookAt(90, 15);
      return el.hotspotState;
    });
    expect(state).toHaveProperty('yaw', 90);
    expect(state).toHaveProperty('pitch', 15);
  });
});

test.describe('renderer of ims-pano', () => {
  /** @type {string[]} */
  let requests;

  test.beforeEach(async ({ page }) => {
    requests = [];
    page.on('request', (request) => requests.push(request.url()));
    await openFixture(page, {
      widgets: [
        'pano',
      ],
      body: '<ims-pano src-data="pano.json" dispatch-events></ims-pano>',
      data: {
        'pano.json': {
          imsType: 'pano',
          srcList: imageList(1),
        },
        'missing.json': {
          imsType: 'pano',
          srcList: [
            'missing.jpg',
          ],
        },
      },
    });
    await page.waitForSelector('ims-pano[active]');
  });

  /** @param {import('@playwright/test').Page} page */
  function getCenterPixel(page) {
    return page.evaluate(async () => {
      /** @type {any} */
      let { canvas } = document.querySelector('ims-pano');
      let ctx = document.createElement('canvas').getContext('2d');
      await new Promise(requestAnimationFrame);
      ctx.drawImage(canvas, -canvas.width / 2, -canvas.height / 2);
      return [...ctx.getImageData(0, 0, 1, 1).data];
    });
  }

  test('does not need three.js', () => {
    expect(requests.some((url) => url.includes('/wgt/pano/'))).toBe(true);
    expect(requests.filter((url) => url.includes('/three/'))).toEqual([]);
  });

  test('does not keep the previous picture when the new one fails to load', async ({ page }) => {
    await page.evaluate(() => {
      let widget = document.querySelector('ims-pano');
      let isFailed = new Promise((resolve) => {
        widget.addEventListener('ims-error', resolve, { once: true });
      });
      widget.setAttribute('src-data', 'missing.json');
      return isFailed;
    });
    expect(await getCenterPixel(page)).toEqual([
      0,
      0,
      0,
      255,
    ]);
  });

  test('draws the picture again after the browser takes the WebGL context away', async ({ page }) => {
    const RED = [
      255,
      0,
      0,
      255,
    ];
    expect(await getCenterPixel(page)).toEqual(RED);
    await page.evaluate(async () => {
      /** @type {any} */
      let { canvas } = document.querySelector('ims-pano');
      let extension = canvas.getContext('webgl2').getExtension('WEBGL_lose_context');
      for (let [method, event] of [['loseContext', 'webglcontextlost'], ['restoreContext', 'webglcontextrestored']]) {
        let isDone = new Promise((resolve) => {
          canvas.addEventListener(event, resolve, { once: true });
        });
        extension[method]();
        await isDone;
        await new Promise((resolve) => {
          setTimeout(resolve, 50);
        });
      }
    });
    expect(await getCenterPixel(page)).toEqual(RED);
  });
});

test('ims-pano loads the variant for its size, and a larger one only after zooming in', async ({ page }) => {
  /** @type {string[]} */
  let variants = [];
  page.on('request', (request) => {
    let [, variant] = request.url().split('/fixture/img/0/');
    if (variant) {
      variants.push(variant);
    }
  });
  await openFixture(page, {
    widgets: [
      'pano',
    ],
    body: '<ims-pano src-data="pano.json"></ims-pano>',
    data: {
      'pano.json': {
        imsType: 'pano',
        urlTemplate: `${FIXTURE_ORIGIN}/fixture/img/{UID}/{VARIANT}`,
        variants: [
          '512',
          '1024',
          '2048',
        ],
        maxVariantName: '4096',
        cdnIdList: [
          '0',
        ],
      },
    },
  });
  await page.waitForSelector('ims-pano[active]');
  let zoom = (/** @type {number[]} */ ...angles) => page.evaluate(async (angles) => {
    /** @type {any} */
    let widget = document.querySelector('ims-pano');
    angles.forEach((angle) => widget.setFov(angle));
    await new Promise((resolve) => {
      setTimeout(resolve, 600);
    });
  }, angles);
  expect(variants).toEqual(['1024']);
  await zoom(40, 20);
  expect(variants).toEqual(['1024', '4096']);
  await zoom(80);
  expect(variants).toEqual(['1024', '4096']);
});
