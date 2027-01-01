import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { test } from "node:test";

import { calculation } from "small-modules/calculation";
import {
  copyOf,
  replaceIn,
  ROOT,
} from "small-modules/test/copy-of-the-repository";

const CRATE = join("rust", "time-limit");

const FUNCTIONS = Object.keys(calculation);

function prove(crate?: string) {
  const { status, stdout, stderr } = spawnSync(
    process.execPath,
    [
      join(ROOT, "scripts", "prove-the-calculation.ts"),
      ...(crate === undefined ? [] : [crate]),
    ],
    { encoding: "utf8" },
  );
  return { status, printed: `${stdout}${stderr}` as const };
}

const asItStands = prove();

test("The functions as the crate holds them", (context) => {
  const { status, printed } = asItStands;
  context.diagnostic(printed);

  assert.equal(status, 0);
  assert.match(
    printed,
    /VERIFIED \(SELECTED UNIT ONLY -- 6\/6 required crate bodies; 0 required items UNVERIFIED\)/,
  );
  assert.match(printed, /replayed kernel declarations, 0 sorry/);
  for (const name of FUNCTIONS) {
    assert.match(printed, new RegExp(`^ +- ${name}$`, "m"));
  }
});

test("The specification as the repository holds it", () => {
  const specification = readFileSync(
    join(ROOT, CRATE, "proof", "Spec.lean"),
    "utf8",
  );
  const provenOfTheSpecification = Array.from(
    specification.matchAll(/^ +\(?LeavesOneAnswer (\w+)/gm),
    ([, rule]) => rule,
  );
  const pathsOfTheRules = Array.from(
    specification.matchAll(
      /^def (\w+) : Rule where\n {2}path := "rust-path-v1::(\w+)"$/gm,
    ),
    ([, rule, path]) => [rule, path] as const,
  );

  assert.deepEqual(
    pathsOfTheRules.map(([, path]) => path),
    FUNCTIONS,
  );
  assert.deepEqual(
    provenOfTheSpecification,
    pathsOfTheRules.map(([rule]) => rule),
  );
  assert.equal(asItStands.status, 0, asItStands.printed);
});

function proveWith(file: string, [lines, others]: readonly [string, string]) {
  using copy = copyOf([CRATE]);
  const crate = join(copy.path, CRATE);
  replaceIn(join(crate, file), lines, others);
  return prove(crate);
}

function theoremsRefusedIn(file: string, printed: string) {
  const lines = readFileSync(join(ROOT, CRATE, "proof", file), "utf8").split(
    "\n",
  );
  return Array.from(
    printed.matchAll(new RegExp(`${file}:(\\d+):\\d+: error`, "g")),
    ([, place]) =>
      lines
        .slice(0, Number(place))
        .findLast((line) => line.startsWith("theorem "))
        ?.split(" ")[1],
  );
}

const CHANGED_FUNCTIONS = {
  is_a_length: ["let longest = 2_147_483_647;", "let longest = 2_147_483_648;"],
  moved_on: ["    time + length\n", "    time + length - 1\n"],
  is_reached: ["    end <= time\n", "    end < time\n"],
  order_of_ends: ["        return 1;\n", "        return 0;\n"],
  passed_between: [
    "    if now < start {\n        return 0;\n",
    "    if now < start {\n        return 1;\n",
  ],
  is_kept_exact: [
    "let largest = 9_007_199_254_740_991;",
    "let largest = 9_007_199_254_740_992;",
  ],
} as const satisfies Record<keyof typeof calculation, unknown>;

test("A function that breaks its specification", (context) => {
  for (const [name, change] of Object.entries(CHANGED_FUNCTIONS)) {
    const { status, printed } = proveWith(join("src", "lib.rs"), change);
    context.diagnostic(`${name}: ${status}\n${printed}`);

    assert.notEqual(status, 0, name);
    assert.deepEqual(theoremsRefusedIn("Proof.lean", printed), [
      `walked_${name}`,
    ]);
  }
});

const OPEN_SPECIFICATIONS = {
  is_a_length: ["(value < 0 → answer = no)", "(value < 0 → True)"],
  moved_on: [
    "(latestTime < time + length → later = latestTime)",
    "(latestTime < time + length → True)",
  ],
  is_reached: ["(time < finish → answer = no)", "(time < finish → True)"],
  order_of_ends: ["(one = other → order = 0)", "(one = other → True)"],
  passed_between: [
    "(start ≤ now → start + passed = now)",
    "(start ≤ now → True)",
  ],
  is_kept_exact: [
    "(time ≤ largestExactTime → answer = yes)",
    "(time ≤ largestExactTime → True)",
  ],
} as const satisfies Record<keyof typeof calculation, unknown>;

test("A specification that leaves an answer open", (context) => {
  for (const [name, change] of Object.entries(OPEN_SPECIFICATIONS)) {
    const { status, printed } = proveWith(join("proof", "Spec.lean"), change);
    context.diagnostic(`${name}: ${status}\n${printed}`);

    assert.notEqual(status, 0, name);
    assert.deepEqual(theoremsRefusedIn("OneAnswer.lean", printed), [
      `one_${name}`,
    ]);
  }
});
