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

The calculation of the module is six functions of Rust over whole numbers, in `rust/time-limit`, and [cargo-anneal](https://github.com/google/anneal) proves each of them for every input:

| Function | What is proven |
| --- | --- |
| `is_a_length` | It answers yes exactly when the value is from 0 to 2,147,483,647 |
| `moved_on` | It gives the sum of a time and a length, and 18,446,744,073,709,551,615 when the sum is above that number |
| `is_reached` | It answers yes exactly when the end is not above the time |
| `order_of_ends` | It gives -1 when the first end is below the second, 1 when it is above, and 0 when the two are equal |
| `passed_between` | It gives the number that brings the start to the now, and 0 when the now is below the start |
| `is_kept_exact` | It answers yes exactly when the time is not above 9,007,199,254,740,991, the largest whole number that JavaScript keeps exact |

`rust/time-limit/proof/Spec.lean` states these rules for cargo-anneal, and the proofs also show that each rule leaves one answer to every input.

What the proof leaves out:

- No proof covers the TypeScript of the module: that a value is whole before it is handed over, the unit of a reading, the sort, the order of the calls and the state of a clock. The tests and the model show those.
- No proof covers the built WebAssembly that the module runs. The proof is of the form of the functions that the compiler of Rust makes for x86-64 Linux before it writes code, and it leaves out the code that is written for WebAssembly, the linker and the engine of JavaScript. `pnpm run check` builds the functions again and fails when `src/bytes-of-the-calculation.ts` holds other bytes than that build gives.
- That the rules say what is wanted is for a person to read in `Spec.lean`.
- The proof holds on the condition that cargo-anneal and what it trusts are right. cargo-anneal is an alpha whose trusted part no one outside its project has audited.

A repository that takes the module needs no Rust: the built functions are in a TypeScript file of `src/`.

## Check it

It needs Node 26, pnpm, Java 21 and the release of Rust that `rust/rust-toolchain.toml` names, with its target for WebAssembly, which rustup installs when `cargo` runs in `rust/`. The first run downloads the checker of the model, 192 MB.

```sh
git submodule update --init
pnpm install
pnpm run check
```

After a change of a function in `rust/`, `pnpm run calculation:build` writes the built functions into `src/`.

The proof runs on x86-64 Linux alone, and in the check of each pull request. It needs cargo-anneal at the release that `.github/workflows/check.yml` names. `cargo anneal setup` downloads its toolchain, about 900 MB.

```sh
cargo install cargo-anneal --locked --version "$(sed -n 's/^  ANNEAL_RELEASE: //p' .github/workflows/check.yml)"
cargo anneal setup
pnpm run proof:check
```

## License

Licensed under either of the [Apache License, Version 2.0](LICENSE-APACHE) or the [MIT license](LICENSE-MIT), at your option.
