import assert from "node:assert/strict";
import { readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { test } from "node:test";

import { calculation } from "small-modules/calculation";
import {
  copyOf,
  replaceIn,
  ROOT,
  runScript,
} from "small-modules/test/copy-of-the-repository";
import { filesOfTheCrates } from "small-modules/test/files-of-the-crates";
import * as z from "zod";

const FILE_OF_THE_BYTES = "src/bytes-of-the-calculation.ts";

function copyThatBuilds() {
  return copyOf(["package.json", "rust", "scripts", "src"]);
}

function assertTheCheckNamesTheFileIn(folder: string) {
  const { status, printed } = runScript("calculation:check", folder);
  assert.notEqual(status, 0);
  assert.ok(printed.includes(FILE_OF_THE_BYTES), printed);
}

test("The bytes as the repository holds them", () => {
  using copy = copyThatBuilds();
  const fileOfTheCopy = join(copy.path, FILE_OF_THE_BYTES);
  writeFileSync(fileOfTheCopy, "");

  const first = runScript("calculation:check", ROOT);
  const second = runScript("calculation:build", copy.path);

  assert.equal(first.status, 0, first.printed);
  assert.equal(second.status, 0, second.printed);
  assert.equal(
    readFileSync(fileOfTheCopy, "utf8"),
    readFileSync(join(ROOT, FILE_OF_THE_BYTES), "utf8"),
  );
});

test("Bytes that are not those of the build", () => {
  using copy = copyThatBuilds();
  replaceIn(join(copy.path, FILE_OF_THE_BYTES), '"AGFz', '"AGFy');

  assertTheCheckNamesTheFileIn(copy.path);
});

test("A crate that was changed after the bytes were written", () => {
  using copy = copyThatBuilds();
  replaceIn(
    join(copy.path, "rust", "time-limit", "src", "lib.rs"),
    "    end <= time\n",
    "    end < time\n",
  );

  assertTheCheckNamesTheFileIn(copy.path);
});

test("The checks of the repository", () => {
  const { scripts } = z
    .object({ scripts: z.object({ check: z.string() }) })
    .parse(JSON.parse(readFileSync(join(ROOT, "package.json"), "utf8")));

  assert.ok(
    scripts.check.split(" && ").includes("pnpm run calculation:check"),
    scripts.check,
  );
});

test("The source of the two crates", () => {
  const sources = filesOfTheCrates("**/*.rs").map(({ path, text }) => ({
    isProven: path.startsWith(join(ROOT, "rust", "time-limit", "/")),
    defined: Array.from(text.matchAll(/\bfn\s+(\w+)/g), ([, name]) => name),
    text,
  }));
  function definedIn(isProven: boolean) {
    return sources
      .filter((source) => source.isProven === isProven)
      .flatMap(({ defined }) => defined);
  }

  assert.equal(sources.length, 2);
  assert.deepEqual(new Set(definedIn(true)), new Set(Object.keys(calculation)));
  assert.deepEqual(definedIn(false), []);
  assert.deepEqual(
    sources.filter(({ text }) => text.includes("cfg")),
    [],
  );
});

function packagesNamedIn(pattern: string) {
  const names = filesOfTheCrates(pattern).flatMap(({ text }) =>
    Array.from(text.matchAll(/^name = "(.*)"$/gm), ([, name]) => name),
  );
  return new Set(names);
}

test("The packages of the lock file", () => {
  const crates = packagesNamedIn("*/Cargo.toml");

  assert.equal(crates.size, 2);
  assert.deepEqual(packagesNamedIn("Cargo.lock"), crates);
  assert.deepEqual(
    filesOfTheCrates("Cargo.lock").filter(({ text }) =>
      text.includes("source = "),
    ),
    [],
  );
});
