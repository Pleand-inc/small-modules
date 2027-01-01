# Design

## Context

The module `time-limit` is TypeScript that Node.js runs without a build. Its tests show each scenario of its spec, and its model is searched through each order of calls that its size allows. The unit brings three subjects into the repository: Rust, cargo-anneal, which proves functions of Rust, and WebAssembly, the form in which Node.js runs them. What was read before this design: the team's notes on Rust, on cargo-anneal and on WebAssembly, and its notes on software design, of which the levels code and architecture apply. No note was written for this unit.

Seen on 2027-01-01 in two trials that were thrown away, with Rust 1.100.1, cargo-anneal 0.2.0-alpha.18 on x86-64 Linux, and Node.js 26 on macOS:

- cargo-anneal proved five functions over `u64`, `i64`, `i32` and `bool`, in its Profile v1, in 32 seconds. With `end < time` in the place of `end <= time` the proof ended with the status 1.
- It refused the difference of two `f64`, the cast of an `f64` to a whole number, `sort_unstable` of a slice and `RangeInclusive::contains`. `saturating_add` and `cmp` moved the unit to its Profile v2, which it calls experimental. A `const` of the crate counted as a required item that was not verified.
- The WebAssembly of the functions had the same bytes from two builds in two folders, and from a Mac with Apple silicon, a Mac with an Intel processor and x86-64 Linux.
- A call from TypeScript took 16 nanoseconds, against 6 for the expression in TypeScript.
- A whole number of JavaScript reaches a function over 64 bits as a big integer, and is cut to 64 bits on the way: 18,446,744,073,709,551,616 arrived as 0.
- Over 200,000 pairs of readings of `performance.now()`, the difference of two readings that were cut to whole milliseconds was off by up to 0.94 milliseconds, and that of two readings cut to whole microseconds by up to 0.0005.
- The bytes inside a TypeScript file worked in Node.js, under `node --test`, in the build of a product with Next.js and in the product that was started from that build, also when the built file was taken away. A `.wasm` file beside the module was found by one form of its path alone in that build, and the started product then needed the folder of the source.
- An export by the attribute `#[unsafe(no_mangle)]` was refused by the lint of Rust, with "usage of the unsafe `no_mangle` attribute", in the edition 2021 as well. A crate that holds the functions in a static with `#[used]`, built with the flag `--export-table` of the linker, gave them to Node.js through the table of its WebAssembly, in 205 bytes, with no `unsafe` and no package from outside.

## Goals / Non-Goals

Goals:

- Each calculation of the module with numbers holds for every input, by a proof that the check of a pull request runs.
- A repository that takes the module takes TypeScript files and nothing else, as before.
- What a product and a test call, and what they get, stays as it is, but for the two edges that the proposal names.

Non-goals:

- Each thing that the proposal names under what this does not do.
- To prove the order of the calls, which the model searches.

## The parts

| Part | What it holds |
| --- | --- |
| `rust/time-limit` | The six functions, with `#![no_std]` and no dependency, and `proof/` with the request, the specification and the proofs of cargo-anneal |
| `rust/time-limit-for-javascript` | A library for WebAssembly that holds the six functions in one static, so that the linker puts them into the table |
| `scripts/build-the-calculation.ts` | Builds that library and writes its bytes into `src/bytes-of-the-calculation.ts`. With the word `check` it builds into a folder of its own and compares |
| `scripts/prove-the-calculation.ts` | Runs cargo-anneal over a folder that holds the crate and its proofs |
| `src/bytes-of-the-calculation.ts` | The bytes, as one text in base64. No person writes it |
| `src/calculation.ts` | Makes the calculation from the bytes when it is loaded, and gives each function under its name, over big integers |
| `src/time-limit.ts`, `src/moved-clock.ts`, `src/clock-that-a-file-moves.ts` | As before, with each calculation by a call of `calculation.ts` |

`time-limit` now imports `calculation`, which imports the bytes, and neither imports anything else. A product still loads nothing that is made for tests.

Where each function is called:

