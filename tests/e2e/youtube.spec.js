import { test, expect } from '@playwright/test';
import { openFixture, FIXTURE_ORIGIN } from './fixtures.js';

const PLAYER = 'https://www.youtube-nocookie.com/embed/';

const VIDEO = {
  imsType: 'video',
  youtubeId: 'abc-DEF_123',
  coverUrl: `${FIXTURE_ORIGIN}/fixture/img/1/400x200`,
};

/** A page that answers like the player of YouTube and keeps the commands it got */
const PLAYER_PAGE = `<!DOCTYPE html><script>
  window.commands = [];
  window.sendState = (info) => parent.postMessage(JSON.stringify({ event: 'onStateChange', info }), '*');
  addEventListener('message', (e) => {
    let { event, func, args } = JSON.parse(e.data);
    commands.push([func || event, ...args || []].join(' '));
    if (func === 'addEventListener') {
      sendState(1);
    }
  });
</script>`;

/**
 * @param {import('@playwright/test').Page} page
 * @returns {Promise<string[]>} addresses of the opened players
 */
async function mockPlayer(page) {
  /** @type {string[]} */
  let requests = [];
  await page.route('https://www.youtube-nocookie.com/**', (route) => {
    requests.push(route.request().url());
    return route.fulfill({
      contentType: 'text/html',
      body: PLAYER_PAGE,
    });
  });
  return requests;
}

/** @param {import('@playwright/test').Page} page */
let getPlayer = (page) => page.frames().find((frame) => frame.url().startsWith(PLAYER));

/**
 * @param {import('@playwright/test').Page} page
 * @param {string} command
 */
let expectCommand = (page, command) => expect.poll(() => getPlayer(page)?.evaluate('window.commands || []')).toContain(command);

test.describe('YouTube in ims-video', () => {
  test('YouTube is asked only after a click, the cover comes back at the end', async ({ page }) => {
    let requests = await mockPlayer(page);
    await openFixture(page, {
      widgets: ['video'],
      body: '<ims-video src-data="/fixture/video.json"></ims-video>',
      data: {
        'video.json': VIDEO,
      },
    });
    let cover = page.locator('ims-video .cover');
    await expect(cover.locator('img')).toHaveJSProperty('naturalWidth', 400);
    await expect(page.locator('ims-video-toolbar')).toBeHidden();
    expect(requests).toEqual([]);

    await cover.click();
    await expect(cover).toBeHidden();
    await expectCommand(page, 'addEventListener onStateChange');
    let url = new URL(requests[0]);
    expect(url.pathname).toBe('/embed/abc-DEF_123');
    expect(url.searchParams.get('origin')).toBe(FIXTURE_ORIGIN);

    await getPlayer(page).evaluate('sendState(0)');
    await expect(cover).toBeVisible();
    await expect(page.locator('ims-video iframe')).toHaveCount(0);
  });

  test('the methods control the player', async ({ page }) => {
    await mockPlayer(page);
    await openFixture(page, {
      widgets: ['video'],
      body: '<ims-video src-data="/fixture/video.json"></ims-video>',
      data: {
        'video.json': VIDEO,
      },
    });
    let widget = page.locator('ims-video[active]');
    await widget.evaluate((/** @type {any} */ el) => el.togglePlay());
    await expectCommand(page, 'addEventListener onStateChange');
    await expect(async () => {
      await widget.evaluate((/** @type {any} */ el) => el.togglePlay());
      expect(await getPlayer(page).evaluate('commands')).toContain('pauseVideo');
    }).toPass();
    await getPlayer(page).evaluate('sendState(2)');
    await widget.evaluate((/** @type {any} */ el) => el.seek(12));
    await expectCommand(page, 'seekTo 12 true');
    await expect(async () => {
      await widget.evaluate((/** @type {any} */ el) => el.togglePlay());
      expect(await getPlayer(page).evaluate('commands')).toContain('playVideo');
    }).toPass();
  });

  test('nothing of a story lies over the player', async ({ page }) => {
    await mockPlayer(page);
    await openFixture(page, {
      widgets: ['viewer'],
      body: '<ims-viewer src-data="/fixture/video.json" hotspots="/fixture/spots.json" url-template="/wgt/{{imsType}}/index.js"></ims-viewer>',
      data: {
        'video.json': VIDEO,
        'spots.json': {
          imsType: 'hotspots',
          spots: [
            {
              id: 'next',
              label: 'Next',
              targetSrcData: '/fixture/next.json',
              x: 0,
              y: 0,
            },
          ],
        },
        'next.json': {
          ...VIDEO,
          youtubeId: 'next',
        },
      },
    });
    let spot = page.locator('ims-hotspots .spot');
    let toolbar = page.locator('ims-viewer-toolbar');
    let cover = page.locator('ims-video .cover');
    await expect(spot).toBeVisible();
    // The corner of the cover, not of the widget
    let widgetBox = await page.locator('ims-video').boundingBox();
    let spotBox = await spot.boundingBox();
    expect(spotBox.y + spotBox.height / 2 - widgetBox.y).toBeCloseTo(50, 0);

    await cover.locator('ims-button').click();
    await expect(spot).toBeHidden();
    let viewerBox = await page.locator('ims-viewer').boundingBox();
    let toolbarBox = await toolbar.boundingBox();
    let playerBox = await page.locator('ims-video iframe').boundingBox();
    expect(playerBox.y).toBe(toolbarBox.y + toolbarBox.height);
    expect(playerBox.y + playerBox.height).toBe(viewerBox.y + viewerBox.height);

    await toolbar.locator('[icon="close"]').click();
    await expect(spot).toBeVisible();
    await expect(cover).toBeVisible();

    await cover.locator('ims-button').click();
    await toolbar.locator('[icon="graph"]').click();
    await expect(page.locator('ims-video iframe')).toHaveCount(0);
    await expect(page.locator('ims-viewer-graph')).toBeVisible();
  });
});
