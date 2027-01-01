import assert from "node:assert/strict";
import { writeFileSync } from "node:fs";
import { test, type TestContext } from "node:test";
import { setTimeout as wait } from "node:timers/promises";

import { movedClock, putInPlace, takeOut } from "small-modules/moved-clock";
import { loadACopyOfTimeLimit } from "small-modules/test/copy-of-a-test";
import {
  fileThatHolds,
  startOnTheClockOfAFile,
  startOnTheRealClock,
} from "small-modules/test/program-of-a-test";
import { clock, milliseconds, whenALimitEnds } from "small-modules/time-limit";

const MILLISECONDS_IN_A_MICROSECOND = 0.001;

type Tell = Parameters<typeof whenALimitEnds>[0];

function functionThatIsTold(context: TestContext) {
  return context.mock.fn<Tell>();
}

function toldTo(tell: ReturnType<typeof functionThatIsTold>) {
  return tell.mock.calls.map((call) => call.arguments);
}

test("A limit that ended later than its length", (context) => {
  const tell = functionThatIsTold(context);
  whenALimitEnds(tell);
  const moved = movedClock();
  moved.pass(milliseconds(4_000));
  moved.endAfter(milliseconds(10_000));

  moved.pass(milliseconds(15_000));

  assert.deepEqual(toldTo(tell), [
    [{ length: milliseconds(10_000), passed: 15_000 }],
  ]);
});

test("A limit of the real clock", async (context) => {
  const tell = functionThatIsTold(context);
  let inTheFunction = 0;
  whenALimitEnds((ended) => {
    inTheFunction = performance.now();
    tell(ended);
  });
  let atTheEndOfTheTimer = 0;
  setTimeout(() => {
    atTheEndOfTheTimer = performance.now();
  }, 25);
  const beforeTheAsking = performance.now();
  clock.endAfter(milliseconds(50));
  const afterTheAsking = performance.now();

  await wait(51);

  const [told, ...more] = toldTo(tell);
  assert.ok(told !== undefined);
  assert.deepEqual(more, []);
  const [{ length, passed }] = told;
  assert.equal(length, 50);
  assert.equal(passed, Math.round(passed * 1_000) / 1_000);
  assert.ok(atTheEndOfTheTimer > afterTheAsking);
  assert.ok(
    passed >=
      atTheEndOfTheTimer - afterTheAsking - MILLISECONDS_IN_A_MICROSECOND,
  );
  assert.ok(
    passed <= inTheFunction - beforeTheAsking + MILLISECONDS_IN_A_MICROSECOND,
  );
});

test("Two limits that end in one step", (context) => {
  const tell = functionThatIsTold(context);
  whenALimitEnds(tell);
  const moved = movedClock();
  moved.endAfter(milliseconds(3_000));
  moved.endAfter(milliseconds(5_000));

  moved.pass(milliseconds(10_000));

  assert.deepEqual(toldTo(tell), [
    [{ length: milliseconds(3_000), passed: 10_000 }],
    [{ length: milliseconds(5_000), passed: 10_000 }],
  ]);
});

test("A limit without a length", (context) => {
  const tell = functionThatIsTold(context);
  whenALimitEnds(tell);

  movedClock().endAfter(milliseconds(0));

  assert.deepEqual(toldTo(tell), [[{ length: milliseconds(0), passed: 0 }]]);
});

test("A second function", (context) => {
  const first = functionThatIsTold(context);
  const second = functionThatIsTold(context);
  whenALimitEnds(first);
  whenALimitEnds(second);
  const moved = movedClock();
  moved.endAfter(milliseconds(5));

  moved.pass(milliseconds(5));

  assert.equal(first.mock.callCount(), 0);
  assert.equal(second.mock.callCount(), 1);
});

test("A function that is given while a limit is open", (context) => {
  const tell = functionThatIsTold(context);
  const moved = movedClock();
  moved.endAfter(milliseconds(10_000));
  whenALimitEnds(tell);

  moved.pass(milliseconds(10_000));

  assert.deepEqual(toldTo(tell), [
    [{ length: milliseconds(10_000), passed: 10_000 }],
  ]);
});

test("Functions given through two copies of the module", async (context) => {
  const first = functionThatIsTold(context);
  const second = functionThatIsTold(context);
  const copy = await loadACopyOfTimeLimit();
  const moved = movedClock();
  putInPlace(moved);
  context.after(takeOut);
  whenALimitEnds(first);
  copy.whenALimitEnds(second);
  clock.endAfter(milliseconds(5));

  moved.pass(milliseconds(5));

  assert.equal(first.mock.callCount(), 0);
  assert.equal(second.mock.callCount(), 1);
});

test("A limit of a clock that a file moves", async () => {
  using file = fileThatHolds();
  using program = startOnTheClockOfAFile(
    `
      import { createServer } from "node:net";
      import { clock, milliseconds, whenALimitEnds } from "small-modules/time-limit";
      const server = createServer();
      whenALimitEnds((ended) => {
        console.log(JSON.stringify(ended));
        server.close();
      });
      clock.endAfter(milliseconds(10_000));
      server.listen(0, "127.0.0.1", () => console.log("waits"));
    `,
    file.path,
  );
  assert.equal(await program.nextLine(), "waits");

  writeFileSync(file.path, "15000");

  assert.deepEqual(await program.end(), {
    status: 0,
    lines: ['{"length":10000,"passed":15000}'],
    errors: "",
  });
});

test("No function", async () => {
  using program = startOnTheRealClock(`
    import { movedClock } from "small-modules/moved-clock";
    import { milliseconds } from "small-modules/time-limit";
    const moved = movedClock();
    const signal = moved.endAfter(milliseconds(5));
    moved.pass(milliseconds(5));
    const { name, message, code } = signal.reason;
    console.log(signal.reason instanceof DOMException, name, message, code);
  `);

  assert.deepEqual(await program.end(), {
    status: 0,
    lines: ["true TimeoutError The operation was aborted due to timeout 23"],
    errors: "",
  });
});

type Ended = Awaited<ReturnType<ReturnType<typeof startOnTheRealClock>["end"]>>;

function assertItEndedWithTheErrorOfTheProduct({ status, errors }: Ended) {
  assert.notEqual(status, 0);
  assert.match(errors, /^Error: the error of the product$/m);
}

test("A function that throws", async () => {
  using program = startOnTheRealClock(`
    import { createServer } from "node:net";
    import { clock, milliseconds, whenALimitEnds } from "small-modules/time-limit";
    whenALimitEnds(() => {
      throw new Error("the error of the product");
    });
    clock.endAfter(milliseconds(50));
    createServer().listen(0, "127.0.0.1");
  `);

  assertItEndedWithTheErrorOfTheProduct(await program.end());
});

test("A function that throws at the end of a limit of a moved clock", async () => {
  using program = startOnTheRealClock(`
    import { createServer } from "node:net";
    import { movedClock } from "small-modules/moved-clock";
    import { milliseconds, whenALimitEnds } from "small-modules/time-limit";
    createServer().listen(0, "127.0.0.1");
    whenALimitEnds(() => {
      throw new Error("the error of the product");
    });
    const moved = movedClock();
    moved.endAfter(milliseconds(10_000));
    moved.pass(milliseconds(10_000));
  `);

  assertItEndedWithTheErrorOfTheProduct(await program.end());
});
