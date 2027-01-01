import { spawnSync } from "node:child_process";
import { mkdtempDisposableSync, readdirSync, readFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";

import { stepsIn } from "small-modules/test/steps-of-a-trace";

const ROOT = join(import.meta.dirname, "..");

const SEED = "0x5eed";

export const CHANGED_MODELS = [
  { name: "movedByRealTime", breaks: "movesOnlyAsTold" },
  { name: "endedEarly", breaks: "endsNotBeforeItsLength" },
  { name: "countedFromTheLastEnd", breaks: "endsNotBeforeItsLength" },
  { name: "leftOpenAfterPass", breaks: "endsBeforePassReturns" },
  { name: "lostWithItsClock", breaks: "endsBeforePassReturns" },
  { name: "endedTwice", breaks: "endsOnce" },
  { name: "endedInTheOrderOfTheAsking", breaks: "endsInTheOrderOfTheEnds" },
  { name: "endedAheadOfTheStep", breaks: "endsInTheOrderOfTheEnds" },
  { name: "endedByAnotherClock", breaks: "endsByTheClockThatItWasAskedForOn" },
  { name: "madeByTheRealClock", breaks: "isMadeByTheClockInPlace" },
  { name: "secondClockTaken", breaks: "theFirstClockStaysInPlace" },
  {
    name: "toldToTheFunctionOfTheAsking",
    breaks: "isToldEachEndOnceAsItWas",
  },
  { name: "toldToTheFirstFunction", breaks: "isToldEachEndOnceAsItWas" },
  { name: "toldTheLengthAsTheTime", breaks: "isToldEachEndOnceAsItWas" },
  { name: "toldToNobody", breaks: "isToldEachEndOnceAsItWas" },
] as const;

export type ModelName =
  | "asBuilt"
  | "asBuiltOnOneClock"
  | "asBuiltOnTwoClocks"
  | (typeof CHANGED_MODELS)[number]["name"];

export const settingsOfTlc = join(ROOT, "models", "tlc.json");

export function temporaryFolder() {
  return mkdtempDisposableSync(join(tmpdir(), "small-modules-"));
}

export function runQuint(words: string[], folder: string) {
  const [command = "", ...options] = words;
  const { status, stdout, stderr } = spawnSync(
    join(ROOT, "code-checks", "node_modules", ".bin", "quint"),
    [command, join(ROOT, "models", "moved-clock.qnt"), ...options],
    { cwd: folder, encoding: "utf8" },
  );
  return { status, printed: `${stdout}${stderr}` as const };
}

export function tracesOf(
  model: ModelName,
  size: { traces: `${bigint}`; steps: `${bigint}` },
) {
  using folder = temporaryFolder();
  const { status, printed } = runQuint(
    [
      "run",
      `--main=${model}`,
      `--seed=${SEED}`,
      `--max-steps=${size.steps}`,
      `--max-samples=${size.traces}`,
      `--n-traces=${size.traces}`,
      "--mbt",
      "--out-itf={seq}.itf.json",
      "--no-invariant",
      "--backend=typescript",
    ],
    folder.path,
  );
  if (status !== 0) {
    throw new Error(`quint wrote no traces of ${model}:\n${printed}`);
  }
  return readdirSync(folder.path)
    .toSorted()
    .map((file) => stepsIn(readFileSync(join(folder.path, file), "utf8")));
}
