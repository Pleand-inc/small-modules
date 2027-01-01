import assert from "node:assert/strict";
import { readdirSync } from "node:fs";
import { join } from "node:path";
import { test } from "node:test";

import { calculation } from "small-modules/calculation";
import { copyOfTheModule } from "small-modules/test/copy-of-a-test";
import { ROOT } from "small-modules/test/copy-of-the-repository";
import {
  startOnTheRealClock,
  startWithRequire,
} from "small-modules/test/program-of-a-test";

const LATEST_TIME = 18_446_744_073_709_551_615n;

test("The edges of each function", () => {
  const {
    is_a_length,
    moved_on,
    is_reached,
    order_of_ends,
    passed_between,
    is_kept_exact,
  } = calculation;

  assert.deepEqual([-1n, 0n, 2_147_483_647n, 2_147_483_648n].map(is_a_length), [
    false,
    true,
    true,
    false,
  ]);
  assert.deepEqual(
    [moved_on(3_000n, 7_000n), moved_on(LATEST_TIME, 1n)],
    [10_000n, LATEST_TIME],
  );
  assert.deepEqual(
    [is_reached(5n, 4n), is_reached(5n, 5n), is_reached(5n, 6n)],
    [false, true, true],
  );
  assert.deepEqual(
    [order_of_ends(1n, 2n), order_of_ends(2n, 1n), order_of_ends(2n, 2n)],
    [-1, 1, 0],
  );
  assert.deepEqual(
    [passed_between(4_000n, 19_000n), passed_between(5n, 4n)],
    [15_000n, 0n],
  );
  assert.deepEqual(
    [9_007_199_254_740_991n, 9_007_199_254_740_992n].map(is_kept_exact),
    [true, false],
  );
});

test("The files of the source folder", () => {
  const files = readdirSync(join(ROOT, "src"), {
    recursive: true,
    withFileTypes: true,
  })
    .filter((entry) => !entry.isDirectory())
    .map(({ name }) => name);

  assert.ok(files.includes("time-limit.ts"));
  assert.deepEqual(
    files.filter((name) => !name.endsWith(".ts")),
    [],
  );
});

test("A copy of the source folder that stands alone", async () => {
  using folder = copyOfTheModule();
  using program = startOnTheRealClock(
    `
      import { movedClock } from "small-modules/moved-clock";
      import { milliseconds } from "small-modules/time-limit";
      const length = milliseconds(10_000);
      const moved = movedClock();
      const signal = moved.endAfter(length);
      moved.pass(length);
      console.log(import.meta.resolve("small-modules/time-limit"), signal.aborted);
    `,
    folder.path,
  );

  const { status, lines, errors } = await program.end();

  assert.equal(status, 0, errors);
  assert.match(
    lines.join("\n"),
    /^file:.*\/small-modules-[^/]+\/src\/time-limit\.ts true$/,
  );
});

test("A program that loads the module with require", async () => {
  using program = startWithRequire(`
    const { milliseconds } = require("small-modules/time-limit");
    console.log(milliseconds(10_000));
  `);

  assert.deepEqual(await program.end(), {
    status: 0,
    lines: ["10000"],
    errors: "",
  });
});
