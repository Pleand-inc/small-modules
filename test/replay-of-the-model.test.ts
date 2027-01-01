import assert from "node:assert/strict";
import { test } from "node:test";

import {
  CHANGED_MODELS,
  tracesOf,
} from "small-modules/test/model-of-the-moved-clock";
import { replay } from "small-modules/test/replay-of-a-trace";
import { ACTIONS, type Step } from "small-modules/test/steps-of-a-trace";

const KINDS_OF_STEPS = {
  "a clock is put in place": ({ action }, before) =>
    action === "putInPlace" && before.inPlace === "real",
  "a second clock is refused": ({ action }, before) =>
    action === "putInPlace" && before.inPlace !== "real",
  "a clock is taken out": ({ action }, before) =>
    action === "takeOut" && before.inPlace !== "real",
  "a limit is asked for on the real clock": ({ action, inPlace }) =>
    action === "askForALimit" && inPlace === "real",
  "a limit without a length is asked for": ({ action, picked }) =>
    action === "askForALimit" && picked.span === 0,
  "a limit is asked for while a step ends limits": ({ action, stepOf }) =>
    action === "askForALimit" && stepOf !== "none",
  "a limit without a length ends after those that the step reached": ({
    action,
    codeRuns,
  }) => action === "askForALimit" && !codeRuns,
  "a limit ends on a clock that is not in place": (step) =>
    step.action === "endTheNextLimit" && step.stepOf !== step.inPlace,
  "a limit ends after another one in one step": ({ action }, before) =>
    action === "endTheNextLimit" && before.action !== "pass",
  "a limit ends while no function is kept": (step, before) =>
    step.action === "endTheNextLimit" &&
    step.shown.told.length === before.shown.told.length,
} satisfies Record<string, (step: Step, before: Step) => boolean>;

function timesOf(
  isOfTheKind: (step: Step, before: Step) => boolean,
  traces: Step[][],
) {
  return traces.flatMap((trace) =>
    trace.slice(1).filter((step, place) => {
      const before = trace[place];
      return before !== undefined && isOfTheKind(step, before);
    }),
  ).length;
}

test("The module does in each of 12,000 steps what the model does", (context) => {
  const traces = tracesOf("asBuilt", { traces: "200", steps: "60" });

  const steps = traces.map(replay).reduce((sum, played) => sum + played, 0);

  assert.equal(steps, 12_000);
  const actions = new Set(traces.flat().map(({ action }) => action));
  assert.deepEqual(actions, new Set(ACTIONS));
  for (const [kind, isOfTheKind] of Object.entries(KINDS_OF_STEPS)) {
    const times = timesOf(isOfTheKind, traces);
    context.diagnostic(`${kind}: ${times}`);
    assert.ok(times > 0, kind);
  }
});

for (const { name } of CHANGED_MODELS) {
  test(`The replay reports the traces of the changed model ${name}`, () => {
    const traces = tracesOf(name, { traces: "100", steps: "60" });

    assert.throws(() => {
      traces.forEach(replay);
    }, /the module does other than the model at step/);
  });
}
