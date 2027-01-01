## ADDED Requirements

### Requirement: Each function of the calculation is proven for every input

The crate `rust/time-limit` SHALL hold the calculation of the module as six functions over whole numbers, and `rust/time-limit/proof/Spec.lean` SHALL hold the specification of each. `pnpm run proof:check` SHALL run cargo-anneal over that crate with the files of `rust/time-limit/proof/`, and SHALL end with the status 0 only when cargo-anneal proves, for every input, that:

- `is_a_length(value)` answers yes exactly when the value is from 0 to 2,147,483,647;
- `moved_on(time, length)` gives the sum of the two, and 18,446,744,073,709,551,615 when the sum is above that number;
- `is_reached(end, time)` answers yes exactly when the end is not above the time;
- `order_of_ends(one, other)` gives -1 when the first is below the second, 1 when it is above, and 0 when the two are equal;
- `passed_between(start, now)` gives the number that brings the start to the now, and 0 when the now is below the start;
- `is_kept_exact(time)` answers yes exactly when the time is not above 9,007,199,254,740,991.

#### Scenario: The functions as the crate holds them

- **WHEN** `pnpm run proof:check` runs on x86-64 Linux over the crate and the files of `rust/time-limit/proof/` as they stand
- **THEN** cargo-anneal reports six of six required bodies as verified, none of them by an assumption in the place of a proof, and the command ends with the status 0

#### Scenario: A function that breaks its specification

- **WHEN** the program by which `pnpm run proof:check` proves the crate is run over a copy of the crate in which one function answers otherwise: `is_a_length` yes for 2,147,483,648, `moved_on` the sum less 1, `is_reached` yes only when the end is below the time, `order_of_ends` 0 where the first is above the second, `passed_between` 1 where the now is below the start, and `is_kept_exact` yes for 9,007,199,254,740,992, each in a copy of its own
- **THEN** each of the six runs ends with a status other than 0

### Requirement: The specification leaves one answer to each input

For each of the six functions, the specification of `rust/time-limit/proof/Spec.lean` SHALL allow exactly one answer to every input, and `pnpm run proof:check` SHALL end with the status 0 only when the proofs of `rust/time-limit/proof/` show that: two answers that the specification of a function allows for one input are the same answer.

#### Scenario: The specification as the repository holds it

- **WHEN** `pnpm run proof:check` runs on x86-64 Linux over the files of `rust/time-limit/proof/` as they stand
- **THEN** its run holds, for each of the six functions, a theorem that two answers which the specification allows for one input are equal, and the command ends with the status 0

#### Scenario: A specification that leaves an answer open

- **WHEN** the program by which `pnpm run proof:check` proves the crate is run with a copy of `Spec.lean` in which the specification of one function says less: of `is_a_length` nothing for a value below 0, of `moved_on` nothing for a sum above 18,446,744,073,709,551,615, of `is_reached` nothing for an end above the time, of `order_of_ends` nothing for two equal ends, of `passed_between` nothing for a start that is not above the now, and of `is_kept_exact` nothing for a time that is not above 9,007,199,254,740,991, each in a copy of its own
- **THEN** each of the six runs ends with a status other than 0

### Requirement: The check of a pull request runs the proof

The workflow that checks a pull request SHALL run `pnpm run proof:check` with cargo-anneal at the release that the workflow names, and the check SHALL fail when that command ends with another status than 0.

#### Scenario: A pull request that changes the crate

- **WHEN** the check of a pull request runs
- **THEN** its log holds the report of cargo-anneal on the six functions, from cargo-anneal at the release that the workflow names, and the check passes only when the command ended with the status 0

### Requirement: The built calculation of the repository is the build of its crates

`src/bytes-of-the-calculation.ts` SHALL hold the bytes of the WebAssembly that `pnpm run calculation:build` writes from the crates of `rust/`. With the release of Rust that `rust/rust-toolchain.toml` names, the same crates SHALL give the same bytes on each build, on macOS and on Linux. `pnpm run calculation:check` SHALL build the crates again and SHALL fail while the file holds other bytes than that build gives, and `pnpm run check` SHALL run it.

