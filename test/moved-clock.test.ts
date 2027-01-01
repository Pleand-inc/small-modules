import assert from "node:assert/strict";
import { afterEach, test } from "node:test";
import { setTimeout as wait } from "node:timers/promises";

import { movedClock, putInPlace, takeOut } from "small-modules/moved-clock";
import { loadACopyOfTimeLimit } from "small-modules/test/copy-of-a-test";
import {
  type Clock,
  clock,
  milliseconds,
  whenALimitEnds,
} from "small-modules/time-limit";

afterEach(takeOut);

function assertItTellsTheRealTime(read: Clock) {
  const before = performance.now();
  const reading = read.now();
  const after = performance.now();
  assert.ok(before <= reading);
  assert.ok(reading <= after);
}

test("Code that imported the module before", () => {
  const kept = clock;
  const moved = movedClock();
  moved.pass(milliseconds(7));
  putInPlace(moved);

  assert.equal(kept.now(), 7);
  const signal = kept.endAfter(milliseconds(5));
  assert.equal(signal.aborted, false);
  moved.pass(milliseconds(5));
  assert.equal(signal.aborted, true);
});

test("Two copies of the module in one process", async () => {
  const moved = movedClock();
  moved.pass(milliseconds(7));
  putInPlace(moved);
  const copy = await loadACopyOfTimeLimit();

  assert.equal(clock.now(), 7);
  assert.equal(copy.clock.now(), 7);
  const signal = copy.clock.endAfter(copy.milliseconds(5));
  assert.equal(signal.aborted, false);
  moved.pass(milliseconds(5));
  assert.equal(signal.aborted, true);
});

test("The clock is taken out", async () => {
  const copy = await loadACopyOfTimeLimit();
  const moved = movedClock();
  putInPlace(moved);
  takeOut();

  assertItTellsTheRealTime(clock);
  assertItTellsTheRealTime(copy.clock);
  const signals = [
    clock.endAfter(milliseconds(10_000)),
    copy.clock.endAfter(copy.milliseconds(10_000)),
  ];
  moved.pass(milliseconds(10_000));
  assert.deepEqual(
    signals.map(({ aborted }) => aborted),
    [false, false],
  );
});

test("Nothing to take out", (context) => {
  const tell = context.mock.fn();
  whenALimitEnds(tell);

  takeOut();

  assertItTellsTheRealTime(clock);
  const moved = movedClock();
  putInPlace(moved);
  assert.equal(clock.now(), 0);
  clock.endAfter(milliseconds(5));
  moved.pass(milliseconds(5));
  assert.equal(tell.mock.callCount(), 1);
});

test("The other timers of the process", (context) => {
  const ended = context.mock.fn();
  const signal = AbortSignal.timeout(10_000);
  const timer = setTimeout(ended, 10_000);
  context.after(() => {
    clearTimeout(timer);
  });
  const date = Date.now();
  const moved = movedClock();
  putInPlace(moved);

  moved.pass(milliseconds(10_000));

  assert.equal(signal.aborted, false);
  assert.equal(ended.mock.callCount(), 0);
  assert.ok(Date.now() - date < 10_000);
});

test("A second clock", () => {
  const first = movedClock();
  first.pass(milliseconds(7));
  putInPlace(first);

  assert.throws(() => {
    putInPlace(movedClock());
  }, /a clock is in place/);
  assert.equal(clock.now(), 7);
});

test("Time is let pass in two steps", () => {
  const moved = movedClock();
  assert.equal(moved.now(), 0);

  moved.pass(milliseconds(3_000));
  assert.equal(moved.now(), 3_000);

  moved.pass(milliseconds(7_000));
  assert.equal(moved.now(), 10_000);
});

const LAST_TIME_BUT_ONE = 9_007_199_254_740_990;

const LONGEST_LENGTH = 2_147_483_647;

function clockAtTheLastTimeButOne() {
  const moved = movedClock();
  while (moved.now() < LAST_TIME_BUT_ONE) {
    moved.pass(
      milliseconds(Math.min(LONGEST_LENGTH, LAST_TIME_BUT_ONE - moved.now())),
    );
  }
  return moved;
}

test("The last step that fits", () => {
  const moved = clockAtTheLastTimeButOne();
  const signal = moved.endAfter(milliseconds(1));

  moved.pass(milliseconds(1));

  assert.equal(moved.now(), 9_007_199_254_740_991);
  assert.equal(signal.aborted, true);
});

test("A step beyond the largest time", () => {
  const moved = clockAtTheLastTimeButOne();
  const signal = moved.endAfter(milliseconds(1));

  assert.throws(() => {
    moved.pass(milliseconds(2));
  }, /^RangeError: .*9007199254740991/);
  assert.equal(moved.now(), LAST_TIME_BUT_ONE);
  assert.equal(signal.aborted, false);
});

