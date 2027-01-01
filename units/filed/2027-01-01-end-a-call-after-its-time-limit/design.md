# Design

## Context

The repository holds its checks and no module. Its code is TypeScript that Node.js runs without a build, and a file imports another through the `exports` of `package.json`. What was read before this design: the team's notes on TypeScript and on the kinds of numbers, its records on the timers of Node.js, and its notes on software design, of which the levels code and architecture apply. The unit brings in Quint, a language for models, which comes with `code-checks`, and with it Java 21. The section The model says what for.

Seen on 2027-01-01 with Node.js 26.15.1 on macOS, with scripts and with a trial of the three modules that was thrown away:

- `AbortSignal.timeout` refused a fraction, a number below 0 and one above 4,294,967,295 with a `RangeError`. It took 2,147,483,648, warned that the number does not fit, and ended after a millisecond.
- The signal of `AbortSignal.timeout(0)` was not aborted when it was given, and was 30 milliseconds later.
- The reason was a `DOMException` with the name `TimeoutError`, the message `The operation was aborted due to timeout` and the code 23.
- A timer of 25 milliseconds and after it a limit of 50 were started, and the process was kept busy for 120. The timer still ended first, and the limit was not aborted then.
- `fetch` to a server that gave no answer was rejected with the reason of a moved clock as soon as the time was let pass.
- A program started with `--import` and the address of the file saw a change of the file, read every 10 milliseconds, after 17.
- A thread of `node:worker_threads` in such a program had the time of the file too. A process that the program started did not, and neither did a context of `node:vm`, whose `globalThis` is another one.
- Node.js refused to run a `.ts` file that was copied into `node_modules`, with `ERR_UNSUPPORTED_NODE_MODULES_TYPE_STRIPPING`. It ran one that was linked from there.
- The type check and the lint of this repository passed over the three files of `src/` of the trial.

From the team's records: of 4,000 timers of 1,000 milliseconds a part ended early, by less than 1 millisecond, and tests that compared a measured time with the exact length of a limit failed in CI now and then.

## Goals / Non-Goals

Goals:

- No test of a product waits for a limit, in the process of the test and in another one.
- A product runs the same code under a test and without one.
- What a moved clock takes, refuses and gives is what the real one does, so that a test does not pass with a length that fails in the running product.

Non-goals:

- Each thing that the proposal names under what this does not do.
- To show that a running service keeps its limits. The tests here show the limit on the real clock once, and no test shows that of a service. What a service records of each limit that ended shows it there.

## The parts

| Module | Who imports it | What it gives |
| --- | --- | --- |
| `small-modules/time-limit` | A product | `clock`, the clock of the process, with `now()` and `endAfter(length)`; `milliseconds()`, which makes a length; `whenALimitEnds(tell)`, which keeps the function that is told each limit that ended; the types `Clock` and `Milliseconds` |
| `small-modules/moved-clock` | A test | `movedClock()`, a clock with `pass(length)` beside the two; `putInPlace(clock)` and `takeOut()` |
| `small-modules/clock-that-a-file-moves` | Nobody by name: a test hands its address to `node --import` | Nothing. When it is loaded it puts a moved clock in place and follows the file |

`clock-that-a-file-moves` imports the other two, `moved-clock` imports `time-limit`, and `time-limit` imports nothing. A product so loads nothing that is made for tests.

A product:

```ts
import { clock, milliseconds } from "small-modules/time-limit";

await fetch(address, { signal: clock.endAfter(milliseconds(10_000)) });
```

A test that starts a product as another process:

```ts
spawn(
  process.execPath,
  ["--import", import.meta.resolve("small-modules/clock-that-a-file-moves"), program],
  { env: { ...process.env, FILE_THAT_MOVES_THE_CLOCK: file } },
);
```

The test gives the address that `import.meta.resolve` gives, and not the name of the module, because Node.js looks a name up from the folder in which the process starts, which may be that of a build without this package.

