/**
 * Pictures of the demo on the image CDN. CIT publishes them from the repo of rnd-pro.com,
 * folder `cit/cit-store/ims-demo/`. A changed picture gets a new id there.
 */
const URL_TEMPLATE = 'https://rnd-pro.com/idn/{UID}/{VARIANT}';

/** A picture is never enlarged to 2048, so this is the full size of all pictures but the panoramas */
const FULL_SIZE = '2048';

/** File in `media/` without the extension, and its id */
const IDS = {
  hall: 'da22d7a5-5e77-4678-afb5-490466058300',
  'hall-hot': '87e20257-9ba8-4531-3e3a-9f3ac8304c00',
  'hall-fixed': '729fe54e-35b1-4d8d-a84d-48cecf22ad00',
  'hall-reflection': '393a2c60-052b-4d0b-7eed-5508cad4c800',
  'heat/normal': '40a7e378-3431-490e-bb72-b07c320bd400',
  'heat/hot': '61881ed3-30c9-491a-f8df-61446d635a00',
  repair: '1e2e1575-6fcd-4548-89ac-8e9f3ca5fd00',
  'journal/1': '29dc70b5-8af1-4809-772a-aa5b49ad5800',
  'journal/2': '73dea723-ac7c-42f8-2ab7-67470df4ed00',
  'journal/3': 'bceef5fe-ea0f-45c9-74b5-7d961187ed00',
  'journal/4': '95325be2-fc2b-4508-e5ee-38d77009a500',
  'sound/1': '50dd14e5-38a8-452e-c5d0-be97d1775500',
  'sound/2': 'c7869c3f-6540-49cc-a300-6b091187c000',
  'pump/01': '71e2b5d3-8747-464e-eb71-81216d79d500',
  'pump/02': 'f29c25a5-50e7-43c4-8620-d3c37dcb6400',
  'pump/03': 'd6698116-e0e4-4330-8e23-831fda9ae500',
  'pump/04': '61b5124c-9215-47c7-1047-16d195e80400',
  'pump/05': '72597aaf-031c-4e29-a145-5080b7159800',
  'pump/06': '7f3d5e95-b812-44c5-d83c-94de2889a900',
  'pump/07': 'e811e3c8-4c64-4e65-f7ae-84c6a072fd00',
  'pump/08': '8a5ad874-ab79-4aad-834d-509e84ce7800',
  'pump/09': '5a2f112b-2bff-43e3-4e71-4fe518dc2b00',
  'pump/10': '33491630-54b0-4644-bbb3-60f4c0a79200',
  'pump/11': 'bd31cd62-adee-452a-117b-f4a9e8e7ae00',
  'pump/12': '4b993261-cf11-48dd-f38a-7227b3238c00',
  'pump/13': '72f9d2d8-0306-4540-d156-07cce1a17b00',
  'pump/14': '538e055d-73c8-41a9-198b-a999fcbb8800',
  'pump/15': 'b2e838f4-8e17-444f-d184-2480f7e9c200',
  'pump/16': '97dfa39c-56b4-4469-ea3a-96264bb78000',
  'pump/17': '1772baf8-5e00-46f5-c003-a264f6152e00',
  'pump/18': 'ba1b3ba9-7937-4522-ab10-7ccc6c920000',
  'pump/19': '6e966572-0ccd-4782-7200-f421ea45cf00',
  'pump/20': '3c55510c-bb5c-4e98-327f-248a272a4800',
  'pump/21': '9ce0598f-eb91-45cc-e004-c3a362c2ef00',
  'pump/22': '14200349-bb6f-48a2-d2c8-dbbab6ccc300',
  'pump/23': '463107b1-7574-453f-9efb-36a1602df800',
  'pump/24': 'e63e4e6b-c0c4-405d-3ca3-f8a2a923a600',
  'pump/25': 'e7fc481a-6bb6-4186-2490-17c811f83000',
  'pump/26': '85a15cb2-02a5-475c-9dd0-c7d1a2356000',
  'pump/27': '85a13682-102f-4957-f83f-e08871ab6d00',
  'pump/28': 'e87c657f-f995-4edd-a707-16b5870e4400',
  'pump/29': '9837daaa-3066-47c2-98d0-9484bc479500',
  'pump/30': '6eb2adbb-d37b-4dd1-5f0a-32834b74af00',
  'pump/31': '5a7001ca-86f4-4bc8-0e85-1305b476ed00',
  'pump/32': 'b8f1c3f7-5fba-4d23-e4a1-2b5cf35f7800',
  'pump/33': 'a5a79ade-9fa4-4cfc-ca4e-a4d4b588b800',
  'pump/34': '02df7fdd-b31b-453c-00d1-aab64e8d5800',
  'pump/35': '207b2d0f-3c0f-4297-4d0a-14f1b71f7f00',
  'pump/36': 'cb2cb946-815b-43f2-2fe2-a7a787054b00',
};

/** @param {keyof typeof IDS} name */
export function getPictureUrl(name) {
  return URL_TEMPLATE.replace('{UID}', IDS[name]).replace('{VARIANT}', FULL_SIZE);
}

/**
 * Part of an IMS config: the widget chooses the size
 *
 * @param {string[]} names
 */
export function getPictureList(names) {
  return {
    urlTemplate: URL_TEMPLATE,
    variants: [
      '860',
      FULL_SIZE,
    ],
    cdnIdList: names.map((name) => IDS[name]),
  };
}

/** @param {keyof typeof IDS} name */
export function getPanorama(name) {
  return {
    urlTemplate: URL_TEMPLATE,
    maxVariantName: 'original',
    cdnIdList: [
      IDS[name],
    ],
  };
}
