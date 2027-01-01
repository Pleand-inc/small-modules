# time-limit

## Purpose

Ends a call after a time limit, on a clock that a test can put in the place of the real one, so that no test of a product waits for a limit.

## Requirements

### Requirement: The real clock ends a limit after its length

While no clock was put in its place, the clock of the process SHALL be the real one. A limit that it is asked for SHALL be a signal that is aborted when the length of the limit has passed, and not before, with a `DOMException` of the name `TimeoutError` as its reason.

#### Scenario: A limit of 50 milliseconds on the real clock

- **WHEN** a timer of 49 milliseconds is started, after it a limit of 50 milliseconds is asked for, and after that a timer of 51 milliseconds is started
- **THEN** the signal is not aborted when the first timer ends, and is aborted when the second one ends, with that reason

### Requirement: An open limit of the real clock does not keep a process running

A limit of the real clock SHALL not keep a process running whose program has nothing else left to do.

#### Scenario: A program that asks for a limit and ends

- **WHEN** a program asks for a limit of 2,147,483,647 milliseconds on the real clock and does nothing else
- **THEN** the process ends with the status 0

### Requirement: The real clock tells the time of a clock that does not go back

While no clock was put in its place, `now()` of the clock of the process SHALL give the milliseconds that `performance.now()` gives.

#### Scenario: A reading between two readings

- **WHEN** `performance.now()`, `now()` of the clock of the process and `performance.now()` are read one after the other
- **THEN** the second reading is not less than the first and not more than the third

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

### Requirement: A clock is put in the place of the clock of the process

From `putInPlace(clock)` to `takeOut()`, each copy of the module `time-limit` that the thread loaded which put the clock in place SHALL answer `now()` and SHALL make each limit with that clock, also for code that imported the module before and for a copy that is loaded in between. After `takeOut()` each copy SHALL use the real clock again. `takeOut()` SHALL change nothing when no clock was put in place. A clock in place SHALL move no other timer and no other clock of the process.

#### Scenario: Code that imported the module before

- **WHEN** code keeps the clock of the process that it imported, and after that a moved clock on which 7 milliseconds passed is put in place
- **THEN** `now()` of what the code kept gives 7, and a limit of 5 milliseconds that it asks for ends when 5 more were let pass on the moved clock

#### Scenario: Two copies of the module in one process

- **WHEN** a process loads `time-limit` from a first file, a moved clock on which 7 milliseconds passed is put in place, and the process then loads `time-limit` from a second file
- **THEN** `now()` of both copies gives 7, and a limit of 5 milliseconds that is asked for through the second copy ends when 5 more were let pass on the moved clock

#### Scenario: The clock is taken out

- **WHEN** a moved clock is put in place while two copies of `time-limit` are loaded, and is taken out again
- **THEN** `now()` of each copy gives a reading that is not less than one of `performance.now()` before it and not more than one after it, and a limit of 10,000 milliseconds that is asked for then is not aborted when 10,000 are let pass on the moved clock

#### Scenario: Nothing to take out

- **WHEN** `takeOut()` is called while no clock was put in place and a function is kept for the ends of the limits
- **THEN** it returns, `now()` of the clock of the process gives a reading that is not less than one of `performance.now()` before it and not more than one after it, the function is the one that is told the next limit that ends, and a moved clock can be put in place after it

#### Scenario: The other timers of the process

- **WHEN** a signal of `AbortSignal.timeout` of 10,000 milliseconds and a timer of `setTimeout` of 10,000 milliseconds are started, `Date.now()` is read, a moved clock is put in place, and 10,000 milliseconds are let pass on it
- **THEN** the signal is not aborted, the timer did not end, and `Date.now()` gives less than 10,000 more than it gave before

### Requirement: One clock is in place at a time

`putInPlace` SHALL refuse a clock with an error while another one is in place, and SHALL leave that one where it is.

#### Scenario: A second clock

- **WHEN** a second moved clock is put in place while a first one, on which 7 milliseconds passed, is there
- **THEN** the call ends with an error that says that a clock is in place, and `now()` of the clock of the process gives 7

### Requirement: A moved clock passes only the time that it is told

A moved clock SHALL start at 0 milliseconds, and each `pass(length)` that it does not refuse SHALL move it on by that length. Real time SHALL move neither its `now()` nor one of its limits.

#### Scenario: Time is let pass in two steps

- **WHEN** a moved clock is made, 3,000 milliseconds are let pass on it, and then 7,000 more
- **THEN** its `now()` gives 0, then 3,000, then 10,000

#### Scenario: Real time passes

