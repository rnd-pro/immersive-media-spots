/**
 * Links are absolute, because rnd-pro.com/ims shows the same scenes.
 * To preview changed scenes locally, set `./` here and run `node demo/station/build.js spots`
 */
const DEMO_URL = 'https://rnd-pro.github.io/immersive-media-spots/demo/';

/** @param {string} file */
export function getMediaUrl(file) {
  return `${DEMO_URL}media/${file}`;
}

/** @param {string} scene */
export function getSceneLinks(scene) {
  return {
    targetSrcData: `${DEMO_URL}scenes/${scene}.json`,
    // The map has its own markers
    targetHotspotsData: scene.startsWith('map') ? undefined : `${DEMO_URL}scenes/${scene}-hotspots.json`,
  };
}