| Function | In the place of |
| --- | --- |
| `is_a_length` | The range of `milliseconds()` |
| `moved_on` | The end of a limit of a moved clock, and the time of the clock after `pass` |
| `is_reached` | Whether a limit of a moved clock has ended, whether a limit of 0 ends when it is given, and whether the file of a clock holds a later time than the clock |
| `order_of_ends` | The comparison by which the limits of one step are sorted |
| `passed_between` | The time that a product is told, and the step by which a clock follows its file |
| `is_kept_exact` | Whether `pass` takes the step |

## Decisions

### The calculation is six functions over whole numbers, in a crate without a dependency

- Reason: cargo-anneal proves, in the profile whose semantics it has tied to that of Rust, functions over whole numbers and booleans that call no function of a library. The request of a proof names a crate that has no dependency.
- The functions use `if` and the plain operators, and a number that a function compares with is a `let` inside it.
- Rejected: `saturating_add` and `cmp` of the library. They move the proof to the profile that cargo-anneal calls experimental.
- Rejected: a sort of the limits in Rust. cargo-anneal refused `sort_unstable`, so the limits are sorted by JavaScript, with the proven comparison.
- Cost: a change of a function is a change of its proof in Lean.

### A time is a whole number, and each clock counts in a unit of its own

- A moved clock counts whole milliseconds, which is what `pass` and a limit take. The real clock counts whole microseconds for the time that a product is told: each reading of `performance.now()` is multiplied by 1,000 and cut to the whole number below, the function gives the difference, and the module divides it by 1,000. The spec states the distance that this leaves, and not the way of the cut.
- Reason: cargo-anneal refuses numbers with a fraction. In whole milliseconds the time that is told was off by up to 0.94 milliseconds, and in whole microseconds by up to 0.0005.
- Rejected: nanoseconds. A reading times 1,000,000 passes the whole numbers that JavaScript keeps exact after 104 days of a process.
- Cost: the time that is told for a limit of the real clock differs from the difference of the two readings by less than a microsecond, so the scenario of that time allows a microsecond on each side.
- `now()` of the real clock still gives what `performance.now()` gives, with its fraction.

### A number is checked in TypeScript before it becomes a big integer

- A function over 64 bits takes a big integer, and WebAssembly cuts one that does not fit. `milliseconds()` asks `Number.isSafeInteger` first, and `is_a_length` after it.
- Reason: without the first check 18,446,744,073,709,551,616 is cut to 0 and counts as a length.
- Each other number that reaches a function is a length, a time of a moved clock or a reading of the real clock in microseconds, which are whole and not below 0.

### The functions reach JavaScript through the table of the WebAssembly

- `time-limit-for-javascript` holds the six functions in one static with `#[used]`, and the build gives the linker the flag `--export-table`. `calculation.ts` takes each function from the table by its number and gives it its name.
- Reason: the crates of the repository hold no `unsafe`, also not as an attribute, and take no package that holds it in their place. Rust exports a function under a name only by `#[unsafe(no_mangle)]` or `#[unsafe(export_name)]`.
- Rejected: `wasm-bindgen`. It is a package from outside that holds `unsafe` and writes the export by a macro.
- Rejected: the flag `--export=` with the mangled name of each function, and a rewriting of the built file that gives the names. It needs two builds and a program that rewrites a binary, and it names each function to the linker as the attribute would.
- Rejected: a program of WASI that answers one call a start. A call took 2.5 milliseconds, through a part of Node.js that it calls experimental.
- Cost: a flag of the linker reaches what the refused attribute is for, and the lint does not read the flags of a build. The flag names no function and gives no symbol a name, which is the fault that the compiler gives for its refusal.
- Cost: the numbers of the functions in the table come from the linker. They are a property of the bytes that the repository holds, and the scenario of the edges asks each function by its name for answers that no other of the six gives.
- The static holds the six functions of `time-limit` themselves, and the library defines no function.
- Rejected: `extern "C"` functions in the library that call the six. Each would be a body that no proof covers. Such functions would fix the form in which the values are handed over. Whether Rust keeps that form for its own functions from one release to the next was not looked up; here the release of Rust is named, the bytes stand in the repository, and the scenario of the edges runs over those bytes.

