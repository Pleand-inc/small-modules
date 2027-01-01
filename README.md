# small-modules

Small TypeScript modules that several repositories share. A module does one thing, and its tests stand beside it in this repository.

The repository holds no module yet.

The specs are in `specs/`, one folder a module, and a change to them is a unit in `units/`, kept with `spec-units`.

## Check it

It needs Node 26 and pnpm.

```sh
git submodule update --init
pnpm install
pnpm run check
```

## License

Licensed under either of the [Apache License, Version 2.0](LICENSE-APACHE) or the [MIT license](LICENSE-MIT), at your option.
