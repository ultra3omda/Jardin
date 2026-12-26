// Writes the pictures of the app from the originals of `kawaii/`, at the sizes of ASSETS.md § 6.
//   node design-system/klasso/assets/build-illustrations.mjs
// Site:   apps/web/public/illustrations/<name>.webp and <name>@2x.webp
// Mobile: apps/mobile/assets/illustrations/<name>.webp, @2x and @3x, for the pictures the app shows.
import { mkdir, readdir, stat } from 'node:fs/promises';
import { createRequire } from 'node:module';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const HERE = dirname(fileURLToPath(import.meta.url));
const REPO = resolve(HERE, '../../..');
const sharp = createRequire(join(REPO, 'apps/web/package.json'))('sharp');

const SOURCE = join(HERE, 'kawaii');
const WEB = join(REPO, 'apps/web/public/illustrations');
const MOBILE = join(REPO, 'apps/mobile/assets/illustrations');

/** Full scenes; every other picture is a small one on a transparent background. */
const SCENES = /^(accueil-|activite-|scene-|entree-portail-haut$)/;
/** The reference sheet of the characters is not a picture of the app. */
const NOT_SHOWN = new Set(['personnages']);
/** Scenes of the public site only: the mobile app does not carry them. */
const SITE_ONLY = /^(scene-|entree-portail-haut$)/;

const SIZES = {
  web: { small: [320, 640], scene: [800, 1600] },
  mobile: { small: [160, 320, 480], scene: [400, 800, 1200] },
};
const QUALITY = { small: 82, scene: 68 };

async function write(source, target, width, kind) {
  await sharp(source)
    .resize({ width, withoutEnlargement: true })
    .webp({ quality: QUALITY[kind], alphaQuality: 90, effort: 6 })
    .toFile(target);
  return (await stat(target)).size;
}

await mkdir(WEB, { recursive: true });
await mkdir(MOBILE, { recursive: true });
const names = (await readdir(SOURCE))
  .filter((file) => file.endsWith('.webp'))
  .map((file) => file.slice(0, -5))
  .filter((name) => !NOT_SHOWN.has(name))
  .sort();

let total = { web: 0, mobile: 0 };
for (const name of names) {
  const kind = SCENES.test(name) ? 'scene' : 'small';
  const source = join(SOURCE, `${name}.webp`);
  const [web1, web2] = SIZES.web[kind];
  total.web += await write(source, join(WEB, `${name}.webp`), web1, kind);
  total.web += await write(source, join(WEB, `${name}@2x.webp`), web2, kind);
  if (SITE_ONLY.test(name)) continue;
  const [m1, m2, m3] = SIZES.mobile[kind];
  total.mobile += await write(source, join(MOBILE, `${name}.webp`), m1, kind);
  total.mobile += await write(source, join(MOBILE, `${name}@2x.webp`), m2, kind);
  total.mobile += await write(source, join(MOBILE, `${name}@3x.webp`), m3, kind);
}
console.log(`${names.length} pictures; site ${Math.round(total.web / 1024)} KB, mobile ${Math.round(total.mobile / 1024)} KB`);
