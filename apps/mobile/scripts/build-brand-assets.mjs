// Makes the app icon, Android adaptive icon layers, splash image and favicon
// in assets/ from the SVG sources in assets/brand/ (R-04). The PNGs are
// committed; run this after changing a source:
// `pnpm --filter @frisch-whist/mobile brand:generate`.
//
// - icon.svg: the iOS icon as drawn, and the source of the Android layers
//   and the favicon. Its top-level groups `backdrop`, `glow` and `character`
//   are read by id.
// - mascot.svg: the character with the whole card, for the splash, and as
//   markup for the home screen (src/brand/mascot.generated.ts, A-24).

import { Buffer } from "node:buffer";
import { readFileSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { crc32, deflateSync } from "node:zlib";

import { Resvg } from "@resvg/resvg-js";

const root = join(dirname(fileURLToPath(import.meta.url)), "..");
const assets = join(root, "assets");
const SIZE = 1024;

const icon = readFileSync(join(assets, "brand", "icon.svg"), "utf8");
const mascot = readFileSync(join(assets, "brand", "mascot.svg"), "utf8");

/** The inner markup of the top-level `<g id="…">` group, nested groups included. */
function group(svg, id) {
  const open = `<g id="${id}">`;
  const start = svg.indexOf(open);
  if (start === -1 || svg.indexOf(open, start + 1) !== -1) {
    throw new Error(`icon.svg needs exactly one <g id="${id}">`);
  }
  const tag = /<g[\s>]|<\/g>/g;
  tag.lastIndex = start + open.length;
  let depth = 1;
  for (let match = tag.exec(svg); match !== null; match = tag.exec(svg)) {
    depth += match[0] === "</g>" ? -1 : 1;
    if (depth === 0) return svg.slice(start + open.length, match.index);
  }
  throw new Error(`<g id="${id}"> is not closed`);
}

function square(content) {
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${SIZE}" height="${SIZE}" viewBox="0 0 ${SIZE} ${SIZE}">${content}</svg>`;
}

// Android shows the middle 72 of an adaptive layer's 108 dp, masked to a
// shape of the launcher's choosing, and promises only a 66 dp circle. The
// character shrinks to keep its face well inside that circle; the card still
// runs off the bottom of the visible part, as on the iOS icon.
const ADAPTIVE = `translate(512 512) scale(0.72) translate(-512 -560)`;

const backdrop = group(icon, "backdrop");
const glow = group(icon, "glow");
const character = group(icon, "character");

/**
 * The character as one colour for Android's themed icons, which keep only
 * the alpha: a line drawing where the outlines (#2A1E14) are cut out of the
 * shapes. The blush has no outline and would only blur the face, so it goes.
 */
function monochrome(markup) {
  const recoloured = markup
    .replace(/<circle class="blush"[^>]*\/>/g, "")
    .replace(/#[0-9A-Fa-f]{6}\b/g, (colour) =>
      colour.toUpperCase() === "#2A1E14" ? "#000000" : "#FFFFFF",
    );
  return (
    `<defs><mask id="m" maskUnits="userSpaceOnUse" x="0" y="0" width="${SIZE}" height="${SIZE}">` +
    `<g transform="${ADAPTIVE}">${recoloured}</g></mask></defs>` +
    `<rect width="${SIZE}" height="${SIZE}" fill="#FFFFFF" mask="url(#m)"/>`
  );
}

// The splash image is square. Android 12+ shows it as the splash icon,
// masked to a circle two thirds of its width, so the character fits in that.
const MASCOT_SCALE = 0.92;
const MASCOT_WIDTH = 432;
const MASCOT_HEIGHT = 600;
const mascotInner = mascot.slice(
  mascot.indexOf(">", mascot.indexOf("<svg")) + 1,
  mascot.lastIndexOf("</svg>"),
);
const splash =
  `<g transform="translate(${SIZE / 2} ${SIZE / 2}) scale(${MASCOT_SCALE}) ` +
  `translate(${-296 - MASCOT_WIDTH / 2} ${-226 - MASCOT_HEIGHT / 2})">${mascotInner}</g>`;

if (!mascot.includes(`viewBox="296 226 ${MASCOT_WIDTH} ${MASCOT_HEIGHT}"`)) {
  throw new Error("mascot.svg's viewBox changed: update the splash placement");
}

function render(svg, width) {
  return new Resvg(svg, { fitTo: { mode: "width", value: width } }).render();
}

/**
 * The image as a PNG without an alpha channel, which App Store icons must
 * not have. resvg writes RGBA only, so this encodes the RGB rows itself.
 */
function opaquePng({ width, height, pixels }) {
  const rows = Buffer.alloc((width * 3 + 1) * height);
  for (let y = 0; y < height; y++) {
    const row = y * (width * 3 + 1);
    for (let x = 0; x < width; x++) {
      const from = (y * width + x) * 4;
      if (pixels[from + 3] !== 255) throw new Error("the iOS icon must be opaque");
      pixels.copy(rows, row + 1 + x * 3, from, from + 3);
    }
  }
  const chunk = (type, data) => {
    const length = Buffer.alloc(4);
    length.writeUInt32BE(data.length);
    const body = Buffer.concat([Buffer.from(type, "ascii"), data]);
    const crc = Buffer.alloc(4);
    crc.writeUInt32BE(crc32(body));
    return Buffer.concat([length, body, crc]);
  };
  const header = Buffer.alloc(13);
  header.writeUInt32BE(width, 0);
  header.writeUInt32BE(height, 4);
  header.writeUInt8(8, 8); // bit depth
  header.writeUInt8(2, 9); // colour type: RGB
  return Buffer.concat([
    Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]),
    chunk("IHDR", header),
    chunk("IDAT", deflateSync(rows, { level: 9 })),
    chunk("IEND", Buffer.alloc(0)),
  ]);
}

const outputs = {
  "icon.png": opaquePng(render(icon, SIZE)),
  "android-icon-background.png": render(
    square(`${backdrop}<g transform="${ADAPTIVE}">${glow}</g>`),
    SIZE,
  ).asPng(),
  "android-icon-foreground.png": render(
    square(`<g transform="${ADAPTIVE}">${character}</g>`),
    SIZE,
  ).asPng(),
  "android-icon-monochrome.png": render(square(monochrome(character)), SIZE).asPng(),
  "splash-icon.png": render(square(splash), SIZE).asPng(),
  "favicon.png": render(icon, 48).asPng(),
};

for (const [name, png] of Object.entries(outputs)) {
  writeFileSync(join(assets, name), png);
  console.log(`assets/${name}`);
}

// The home screen draws the mascot with react-native-svg: its markup without
// the XML declaration and comments.
const mascotMarkup = mascot
  .replace(/<\?xml[^>]*\?>/, "")
  .replace(/<!--[\s\S]*?-->/g, "")
  .replace(/\s+/g, " ")
  .replace(/> </g, "><")
  .trim();
const mascotModule = `// Generated by scripts/build-brand-assets.mjs from assets/brand/mascot.svg. Do not edit.

/** The mascot's SVG markup (A-24). */
export const MASCOT_SVG = ${JSON.stringify(mascotMarkup)};

/** The mascot's width over its height, from its viewBox. */
export const MASCOT_ASPECT = ${MASCOT_WIDTH} / ${MASCOT_HEIGHT};
`;
writeFileSync(join(root, "src", "brand", "mascot.generated.ts"), mascotModule);
console.log("src/brand/mascot.generated.ts");