## Decisions

### The clock of the process is looked up at each call

- `clock` of `time-limit` holds no clock. Its two functions ask at each call which clock is in place, and use the real one when none is.
- Reason: a product imports the module once and may keep `clock` in a constant, and a test puts its clock in place after that.
- Rejected: a clock that the product hands through its functions. Each function between the start of a request and its call would take an argument for the sake of the tests, and a test of another process could not hand one in.

### The clock that was put in place is kept on `globalThis`

- It is kept under the key `Symbol.for("small-modules/time-limit")`. `time-limit` holds the key and the one function that reads and writes it, `clockInPlace`, and exports that function for `moved-clock`. It also exports `tellTheEndOf` for it, which listens for the end of a limit, so that both clocks tell a product the same.
- Reason: a bundler can give a product a copy of `time-limit` of its own, beside the one that `--import` loaded. A variable of the module would be there twice, and the product would stay on the real clock. `Symbol.for` gives both copies one key, which no other code meets by chance.
- Rejected: a variable of the module, for that reason.
- Cost: code in a context with a `globalThis` of its own, such as one of `node:vm`, stays on the real clock.

### The real clock is that of Node.js, and the module adds no timer

- Without a clock in place, `now()` is `performance.now()`, and the signal that `endAfter` gives is the one that `AbortSignal.timeout` made.
- Reason: what ends a call of the product is then the code of Node.js, and the module adds no timer that could be wrong.
- Around it stands one thing: `endAfter` reads `now()` and listens once for the end of the signal, for the decision below.

### An open limit keeps no process running

- A program that has nothing left to do ends, also while a limit is open, on the real clock and on a clock that a file moves. The listening for the end of a signal and the reading of the file hold no process.
- Reason: `AbortSignal.timeout`, in whose place a product asks the module, keeps no process running, and a program that ended its work is not to stay for a limit.
- Cost: a program of a test that waits for a limit keeps itself running by something else, such as a server that listens.

### A product is told each limit that ended, and decides itself what is late

- `whenALimitEnds(tell)` of `time-limit` keeps one function on `globalThis`, under a key of `Symbol.for` of its own, for the reason of the clock that is put in place. When a clock ends a limit, the function that is kept then is called with `{ length, passed }`: the length of the limit, and the milliseconds that passed on that clock between the asking and the end. A moved clock and the real one do the same.
- Reason: a limit of the real clock can end later than its length, when the process is busy, and a test of this repository cannot show that a running product keeps its limits. With the two numbers a product records a limit that was not kept where it records everything else, and a tool that reads those records finds it.
- Reason for telling each end and not the late ones alone: how late is too late is for the product to say, and the module holds no number for it.
- Reason for the moved clock: a test of a product shows what the product records for a late limit by letting more time pass in one step than the length, and waits for nothing.
- A second call puts its function in the place of the first. Reason: a product that loads its start again, as a web app under development does, gives the function again.
- What the function throws is not caught by the module: it goes where an error of a listener of the signal goes.
- Rejected: to write a line or to count in the module. A product has its own record, and the module imports no package.
- Rejected: to take the call itself and to tell whether it went on after the limit ended. The product knows when its request ended, and sees it in the time that the request took.
- Cost: every limit has one listener more, also in a product that gives no function. A limit whose call ended long before is still told at its end, so the function is called once for each limit that the product asked for.

### A length has a kind of its own, made in `time-limit`

