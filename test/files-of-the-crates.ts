import { globSync, readFileSync } from "node:fs";
import { join } from "node:path";

import { ROOT } from "small-modules/test/copy-of-the-repository";

export function filesOfTheCrates(pattern = "**/*") {
  return globSync(pattern, {
    cwd: join(ROOT, "rust"),
    exclude: ["target"],
    withFileTypes: true,
  })
    .filter((entry) => entry.isFile())
    .map((entry) => join(entry.parentPath, entry.name))
    .map((path) => ({ path, text: readFileSync(path, "utf8") }));
}
