import assert from "node:assert/strict";

import { movedClock, putInPlace, takeOut } from "small-modules/moved-clock";
import type { Step } from "small-modules/test/steps-of-a-trace";
import { clock, milliseconds, whenALimitEnds } from "small-modules/time-limit";

const MILLISECONDS_OF_A_TICK = 1_000;

const KEY_OF_THE_KEPT_FUNCTION = Symbol.for(
  "small-modules/time-limit/when-a-limit-ends",
);

type Tell = Parameters<typeof whenALimitEnds>[0];

const told = new Array<Step["shown"]["told"][number]>();

function functionNamed(name: NonNullable<Step["picked"]["tell"]>) {
  return (({ length, passed }) => {
    told.push({
      to: name,
      length: Number(length) / MILLISECONDS_OF_A_TICK,
      passed: passed / MILLISECONDS_OF_A_TICK,
    });
  }) satisfies Tell;
}

const functions = {
  first: functionNamed("first"),
  second: functionNamed("second"),
};

function startWithoutAClockAndAFunction() {
  takeOut();
  Reflect.deleteProperty(globalThis, KEY_OF_THE_KEPT_FUNCTION);
  told.length = 0;
}

function pickOfTheModel<Value>(value: Value | undefined) {
  assert.ok(value !== undefined, "the trace does not say what was picked");
  return value;
}

function lengthOf({ picked }: Step) {
  return milliseconds(pickOfTheModel(picked.span) * MILLISECONDS_OF_A_TICK);
}

function waitForAMillisecond() {
  const start = performance.now();
  while (performance.now() - start < 1) {}
}

function moduleOfAReplay(whenAborted: () => void) {
  const clocks = { one: movedClock(), other: movedClock() };
  const signals = new Map<Step["shown"]["aborted"][number], AbortSignal>();
  const aborted = new Array<Step["shown"]["aborted"][number]>();
  let asked = 0;

  function askForALimit(step: Step) {
    const limit = asked;
    asked += 1;
    const signal = clock.endAfter(lengthOf(step));
    signals.set(limit, signal);
    if (signal.aborted && step.codeRuns) {
      aborted.push(limit);
    }
    signal.addEventListener("abort", () => {
      aborted.push(limit);
      whenAborted();
    });
  }

  function assertTheClockOfTheProcessIs(name: Step["inPlace"]) {
    if (name !== "real") {
      assert.equal(clock.now(), clocks[name].now());
      return;
    }
    const before = performance.now();
    const reading = clock.now();
    assert.ok(before <= reading);
    assert.ok(reading <= performance.now());
  }

  function put({ picked }: Step, before: Step) {
    const moved = clocks[pickOfTheModel(picked.clock)];
    if (before.inPlace === "real") {
      putInPlace(moved);
      return;
    }
    assert.throws(() => {
      putInPlace(moved);
    }, /a clock is in place/);
  }

  return {
    call(step: Step, before: Step) {
      switch (step.action) {
        case "pass":
          clocks[pickOfTheModel(step.picked.clock)].pass(lengthOf(step));
          break;
        case "askForALimit":
          askForALimit(step);
          break;
        case "putInPlace":
          put(step, before);
          break;
        case "takeOut":
          takeOut();
          break;
        case "giveAFunction":
          whenALimitEnds(functions[pickOfTheModel(step.picked.tell)]);
          break;
        case "letRealTimePass":
          waitForAMillisecond();
          break;
        default:
          assert.fail("the module did not do what the model does here");
      }
    },
    countAsAborted(limit: Step["shown"]["aborted"][number]) {
      assert.notEqual(signals.get(limit)?.aborted, false);
      aborted.push(limit);
    },
    assertItShows({ shown, inPlace }: Step) {
      const now = {
        real: 0,
        one: clocks.one.now() / MILLISECONDS_OF_A_TICK,
        other: clocks.other.now() / MILLISECONDS_OF_A_TICK,
      };
      assert.deepEqual({ now, told, aborted }, shown);
      for (const [limit, signal] of signals) {
        assert.equal(signal.aborted, aborted.includes(limit));
      }
      assertTheClockOfTheProcessIs(inPlace);
    },
  };
}

function isDoneByTheModule({ action }: Step) {
  return action === "endTheNextLimit" || action === "returnFromPass";
}

function play(
  [start, ...steps]: Step[],
  tellThePlace: (place: string) => void,
) {
  const module = moduleOfAReplay(playTheEndOfALimit);
  const faults = new Array<unknown>();
  let before = pickOfTheModel(start);
  let played = 0;

  function next() {
    return steps[played];
  }

  function take(step: Step) {
    before = step;
    played += 1;
    tellThePlace(`step ${played}, ${step.action}`);
  }

  function takeWhatTheModuleDid(action: Step["action"]) {
    const step = next();
    if (step !== undefined) {
      take(step);
      assert.equal(step.action, action);
      module.assertItShows(step);
    }
  }

  function playTheEndOfALimit() {
    if (faults.length > 0) {
      return;
    }
    try {
      takeWhatTheModuleDid("endTheNextLimit");
      playTheCode();
    } catch (error) {
      faults.push(error);
    }
  }

  function takeTheEndsUpTo(limit: Step["shown"]["aborted"][number]) {
    while (!before.shown.aborted.includes(limit)) {
      const step = next();
      if (step === undefined) {
        return;
      }
      take(step);
      assert.equal(step.action, "endTheNextLimit");
      module.countAsAborted(pickOfTheModel(step.shown.aborted.at(-1)));
    }
    if (before.codeRuns) {
      module.assertItShows(before);
    }
  }

  function playAStep(step: Step) {
    const earlier = before;
    take(step);
    module.call(step, earlier);
    if (faults.length > 0) {
      throw faults[0];
    }
    if (step.action === "pass") {
      takeWhatTheModuleDid("returnFromPass");
    } else if (step.codeRuns) {
      module.assertItShows(step);
    } else {
      takeTheEndsUpTo(step.lastAsked);
    }
  }

  function playTheCode() {
    let step = next();
    while (step !== undefined && !isDoneByTheModule(step)) {
      playAStep(step);
      step = next();
    }
  }

  function leaveTheRest() {
    steps.length = 0;
  }

  try {
    module.assertItShows(before);
    while (played < steps.length) {
      playAStep(pickOfTheModel(next()));
    }
    return played;
  } finally {
    leaveTheRest();
  }
}

export function replay(trace: Step[]) {
  let place = "the start";
  startWithoutAClockAndAFunction();
  try {
    return play(trace, (reached) => {
      place = reached;
    });
  } catch (error) {
    throw new Error(`the module does other than the model at ${place}`, {
      cause: error,
    });
  } finally {
    startWithoutAClockAndAFunction();
  }
}
