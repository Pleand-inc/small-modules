# small-modules

Small TypeScript modules that several repositories share. A module does one thing, and its tests stand beside it in this repository.

| Module | What it does | Its spec |
| --- | --- | --- |
| [`time-limit`](#time-limit) | Ends a call after a time limit, on a clock that a test can put in the place of the real one, so that no test waits for a limit | `specs/time-limit/spec.md` |

The specs are in `specs/`, one folder a module, and a change to them is a unit in `units/`, kept with `spec-units`.

## `time-limit`

### In a product

`clock.endAfter` gives a signal that is aborted when the length has passed, as the one of `AbortSignal.timeout` is. `clock.now()` gives the milliseconds that `performance.now()` gives.

```ts
import { clock, milliseconds } from "small-modules/time-limit";

await fetch(address, { signal: clock.endAfter(milliseconds(10_000)) });
```

`milliseconds` takes each whole number from 0 to 2,147,483,647 and refuses every other value with a `RangeError`.

A limit can end later than its length, when the process is busy. A product gives one function that is told each limit that ended, and records there what is too late for it:

```ts
import { whenALimitEnds } from "small-modules/time-limit";

whenALimitEnds(({ length, passed }) => {
  if (passed > Number(length) + 1_000) {
    console.error(`a limit of ${Number(length)} ms ended after ${passed} ms`);
  }
});
```

### In a test of the same process

A test puts a clock that it moves in the place of the real one, and says how much time passed:

```ts
import { movedClock, putInPlace, takeOut } from "small-modules/moved-clock";
import { clock, milliseconds } from "small-modules/time-limit";

const moved = movedClock();
putInPlace(moved);
const signal = clock.endAfter(milliseconds(10_000));
moved.pass(milliseconds(10_000));
console.log(signal.aborted);
takeOut();
```

It prints `true`, and nothing waited. One clock is in place at a time, so a test takes its clock out when it ends.

A moved clock moves what asks `clock`, and nothing else: `setTimeout`, `Date` and `AbortSignal.timeout` stay on the real clock.

### In a test that starts the product as another process

The test starts the product with a module that follows a file, and writes into the file how many milliseconds have passed since the start:

```ts
import { spawn } from "node:child_process";
import { writeFileSync } from "node:fs";

spawn(
  process.execPath,
  ["--import", import.meta.resolve("small-modules/clock-that-a-file-moves"), program],
  { env: { ...process.env, FILE_THAT_MOVES_THE_CLOCK: file } },
);

writeFileSync(file, "10000");
```

The file holds the whole time that passed, and not a step. A missing or an empty file means 0. A limit counts from the time that the file holds when the product asks for it, so the test writes after the product has asked, such as when its stand-in server got the call.

### How it is verified

Each scenario of its spec has a test. The clock that a test moves is also a [Quint model](models/moved-clock.qnt), of which each state is searched in two small sizes, and 12,000 steps of the model are replayed against the module.

## Check it

It needs Node 26, pnpm and Java 21. The first run downloads the checker of the model, 192 MB.

```sh
git submodule update --init
pnpm install
pnpm run check
```

## License

Licensed under either of the [Apache License, Version 2.0](LICENSE-APACHE) or the [MIT license](LICENSE-MIT), at your option.
