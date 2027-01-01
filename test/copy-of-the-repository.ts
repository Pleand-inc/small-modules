import { spawnSync } from "node:child_process";
import {
  cpSync,
  mkdtempDisposableSync,
  readFileSync,
  writeFileSync,
} from "node:fs";
import { tmpdir } from "node:os";
import { basename, join } from "node:path";

export const ROOT = join(import.meta.dirname, "..");

const FOLDER_OF_THE_BUILDS = "target";

export function copyOf(parts: string[]) {
  const folder = mkdtempDisposableSync(join(tmpdir(), "small-modules-"));
  for (const part of parts) {
    cpSync(join(ROOT, part), join(folder.path, part), {
      recursive: true,
      filter: (path) => basename(path) !== FOLDER_OF_THE_BUILDS,
    });
  }
  return folder;
}

export function replaceIn(file: string, lines: string, others: string) {
  const [before, after, ...more] = readFileSync(file, "utf8").split(lines);
  if (before === undefined || after === undefined || more.length > 0) {
    throw new Error(`${file} does not hold these lines once:\n${lines}`);
  }
  writeFileSync(file, `${before}${others}${after}`);
}

export function runScript(name: string, folder: string) {
  const { status, stdout, stderr } = spawnSync(
    process.execPath,
    ["--run", name],
    { cwd: folder, encoding: "utf8" },
  );
  return { status, printed: `${stdout}${stderr}` as const };
}
