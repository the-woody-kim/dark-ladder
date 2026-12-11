// Generated from src/ladder.ts by scripts/build.mjs. Do not edit.
window.DarkLadder = (() => {
// dark-ladder: dark-mode surfaces as even steps of CIELAB lightness (L*),
// checked against WCAG 2 contrast, exported as CSS, TypeScript or design tokens.
// No dependencies. Every colour is one hue; only lightness changes.

                                               

                           
                                               
                                                                            
                                                              
                                
                                  
                               
                                                           
                                                                                   
                                                                     
                                                                             
  

                                                              
                                                                  
                     
                                                    
                  
                                          
               
                       
  
                      
                     
               
                
               
                   
                  
  

const DEFAULTS = {
  hue: 240,
  chroma: 2,
  steps: [
    { name: "page", L: 6 },
    { name: "card", L: 12 },
    { name: "raised", L: 18 },
    { name: "control", L: 24 },
  ],
  text: 94,
  muted: 68,
  line: 22,
  lineHigh: 46,
  minGap: 5,
  evenness: 2,
};

const TEXT_RATIO = 4.5; // WCAG 1.4.3, body text
const LINE_RATIO = 3; // WCAG 1.4.11, UI component boundaries

// --- colour maths (sRGB, D65) ----------------------------------------------

const EPS = 216 / 24389;
const KAPPA = 24389 / 27;
const WHITE = [0.95047, 1, 1.08883];

const round1 = (x        ) => Math.round(x * 10) / 10;

/** sRGB channel (0–1) to linear light. */
function decode(c        )         {
  return c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
}

/** Linear light to sRGB channel (0–1). */
function encode(c        )         {
  return c <= 0.0031308 ? 12.92 * c : 1.055 * c ** (1 / 2.4) - 0.055;
}

/** CIELAB LCh to linear sRGB, unclamped (a channel outside 0–1 is out of gamut). */
function lchToLinear(L        , C        , h        )           {
  const a = C * Math.cos((h * Math.PI) / 180);
  const b = C * Math.sin((h * Math.PI) / 180);
  const fy = (L + 16) / 116;
  const fx = fy + a / 500;
  const fz = fy - b / 200;
  const inv = (t        ) => (t ** 3 > EPS ? t ** 3 : (116 * t - 16) / KAPPA);
  const X = WHITE[0] * inv(fx);
  const Y = L > KAPPA * EPS ? fy ** 3 : L / KAPPA;
  const Z = WHITE[2] * inv(fz);
  return [
    3.2404542 * X - 1.5371385 * Y - 0.4985314 * Z,
    -0.969266 * X + 1.8760108 * Y + 0.041556 * Z,
    0.0556434 * X - 0.2040259 * Y + 1.0572252 * Z,
  ];
}

const inGamut = (rgb          ) => rgb.every((v) => v >= -1e-7 && v <= 1 + 1e-7);

/** LCh to #rrggbb. Chroma is lowered, never the hue or lightness, until it fits sRGB. */
function lchToHex(L        , C        , h        )         {
  let rgb = lchToLinear(L, C, h);
  if (!inGamut(rgb)) {
    let lo = 0;
    let hi = C;
    for (let i = 0; i < 24; i++) {
      const mid = (lo + hi) / 2;
      if (inGamut(lchToLinear(L, mid, h))) lo = mid;
      else hi = mid;
    }
    rgb = lchToLinear(L, lo, h);
  }
  return (
    "#" +
    rgb
      .map((v) => Math.round(encode(Math.min(1, Math.max(0, v))) * 255))
      .map((n) => n.toString(16).padStart(2, "0"))
      .join("")
  );
}

/** #rrggbb to sRGB channels, 0–1. */
function hexToRgb(hex        )           {
  const n = parseInt(hex.replace("#", ""), 16);
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255].map((v) => v / 255);
}

/** WCAG 2 relative luminance, which is also CIE Y. */
function luminance(hex        )         {
  const [r, g, b] = hexToRgb(hex).map(decode);
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}

/** CIELAB L* of a hex colour, as it will actually render. */
function lightness(hex        )         {
  const Y = luminance(hex);
  return Y > EPS ? 116 * Math.cbrt(Y) - 16 : Y * KAPPA;
}

/** WCAG 2 contrast ratio, 1–21. */
function contrast(a        , b        )         {
  const [hi, lo] = [luminance(a), luminance(b)].sort((x, y) => y - x);
  return (hi + 0.05) / (lo + 0.05);
}

// --- the ladder ----------------------------------------------------------------

/** Build the ladder, measure it from its rounded hex values, and list what fails. */
function ladder(input             )         {
  const o = { ...DEFAULTS, ...input };
  const make = (name        , L        )         => {
    const hex = lchToHex(L, o.chroma, o.hue);
    return { name, hex, L: round1(lightness(hex)) };
  };
  // Walk L* in 0.1 steps from `from` toward `dir` until `ok` holds.
  const nearest = (name        , from        , dir        , ok                          ) => {
    for (let L = from; L >= 0 && L <= 100; L = round1(L + dir * 0.1)) {
      const hex = lchToHex(L, o.chroma, o.hue);
      if (ok(hex)) return { name, L, hex };
    }
    return undefined;
  };
  const ratio = (r        ) => Math.round(r * 100) / 100;

  const surfaces = o.steps.map((s) => make(s.name, s.L));
  const text = make("text", o.text);
  const muted = make("muted", o.muted);
  const line = make("line", o.line);
  const lineHigh = make("line-high-contrast", o.lineHigh);
  const issues          = [];

  // Every step a visible step above the last, and the steps even.
  const first = surfaces[0];
  const last = surfaces[surfaces.length - 1];
  const mean = surfaces.length > 1 ? (last.L - first.L) / (surfaces.length - 1) : 0;
  surfaces.slice(1).forEach((s, i) => {
    const prev = surfaces[i];
    const gap = round1(s.L - prev.L);
    if (gap < o.minGap) {
      const L = round1(prev.L + o.minGap);
      issues.push({
        check: "gap",
        message: `${s.name} is ${gap} L* above ${prev.name}; a step needs ${o.minGap}`,
        got: gap,
        need: o.minGap,
        suggest: { name: s.name, L, hex: lchToHex(L, o.chroma, o.hue) },
      });
    } else if (Math.abs(gap - mean) > o.evenness) {
      const L = round1(first.L + (i + 1) * mean);
      issues.push({
        check: "even",
        message: `${s.name} is ${gap} L* above ${prev.name}; the steps average ${round1(mean)}`,
        got: gap,
        need: round1(mean),
        suggest: { name: s.name, L, hex: lchToHex(L, o.chroma, o.hue) },
      });
    }
  });

  // Body text on every surface. If no text L* reaches it, darken the surface.
  for (const s of surfaces) {
    const r = contrast(text.hex, s.hex);
    if (r >= TEXT_RATIO) continue;
    issues.push({
      check: "text",
      message: `text on ${s.name} is ${ratio(r)}:1; body text needs ${TEXT_RATIO}:1`,
      got: ratio(r),
      need: TEXT_RATIO,
      suggest:
        nearest("text", o.text, 1, (h) => contrast(h, s.hex) >= TEXT_RATIO) ??
        nearest(s.name, s.L, -1, (h) => contrast(text.hex, h) >= TEXT_RATIO),
    });
  }

  // Muted text on the highest surface: the lightest background it can meet.
  const rm = contrast(muted.hex, last.hex);
  if (rm < TEXT_RATIO) {
    issues.push({
      check: "muted",
      message: `muted on ${last.name} is ${ratio(rm)}:1; text needs ${TEXT_RATIO}:1`,
      got: ratio(rm),
      need: TEXT_RATIO,
      suggest: nearest("muted", o.muted, 1, (h) => contrast(h, last.hex) >= TEXT_RATIO),
    });
  }

  // Under Increase Contrast, the hairline is a UI boundary: 3:1 on the card.
  const card = surfaces.find((s) => s.name === (o.card ?? "card")) ?? surfaces[1] ?? first;
  const rl = contrast(lineHigh.hex, card.hex);
  if (rl < LINE_RATIO) {
    issues.push({
      check: "line",
      message: `high-contrast line on ${card.name} is ${ratio(rl)}:1; a boundary needs ${LINE_RATIO}:1`,
      got: ratio(rl),
      need: LINE_RATIO,
      suggest: nearest(lineHigh.name, o.lineHigh, 1, (h) => contrast(h, card.hex) >= LINE_RATIO),
    });
  }

  return { surfaces, text, muted, line, lineHigh, issues };
}

// --- export --------------------------------------------------------------------

const slug = (s        ) =>
  s.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");

/** CSS custom properties, with the hairline raised under prefers-contrast: more. */
function toCSS(l        )         {
  const rows = [
    ...l.surfaces.map((s) => `  --surface-${slug(s.name)}: ${s.hex};`),
    `  --text: ${l.text.hex};`,
    `  --text-muted: ${l.muted.hex};`,
    `  --line: ${l.line.hex};`,
  ];
  return (
    `:root {\n${rows.join("\n")}\n}\n\n` +
    `@media (prefers-contrast: more) {\n  :root {\n    --line: ${l.lineHigh.hex};\n  }\n}\n`
  );
}

/** A TypeScript module exporting one const object. */
function toTS(l        )         {
  const obj = {
    surface: Object.fromEntries(l.surfaces.map((s) => [s.name, s.hex])),
    text: l.text.hex,
    muted: l.muted.hex,
    line: l.line.hex,
    lineHighContrast: l.lineHigh.hex,
  };
  return `export const ladder = ${JSON.stringify(obj, null, 2)} as const;\n`;
}

/** W3C Design Tokens (DTCG 2025.10) JSON, colour values as sRGB objects. */
function toTokens(l        )         {
  const token = (c        ) => ({
    $type: "color",
    $value: {
      colorSpace: "srgb",
      components: hexToRgb(c.hex).map((v) => Math.round(v * 10000) / 10000),
      hex: c.hex,
    },
    $description: `L* ${c.L.toFixed(1)}`,
  });
  const tokens = {
    surface: Object.fromEntries(l.surfaces.map((s) => [slug(s.name), token(s)])),
    text: { body: token(l.text), muted: token(l.muted) },
    line: { default: token(l.line), "high-contrast": token(l.lineHigh) },
  };
  return JSON.stringify(tokens, null, 2) + "\n";
}

return { DEFAULTS, TEXT_RATIO, LINE_RATIO, decode, encode, lchToLinear, lchToHex, hexToRgb, luminance, lightness, contrast, ladder, toCSS, toTS, toTokens };
})();
