// Builds docs/ladder.js, a classic script for the demo page, from src/ladder.ts.
// A classic script (not a module) so docs/index.html also works opened from disk.
import { readFileSync, writeFileSync } from "node:fs";
import { stripTypeScriptTypes } from "node:module";

export function build() {
  const ts = readFileSync(new URL("../src/ladder.ts", import.meta.url), "utf8");
  const js = stripTypeScriptTypes(ts).replace(/^export (?=const|function)/gm, "");
  const names = [...ts.matchAll(/^export (?:const|function) (\w+)/gm)].map((m) => m[1]);
  return (
    "// Generated from src/ladder.ts by scripts/build.mjs. Do not edit.\n" +
    `window.DarkLadder = (() => {\n${js}\nreturn { ${names.join(", ")} };\n})();\n`
  );
}

if (import.meta.url === `file://${process.argv[1]}`) {
  writeFileSync(new URL("../docs/ladder.js", import.meta.url), build());
  console.log("wrote docs/ladder.js");
}
