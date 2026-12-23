// Makes the app icon, Android adaptive icon layers, splash image and favicon
// in assets/, and the Google Play icon and feature graphics in store/ (R-08),
// from the SVG sources in assets/brand/ (R-04). The PNGs are committed; run
// this after changing a source:
// `pnpm --filter @frisch-whist/mobile brand:generate`.
//
// - icon.svg: the iOS icon as drawn, and the source of the Android layers
//   and the favicon. Its top-level groups `backdrop`, `glow` and `character`
//   are read by id.
// - mascot.svg: the character with the whole card, for the splash, and as
//   markup for the home screen (src/brand/mascot.generated.ts, A-24).

import { Buffer } from "node:buffer";
import { readFileSync, writeFileSync } from "node:fs";
import { dirname, join, relative } from "node:path";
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
  return new Resvg(svg, {
    fitTo: { mode: "width", value: width },
    font: {
      loadSystemFonts: false,
      fontFiles: ["Inter", "Heebo"].map((font) => join(assets, "fonts", `${font}-ExtraBold.ttf`)),
    },
  }).render();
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
      if (pixels[from + 3] !== 255) throw new Error("the image must be opaque");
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

// The Google Play feature graphics, 1024 x 500 with no alpha channel: the name
// beside the character, in front of a fan of cards. Hebrew is mirrored.
const FEATURE_WIDTH = 1024;
const FEATURE_HEIGHT = 500;
const FAN = ["QD", "KS", "JC", "AH"];
const CARD_WIDTH = 180;
const CARD_HEIGHT = CARD_WIDTH * 1.5;

/** The faces' pale red, blue and yellow, stronger for a small picture. */
const VIVID = [
  [/#(f55|ff5556)\b/g, "#E5121D"],
  [/#55a\b/g, "#1238D6"],
  [/#(ff5|ffff58)\b/g, "#FFC400"],
];

function fanCard(name, index) {
  const face = VIVID.reduce(
    (svg, [pale, vivid]) => svg.replace(pale, vivid),
    readFileSync(join(assets, "cards", `${name}.svg`), "utf8"),
  ).replace(
    "<svg ",
    `<svg x="${-CARD_WIDTH / 2}" y="${-CARD_HEIGHT}" width="${CARD_WIDTH}" height="${CARD_HEIGHT}" `,
  );
  const angle = (index - (FAN.length - 1) / 2) * 24;
  return `<g transform="translate(0 470) rotate(${angle}) translate(0 -120)">${face}</g>`;
}

/** `centre`: the character's middle; `text`: attributes of the name's lines. */
function featureGraphic({ centre, text, lines }) {
  return (
    `<svg xmlns="http://www.w3.org/2000/svg" width="${FEATURE_WIDTH}" height="${FEATURE_HEIGHT}" viewBox="0 0 ${FEATURE_WIDTH} ${FEATURE_HEIGHT}">` +
    `<rect width="${FEATURE_WIDTH}" height="${FEATURE_HEIGHT}" fill="#1F6B47"/>` +
    `<g transform="translate(${centre} 0)"><circle cx="0" cy="300" r="290" fill="#2A7D55"/>` +
    FAN.map(fanCard).join("") +
    `<g transform="translate(0 126) scale(0.72) translate(-512 -226)">${mascotInner}</g></g>` +
    `<g font-weight="800" fill="#F4ECDC" font-size="104" ${text}>` +
    lines.map((line, index) => `<text y="${238 + index * 104}">${line}</text>`).join("") +
    `</g></svg>`
  );
}

const featureEnglish = featureGraphic({
  centre: 724,
  text: `font-family="Inter" letter-spacing="-3" transform="translate(72 0)"`,
  lines: ["Frisch", "Whist"],
});
const featureHebrew = featureGraphic({
  centre: 300,
  text: `font-family="Heebo" text-anchor="end" transform="translate(952 0)"`,
  lines: ["וויסט", "ישראלי"],
});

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
  "../store/icon.png": render(icon, 512).asPng(),
  "../store/en-US/feature-graphic.png": opaquePng(render(featureEnglish, FEATURE_WIDTH)),
  "../store/he/feature-graphic.png": opaquePng(render(featureHebrew, FEATURE_WIDTH)),
};

for (const [name, png] of Object.entries(outputs)) {
  writeFileSync(join(assets, name), png);
  console.log(relative(root, join(assets, name)));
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