- `no-bare-number` of the lint reports the word `number` where a file writes it as a type, and sends the writer to the kinds of `code-checks/values`. `no-schema-of-a-bare-number` reports a schema of zod for a number. The module imports neither `code-checks` nor zod, so it declares one kind itself: the interface `Milliseconds` with a property under a `unique symbol` that no code can write, and `milliseconds(value: unknown)`, which checks the value with a type predicate and gives it back as that type. At run time a length is the number itself. Where a clock hands it to Node.js or computes with it, `Number(length)` gives the number.
- So both rules hold in `src/` without an entry in `.oxlintrc.json`, and no type stands there that comes to `number` in a roundabout way: a parameter that takes a length takes the kind.
- Reason for a check at run time: `AbortSignal.timeout` refuses some numbers and ends a limit of more than 2,147,483,647 milliseconds after one. With one check for both clocks, a length that the running product could not use fails in the test too.
- Rejected: to import the kind of `code-checks`, also as a type alone. The files of `src/` are what a repository takes, and its type check would look for `code-checks`.
- Rejected: to turn `no-bare-number` off for a file of `src/`. A number that is no length, such as what `now()` gave, could then be handed to `endAfter`.
- Cost: the type check does not refuse `milliseconds("10")`, which fails when it runs. A repository with the kinds of `code-checks` hands its own length through `milliseconds()`, because the two kinds are two types.

### `now()` gives a plain number

- The type is the one that TypeScript infers from `performance.now()`, and no file writes it down.
- Reason: a product subtracts two readings and rounds the difference, which a kind would not let it do. A reading cannot be taken for a length, because a length has its kind.

### A moved clock goes to the end of a step and then ends the limits

- `pass(length)` first moves `now()` by the whole length, and then aborts the limits whose end was reached, in the order of their ends. A limit that code asks for while they are aborted counts from the end of the step.
- When that limit has a length of 0, `endAfter` first aborts the other limits that the step reached, and then the one it gives. So the order of the ends holds for it too.
- Reason: one sentence says what a test sees, and the order of the ends is the one of the real clock.
- Cost: listeners of other limits run inside that call of `endAfter`, and before the listeners of the first limit that did not run yet. A limit with a length above 0 runs none.
- Rejected: to stop at the end of each limit and let the code that waits for it run there. That code mostly waits for a promise, which goes on only after `pass` returned.
- Cost: a test of two calls one after the other, each with a limit of its own, lets the time of the first pass, waits for the second call to arrive, and lets that of the second pass.

### A limit of 0 milliseconds has ended when a moved clock gives it

- Reason: 0 milliseconds have passed on every clock. The other choice would be to end it at the next `pass`, which a test has no reason to call.
- Cost: on the real clock such a signal is aborted a moment after it was given. Code that only listens for the event, and does not look whether the signal is aborted, sees the end on the real clock and not on a moved one.

### A second clock is refused

- Reason: two tests that move one clock would end each other's limits. The error names the fault where it happens.
- `takeOut()` without a clock in place does nothing, so that a test can call it in the step that cleans up, whatever happened before.
- Cost: a test that does not take its clock out makes the next one that puts a clock in place fail.

### The program of another process follows a file

- The file holds the whole time that passed and not a step, so that reading it twice changes nothing and nobody has to take it away.
- The file is read every 10 milliseconds by a timer that does not keep the process running, and besides that before each `now()` and each `endAfter`.
- Reason for the reading before a call: without it a limit that is asked for right after a change would count from the time before the change, and would end too early at the next reading.
- Reason for the clock that stays at a smaller number: `now()` does not go back. A test that writes the file also empties it for a moment, and a reading in that moment finds nothing or the first digits of the number, which are never more than the number.
- Rejected: `fs.watch`. It needs a file that is there already.
- Rejected: a signal of the operating system or a message to the process. A test that starts a product with its own command may not be the parent of the process that serves, and would need a way to it.
- Cost: a test lets the time pass after the stand-in server got the call. Time that it writes before the product asked for the limit is not counted for that limit.

### A process that cannot follow its file ends

