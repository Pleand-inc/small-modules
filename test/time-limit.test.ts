import assert from "node:assert/strict";
import { globSync, readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { test } from "node:test";

import { movedClock } from "small-modules/moved-clock";
import { startOnTheRealClock } from "small-modules/test/program-of-a-test";
import { clock, milliseconds } from "small-modules/time-limit";

test("A limit of 50 milliseconds on the real clock", async () => {
  const first = Promise.withResolvers<boolean>();
  const second = Promise.withResolvers<boolean>();

  setTimeout(() => {
    first.resolve(signal.aborted);
  }, 49);
  const signal = clock.endAfter(milliseconds(50));
  setTimeout(() => {
    second.resolve(signal.aborted);
  }, 51);

  assert.equal(await first.promise, false);
  assert.equal(await second.promise, true);
  assert.ok(signal.reason instanceof DOMException);
  assert.equal(signal.reason.name, "TimeoutError");
});

test("A program that asks for a limit and ends", async () => {
  using program = startOnTheRealClock(`
    import { clock, milliseconds } from "small-modules/time-limit";
    clock.endAfter(milliseconds(2_147_483_647));
  `);

  const { status, errors } = await program.end();

  assert.equal(status, 0, errors);
});

test("A reading between two readings", () => {
  const before = performance.now();
  const reading = clock.now();
  const after = performance.now();

  assert.ok(before <= reading);
  assert.ok(reading <= after);
});

test("The shortest length, one between and the longest", () => {
  for (const value of [0, 10_000, 2_147_483_647]) {
    assert.equal(milliseconds(value), value);
  }
});

function assertItIsRefusedByItsName(value: unknown, name: string) {
  assert.throws(
    () => milliseconds(value),
    (error) => error instanceof RangeError && error.message.endsWith(name),
    name,
  );
}

test("Values that are no length", () => {
  const named = [
    [-1, ": -1"],
    [1.5, ": 1.5"],
    [2_147_483_648, ": 2147483648"],
    [Infinity, ": Infinity"],
    [-Infinity, ": -Infinity"],
    [Number.NaN, ": NaN"],
    ["10", ': "10"'],
    [10n, ": 10"],
    [{}, ": [object Object]"],
    [undefined, ": undefined"],
    [null, ": null"],
  ] as const;

  for (const [value, name] of named) {
    assertItIsRefusedByItsName(value, name);
  }
});

test("Whole numbers that a function over 64 bits would cut to a length", () => {
  for (const value of [2 ** 32, 2 ** 53, 2 ** 64, -(2 ** 64)]) {
    assertItIsRefusedByItsName(value, `: ${value}`);
  }
});

test("A number in the place of a length", () => {
  const moved = movedClock();

  // @ts-expect-error
  moved.endAfter(10_000);
  // @ts-expect-error
  moved.endAfter(moved.now());
  // @ts-expect-error
  moved.pass(10_000);
});

test("The imports of the source files", () => {
  const source = join(dirname(import.meta.dirname), "src");
  const imported = globSync("**/*", { cwd: source, withFileTypes: true })
    .filter((entry) => entry.isFile())
    .flatMap((entry) =>
      Array.from(
        readFileSync(join(entry.parentPath, entry.name), "utf8").matchAll(
          /\b(?:from|import|require)\b\s*\(?\s*["'`](?<name>[^"'`]*)["'`]/g,
        ),
        (found) => found.groups?.["name"] ?? "",
      ),
    );

  assert.ok(imported.includes("node:fs"));
  assert.ok(imported.includes("small-modules/time-limit"));
  assert.deepEqual(
    imported.filter((name) => !/^(?:node:|small-modules\/)/.test(name)),
    [],
  );
});
