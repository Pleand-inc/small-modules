# Proposal

## Why

The module `time-limit` calculates with numbers in five places: whether a value is a length, when a limit ends, whether a limit has ended, which of two limits ends first, and how much time passed. Its tests and its model show those calculations for the values that they try. Nothing shows them for every value.

The repository is to hold modules whose calculation is proven. cargo-anneal proves that a function of Rust holds its specification for every input, so the calculation of the module is written as functions of Rust, and the module calls them.

## What Changes

- The five calculations, and a sixth that says whether JavaScript keeps a time exact, are functions of a crate of Rust in this repository, over whole numbers. cargo-anneal proves each of them against a specification that the repository holds, and the check of a pull request fails when one is not proven.
- The crates hold no `unsafe` code and take no package from outside the repository.
- The repository holds those functions built as WebAssembly, as bytes inside a file of `src/`. The check fails when the bytes are not what the build writes from the crate.
- The module calls the built functions. A repository that takes the module needs no Rust, no build and no file beside the TypeScript files of `src/`.
- The proofs also show that the specification of each function leaves one answer to every input, so that a specification which says too little fails the check.
- The built bytes hold the proven functions themselves, and no function beside them.
- `milliseconds()` refuses what it refused before, a whole number that 64 bits would cut to a length among them.
- The time that a product is told for a limit of the real clock is counted in whole microseconds, and is still told in milliseconds. It can differ from the difference of the two readings of `performance.now()` by less than a microsecond.
- A moved clock refuses a step that would take its time beyond 9,007,199,254,740,991 milliseconds, the largest whole number that JavaScript keeps exact.
- `README.md` says what is proven and what the proof leaves out.

What this does not do:

- It proves nothing of the TypeScript of the module: the timers, the signals, the order of the calls, the sorting of the limits with the proven comparison, and the step from a reading of the clock to a whole number stay shown by the tests and by the model.
- It does not prove the built WebAssembly. cargo-anneal proves the form of the functions that the compiler of Rust makes before it writes code for a machine. That the bytes in the repository are the build of the proven source is checked by building them again.
- It changes nothing of what a product or a test calls, nor that a program gets the module without waiting, and nothing of the model.
- It does not make GitHub refuse the merge of a pull request whose check failed. Whether the check is required there is a setting of the repository on GitHub.
- It does not say how another repository takes the module, and publishes it to no package registry.
- It does not run the module where WebAssembly cannot be made from bytes at run time.

## Who it is for

A person who takes the module into a product and wants to know what of it holds for every input, and a person who changes the calculation and needs the check to refuse a change that breaks it.
