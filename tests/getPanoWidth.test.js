import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { getPanoWidth } from '../wgt/pano/getPanoWidth.js';

describe('getPanoWidth', () => {

  it('should grow with the height of the view', () => {
    assert.equal(getPanoWidth(800, 80, 1), getPanoWidth(400, 80, 1) * 2);
  });

  it('should grow when the view is zoomed in', () => {
    assert.ok(getPanoWidth(400, 20, 1) > getPanoWidth(400, 80, 1) * 4);
  });

  it('should not ask for more on screens with a very high density', () => {
    assert.equal(getPanoWidth(400, 80, 2), getPanoWidth(400, 80, 1) * 2);
    assert.equal(getPanoWidth(400, 80, 3), getPanoWidth(400, 80, 2));
  });

});