- A missing variable, a file that cannot be read for another reason than that it is missing, and a text that is no whole number of milliseconds each throw an error. At the start it stops Node.js before the program, and later it ends the process as an error that nobody caught.
- An error that comes up in a call of `now()` or `endAfter` is thrown to the caller and once more outside the call. Reason: a program that catches it and has nothing left to do would end with the status 0 before the next reading of the file.
- The module writes the path into the error itself, because the error of Node.js for a folder does not hold it.
- Reason: a clock that stood still in silence would let the test wait until its own limit, with nothing that says why.
- Cost: a path with a slip in it is a file that is missing, which means 0, so the test that writes elsewhere waits until its own limit.

### The module does not stand on the mocked timers of a test runner

- `mock.timers` of `node:test` moved `AbortSignal.timeout` on Node.js 26.15.1 when it was named in `apis`, and `@types/node` 26.6.11 refuses that name: it lists `setInterval`, `setTimeout`, `setImmediate` and `Date`. The fake timers of Vitest left `AbortSignal.timeout` on the real clock.
- Reason: the lint allows no type assertion, so the name cannot be written in a test of this team. `performance.now()` is not in that list either. A mock of a test runner works in the process of the test alone, and a product that runs as another process would need a second way.

### A repository takes the modules as files outside `node_modules`

- The files are TypeScript, and Node.js runs such a file only where its real path is outside `node_modules`. A repository that links the package, as this one links `code-checks`, can run them.
- How repositories take the package is not decided by this unit. A way that copies it into `node_modules`, such as a registry, would need a build that writes JavaScript.

## The tests

Each scenario gets one test. `test/time-limit.test.ts` holds those of the real clock, of the lengths and of the imports, `test/moved-clock.test.ts` those of the moved clock and of putting one in place, `test/ended-limits.test.ts` those of what a product is told, and `test/clock-that-a-file-moves.test.ts` those of another process.

Five tests wait on the real clock, each for one limit of 50 milliseconds and for a timer of at most 51:

- `A limit of 50 milliseconds on the real clock`. It compares no measured time. A timer of 49 milliseconds is started before the limit and one of 51 after it. Node.js ends timers in the order of their ends, also when the machine is busy, so the first timer ends before the limit and the second after it, and what the test asks is whether the limit had ended at each. Each of the three counts from its own start, so the test lets through an end that is wrong by about the time between two starts: a real limit that was made 1 millisecond shorter or longer passed 20 of 20 runs, and one that was made 3 shorter or longer failed 19 and 18 of 20.
- `Real time passes`. The end of the real limit of 50 milliseconds is the proof that so much real time went by.
- `A limit from before a clock was put in place`. The timer of 51 milliseconds that is started after the limit ends after it.
- `A function that throws`, in another process, which ends when its limit of 50 milliseconds ends.
- `A limit of the real clock`, of the requirement on what a product is told. It compares the time that the function was told with no length: the time lies between two spans that the test reads itself, one that began after the asking and ended with the timer of 25 milliseconds, and one that began before the asking and ended in the function.

The other tests wait for no length:

- The tests of another process wait for a line of the program or for its end. Between the writing of the file and the line lie at most the 10 milliseconds to the next reading and the work of the machine. One test bounds it, `The file is written while the program waits`, with a timer of 5 seconds that it starts at the writing and stops when the line came: the bound is 500 times the reading, so that a busy machine does not fail it, and a reading every half minute does.
- A program that waits keeps itself running with a server that listens, because neither a limit nor the reading of the file does.
- The real clock after `takeOut()` is shown by a reading between two readings.

The scenario of two copies copies the file `time-limit.ts` into a temporary folder and imports it from there beside the one of the package. The scenario of a number in the place of a length is three lines under `@ts-expect-error`, which `pnpm run typecheck` reports when one of them is no longer refused.

Two scenarios came from the build, each for a clause that the scenarios before them let through:

- `The limit that was asked for last ends first in one step`: in `Two limits end in one step` the order of the asking is the order of the ends, so a clock that does not order its limits passes it.
- `A program that catches the error of its last call and has nothing left to do`: in `A program that catches the errors of its calls` the next reading of the file ends the process, and this program would end before it, with the status 0.