test("Real time passes", async () => {
  const moved = movedClock();
  const signal = moved.endAfter(milliseconds(50));
  const real = clock.endAfter(milliseconds(50));

  await wait(51);

  assert.equal(real.aborted, true);
  assert.equal(signal.aborted, false);
  assert.equal(moved.now(), 0);
});

test("The last millisecond of a limit", () => {
  const moved = movedClock();
  const signal = moved.endAfter(milliseconds(10_000));

  moved.pass(milliseconds(9_999));
  assert.equal(signal.aborted, false);

  moved.pass(milliseconds(1));
  assert.equal(signal.aborted, true);
});

test("A limit that is asked for later", () => {
  const moved = movedClock();
  moved.pass(milliseconds(4_000));
  const signal = moved.endAfter(milliseconds(10_000));

  moved.pass(milliseconds(9_999));
  assert.equal(signal.aborted, false);

  moved.pass(milliseconds(1));
  assert.equal(signal.aborted, true);
});

test("A limit without a length", () => {
  assert.equal(movedClock().endAfter(milliseconds(0)).aborted, true);
});

test("The reason of a limit", () => {
  const moved = movedClock();
  const signal = moved.endAfter(milliseconds(10_000));
  moved.pass(milliseconds(10_000));

  assert.ok(signal.reason instanceof DOMException);
  const { name, message, code } = signal.reason;
  assert.deepEqual(
    { name, message, code },
    {
      name: "TimeoutError",
      message: "The operation was aborted due to timeout",
      code: 23,
    },
  );
});

test("Two limits end in one step", () => {
  const moved = movedClock();
  const ended = new Array<string>();
  moved.endAfter(milliseconds(5_000)).addEventListener("abort", () => {
    ended.push("the limit of 5,000");
  });
  moved.pass(milliseconds(4_000));
  moved.endAfter(milliseconds(3_000)).addEventListener("abort", () => {
    ended.push("the limit of 3,000");
  });

  moved.pass(milliseconds(10_000));

  assert.deepEqual(ended, ["the limit of 5,000", "the limit of 3,000"]);
});

test("The limit that was asked for last ends first in one step", () => {
  const moved = movedClock();
  const ended = new Array<string>();
  moved.endAfter(milliseconds(5_000)).addEventListener("abort", () => {
    ended.push("the limit of 5,000");
  });
  moved.endAfter(milliseconds(3_000)).addEventListener("abort", () => {
    ended.push("the limit of 3,000");
  });

  moved.pass(milliseconds(10_000));

  assert.deepEqual(ended, ["the limit of 3,000", "the limit of 5,000"]);
});

test("A limit that is asked for while a step ends limits", () => {
  const moved = movedClock();
  const asked = new Array<AbortSignal>();
  moved.endAfter(milliseconds(10_000)).addEventListener("abort", () => {
    asked.push(moved.endAfter(milliseconds(3_000)));
  });

  moved.pass(milliseconds(15_000));
  assert.deepEqual(
    asked.map(({ aborted }) => aborted),
    [false],
  );

  moved.pass(milliseconds(3_000));
  assert.deepEqual(
    asked.map(({ aborted }) => aborted),
    [true],
  );
});

test("A limit without a length that is asked for while a step ends limits", () => {
  const moved = movedClock();
  const ended = new Array<string>();
  moved.endAfter(milliseconds(10_000)).addEventListener("abort", () => {
    const signal = moved.endAfter(milliseconds(0));
    if (signal.aborted) {
      ended.push("the limit of 0");
    }
  });
  moved.endAfter(milliseconds(12_000)).addEventListener("abort", () => {
    ended.push("the limit of 12,000");
  });

  moved.pass(milliseconds(15_000));

  assert.deepEqual(ended, ["the limit of 12,000", "the limit of 0"]);
});

test("A limit that is open when its clock is taken out", () => {
  const moved = movedClock();
  putInPlace(moved);
  const signal = clock.endAfter(milliseconds(10_000));

  takeOut();
  assert.equal(signal.aborted, false);

  moved.pass(milliseconds(10_000));
  assert.equal(signal.aborted, true);
});

test("A limit from before a clock was put in place", async () => {
  const signal = clock.endAfter(milliseconds(50));
  const timer = wait(51);
  const moved = movedClock();
  putInPlace(moved);

  moved.pass(milliseconds(50));
  assert.equal(signal.aborted, false);

  await timer;
  assert.equal(signal.aborted, true);
});
