// Makes the Google Play screenshots in store/en-US/screenshots/ (R-08) from
// pictures of the real app. Run the E2E workflow by hand with
// `store-screenshots`, download its artifact, and name the pictures to use
// in the order the listing shows them:
// `pnpm --filter @frisch-whist/mobile store:screenshots <picture.png> ...`.
// Files are numbered from 1; one with the same number is replaced.
//
// Google Play recommends games only with screenshots of exactly 9:16, and
// today's phones are taller. So the whole screen, in its full resolution,
// sits on a 9:16 background in the table's green.

import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { dirname, join, relative, resolve } from "node:path";
import { argv, env } from "node:process";
import { fileURLToPath } from "node:url";

import { Resvg } from "@resvg/resvg-js";

import { opaquePng } from "./opaquePng.mjs";

const root = join(dirname(fileURLToPath(import.meta.url)), "..");
const output = join(root, "store", "en-US", "screenshots");

const WIDTH = 1440;
const HEIGHT = 2560;
const SCREEN_WIDTH = 1080;
const SCREEN_HEIGHT = 2424;
const CORNER = 72;

function framed(png) {
  // A PNG's size is at fixed places in its header.
  if (png.readUInt32BE(16) !== SCREEN_WIDTH || png.readUInt32BE(20) !== SCREEN_HEIGHT) {
    throw new Error(`the picture must be ${SCREEN_WIDTH} x ${SCREEN_HEIGHT}`);
  }
  const x = (WIDTH - SCREEN_WIDTH) / 2;
  const y = (HEIGHT - SCREEN_HEIGHT) / 2;
  const place = `x="${x}" y="${y}" width="${SCREEN_WIDTH}" height="${SCREEN_HEIGHT}"`;
  // The greens of the table's felt (TABLE_COLORS).
  const svg =
    `<svg xmlns="http://www.w3.org/2000/svg" width="${WIDTH}" height="${HEIGHT}">` +
    `<defs><radialGradient id="felt" cx="50%" cy="40%" r="65%">` +
    `<stop offset="0" stop-color="#145C3E"/><stop offset="0.55" stop-color="#0E4630"/>` +
    `<stop offset="1" stop-color="#0A3524"/></radialGradient>` +
    `<clipPath id="screen"><rect ${place} rx="${CORNER}"/></clipPath></defs>` +
    `<rect width="${WIDTH}" height="${HEIGHT}" fill="url(#felt)"/>` +
    `<image ${place} clip-path="url(#screen)" href="data:image/png;base64,${png.toString("base64")}"/>` +
    `</svg>`;
  return opaquePng(new Resvg(svg).render());
}

const pictures = argv.slice(2);
if (pictures.length === 0) {
  throw new Error("name the pictures to use, in order");
}
mkdirSync(output, { recursive: true });
pictures.forEach((picture, index) => {
  // Paths are given from where pnpm was called, not from this package.
  const png = readFileSync(resolve(env.INIT_CWD ?? ".", picture));
  const file = join(output, `${index + 1}.png`);
  writeFileSync(file, framed(png));
  console.log(relative(root, file));
});