One scenario came from the model, `A limit without a length that is asked for while a step ends limits`: the clock as it was first built aborted the limit of 0 before another one that the step had reached.

`test/program-of-a-test.ts` starts a program as another process, and `test/copy-of-a-test.ts` loads the second copy of `time-limit`. A program that a test starts is stopped after 30 seconds, so that a process that never ends fails its test.

Not shown by a test and not tried: a product that a bundler built, and Linux and Windows, of which the workflow `check` runs Linux.

## The model

`models/moved-clock.qnt` is a Quint model of two moved clocks, their limits, the clock in place and the function that is told. A test of a scenario shows one order of calls. The model is searched through each order of calls that its size allows.

A `pass` is several steps of the model: the time moves, each limit that was reached ends, and `pass` returns. After the end of a limit the code that listens for it may run, and may ask for a limit, put a clock in place, take one out or give a function. A limit of 0 that is asked for there waits in the model until the other limits that the step reached have ended, and the code that asked goes on after that. The model keeps what the module holds apart from what an onlooker counts, such as the time that was let pass since a limit was asked for, and each invariant compares the two.

### What it states

| Requirement | Sentence | Invariant |
| --- | --- | --- |
| A moved clock passes only the time that it is told | "`pass(length)` SHALL move it on by that length", "Real time SHALL move neither its `now()` nor one of its limits" | `movesOnlyAsTold` |
| A limit of a moved clock ends when its length was let pass | "and not before that", "A limit that is asked for while the limits of a step are aborted SHALL count from the end of that step" | `endsNotBeforeItsLength` |
| The same | "as soon as the time that was let pass since it was asked for reaches its length, before `pass` returns" | `endsBeforePassReturns` |
| The same | "SHALL be aborted", once | `endsOnce` |
| The same | "in the order in which they end, whatever their lengths and the order in which they were asked for", "after each limit that the step reached, also when its length is 0" | `endsInTheOrderOfTheEnds` |
| A limit stays with the clock that it was asked for on | "Putting a clock in place and taking it out SHALL change no limit that was asked for before" | `endsByTheClockThatItWasAskedForOn`, and `endsBeforePassReturns` for a clock that was taken out |
| A clock is put in the place of the clock of the process | "SHALL make each limit with that clock", "After `takeOut()` each copy SHALL use the real clock again", for one copy | `isMadeByTheClockInPlace` |
| One clock is in place at a time | The whole sentence, without the error | `theFirstClockStaysInPlace` |
| A product is told each limit that ended | "the function that is kept then SHALL be called once, with the length of the limit and with the milliseconds that passed", "in the place of the one that was kept before", "While no function is kept, the end of a limit SHALL call nothing" | `isToldEachEndOnceAsItWas` |

### What it leaves out

- The real clock. A limit that is asked for on it is kept, and never ends in the model. A limit of 0 milliseconds is not asked for on it.
- The real size of a length. The model counts in ticks, from 0 to 4 in one length, and the replay takes 1,000 milliseconds for a tick.
- The reason of a limit, the refusal of a value that is no length, and the type check.
- A second copy of `time-limit`, another thread, another process and its file.
- A function or a listener that throws, and the output of the process.
- A function of `whenALimitEnds` that itself asks for a limit or moves a clock. In the model only a listener of a signal does.
- A `pass` that code calls while another `pass` ends limits, of which the requirements say nothing.
- The order of two limits with the same end, of which the requirements say nothing. The model takes the order of the asking, as the module does, so that its traces can be replayed.

### How it is checked

`pnpm run models:check` runs the type check of Quint, the runs of the model, and a search of every state by TLC:

- `asBuiltOnOneClock` has one clock, one function, 3 limits, 4 ticks and lengths from 0 to 3: 337,737 states.
- `asBuiltOnTwoClocks` has two clocks, two functions, 2 limits, 3 ticks and lengths from 0 to 2: 645,978 states.

