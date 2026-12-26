/**
 * @typedef {Object} NavGraphNode
 * @property {string} srcData
 * @property {string} hotspots
 * @property {string} label Text of the first link to this object
 * @property {string} imsType Empty until the config of the object is loaded
 * @property {boolean} isVisited
 * @property {NavGraphNode | null} parent The object where the first link was found
 * @property {number} depth Number of steps from the start
 * @property {Set<NavGraphNode>} links
 */

/** @param {string} url */
let toAbsolute = (url) => url && new URL(url, document.baseURI).href;

/** IMS objects of a story and the links between them, collected while the visitor moves through it */
export class NavGraph {

  /** @type {Map<string, NavGraphNode>} */
  #nodes = new Map();

  /** @type {NavGraphNode | null} */
  current = null;

  get nodes() {
    return [...this.#nodes.values()];
  }

  /**
   * @param {string} srcData
   * @param {string} [hotspots]
   * @param {NavGraphNode | null} [parent]
   */
  #getNode(srcData, hotspots = '', parent = null) {
    // The same object can have a relative address in one place and an absolute one in another
    let key = [srcData, hotspots].map(toAbsolute).join(' ');
    let node = this.#nodes.get(key);
    if (!node) {
      node = {
        srcData,
        hotspots,
        label: '',
        imsType: '',
        isVisited: false,
        parent,
        depth: parent ? parent.depth + 1 : 0,
        links: new Set(),
      };
      this.#nodes.set(key, node);
    }
    return node;
  }

  /**
   * @param {string} srcData
   * @param {string} [hotspots]
   */
  open(srcData, hotspots) {
    this.current = this.#getNode(srcData, hotspots);
    return this.current;
  }

  /**
   * @param {NavGraphNode} node
   * @param {(HotspotSpot | ImsMapMarker)[]} [links] Links without an IMS object are skipped
   */
  addLinks(node, links = []) {
    for (let { targetSrcData, targetHotspotsData, label } of links) {
      if (!targetSrcData) continue;
      let target = this.#getNode(targetSrcData, targetHotspotsData, node);
      if (target === node) continue;
      target.label ||= label || '';
      node.links.add(target);
    }
  }

  /** Objects grouped by the distance from the start, next to the other objects of the same parent */
  getColumns() {
    /** @type {NavGraphNode[][]} */
    let columns = [];
    for (let node of this.nodes) {
      (columns[node.depth] ||= []).push(node);
    }
    columns.slice(1).forEach((column, i) => {
      column.sort((a, b) => columns[i].indexOf(a.parent) - columns[i].indexOf(b.parent));
    });
    return columns;
  }
}