#### Scenario: The bytes as the repository holds them

- **WHEN** the crates are built twice on one machine, each time into an empty folder of its own
- **THEN** both builds give the bytes that `src/bytes-of-the-calculation.ts` holds

#### Scenario: A build on the other system

- **WHEN** the check of a pull request builds the crates on Linux, for a file of bytes that was written on macOS
- **THEN** `pnpm run calculation:check` ends with the status 0 there

#### Scenario: Bytes that are not those of the build

- **WHEN** `pnpm run calculation:check` runs over a copy of the repository in which one byte of `src/bytes-of-the-calculation.ts` was changed
- **THEN** it ends with a status other than 0 and names the file

#### Scenario: A crate that was changed after the bytes were written

- **WHEN** `pnpm run calculation:check` runs over a copy of the repository in which `is_reached` of the crate answers yes only when the end is below the time, and the file of the bytes is as it was
- **THEN** it ends with a status other than 0 and names the file

#### Scenario: The checks of the repository

- **WHEN** the script `check` of `package.json` is read
- **THEN** it runs `calculation:check`

### Requirement: The bytes hold no function that is not proven

The library of `rust/` that is built for WebAssembly SHALL define no function of its own: it SHALL hold the six functions of `rust/time-limit` themselves. `rust/time-limit` SHALL hold no code that is chosen by the target of a build.

#### Scenario: The source of the two crates

- **WHEN** the Rust files of `rust/` are read
- **THEN** the files of `rust/time-limit` define the six functions and no other, no other file defines a function, and no file holds `cfg`

### Requirement: The module answers with the built functions under their names

The calculation that the module makes from its bytes SHALL give each of the six functions under its own name, with the answers that the crate states.

#### Scenario: The edges of each function

- **WHEN** the calculation of the module is asked `is_a_length` of -1, 0, 2,147,483,647 and 2,147,483,648, `moved_on` of 3,000 and 7,000 and of 18,446,744,073,709,551,615 and 1, `is_reached` of 5 and 4, of 5 and 5 and of 5 and 6, `order_of_ends` of 1 and 2, of 2 and 1 and of 2 and 2, `passed_between` of 4,000 and 19,000 and of 5 and 4, and `is_kept_exact` of 9,007,199,254,740,991 and 9,007,199,254,740,992
- **THEN** it answers no, yes, yes and no; 10,000 and 18,446,744,073,709,551,615; no, yes and yes; -1, 1 and 0; 15,000 and 0; and yes and no

### Requirement: The module carries its calculation

`src/` SHALL hold TypeScript files alone, and the module SHALL make its calculation from bytes that one of those files holds, so that a repository that takes `src/` and `package.json` needs no Rust, no build and no other file. Loading the module SHALL wait for nothing, so that a program also gets it with `require()`.

#### Scenario: The files of the source folder

- **WHEN** the files of `src/` are listed
- **THEN** the name of each ends with `.ts`

#### Scenario: A copy of the source folder that stands alone

- **WHEN** `src/` and `package.json` are copied into an empty folder outside the repository, and a program in that folder makes a length of 10,000 milliseconds, asks a moved clock for a limit of that length and lets 10,000 milliseconds pass on it
- **THEN** the limit is aborted when `pass` has returned, and the process ends with the status 0

#### Scenario: A program that loads the module with require

- **WHEN** a program loads `small-modules/time-limit` with `require()` and makes a length of 10,000 milliseconds in its next line
- **THEN** the length comes back with its value, and the process ends with the status 0

### Requirement: The crates hold no unsafe code

The crates of `rust/` SHALL hold no `unsafe` code and no attribute that Rust calls unsafe, and the lint of Rust that `pnpm run check` runs SHALL fail where one does.

#### Scenario: The crates as they stand

