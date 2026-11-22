// Checks that every edge case in docs/RULES.md has a tagged test and a row
// in docs/EDGE_CASES.md, and that no tag names an unknown edge case.
// Plain Node, no dependencies. Run from anywhere: `node scripts/check-edge-cases.mjs`.
import { readFileSync, readdirSync } from "node:fs";
import { dirname, join, relative } from "node:path";
import { fileURLToPath } from "node:url";

const root = join(dirname(fileURLToPath(import.meta.url)), "..");
const SECTION_HEADING = "## Edge cases";
const TAG = /\/\/ RULES\.md edge case: (.+)$/gm;

/** Titles of the bullets in the RULES.md edge-case section: `- **Title:** ...`. */
function edgeCaseTitles() {
  const rules = readFileSync(join(root, "docs/RULES.md"), "utf8");
  const start = rules.indexOf(SECTION_HEADING);
  if (start === -1) {
    throw new Error(`docs/RULES.md has no "${SECTION_HEADING}" section`);
  }
  const rest = rules.slice(start + SECTION_HEADING.length);
  const nextHeading = rest.search(/^## /m);
  const section = nextHeading === -1 ? rest : rest.slice(0, nextHeading);
  return [...section.matchAll(/^- \*\*(.+?):\*\*/gm)].map((match) => match[1]);
}

/** Every `*.test.ts` file under packages/. */
function testFiles() {
  return readdirSync(join(root, "packages"), { recursive: true, encoding: "utf8" })
    .filter((path) => path.endsWith(".test.ts") && !path.includes("node_modules"))
    .map((path) => join(root, "packages", path));
}

/** Map of tag title to the files (with line numbers) that carry it. */
function tags() {
  const found = new Map();
  for (const file of testFiles()) {
    const text = readFileSync(file, "utf8");
    for (const match of text.matchAll(TAG)) {
      const line = text.slice(0, match.index).split("\n").length;
      const title = match[1].trim();
      const places = found.get(title) ?? [];
      places.push(`${relative(root, file)}:${String(line)}`);
      found.set(title, places);
    }
  }
  return found;
}

const escape = (text) => text.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

const titles = edgeCaseTitles();
const tagged = tags();
const checklist = readFileSync(join(root, "docs/EDGE_CASES.md"), "utf8");
const problems = [];

if (titles.length === 0) {
  problems.push("found no edge cases in docs/RULES.md");
}
for (const title of titles) {
  if (!tagged.has(title)) {
    problems.push(`no test tagged "RULES.md edge case: ${title}"`);
  }
  if (!new RegExp(`^\\|\\s*${escape(title)}\\s*\\|`, "m").test(checklist)) {
    problems.push(`no row for "${title}" in docs/EDGE_CASES.md`);
  }
}
for (const [title, places] of tagged) {
  if (!titles.includes(title)) {
    problems.push(`unknown edge case "${title}" tagged at ${places.join(", ")}`);
  }
}

if (problems.length > 0) {
  console.error("Edge-case check failed:");
  for (const problem of problems) {
    console.error(`  - ${problem}`);
  }
  process.exit(1);
}
console.log(`Edge-case check: all ${String(titles.length)} RULES.md edge cases have tests.`);
