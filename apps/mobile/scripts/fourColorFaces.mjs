// The four-colour deck (A-18): diamonds blue and clubs green, so the two
// suits of each colour are told apart at a glance. Used by
// build-card-faces.mjs, which writes the result as edits to the two-colour
// faces: pairs of [original path element, its replacement].
//
// Number cards and aces: every pip and index is one path in the suit's
// colour, recoloured whole. Court cards: the same colour is also in the
// figure, so only the corner index and suit symbol change. SVGO merged them
// into larger paths, so each such path is split into its subpaths (each
// from an absolute "M"), and those lying in a corner get the new colour.

/** Diamonds and clubs: the two-colour fill of their pips, and the new one. */
export const FOUR_COLORS = {
  D: { from: "#f55", to: "#1f5fbf" },
  C: { from: null, to: "#1b8a3c" },
};

const COURT_RANKS = new Set(["J", "Q", "K"]);

// --- Path geometry ----------------------------------------------------------

const NUMBER = /^[\s,]*(-?(?:\d+\.?\d*|\.\d+)(?:[eE][-+]?\d+)?)/;
const FLAG = /^[\s,]*([01])/;
const ARGUMENTS = { M: 2, L: 2, H: 1, V: 1, C: 6, S: 4, Q: 4, T: 2, A: 7, Z: 0 };

/**
 * The subpaths of path data `d`, each with its start as an absolute point
 * and the points it passes through (end and control points: enough for a
 * bounding box that contains the shape).
 */
function subpaths(d) {
  const result = [];
  let rest = d;
  let command = null;
  let x = 0;
  let y = 0;
  let startX = 0;
  let startY = 0;
  let current = null;
  const read = (pattern) => {
    const match = pattern.exec(rest);
    if (match === null) {
      throw new Error(`bad path data near "${rest.slice(0, 20)}"`);
    }
    rest = rest.slice(match[0].length);
    return Number(match[1]);
  };
  for (;;) {
    rest = rest.replace(/^[\s,]+/, "");
    if (rest === "") {
      break;
    }
    const offset = d.length - rest.length;
    if (/^[a-zA-Z]/.test(rest)) {
      command = rest[0];
      rest = rest.slice(1);
    }
    const upper = command.toUpperCase();
    const relative = command !== upper;
    if (upper === "M") {
      const nx = read(NUMBER) + (relative ? x : 0);
      const ny = read(NUMBER) + (relative ? y : 0);
      [x, y, startX, startY] = [nx, ny, nx, ny];
      current = { from: offset, start: [x, y], points: [[x, y]] };
      result.push(current);
      // Further pairs after a moveto are linetos.
      command = relative ? "l" : "L";
      continue;
    }
    if (upper === "Z") {
      [x, y] = [startX, startY];
      continue;
    }
    if (upper === "A") {
      read(NUMBER);
      read(NUMBER);
      read(NUMBER);
      read(FLAG);
      read(FLAG);
    }
    const values = [];
    const count = upper === "A" ? 2 : ARGUMENTS[upper];
    for (let index = 0; index < count; index++) {
      values.push(read(NUMBER));
    }
    if (upper === "H") {
      x = values[0] + (relative ? x : 0);
      current.points.push([x, y]);
    } else if (upper === "V") {
      y = values[0] + (relative ? y : 0);
      current.points.push([x, y]);
    } else {
      let last = [x, y];
      for (let index = 0; index < values.length; index += 2) {
        last = [values[index] + (relative ? x : 0), values[index + 1] + (relative ? y : 0)];
        current.points.push(last);
      }
      [x, y] = last;
    }
  }
  for (let index = 0; index < result.length; index++) {
    result[index].to = index + 1 < result.length ? result[index + 1].from : d.length;
  }
  return result;
}

// --- Transforms ---------------------------------------------------------------

const IDENTITY = [1, 0, 0, 1, 0, 0];

function multiply(a, b) {
  return [
    a[0] * b[0] + a[2] * b[1],
    a[1] * b[0] + a[3] * b[1],
    a[0] * b[2] + a[2] * b[3],
    a[1] * b[2] + a[3] * b[3],
    a[0] * b[4] + a[2] * b[5] + a[4],
    a[1] * b[4] + a[3] * b[5] + a[5],
  ];
}