- **WHEN** a limit of 50 milliseconds is asked for on a moved clock, and after it one of 50 milliseconds on the real clock has ended
- **THEN** the limit of the moved clock is not aborted, and its `now()` gives 0

### Requirement: A limit of a moved clock ends when its length was let pass

A limit of a moved clock SHALL be aborted as soon as the time that was let pass since it was asked for reaches its length, before `pass` returns, and not before that. Its reason SHALL have the class, the name, the message and the code of the reason of the real clock. Limits that end in one step SHALL be aborted in the order in which they end, whatever their lengths and the order in which they were asked for. A limit that is asked for while the limits of a step are aborted SHALL count from the end of that step, and SHALL be aborted after each limit that the step reached, also when its length is 0.

#### Scenario: The last millisecond of a limit

- **WHEN** a limit of 10,000 milliseconds is asked for on a moved clock, 9,999 are let pass, and then 1 more
- **THEN** the signal is not aborted when the first `pass` has returned, and is aborted when the second one has returned, before any other code of the test ran

#### Scenario: A limit that is asked for later

- **WHEN** 4,000 milliseconds are let pass on a moved clock, a limit of 10,000 is asked for, 9,999 are let pass, and then 1 more
- **THEN** the signal is not aborted after 9,999, and is aborted after the last one

#### Scenario: A limit without a length

- **WHEN** a limit of 0 milliseconds is asked for on a moved clock
- **THEN** the signal is aborted when it is given

#### Scenario: The reason of a limit

- **WHEN** a limit of a moved clock has ended
- **THEN** its reason is a `DOMException` with the name `TimeoutError`, the message `The operation was aborted due to timeout` and the code 23

#### Scenario: Two limits end in one step

- **WHEN** a limit of 5,000 milliseconds is asked for on a moved clock, 4,000 are let pass, a limit of 3,000 is asked for, and 10,000 are let pass in one step
- **THEN** the limit of 5,000 is aborted first, and the one of 3,000 after it

#### Scenario: The limit that was asked for last ends first in one step

- **WHEN** a limit of 5,000 milliseconds is asked for on a moved clock, a limit of 3,000 is asked for after it, and 10,000 are let pass in one step
- **THEN** the limit of 3,000 is aborted first, and the one of 5,000 after it

#### Scenario: A limit that is asked for while a step ends limits

- **WHEN** code asks for a limit of 3,000 milliseconds when a limit of 10,000 of a moved clock ends, and 15,000 are let pass in one step, and then 3,000 more
- **THEN** the limit of 3,000 is not aborted after the first step, and is aborted after the second

#### Scenario: A limit without a length that is asked for while a step ends limits

- **WHEN** code asks for a limit of 0 milliseconds when a limit of 10,000 of a moved clock ends, a limit of 12,000 is open on that clock, and 15,000 are let pass in one step
- **THEN** the limit of 12,000 is aborted before the limit of 0, and the limit of 0 is aborted when it is given

### Requirement: A limit stays with the clock that it was asked for on

Putting a clock in place and taking it out SHALL change no limit that was asked for before.

#### Scenario: A limit that is open when its clock is taken out

- **WHEN** a limit of 10,000 milliseconds is asked for while a moved clock is in place, the clock is taken out, and then 10,000 milliseconds are let pass on it
- **THEN** the signal is not aborted when the clock is taken out, and is aborted when the time was let pass

#### Scenario: A limit from before a clock was put in place

- **WHEN** a limit of 50 milliseconds is asked for on the real clock, a timer of 51 milliseconds is started, a moved clock is put in place, and 50 milliseconds are let pass on it
- **THEN** the signal is not aborted when the time was let pass, and is aborted when the timer ends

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

### Requirement: A file moves the clock of another process

A process that is started with `node --import <the address of clock-that-a-file-moves>` SHALL have a moved clock in place before the first line of its program runs. The time that passed on it SHALL be the whole number of milliseconds that the file holds whose path is in the environment variable `FILE_THAT_MOVES_THE_CLOCK`, and 0 while that file is missing or empty. White space around the number SHALL count for nothing. A change of the file SHALL end the limits that it reaches without a call of the program, and the process SHALL read the file every 10 milliseconds for that.

#### Scenario: The file is written while the program waits

- **WHEN** a program is started so with the path of a file that is missing, tells the time of its clock, asks for a limit of 10,000 milliseconds and after that only keeps itself running, and then the test writes 10000 into the file and starts a timer of 5 seconds
- **THEN** the program tells 0 at its start, and its limit is aborted with the reason of the real clock before the timer ends