### The specification is shown to leave one answer

- `proof/OneAnswer.lean` holds, for each function, a theorem over its specification alone: two answers that the specification allows for one input are equal. The six are a part of what `Spec.specs` asks, so cargo-anneal checks and replays them with the proofs of the bodies.
- Reason: a proof shows that a function meets its specification, and a specification that says nothing of a part of the inputs is met by any answer there. With these theorems such a specification fails the check, and the scenario of the edges shows which answer the one is.
- An answer of yes or no counts as one of the two numbers that stand for them.
- Cost: that the one answer is the wanted one away from the edges is still read by a person, in `proof/Spec.lean`.

### The bytes travel inside a TypeScript file

- `calculation.ts` makes the calculation with `new WebAssembly.Instance(new WebAssembly.Module(bytes))`, which needs no promise and no import, from the text of `bytes-of-the-calculation.ts`. Loading the module so waits for nothing, and a program that loads it with `require()` gets it as before.
- Reason: a repository takes the module as TypeScript files, and the one way that worked in a build of a product and in the product started from it was the bytes inside such a file.
- Rejected: a `.wasm` file beside the module. The build of a product did not carry it.
- The type check takes the types of `WebAssembly` from the library `dom` of TypeScript, because `@types/node` 26.6.11 declares none: without `dom` it ended with "Cannot find name 'WebAssembly'".
- Cost: the type check then also knows names that only a browser has.
- Cost: the module does not load where WebAssembly cannot be made from bytes at run time. No such place was tried.
- Cost: loading the module makes the calculation once for each copy of the module. It holds no memory that grows: the functions take and give numbers alone.

### The bytes of the repository are built again in the check

- `rust/rust-toolchain.toml` names the release of Rust and the target `wasm32-unknown-unknown`, and the workflow installs that release.
- The release profile sets `strip = "symbols"` and nothing else, which takes the names out of the file: 226 bytes against 786. Seven profiles, the one without a setting among them, each gave its own same bytes from two folders on macOS with Apple silicon and from two on x86-64 Linux, so no setting is there for the same bytes.
- `pnpm run check` runs `cargo fmt --check`, the lint of Rust of `code-checks` and the check of the bytes, so it needs that release of Rust on the machine.
- Reason: cargo-anneal proves the source, and a product runs the bytes. The check of the bytes is what ties the two in this repository.
- Cost: what the compiler and the linker make of the source is not proven. cargo-anneal says so of each proof.

### The proof runs in the workflow, and not in `pnpm run check`

- `scripts/prove-the-calculation.ts` runs cargo-anneal over a folder that holds the crate and its `proof/`, and ends with the status of that run. `pnpm run proof:check` runs the tests of `test/proof/`, which start that program over the crate as it stands and over each changed copy. The workflow `check` runs it after `pnpm run check`, and `keep-the-tools` keeps the binary of cargo-anneal in the cache as it keeps the checker of the models.
- The proof of a function writes down the path that the function runs, so a change of that path can fail the proof also where the function still keeps its rule. A run over a changed copy shows that the function is among the proven ones, and not that its rule cannot be proven for the changed body.
- Reason: cargo-anneal runs on x86-64 Linux with glibc alone, and a person who works on another system still runs `pnpm run check`.
- The workflow names the release of cargo-anneal, 0.2.0-alpha.18, and fails when the tool is at another.
- Cost: the check of a pull request downloads the toolchain of cargo-anneal, about 900 MB, on each run.

### A moved clock refuses a time that JavaScript does not keep exact

- `pass` asks `is_kept_exact` of the time that the step would give, and throws a `RangeError` when the answer is no.
- Reason: the clock counts in 64 bits, and `now()` gives a number of JavaScript, which is exact up to 9,007,199,254,740,991. Before this unit the clock went on above that number with times that were no longer exact, and said nothing.
- Rejected: a clock that stops at that number. A test that passes a step would then see a time that it did not ask for.
- No file moves a clock there: a file holds a length.

### Two answers of the functions that no clock of the module reaches