Reason for two sizes: one search with two clocks, two functions and 3 limits had 1,300,000 states left to search after five minutes, and was stopped. What needs a third limit needs no second clock.

Each safeguard of the model has a name, and the constant `LEFT_OUT` turns one off. An invariant that holds shows little until it was seen to fail, so the check also searches 15 changed models, and passes only when each breaks the invariant that is named for it in `test/model-of-the-moved-clock.ts`:

| Changed model | Left out | Broken |
| --- | --- | --- |
| `movedByRealTime` | real time moves no moved clock | `movesOnlyAsTold` |
| `endedEarly` | a limit waits for its whole length | `endsNotBeforeItsLength` |
| `countedFromTheLastEnd` | a limit counts from the end of the step | `endsNotBeforeItsLength` |
| `leftOpenAfterPass` | a step ends each limit that it reached | `endsBeforePassReturns` |
| `lostWithItsClock` | a limit stays open when its clock is taken out | `endsBeforePassReturns` |
| `endedTwice` | a limit that ended is open no more | `endsOnce` |
| `endedInTheOrderOfTheAsking` | limits end in the order of their ends | `endsInTheOrderOfTheEnds` |
| `endedAheadOfTheStep` | a limit without a length ends after those that the step reached | `endsInTheOrderOfTheEnds` |
| `endedByAnotherClock` | a step ends the limits of its clock alone | `endsByTheClockThatItWasAskedForOn` |
| `madeByTheRealClock` | the clock is looked up at each call | `isMadeByTheClockInPlace` |
| `secondClockTaken` | a second clock is refused | `theFirstClockStaysInPlace` |
| `toldToTheFunctionOfTheAsking` | the function is looked up at the end | `isToldEachEndOnceAsItWas` |
| `toldToTheFirstFunction` | a later function takes the place of the one before | `isToldEachEndOnceAsItWas` |
| `toldTheLengthAsTheTime` | the time that passed is measured | `isToldEachEndOnceAsItWas` |
| `toldToNobody` | nothing is told while no function is kept | `isToldEachEndOnceAsItWas` |

TLC gets 2 workers and 1 GB, from `models/tlc.json`. It needs Java 21, and Quint downloads it once, 192 MB, into the home folder. The runs and the traces use the simulator of Quint that is written in TypeScript, because the other one would be a second download.

### How the replay ties it to the code

A model says nothing of the code by itself. `test/replay-of-the-model.test.ts` takes 200 traces of 60 steps of the model as built, from a fixed seed, with up to 12 limits and 40 ticks, and does each step with `small-modules/moved-clock` and `small-modules/time-limit`. What the model does at the end of a limit is done in a listener of its signal, inside of `pass`. After each step the test compares the time of both clocks, the limits that were aborted and their order, what each function was told, and which clock answers for the process. The step that starts a `pass` is compared at the first end of a limit or at the return. A limit of 0 that waits for others is compared when the call that asked for it returned. The test asserts that 12,000 steps were played, and that each action and each of ten kinds of steps occurred, such as a limit that is asked for while a step ends limits.

One thing is not done through the exports. The module has no way to forget the function that it was given, so the replay deletes it from `globalThis` between two traces.

The traces are files, so the test reads them through a schema of zod. Zod is a package for the tests alone, and `src/` imports none.

The replay can fail: it takes 100 traces of each of the 15 changed models too, and the test passes only when the module did other than each of them. Once, by hand, eleven faults were put into copies of `src/`, and the test failed for ten. The eleventh left a limit that ended among the open ones. Its second `abort()` does nothing in Node.js, so nobody can see it.

What the replay does not show: a fault in an order of calls that none of the traces holds.

### What it takes

Measured on 2027-01-01 on one Mac, which other work used too:

