import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import {
  DEFAULTS,
  contrast,
  ladder,
  lchToHex,
  lchToLinear,
  lightness,
  luminance,
  toCSS,
  toTS,
  toTokens,
} from "../src/ladder.ts";
import { build } from "../scripts/build.mjs";

const near = (a: number, b: number, tol: number) =>
  assert.ok(Math.abs(a - b) <= tol, `${a} is not within ${tol} of ${b}`);

test("lightness: the ends and the middle grey", () => {
  assert.equal(lightness("#000000"), 0);
  near(lightness("#ffffff"), 100, 1e-6);
  near(lightness("#777777"), 50, 0.1); // the textbook L* 50 grey
});

test("luminance and contrast match WCAG's published figures", () => {
  near(luminance("#ffffff"), 1, 1e-6);
  near(contrast("#000000", "#ffffff"), 21, 1e-6);
  near(contrast("#767676", "#ffffff"), 4.54, 0.01); // the lightest grey that passes on white
  assert.equal(contrast("#123456", "#abcdef"), contrast("#abcdef", "#123456"));
});

test("lchToHex: neutral greys round-trip and lightness survives rounding", () => {
  assert.equal(lchToHex(50, 0, 0), "#777777");
  for (const L of [4, 12, 25, 60, 94]) near(lightness(lchToHex(L, 4, 300)), L, 0.3);
});

test("lchToHex: out-of-gamut chroma is lowered, never the lightness", () => {
  assert.ok(lchToLinear(5, 80, 140).some((v) => v < 0 || v > 1)); // far outside sRGB
  const hex = lchToHex(5, 80, 140);
  assert.match(hex, /^#[0-9a-f]{6}$/);
  near(lightness(hex), 5, 0.5);
});

test("the defaults pass every check, in even visible steps", () => {
  const l = ladder(DEFAULTS);
  assert.deepEqual(l.issues, []);
  const Ls = l.surfaces.map((s) => s.L);
  for (let i = 1; i < Ls.length; i++) assert.ok(Ls[i] - Ls[i - 1] >= DEFAULTS.minGap);
});

test("a step too close to the last is flagged with a passing suggestion", () => {
  const l = ladder({ hue: 240, steps: [{ name: "page", L: 6 }, { name: "card", L: 9 }] });
  const gap = l.issues.find((i) => i.check === "gap");
  assert.ok(gap?.suggest);
  assert.equal(gap.suggest.L, l.surfaces[0].L + DEFAULTS.minGap);
});

test("an uneven step is flagged and pointed at the even spacing", () => {
  const steps = [
    { name: "page", L: 6 },
    { name: "card", L: 11 },
    { name: "raised", L: 26 },
    { name: "control", L: 31 },
  ];
  const even = ladder({ hue: 240, steps }).issues.filter((i) => i.check === "even");
  assert.ok(even.length > 0);
  near(even[0].suggest!.L, 14.3, 0.2); // 6 + (31 - 6) / 3
});

test("body text failing on a surface suggests the nearest text that passes", () => {
  const l = ladder({ ...DEFAULTS, text: 40 });
  const fails = l.issues.filter((i) => i.check === "text");
  assert.equal(fails.length, l.surfaces.length);
  const s = fails[fails.length - 1].suggest!;
  assert.equal(s.name, "text");
  const top = l.surfaces[l.surfaces.length - 1].hex;
  assert.ok(contrast(s.hex, top) >= 4.5);
  assert.ok(contrast(lchToHex(s.L - 0.1, DEFAULTS.chroma, DEFAULTS.hue), top) < 4.5); // nearest
});

test("text that cannot pass at any lightness suggests darkening the surface", () => {
  const l = ladder({ hue: 240, steps: [{ name: "page", L: 70 }], text: 95 });
  const s = l.issues.find((i) => i.check === "text")!.suggest!;
  assert.equal(s.name, "page");
  assert.ok(contrast(l.text.hex, s.hex) >= 4.5);
});

test("muted text is checked on the highest surface", () => {
  const l = ladder({ ...DEFAULTS, muted: 60 });
  const m = l.issues.find((i) => i.check === "muted")!;
  assert.match(m.message, /control/);
  assert.ok(contrast(m.suggest!.hex, l.surfaces[3].hex) >= 4.5);
});

test("the Increase Contrast hairline must reach 3:1 on the card", () => {
  const l = ladder({ ...DEFAULTS, lineHigh: 30 });
  const line = l.issues.find((i) => i.check === "line")!;
  assert.ok(line.got < 3);
  assert.ok(contrast(line.suggest!.hex, l.surfaces[1].hex) >= 3);
});

test("exports carry every colour", () => {
  const l = ladder(DEFAULTS);
  const css = toCSS(l);
  assert.match(css, /--surface-card: #[0-9a-f]{6};/);
  assert.match(css, /prefers-contrast: more[\s\S]*--line: /);
  assert.match(toTS(l), /^export const ladder = \{[\s\S]*\} as const;/);
  const tokens = JSON.parse(toTokens(l));
  const card = tokens.surface.card;
  assert.equal(card.$type, "color");
  assert.equal(card.$value.colorSpace, "srgb");
  assert.equal(card.$value.hex, l.surfaces[1].hex);
  assert.equal(card.$value.components.length, 3);
});

test("docs/ladder.js is built from the current source", () => {
  const built = readFileSync(new URL("../docs/ladder.js", import.meta.url), "utf8");
  assert.equal(built, build(), "run npm run build");
});