#### Scenario: The file changes twice

- **WHEN** a program is started so with a file that holds 5000, asks for a limit of 10,000 milliseconds and after that only keeps itself running and tells, each time the time of its clock changed, that time and whether the limit has ended, and then 14999 is written into the file, and after the program told that time, 15000
- **THEN** the program tells that the limit has not ended at 14999, and that it has ended at 15000

#### Scenario: The file holds a time at the start

- **WHEN** a program that tells the time of its clock in its first line is started so with a file that holds a space, 5000 and the end of a line
- **THEN** it tells 5000

#### Scenario: The file is empty

- **WHEN** a program that tells the time of its clock in its first line is started so with an empty file
- **THEN** it tells 0

### Requirement: The clock has the time of its file at each call

A clock that a file moves SHALL read the file before it answers `now()` and before it makes a limit, so that a limit counts from the time that the file held when it was asked for.

#### Scenario: The file changes right before a limit is asked for

- **WHEN** a program writes 5000 into the file of its clock, asks for a limit of 5,000 milliseconds in the next line, writes 9999 and calls `now()`, and then writes 10000 and calls `now()`
- **THEN** the signal is not aborted after the first call of `now()`, which gives 9999, and is aborted after the second, which gives 10000

### Requirement: A file does not turn the clock back

A clock that a file moves SHALL stay where it is while the file holds a smaller number than the time that passed, holds nothing or is missing.

#### Scenario: A smaller number, no number and no file

- **WHEN** the file of a clock held 5000 and the clock told it, and then the file holds 10, then nothing, and then is taken away
- **THEN** `now()` gives 5000 after each of the three

### Requirement: A process that cannot follow its file ends with an error

A process that is started with `clock-that-a-file-moves` SHALL end with an error and a status other than 0 when `FILE_THAT_MOVES_THE_CLOCK` is missing or empty, and when the file cannot be read or holds something else than a whole number of milliseconds that is a length. The error SHALL name the variable in the first case, and the path of the file in the second. When that is so at the start, no line of the program SHALL run. When it comes to be so later, the process SHALL end also where the program catches the errors of its calls.

#### Scenario: No file is named

- **WHEN** a program is started so without the variable, and with an empty one
- **THEN** each time the process ends with a status other than 0 and an error that names the variable, and no line of the program ran

#### Scenario: The file holds no length at the start

- **WHEN** a program is started so with a file that holds `ten`, with one that holds `-1`, and with one that holds `2147483648`
- **THEN** each time the process ends with a status other than 0 and an error that names the path and what the file holds, and no line of the program ran

#### Scenario: The file holds a fraction later

- **WHEN** a program that waits is started so with an empty file, and then `1.5` is written into it
- **THEN** the process ends with a status other than 0 and an error that names the path and `1.5`

#### Scenario: The path is that of a folder

- **WHEN** a program is started so with the path of a folder in the variable
- **THEN** the process ends with a status other than 0 and an error that names the path, and no line of the program ran

#### Scenario: A folder takes the place of the file later

- **WHEN** a program that waits is started so with an empty file, and then the file is taken away and a folder is made at its path
- **THEN** the process ends with a status other than 0 and an error that names the path

#### Scenario: A program that catches the errors of its calls

- **WHEN** a program that is started so with an empty file calls `now()` each 10 milliseconds and catches each error of that call, and then `ten` is written into the file
- **THEN** the process ends with a status other than 0 and an error that names the path and `ten`

#### Scenario: A program that catches the error of its last call and has nothing left to do

- **WHEN** a program that is started so with an empty file writes `ten` into the file, calls `now()` once, catches the error of that call and does nothing else
- **THEN** the process ends with a status other than 0 and an error that names the path and `ten`

### Requirement: Following a file does not keep a process running

A process whose clock a file moves SHALL end when its program has nothing left to do, also while a limit of that clock is open.

#### Scenario: A program with one line

- **WHEN** a program that tells the time of its clock and does nothing else is started so
- **THEN** the process ends with the status 0

#### Scenario: A program that leaves a limit open

- **WHEN** a program that asks for a limit of 10,000 milliseconds and does nothing else is started so with an empty file
- **THEN** the process ends with the status 0

### Requirement: The module needs no other package

The files of `src/` SHALL import, as a value or as a type, only modules of Node.js and files of this package, so that a repository can take the module without the checks of this one.

#### Scenario: The imports of the source files

- **WHEN** the imports of each file of `src/` are read
- **THEN** each names a module that starts with `node:` or with `small-modules/`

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