function parseTransform(text) {
  let matrix = IDENTITY;
  for (const [, name, args] of (text ?? "").matchAll(/(\w+)\(([^)]*)\)/g)) {
    const a = [...args.matchAll(/-?(?:\d+\.?\d*|\.\d+)(?:[eE][-+]?\d+)?/g)].map((m) =>
      Number(m[0]),
    );
    const radians = ((a[0] ?? 0) * Math.PI) / 180;
    const step = {
      translate: () => [1, 0, 0, 1, a[0], a[1] ?? 0],
      scale: () => [a[0], 0, 0, a[1] ?? a[0], 0, 0],
      matrix: () => a,
      rotate: () => {
        const turn = [
          Math.cos(radians),
          Math.sin(radians),
          -Math.sin(radians),
          Math.cos(radians),
          0,
          0,
        ];
        return a.length === 3
          ? multiply(multiply([1, 0, 0, 1, a[1], a[2]], turn), [1, 0, 0, 1, -a[1], -a[2]])
          : turn;
      },
      skewX: () => [1, 0, Math.tan(radians), 1, 0, 0],
      skewY: () => [1, Math.tan(radians), 0, 1, 0, 0],
    }[name];
    if (step === undefined) {
      throw new Error(`unknown transform ${name}`);
    }
    matrix = multiply(matrix, step());
  }
  return matrix;
}

function box(points, m) {
  const xs = points.map(([x, y]) => m[0] * x + m[2] * y + m[4]);
  const ys = points.map(([x, y]) => m[1] * x + m[3] * y + m[5]);
  return { x0: Math.min(...xs), y0: Math.min(...ys), x1: Math.max(...xs), y1: Math.max(...ys) };
}

/** The corner index and suit symbol, on a 360 × 540 face: top left, bottom right. */
function inCorner({ x0, y0, x1, y1 }) {
  return (x1 <= 60 && y1 <= 160) || (x0 >= 300 && y0 >= 380);
}

// --- Elements -------------------------------------------------------------------

function attribute(tag, name) {
  return new RegExp(`\\s${name}="([^"]*)"`).exec(tag)?.[1];
}

function withFill(tag, fill) {
  return attribute(tag, "fill") === undefined
    ? tag.replace(/^<path/, `<path fill="${fill}"`)
    : tag.replace(/\sfill="[^"]*"/, ` fill="${fill}"`);
}

function withData(tag, d) {
  return tag.replace(/\sd="[^"]*"/, ` d="${d}"`);
}

/** A subpath's data, starting from its absolute start point. */
function absoluteSubpath(d, subpath) {
  const text = d.slice(subpath.from, subpath.to).trim();
  // Drop the moveto and its pair; what follows a relative one is relative.
  let rest = text.slice(1);
  rest = rest.replace(NUMBER, "").replace(NUMBER, "");
  const relative = text[0] === "m";
  const [x, y] = subpath.start;
  const implicit = /^[\s,]*[-.\d]/.test(rest);
  return `M${String(x)} ${String(y)}${implicit ? (relative ? "l" : "L") : ""}${rest}`;
}

/**
 * The edits that turn a two-colour face into a four-colour one, for the
 * card named `key` ("10D", "KC"…); none for hearts and spades.
 */
export function fourColorEdits(key, svg) {
  const suit = key.at(-1);
  const colors = FOUR_COLORS[suit];
  if (colors === undefined) {
    return [];
  }
  const court = COURT_RANKS.has(key.slice(0, -1));
  const edits = [];
  const stack = [{ matrix: IDENTITY, fill: undefined, stroke: undefined }];
  for (const [tag] of svg.matchAll(/<\/?[a-zA-Z][^>]*>/g)) {
    const top = stack.at(-1);
    if (tag.startsWith("</")) {
      stack.pop();
      continue;
    }
    const state = {
      matrix: multiply(top.matrix, parseTransform(attribute(tag, "transform"))),
      fill: attribute(tag, "fill") ?? top.fill,
      stroke: attribute(tag, "stroke") ?? top.stroke,
    };
    if (!tag.endsWith("/>")) {
      stack.push(state);
    }
    // The suit's pips and index: filled in its colour (clubs: the default black), no outline.
    if (
      !tag.startsWith("<path") ||
      state.stroke !== undefined ||
      (state.fill ?? null) !== colors.from
    ) {
      continue;
    }
    if (!court) {
      edits.push([tag, withFill(tag, colors.to)]);
      continue;
    }
    const d = attribute(tag, "d");
    const parts = subpaths(d);
    const corner = parts.filter((part) => inCorner(box(part.points, state.matrix)));
    if (corner.length === 0) {
      continue;
    }
    const others = parts.filter((part) => !corner.includes(part));
    const recoloured = withFill(
      withData(tag, corner.map((part) => absoluteSubpath(d, part)).join("")),
      colors.to,
    );
    const kept =
      others.length === 0
        ? ""
        : withData(tag, others.map((part) => absoluteSubpath(d, part)).join(""));
    edits.push([tag, kept + recoloured]);
  }
  return edits;
}