- **WHEN** the lint of Rust that `pnpm run check` runs is run over the crates, and the files of `rust/` are searched for the word `unsafe`
- **THEN** the lint ends with the status 0, and no file holds the word

#### Scenario: Unsafe code in a copy of the crates

- **WHEN** the lint of Rust that `pnpm run check` runs is run over a copy of the crates in which a function carries `#[unsafe(no_mangle)]`, and over one in which a function holds an `unsafe` block
- **THEN** each of the two runs ends with a status other than 0

### Requirement: The crates take no package from outside the repository

The crates of `rust/` SHALL depend on no package outside this repository.

#### Scenario: The packages of the lock file

- **WHEN** `rust/Cargo.lock` is read
- **THEN** each package that it names is a crate of `rust/`

### Requirement: A moved clock stays within the times that JavaScript keeps exact

`pass(length)` of a moved clock SHALL refuse, with a `RangeError` that names the largest time, a step that would take its time beyond 9,007,199,254,740,991 milliseconds. A step that is refused SHALL change neither the time of the clock nor one of its limits.

#### Scenario: The last step that fits

- **WHEN** 9,007,199,254,740,990 milliseconds were let pass on a moved clock, a limit of 1 millisecond is asked for on it, and 1 more is let pass
- **THEN** `now()` gives 9,007,199,254,740,991, and the limit is aborted

#### Scenario: A step beyond the largest time

- **WHEN** 9,007,199,254,740,990 milliseconds were let pass on a moved clock, a limit of 1 millisecond is asked for on it, and 2 more are let pass in one step
- **THEN** the call ends with a `RangeError` that names 9,007,199,254,740,991, `now()` still gives 9,007,199,254,740,990, and the limit is not aborted

### Requirement: The guide of the repository says what is proven

`README.md` SHALL name cargo-anneal and the six functions that it proves, and SHALL say that no proof covers the TypeScript of the module and that none covers the built WebAssembly.

#### Scenario: The guide as the repository holds it

- **WHEN** `README.md` is read
- **THEN** it names cargo-anneal and each of the six functions, and says of the TypeScript of the module and of the built WebAssembly that no proof covers them

## MODIFIED Requirements

### Requirement: A length is a whole number of milliseconds that a timer can wait

`milliseconds()` SHALL make a length of each whole number from 0 to 2,147,483,647, and SHALL refuse every other value with a `RangeError` that names the value. The type check SHALL refuse a number that was not made a length where a clock takes one.

#### Scenario: The shortest length, one between and the longest

- **WHEN** 0, 10,000 and 2,147,483,647 are given to `milliseconds()`
- **THEN** each comes back with its value

#### Scenario: Values that are no length

- **WHEN** -1, 1.5, 2,147,483,648, infinity, minus infinity, the value that is not a number, the text `10`, a big integer of 10, an object, the value that is not defined and the empty value are given to `milliseconds()`
- **THEN** each is refused with a `RangeError` that names it

#### Scenario: Whole numbers that a function over 64 bits would cut to a length

- **WHEN** 4,294,967,296, 9,007,199,254,740,992, 18,446,744,073,709,551,616 and -18,446,744,073,709,551,616 are given to `milliseconds()`
- **THEN** each is refused with a `RangeError` that names it

#### Scenario: A number in the place of a length

- **WHEN** the type check reads a call that asks for a limit with a plain number, one that asks for it with what `now()` gave, and one that lets a plain number pass on a moved clock
- **THEN** it refuses the three

### Requirement: A moved clock passes only the time that it is told

A moved clock SHALL start at 0 milliseconds, and each `pass(length)` that it does not refuse SHALL move it on by that length. Real time SHALL move neither its `now()` nor one of its limits.

#### Scenario: Time is let pass in two steps

- **WHEN** a moved clock is made, 3,000 milliseconds are let pass on it, and then 7,000 more
- **THEN** its `now()` gives 0, then 3,000, then 10,000

#### Scenario: Real time passes

