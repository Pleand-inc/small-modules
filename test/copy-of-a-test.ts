import { join } from "node:path";
import { pathToFileURL } from "node:url";

import { copyOf } from "small-modules/test/copy-of-the-repository";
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

export function copyOfTheModule() {
  return copyOf(["package.json", "src"]);
}

export async function loadACopyOfTimeLimit() {
  using folder = copyOfTheModule();
  const file = join(folder.path, "src", "time-limit.ts");
  return copyIn(await import(pathToFileURL(file).href));
}
