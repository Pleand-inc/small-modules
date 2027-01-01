import assert from "node:assert/strict";
import { mkdirSync, rmSync, writeFileSync } from "node:fs";
import { test } from "node:test";

import {
  fileThatHolds,
  startOnTheClockOfAFile,
} from "small-modules/test/program-of-a-test";

const tellsItsTime = `
  import { clock } from "small-modules/time-limit";
  console.log(clock.now());
`;

const tellsThatItRuns = `console.log("runs");`;

const waits = `
  import { createServer } from "node:net";
  createServer().listen(0, "127.0.0.1", () => console.log("waits"));
`;

type Ended = Awaited<
  ReturnType<ReturnType<typeof startOnTheClockOfAFile>["end"]>
>;

function assertItEndedWithAnError(ended: Ended, named: string) {
  assert.notEqual(ended.status, 0);
  assert.deepEqual(ended.lines, []);
  assert.ok(ended.errors.includes(named), ended.errors);
}

test("The file is written while the program waits", async () => {
  using file = fileThatHolds();
  using program = startOnTheClockOfAFile(
    `
      import { createServer } from "node:net";
      import { clock, milliseconds } from "small-modules/time-limit";
      const start = clock.now();
      clock.endAfter(milliseconds(10_000)).addEventListener("abort", ({ target }) => {
        const { name, message, code } = target.reason;
        console.log(target.reason instanceof DOMException, name, message, code);
      });
      createServer().listen(0, "127.0.0.1", () => console.log(start));
    `,
    file.path,
  );
  assert.equal(await program.nextLine(), "0");

  writeFileSync(file.path, "10000");
  const timer = setTimeout(program.stop, 5_000);
  const line = await program.nextLine();
  clearTimeout(timer);

  assert.equal(
    line,
    "true TimeoutError The operation was aborted due to timeout 23",
  );
});

test("The file changes twice", async () => {
  using file = fileThatHolds("5000");
  using program = startOnTheClockOfAFile(
    `
      import { clock, milliseconds } from "small-modules/time-limit";
      const signal = clock.endAfter(milliseconds(10_000));
      let told;
      setInterval(() => {
        const time = clock.now();
        if (time !== told) console.log(time, signal.aborted);
        told = time;
      }, 5);
    `,
    file.path,
  );
  assert.equal(await program.nextLine(), "5000 false");

  writeFileSync(file.path, "14999");
  assert.equal(await program.nextLine(), "14999 false");

  writeFileSync(file.path, "15000");
  assert.equal(await program.nextLine(), "15000 true");
});

test("The file holds a time at the start", async () => {
  using file = fileThatHolds(" 5000\n");
  using program = startOnTheClockOfAFile(tellsItsTime, file.path);

  assert.equal(await program.nextLine(), "5000");
});

test("The file is empty", async () => {
  using file = fileThatHolds("");
  using program = startOnTheClockOfAFile(tellsItsTime, file.path);

  assert.equal(await program.nextLine(), "0");
});

test("The file changes right before a limit is asked for", async () => {
  using file = fileThatHolds();
  using program = startOnTheClockOfAFile(
    `
      import { writeFileSync } from "node:fs";
      import { clock, milliseconds } from "small-modules/time-limit";
      const file = process.env.FILE_THAT_MOVES_THE_CLOCK;
      writeFileSync(file, "5000");
      const signal = clock.endAfter(milliseconds(5_000));
      writeFileSync(file, "9999");
      console.log(clock.now(), signal.aborted);
      writeFileSync(file, "10000");
      console.log(clock.now(), signal.aborted);
    `,
    file.path,
  );

  const { lines } = await program.end();

  assert.deepEqual(lines, ["9999 false", "10000 true"]);
});

test("A smaller number, no number and no file", async () => {
  using file = fileThatHolds("5000");
  using program = startOnTheClockOfAFile(
    `
      import { rmSync, writeFileSync } from "node:fs";
      import { clock } from "small-modules/time-limit";
      const file = process.env.FILE_THAT_MOVES_THE_CLOCK;
      console.log(clock.now());
      writeFileSync(file, "10");
      console.log(clock.now());
      writeFileSync(file, "");
      console.log(clock.now());
      rmSync(file);
      console.log(clock.now());
    `,
    file.path,
  );

  const { lines } = await program.end();

  assert.deepEqual(lines, ["5000", "5000", "5000", "5000"]);
});

test("No file is named", async () => {
  using without = startOnTheClockOfAFile(tellsThatItRuns);
  using withAnEmptyOne = startOnTheClockOfAFile(tellsThatItRuns, "");

  for (const program of [without, withAnEmptyOne]) {
    assertItEndedWithAnError(await program.end(), "FILE_THAT_MOVES_THE_CLOCK");
  }
});

test("The file holds no length at the start", async () => {
  for (const content of ["ten", "-1", "2147483648"]) {
    using file = fileThatHolds(content);
    using program = startOnTheClockOfAFile(tellsThatItRuns, file.path);

    assertItEndedWithAnError(
      await program.end(),
      `${file.path} holds "${content}"`,
    );
  }
});

test("The file holds a fraction later", async () => {
  using file = fileThatHolds("");
  using program = startOnTheClockOfAFile(waits, file.path);
  assert.equal(await program.nextLine(), "waits");

  writeFileSync(file.path, "1.5");

  assertItEndedWithAnError(await program.end(), `${file.path} holds "1.5"`);
});

test("The path is that of a folder", async () => {
  using file = fileThatHolds();
  mkdirSync(file.path);
  using program = startOnTheClockOfAFile(tellsThatItRuns, file.path);

  assertItEndedWithAnError(await program.end(), file.path);
});

test("A folder takes the place of the file later", async () => {
  using file = fileThatHolds("");
  using program = startOnTheClockOfAFile(waits, file.path);
  assert.equal(await program.nextLine(), "waits");

  rmSync(file.path);
  mkdirSync(file.path);

  assertItEndedWithAnError(await program.end(), file.path);
});

test("A program that catches the errors of its calls", async () => {
  using file = fileThatHolds("");
  using program = startOnTheClockOfAFile(
    `
      import { clock } from "small-modules/time-limit";
      setInterval(() => {
        try {
          clock.now();
        } catch {}
      }, 10);
      console.log("waits");
    `,
    file.path,
  );
  assert.equal(await program.nextLine(), "waits");

  writeFileSync(file.path, "ten");

  assertItEndedWithAnError(await program.end(), `${file.path} holds "ten"`);
});

test("A program that catches the error of its last call and has nothing left to do", async () => {
  using file = fileThatHolds("");
  using program = startOnTheClockOfAFile(
    `
      import { writeFileSync } from "node:fs";
      import { clock } from "small-modules/time-limit";
      writeFileSync(process.env.FILE_THAT_MOVES_THE_CLOCK, "ten");
      try {
        clock.now();
      } catch {}
    `,
    file.path,
  );

  assertItEndedWithAnError(await program.end(), `${file.path} holds "ten"`);
});

test("A program with one line", async () => {
  using file = fileThatHolds();
  using program = startOnTheClockOfAFile(tellsItsTime, file.path);

  const { status, errors } = await program.end();

  assert.equal(status, 0, errors);
});

test("A program that leaves a limit open", async () => {
  using file = fileThatHolds("");
  using program = startOnTheClockOfAFile(
    `
      import { clock, milliseconds } from "small-modules/time-limit";
      clock.endAfter(milliseconds(10_000));
    `,
    file.path,
  );

  const { status, errors } = await program.end();

  assert.equal(status, 0, errors);
});
