import { copyFileSync, mkdtempDisposableSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";

import * as timeLimit from "small-modules/time-limit";

function isTimeLimit(loaded: unknown): loaded is typeof timeLimit {
  return (
    typeof loaded === "object" &&
    loaded !== null &&
    Object.keys(timeLimit).every((name) => name in loaded)
  );
}

function copyIn(loaded: unknown) {
  if (!isTimeLimit(loaded) || loaded.clock === timeLimit.clock) {
    throw new Error("the file was not loaded as a copy of its own");
  }
  return loaded;
}

export async function loadACopyOfTimeLimit() {
  using folder = mkdtempDisposableSync(join(tmpdir(), "small-modules-"));
  const file = join(folder.path, "time-limit.ts");
  copyFileSync(
    fileURLToPath(import.meta.resolve("small-modules/time-limit")),
    file,
  );
  return copyIn(await import(pathToFileURL(file).href));
}
