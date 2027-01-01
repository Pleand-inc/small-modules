import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { symlinkSync } from "node:fs";
import { join } from "node:path";
import { test } from "node:test";

import {
  copyOf,
  replaceIn,
  ROOT,
  runScript,
} from "small-modules/test/copy-of-the-repository";
import { filesOfTheCrates } from "small-modules/test/files-of-the-crates";

function lintWith(lines: string, others: string) {
  using copy = copyOf([".gitignore", "package.json", "rust"]);
  symlinkSync(join(ROOT, "code-checks"), join(copy.path, "code-checks"));
  execFileSync("git", ["init", "--quiet"], { cwd: copy.path });
  replaceIn(
    join(copy.path, "rust", "time-limit", "src", "lib.rs"),
    lines,
    others,
  );
  return runScript("lint:rust", copy.path);
}

test("The crates as they stand", () => {
  const { status, printed } = runScript("lint:rust", ROOT);

  assert.equal(status, 0, printed);
  const files = filesOfTheCrates();
  assert.ok(files.length > 0);
  assert.deepEqual(
    files.filter(({ text }) => text.includes("unsafe")),
    [],
  );
});

test("Unsafe code in a copy of the crates", () => {
  const withTheAttribute = lintWith(
    "pub fn is_reached(",
    "#[unsafe(no_mangle)]\npub fn is_reached(",
  );
  const withABlock = lintWith(
    "    end <= time\n",
    "    unsafe { end <= time }\n",
  );

  assert.notEqual(withTheAttribute.status, 0);
  assert.match(
    withTheAttribute.printed,
    /usage of the unsafe `no_mangle` attribute/,
  );
  assert.notEqual(withABlock.status, 0);
  assert.match(withABlock.printed, /usage of an `unsafe` block/);
});