| What | Time at a load between 5 and 20 | Time at a load of about 65 |
| --- | --- | --- |
| `models:verify` | 109 seconds | Not measured as one run |
| The two models as built alone | 26 seconds, in a run of their own | Not measured |
| The 15 changed models alone | 83 seconds, the difference of the two above | 17 minutes, in a run of their own |
| The replay, with that of the changed models | 25 seconds | Not measured |

The workflow has not run any of it yet. Its limit is 40 minutes, because a hosted runner can be slower. It restores Apalache, in which TLC comes, from a cache that the workflow `keep-the-tools` saves. That one runs when a push to `develop` changes one of the two workflows, because only a run that a push started may save a cache here. While there is no cache, the check downloads Apalache itself. `check.yml` names the release of Apalache that Quint fetches, and `keep-the-tools` fails when Quint fetched another one.

## Scenario review

15 requirements and 36 scenarios searched: 42 clauses, 17 not shown (1 by no scenario, 16 in part), 8 behaviors.

Ended: 2027-01-01T03:08:47Z

Three scenarios were added after that search without a search of their own, two for what the build found and one for what the model found: the table names them.

Ended: 2027-01-01T04:51:23Z

Cut:

- Written: the requirement "A product is told each limit that ended" with its six scenarios, for the request of a team member that a limit that was not kept can be known, which came after the delta was written.
- Nothing else was cut. Each of the other 14 requirements of the delta states one behavior, and each of its scenarios shows one alternative of it.

Added:

| The clause that no scenario showed, or the behavior that every scenario passed | The sentence that forbids the behavior | What shows or rejects it now |
| --- | --- | --- |
| "aborted when the length of the limit has passed" and "and not before", of the real clock: an end at 30 milliseconds, and one after seconds | | "A limit of 50 milliseconds on the real clock" starts a timer of 49 milliseconds before the limit and one of 51 after it |
| An open limit of the real clock keeps a process running | The decision "An open limit keeps no process running" | The requirement "An open limit of the real clock does not keep a process running" with its scenario |
| "each whole number from 0 to 2,147,483,647": a number between the ends | | "The shortest length, one between and the longest" |
| "refuse every other value": minus infinity, a big integer, an object, the value that is not defined, the empty value | | "Values that are no length" names them |
| "refuse a number that was not made a length where a clock takes one": `pass` | | "A number in the place of a length" names it |
| "each copy" of the module: a limit through the second copy, and a copy that is loaded while the clock is in place | | "Two copies of the module in one process" loads the second copy after the clock was put in place and asks for a limit through it |
| "each copy that the process loaded": a copy in a thread of its own | The sentence now says the thread that put the clock in place, because a thread has a `globalThis` of its own | The sentence of the requirement |
| "After `takeOut()` it SHALL use the real clock again": a limit, and the second copy | | "The clock is taken out" reads `now()` of two copies and asks for a limit |
| "`takeOut()` SHALL change nothing": `now()` and the function that is told the limits | | "Nothing to take out" names both |
| A clock in place also moves `Date`, `setTimeout` and `AbortSignal.timeout` | "It moves no other timer" and "A call that still uses `AbortSignal.timeout` stays on the real clock" of the proposal | The sentence "A clock in place SHALL move no other timer and no other clock of the process" and the scenario "The other timers of the process" |
| "before `pass` returns" | | "The last millisecond of a limit" reads the signal when `pass` has returned, before other code ran |
| "in the order in which their lengths end": limits that were asked for at different times | | "Two limits end in one step" asks for the shorter limit later, so that it ends later |
| A limit that is asked for while a step ends limits counts from the end of the limit before it | The decision "A moved clock goes to the end of a step and then ends the limits" | The sentence "A limit that is asked for while the limits of a step are aborted SHALL count from the end of that step" and the scenario "A limit that is asked for while a step ends limits" |
| "SHALL change no limit that was asked for before": an open limit of the real clock still ends | | "A limit from before a clock was put in place" waits for the end of the real limit |
| "in the place of the one that was kept before": a second function through another copy | | "Functions given through two copies of the module" |
| "SHALL be called once": a limit of 0, and a limit of a clock that a file moves | | "A limit without a length" and "A limit of a clock that a file moves", of that requirement |
| "the milliseconds that passed on that clock from the asking": a clock on which time had passed before | | "A limit that ended later than its length" lets 4,000 milliseconds pass before the asking |
| The module writes a line itself when a limit ended late | "The module writes no line and sends nothing itself" of the proposal | The sentence "The module SHALL write nothing to the output of the process itself" and the scenario "A limit of a clock that a file moves", which reads the output of the process |
| An error that the function of a product throws ends the product, or is dropped | The decision "A product is told each limit that ended, and decides itself what is late", which says that the module does not catch it | The sentence "An error that the function throws SHALL not be caught by the module" and the scenario "A function that throws" |
| "White space around the number": before it | | "The file holds a time at the start" holds a space before the number |
| "A change of the file SHALL end the limits": a second change, and a file that was there at the start | | "The file changes twice" |
| A change of the file ends a limit half a minute later | "it takes the wait out of the tests of a product" of the proposal | The sentence "the process SHALL read the file every 10 milliseconds for that" and the timer of 5 seconds of "The file is written while the program waits" |
| "holds something else than a whole number of milliseconds that is a length": -1 and 2,147,483,648; a file that cannot be read later; a program that catches the error | | "The file holds no length at the start", "A folder takes the place of the file later" and "A program that catches the errors of its calls", with the sentence "the process SHALL end also where the program catches the errors of its calls" |
| A process with nothing left but an open limit of a clock that a file moves never ends | The decision "An open limit keeps no process running" | The words "also while a limit of that clock is open" and the scenario "A program that leaves a limit open" |
| "in the order in which they end, whatever … the order in which they were asked for": the limit that was asked for last ends first. Found by the build, which broke the ordering and saw every test pass | | "The limit that was asked for last ends first in one step" |
| "the process SHALL end also where the program catches the errors of its calls": a program that has nothing left to do after the call. Found by the build | | "A program that catches the error of its last call and has nothing left to do" |
| A limit of 0 milliseconds that is asked for while a step ends limits is aborted before a limit of that step whose end is earlier. Found by the model, whose search broke the invariant of the order | "Limits that end in one step SHALL be aborted in the order in which they end" of the requirement | The words "and SHALL be aborted after each limit that the step reached, also when its length is 0" and the scenario "A limit without a length that is asked for while a step ends limits" |

