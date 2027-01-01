# Proposal

## Why

A product gives up a call after a time limit, such as 10 seconds without an answer of another server. A test that shows what the product does then makes a stand-in server silent and waits those 10 real seconds.

In one private repository 358 tests wait so. 58 of 515 runs of its check failed once and passed when they were run again, most of them on a time that was measured.

The repository of small modules holds no module yet. This is its first one: it takes the wait out of the tests of a product.

## What Changes

- A product asks the module for the end of a time limit and for the time that passed, and no longer calls `AbortSignal.timeout` or reads `performance.now()` for it. Without a test that says otherwise it gets the real clock.
- A test puts a clock that it moves in the place of the real one, and says how much time passed. A limit ends when the time that the test let pass reaches its length, and real time ends none.
- A test that starts the product as another process, such as a built web app started with its own command, hands that process a clock that follows a file. The test writes into the file how much time passed.
- The length of a limit is a kind of number of its own, which refuses what the timers of Node.js cannot wait, on the real clock and on a moved one alike.
- A product gives the module one function, and the module calls it at the end of each limit with the length of the limit and the time that really passed, so that a running product can record a limit that ended later than its length. The module writes no line and sends nothing itself.
- The tests of this repository show that the real clock ends a limit after its length and not before.
- `README.md` names the module and shows how a product and a test use it.

What this does not do:

- It moves no other timer: `setTimeout`, `setInterval`, the pauses of `node:timers/promises` and `Date` stay on the real clock.
- It moves no clock of a database, of a browser or of another program that the product talks to.
- The file moves the clock of a process that was started with the module and the variable. A process that the product starts itself follows the file only where the product hands both on, as Node.js does for a process that it forks and for one that takes over `NODE_OPTIONS`.
- It does not show that a product asks the module. A call that still uses `AbortSignal.timeout` stays on the real clock.
- It does not tell whether the call that a limit was asked for went on after the limit ended. A product sees that in the time that its own request took.
- It is published to no package registry, and `package.json` keeps `"private": true`.

## Who it is for

A person who writes a product for Node.js in TypeScript and tests what it does when another server does not answer.