- `moved_on` gives 18,446,744,073,709,551,615 for a sum above it, and `passed_between` gives 0 for a now below its start. A function over whole numbers without a sign has to answer there, and a wrapped sum or a difference below 0 would be a wrong time.
- A moved clock refuses its step long before the first, and neither clock of the module goes back.

## What the proof shows and leaves out

- It shows, for every input of each function, what the requirement on the proof lists, on the condition that cargo-anneal and what it trusts are right. cargo-anneal is an alpha whose trusted part no one outside its project has audited.
- It is a proof of the form of the functions that the compiler of Rust makes for x86-64 Linux before it writes code. It leaves out the code that is written for WebAssembly, the linker and the engine of JavaScript.
- It leaves out that the specification says what is wanted. A person reads `proof/Spec.lean` for that, and the scenario of the edges shows the answers at the ends of each range.
- It leaves out each line of TypeScript: that a value is whole before it is handed over, the unit of a reading, the sort, the order of the calls and the state of a clock.

## The tests

Each scenario gets one test.

- `test/calculation.test.ts` holds the edges of each function, the files of the source folder, the copy that stands alone and the program that loads the module with `require()`. `test/copy-of-a-test.ts` copies `src/` and `package.json`, and no longer one file, because `time-limit` now imports two files.
- `test/bytes-of-the-calculation.test.ts` holds the scenarios of the bytes but the build on the other system, the source of the two crates and the packages of the lock file. It builds the crates, so it needs Rust.
- `test/lint-of-rust.test.ts` holds the two scenarios of the lint, and needs Rust too.
- `test/proof/proof.test.ts` holds the four scenarios of the two requirements on the proof, and runs on x86-64 Linux alone: one run of cargo-anneal over the repository as it stands, six over copies with a changed function and six over copies with a changed specification. For each copy it asks that the theorem which cargo-anneal refuses is the one of that function. The thirteen runs took 94 seconds on a computer with 16 processors: 33 for the repository as it stands, 39 for the changed functions and 22 for the changed specifications. Each run over a copy ended before cargo-anneal replayed the proof, so none of them skips the replay.
- `test/guide.test.ts` reads `README.md`.
- `test/time-limit.test.ts` gets the whole numbers that would be cut, `test/moved-clock.test.ts` the two scenarios of the largest time, which let 4,194,305 steps pass, and `test/ended-limits.test.ts` the changed bounds of the limit of the real clock, the two limits of one step and the function that throws on a moved clock.
- The scenario of the check of a pull request and the one of a build on the other system are shown by the check of the pull request of this unit, and by no test.

The other tests and the model stay as they are, and pass over the module that calls the functions.

Not shown by a test and not tried: a product that a bundler built, with this form of the export; Windows; a place that refuses to make WebAssembly from bytes.

## Scenario review

A run searched 11 requirements and 27 scenarios, and returned 44 clauses, 18 of them not shown, 16 of those in part, and 5 behaviors.

Ended: 2027-01-01T06:47:31Z

Cut:

- Split: the requirement "The crates hold no unsafe code and take no outside package" into "The crates hold no unsafe code" and "The crates take no package from outside the repository", because it stated two behaviors. Each kept its scenario.
- Written: the scenario "Whole numbers that a function over 64 bits would cut to a length" under the modified requirement "A length is a whole number of milliseconds that a timer can wait", for the alternative of a whole number that JavaScript does not keep exact, which had none.
- Nothing else was split, taken out or reworded. The three modified requirements keep each scenario of the main spec under its name.

Added:

| The clause that no scenario showed, or the behavior that every scenario passed | The sentence that forbids the behavior | What shows or rejects it now |
| --- | --- | --- |
| "`rust/time-limit/proof/` SHALL hold the specification of each": no scenario named the place | | "The functions as the crate holds them" names the files of `rust/time-limit/proof/`, and the sentence names `Spec.lean` |
| "`pnpm run proof:check` SHALL end with the status 0 only when cargo-anneal proves": the second scenario ran cargo-anneal, and not the command | | "A function that breaks its specification" runs the program by which the command proves the crate |
| For each of the six functions, a specification that leaves a part of the inputs open | | The requirement "The specification leaves one answer to each input", with "The specification as the repository holds it" and "A specification that leaves an answer open", which names one such part for each function |
| `README.md` does not say what is proven | "`README.md` says what is proven and what the proof leaves out", of the proposal | The requirement "The guide of the repository says what is proven", with "The guide as the repository holds it" |
| "The same crates SHALL give the same bytes on each build": a build on another machine, or with another release of the compiler | | The sentence names the release of `rust/rust-toolchain.toml` and the two systems, and "A build on the other system" shows the second |
| "`pnpm run check` SHALL fail while the file holds other bytes": that the command runs the check of the bytes, and a crate that was changed while the file stayed | | "The checks of the repository" and "A crate that was changed after the bytes were written" |
| The bytes hold code that cargo-anneal did not prove, such as a function of another crate or a body that `cfg` chooses | "That the bytes in the repository are the build of the proven source is checked by building them again", of the proposal | The requirement "The bytes hold no function that is not proven", with "The source of the two crates" |
| The module waits for its calculation at its load, so that `require()` fails | "It changes nothing of what a product or a test calls", of the proposal | The sentence "Loading the module SHALL wait for nothing", with "A program that loads the module with require" |
| "The crates of `rust/` SHALL hold no `unsafe` code": no scenario read the crates as they stand | | "The crates as they stand" |
| "the lint of Rust SHALL fail where one does": `unsafe` code, such as a block, was not named | | "Unsafe code in a copy of the crates" names the attribute and a block |
| "A step that is refused SHALL change neither the time of the clock nor one of its limits": a refused step that starts below the largest time | | "A step beyond the largest time" starts one millisecond below it, with a limit that ends at it |
| "the function that is kept then SHALL be called once": two limits of one step, of which the first alone is told | | "Two limits that end in one step" |
| "An error that the function throws SHALL not be caught by the module": a limit of a moved clock | | "A function that throws at the end of a limit of a moved clock" |

Asked:

- none

Dropped:

- "the module SHALL make its calculation when it is loaded": the sentence no longer says when. What a product meets is that loading waits for nothing, which "A program that loads the module with require" shows.
- "each cut to the whole microsecond below it": the sentence now states the distance from the time between the two readings, which "A limit of the real clock" shows. The way of the cut is in the design.
- A pull request whose check failed can still be merged on GitHub: the rule of the team that a pull request is merged after its checks passed. The unit changes no setting of GitHub, and the proposal now says so.
- 9,007,199,254,740,992 reaches `is_a_length`, which refuses it, and not a check of the module: a caller sees no difference, and the sentence of the proposal that named a check of the module now says what is refused.

Not searched: the requirements "The specification leaves one answer to each input", "The bytes hold no function that is not proven" and "The guide of the repository says what is proven", and each scenario that the table names.

## The questions of the levels

| Question | Answer |
| --- | --- |
| Code: is the responsibility of a module clear? | The table of the parts |
| Code: are responsibilities with different reasons to change mixed? | A rule of the numbers changes the crate and its proof. How the numbers reach JavaScript changes `calculation.ts` and the library of the table. What a clock does with them changes the three modules |
| Code: are external values kept apart? | A value from outside is checked in TypeScript before it becomes a big integer, by `milliseconds()`. The functions take whole numbers alone |
| Code: does each function's success hold on the combined path? | The scenarios of the module run each function through the bytes of the repository, from `milliseconds()` to the reason of a limit |
| Architecture: who owns each piece of data? | The crate owns the rules of the numbers. The file of the bytes is owned by the build, and the check refuses a hand that changed it |
| Architecture: do dependencies point in the intended direction? | From the modules to `calculation`, and from it to the bytes. The crates know nothing of TypeScript |
| Architecture: what is compatible? | What a product calls is unchanged. Two copies of `time-limit` in one process each make their own calculation, and share the clock in place as before |
| Architecture: how far does a partial failure reach? | Bytes that are no WebAssembly, or a table without the six functions, fail the load of the module with an error, before a clock answers |
| Architecture: does a later step put right what the product sent unfinished? | None does |
