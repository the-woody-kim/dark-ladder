# dark-ladder

Give it one hue and the lightness you want for each surface (page, card,
raised, control). It returns dark-mode colours that step up evenly, checks them
against WCAG contrast, and suggests the nearest passing value for anything that
fails. It exports CSS custom properties, a TypeScript object or W3C design
tokens. It has no dependencies.

I worked out this method while designing the dark mode of
[Midnight](https://mdnt.health), my iOS app. This repo publishes the method,
not Midnight's colours: its defaults are a neutral hue and steps of its own.

![The demo page: sliders on the left, a live preview, the surfaces with their contrast, one failing check with its fix, and the export.](docs/demo.jpg)

**Try it: [the-woody-kim.github.io/dark-ladder](https://the-woody-kim.github.io/dark-ladder/)**,
or open `docs/index.html` from a clone. It's one static page with no build step.

## Use

```ts
import { ladder, toCSS } from "./src/ladder.ts";

const l = ladder({
  hue: 240, // CIELAB hue angle
  chroma: 2, // kept low: a dark surface reads as tinted grey, not colour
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
});

l.issues; // [] when every check passes
toCSS(l); // :root { --surface-page: #101416; ... }
```

Each entry in `issues` names the check, what it measured, what it needs, and a
`suggest` with the nearest L* (and its hex) that passes.

| Function | Returns |
| --- | --- |
| `ladder(input)` | surfaces, text, muted, line and high-contrast line as `{ name, hex, L }`, plus `issues` |
| `toCSS(l)` | `:root` custom properties, with the line raised under `prefers-contrast: more` |
| `toTS(l)` | `export const ladder = { … } as const` |
| `toTokens(l)` | [Design Tokens 2025.10](https://www.designtokens.org/TR/2025.10/format/) JSON, sRGB colour objects with a `hex` |
| `contrast(a, b)`, `lightness(hex)`, `lchToHex(L, C, h)` | the maths underneath |

## The method

**Set lightness, not hex.** Nudging a hex value by hand doesn't give even steps.
Adding 8 to each channel moves L* by 2.2 from `#000000`, and by 4.0 from
`#181818`. That is nearly twice as far, and both sit in the dark range where
surfaces live. Changing one channel more than another shifts the hue as well.
CIELAB's L* was designed so that equal steps look roughly equal. So the
tool fixes one hue and one low chroma and moves only L*. L* also comes from
luminance alone, the same luminance WCAG's contrast ratio uses. One number
therefore sets both how far apart two surfaces look and what contrast text gets
on them. The tool measures each colour after it is rounded to hex, because the
rounded value is what renders.

**Every step visible, every step even.** Surfaces separate by lightness, so a
step has to be large enough to see. Below about 5 L*, a card on a page reads as
the same colour on most screens, and the hairline ends up doing all the
separating. The steps should also be even. The eye reads the spacing as
hierarchy: two surfaces close together read as one level, and a wide gap reads
as a jump that means something. The tool flags any gap under `minGap` (5 L*),
and any gap more than `evenness` (2 L*) from the average, and suggests the
evenly spaced value.

**Floating chrome is a step lighter, not shadowed.** A shadow is darker than
what it falls on. On a near-black page there is nothing darker to fall on, so
the shadow disappears. Something that floats above the content (a tab bar, a
toast, a sheet's close button) separates by being lighter than the cards it
passes over: it uses the raised step. The same rule covers a fill that sits on
a card, such as a secondary button or a progress track. An idle control on a
raised surface goes one step further up.

**Why these contrast targets.**
- *Body text reaches 4.5:1 on every surface.* That is WCAG 2's AA minimum for
  text (1.4.3), and body text can land on any surface.
- *Muted text reaches 4.5:1 on the highest surface.* Muted text is still text.
  With light text on dark surfaces, the lightest surface is the worst case, so
  if it passes there, it passes on every surface below.
- *The hairline reaches 3:1 on the card under Increase Contrast.* 3:1 is WCAG's
  minimum for the boundary of a UI component (1.4.11). By default the line is
  quiet, about 1.3:1, because the lightness step already separates the card
  from the page and the line only finishes the edge. People who ask their
  system for more contrast get a line that meets 3:1 on its own. The CSS export
  wires this up with `prefers-contrast: more`.

**One hue for every grey.** Text, muted text and lines share the surfaces' hue.
A grey on a different hue reads as a different temperature next to its
neighbours, even when you can't name the difference.

**Clamp chroma, never lightness.** If a hue and chroma fall outside sRGB at some
lightness, the tool lowers the chroma for that colour until it fits. Lowering
chroma keeps the hue and the L*, so the step and the contrast stay as designed.

## Limits

Contrast is WCAG 2's ratio, which is what most accessibility audits test
against. APCA would rate dark-mode pairs differently. Colours are sRGB only.
The 5 L* minimum is a judgement about typical screens in dim rooms. It is not a
standard, so change `minGap` if your product is used somewhere else.

## Develop

Needs Node 23.6 or later, which runs TypeScript directly.

```sh
npm test          # node --test
npm run build     # regenerates docs/ladder.js from src/ladder.ts
npm run typecheck # tsc, after npm install
```

`docs/ladder.js` is generated so that the demo page works straight from disk.
A test fails if it drifts from the source.

## License

MIT