- **WHEN** a limit of 50 milliseconds is asked for on a moved clock, and after it one of 50 milliseconds on the real clock has ended
- **THEN** the limit of the moved clock is not aborted, and its `now()` gives 0

### Requirement: A product is told each limit that ended

`whenALimitEnds(tell)` SHALL keep one function for the thread, whichever copy of the module `time-limit` it was given through, in the place of the one that was kept before. When a clock ends a limit, the function that is kept then SHALL be called once, with the length of the limit and with the milliseconds that passed on that clock from the asking for the limit to its end. On the real clock those milliseconds SHALL be a whole number of microseconds that is not more than a microsecond away from the time between the reading of `performance.now()` at the asking and the one at the end. While no function is kept, the end of a limit SHALL call nothing. The module SHALL write nothing to the output of the process itself. An error that the function throws SHALL not be caught by the module.

#### Scenario: A limit that ended later than its length

- **WHEN** a function is given to `whenALimitEnds`, 4,000 milliseconds are let pass on a moved clock, a limit of 10,000 is asked for on it, and 15,000 are let pass in one step
- **THEN** the function was called once, with the length 10,000 and the time 15,000

#### Scenario: A limit of the real clock

- **WHEN** a function is given to `whenALimitEnds`, a timer of 25 milliseconds is started, and after it a limit of 50 milliseconds is asked for on the real clock
- **THEN** the function is called once, with the length 50 and with a time that is a whole number of microseconds, that is not more than a microsecond less than what `performance.now()` gave between a reading after the asking and one at the end of the timer, and not more than a microsecond more than what it gave between a reading before the asking and one in the function

#### Scenario: Two limits that end in one step

- **WHEN** a function is given to `whenALimitEnds`, a limit of 3,000 milliseconds and one of 5,000 are asked for on a moved clock, and 10,000 are let pass in one step
- **THEN** the function was called twice, first with the length 3,000 and the time 10,000, and then with the length 5,000 and the time 10,000

#### Scenario: A limit without a length

- **WHEN** a function is given to `whenALimitEnds`, and a limit of 0 milliseconds is asked for on a moved clock
- **THEN** the function was called once, with the length 0 and the time 0

#### Scenario: A second function

- **WHEN** a first function is given to `whenALimitEnds` and then a second, and a limit of a moved clock ends
- **THEN** the second was called once, and the first was not called

#### Scenario: A function that is given while a limit is open

- **WHEN** a limit of 10,000 milliseconds is asked for on a moved clock, a function is given to `whenALimitEnds` after that, and 10,000 are let pass
- **THEN** the function was called once, with the length 10,000 and the time 10,000

#### Scenario: Functions given through two copies of the module

- **WHEN** a process loads `time-limit` from two files, a first function is given to `whenALimitEnds` of one copy and then a second to that of the other, and a limit that was asked for through the first copy ends
- **THEN** the second function was called once, and the first was not called

#### Scenario: A limit of a clock that a file moves

- **WHEN** a program that is started with `clock-that-a-file-moves` gives a function to `whenALimitEnds` that tells what it is called with, asks for a limit of 10,000 milliseconds and keeps itself running, and then 15000 is written into the file
- **THEN** the program tells one call, with the length 10,000 and the time 15,000, and the process wrote nothing else to its output

#### Scenario: No function

- **WHEN** a limit of a moved clock ends in a process in which `whenALimitEnds` was not called
- **THEN** the signal is aborted with the reason of the real clock, and `pass` returns

#### Scenario: A function that throws

- **WHEN** a program gives a function to `whenALimitEnds` that throws an error, asks for a limit of 50 milliseconds on the real clock and keeps itself running
- **THEN** the process ends with a status other than 0 and with that error

#### Scenario: A function that throws at the end of a limit of a moved clock

- **WHEN** a program gives a function to `whenALimitEnds` that throws an error, asks a moved clock for a limit of 10,000 milliseconds, lets 10,000 pass on it and keeps itself running
- **THEN** the process ends with a status other than 0 and with that error
