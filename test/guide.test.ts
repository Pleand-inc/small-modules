import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { test } from "node:test";

import { calculation } from "small-modules/calculation";
import { ROOT } from "small-modules/test/copy-of-the-repository";

test("The guide as the repository holds it", () => {
  const guide = readFileSync(join(ROOT, "README.md"), "utf8");

  for (const said of [
    "cargo-anneal",
    ...Object.keys(calculation).map((name) => `\`${name}\`` as const),
    "No proof covers the TypeScript of the module",
    "No proof covers the built WebAssembly",
  ]) {
    assert.ok(guide.includes(said), said);
  }
});
