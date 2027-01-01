import { execFileSync } from "node:child_process";
import { mkdtempDisposableSync, readFileSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";

const root = join(import.meta.dirname, "..");

const LIBRARY = "time-limit-for-javascript";

const TARGET = "wasm32-unknown-unknown";

const FILE_OF_THE_BYTES = "src/bytes-of-the-calculation.ts";

function buildInAFolderOfItsOwn() {
  using folder = mkdtempDisposableSync(join(tmpdir(), "small-modules-"));
  execFileSync(
    "cargo",
    [
      "rustc",
      "--quiet",
      "--release",
      "--locked",
      `--package=${LIBRARY}`,
      `--target=${TARGET}`,
      `--target-dir=${folder.path}`,
      "--",
      "-Clink-arg=--export-table",
    ],
    { cwd: join(root, "rust"), stdio: "inherit" },
  );
  return readFileSync(
    join(
      folder.path,
      TARGET,
      "release",
      `${LIBRARY.replaceAll("-", "_")}.wasm`,
    ),
    "base64",
  );
}

const built =
  `export const bytesInBase64 =\n  "${buildInAFolderOfItsOwn()}";\n` as const;
const file = join(root, FILE_OF_THE_BYTES);

if (process.argv[2] !== "check") {
  writeFileSync(file, built);
} else if (readFileSync(file, "utf8") !== built) {
  console.error(
    `${FILE_OF_THE_BYTES} holds other bytes than the build of rust/ gives. pnpm run calculation:build writes them`,
  );
  process.exitCode = 1;
}
