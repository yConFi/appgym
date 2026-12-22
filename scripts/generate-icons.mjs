// Draws the Magnesia icon (a chalk tally on plum) and writes every size.
// Run with `npm run icons` and commit the result.
import { mkdir, writeFile } from "node:fs/promises";
import sharp from "sharp";
import { palette } from "../src/lib/palette.ts";

const root = new URL("../", import.meta.url);
const output = (path) => new URL(path, root);

/**
 * `scale` grows the tally around the centre. At 1 it fits the maskable safe
 * zone (a circle of radius 40%); plain icons have room for more.
 */
function artwork(scale) {
  return Buffer.from(`<svg xmlns="http://www.w3.org/2000/svg" width="512" height="512" viewBox="0 0 512 512">
  <filter id="chalk" x="0" y="0" width="512" height="512" filterUnits="userSpaceOnUse">
    <feTurbulence type="fractalNoise" baseFrequency="0.09" numOctaves="3" seed="7" result="noise"/>
    <feDisplacementMap in="SourceGraphic" in2="noise" scale="9" xChannelSelector="R" yChannelSelector="G"/>
  </filter>
  <rect width="512" height="512" fill="${palette.light.action}"/>
  <g transform="translate(256 256) scale(${scale}) translate(-256 -256)">
    <g filter="url(#chalk)" stroke="${palette.dark.text}" stroke-width="30" stroke-linecap="round" fill="none">
      <path d="M169 147 L161 365"/>
      <path d="M229 141 L224 370"/>
      <path d="M290 146 L285 366"/>
      <path d="M351 142 L345 363"/>
      <path d="M132 318 L382 192"/>
    </g>
  </g>
</svg>`);
}

/** Opaque RGB: iOS paints transparency black. */
const render = (size, scale) =>
  sharp(artwork(scale), { density: (72 * size) / 512 })
    .resize(size, size)
    .flatten({ background: palette.light.action })
    .removeAlpha();

/** ICO container holding PNG images. Next.js requires them to be RGBA. */
function ico(images) {
  const header = Buffer.alloc(6 + 16 * images.length);
  header.writeUInt16LE(1, 2);
  header.writeUInt16LE(images.length, 4);
  let offset = header.length;
  images.forEach(({ size, png }, index) => {
    const entry = 6 + 16 * index;
    header.writeUInt8(size, entry);
    header.writeUInt8(size, entry + 1);
    header.writeUInt16LE(1, entry + 4);
    header.writeUInt16LE(32, entry + 6);
    header.writeUInt32LE(png.length, entry + 8);
    header.writeUInt32LE(offset, entry + 12);
    offset += png.length;
  });
  return Buffer.concat([header, ...images.map(({ png }) => png)]);
}

await mkdir(output("public/icons/"), { recursive: true });

for (const [name, size, scale] of [
  ["apple-touch-icon.png", 180, 1.2],
  ["icon-192.png", 192, 1.2],
  ["icon-512.png", 512, 1.2],
  ["icon-maskable-512.png", 512, 1],
]) {
  await writeFile(output(`public/icons/${name}`), await render(size, scale).png().toBuffer());
}

const favicon = await Promise.all(
  [16, 32, 48].map(async (size) => ({
    size,
    png: await render(size, 1.35).ensureAlpha().png().toBuffer(),
  })),
);
await writeFile(output("src/app/favicon.ico"), ico(favicon));
