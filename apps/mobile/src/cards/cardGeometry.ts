/**
 * Shape shared by the card faces and back (A-09). The face SVGs are drawn
 * on a 360×540 grid with rounded corners; the back uses the same grid.
 */

export const CARD_VIEW_BOX = "0 0 360 540";

/** Height divided by width. */
export const CARD_ASPECT_RATIO = 540 / 360;

/** Corner radius on the 360-wide grid, as in the face SVGs. */
export const CARD_CORNER_RADIUS = 30;

/** SVG path data for a rectangle with rounded corners. */
export function roundedRectPath(
  x: number,
  y: number,
  width: number,
  height: number,
  radius: number,
): string {
  const right = x + width;
  const bottom = y + height;
  return [
    `M${String(x + radius)} ${String(y)}`,
    `H${String(right - radius)}`,
    `A${String(radius)} ${String(radius)} 0 0 1 ${String(right)} ${String(y + radius)}`,
    `V${String(bottom - radius)}`,
    `A${String(radius)} ${String(radius)} 0 0 1 ${String(right - radius)} ${String(bottom)}`,
    `H${String(x + radius)}`,
    `A${String(radius)} ${String(radius)} 0 0 1 ${String(x)} ${String(bottom - radius)}`,
    `V${String(y + radius)}`,
    `A${String(radius)} ${String(radius)} 0 0 1 ${String(x + radius)} ${String(y)}`,
    "Z",
  ].join(" ");
}

/** Corner radius in points for a card drawn `width` points wide. */
export function cardCornerRadius(width: number): number {
  return (width * CARD_CORNER_RADIUS) / 360;
}