Asked: none

Dropped:

- A process that the program forks follows the file too. The proposal said that such a process does not, and Node.js hands `--import` on to a process that it forks. The sentence of the proposal was wrong and now says what Node.js does, and the requirement holds for each process that is started with the module.

Not searched: each scenario and each sentence that this table names.

## The questions of the levels

| Question | Answer |
| --- | --- |
| Code: is the responsibility of a module clear? | The table of the parts |
| Code: are responsibilities with different reasons to change mixed? | What a product runs, what a test does and how another process is reached are three files |
| Code: are external values kept apart? | Three come from outside: a length, which `milliseconds()` checks; the variable and the text of the file, which `clock-that-a-file-moves` checks before the clock moves |
| Code: does each function's success hold on the combined path? | The tests of another process run the three modules together, from the file to the reason of a limit |
| Architecture: who owns each piece of data? | The test owns the time of a moved clock, through `pass` or through the file. The product only reads it |
| Architecture: do dependencies point in the intended direction? | From what a test needs to what a product needs, and never back. The requirement on the imports holds the rest |
| Architecture: what is compatible? | Two copies of `time-limit` in one process have to agree on the key and on the shape of a clock. This is the first version, so there is none to agree with |
| Architecture: how far does a partial failure reach? | A file that cannot be followed ends the process that follows it. A reading in the middle of a write changes nothing |
| Architecture: does a later step put right what the product sent unfinished? | None does |
