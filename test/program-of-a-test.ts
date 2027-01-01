import { spawn } from "node:child_process";
import { once } from "node:events";
import { mkdtempDisposableSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { createInterface } from "node:readline";
import { text } from "node:stream/consumers";

const MILLISECONDS_BEFORE_A_PROGRAM_IS_STOPPED = 30_000;

function startNode(
  words: string[],
  {
    file,
    folder = import.meta.dirname,
  }: { file?: string | undefined; folder?: string } = {},
) {
  const child = spawn(process.execPath, words, {
    cwd: folder,
    env: { ...process.env, FILE_THAT_MOVES_THE_CLOCK: file },
    stdio: ["ignore", "pipe", "pipe"],
    timeout: MILLISECONDS_BEFORE_A_PROGRAM_IS_STOPPED,
  });
  const closed = once(child, "close");
  const lines = createInterface({ input: child.stdout })[
    Symbol.asyncIterator
  ]();
  const errors = text(child.stderr);
  function stop() {
    child.kill();
  }
  return {
    async nextLine() {
      const next = await lines.next();
      return next.done === true ? undefined : next.value;
    },
    async end() {
      await closed;
      return {
        status: child.exitCode,
        lines: await Array.fromAsync(lines),
        errors: await errors,
      };
    },
    stop,
    [Symbol.dispose]: stop,
  };
}

export function startOnTheRealClock(program: string, folder?: string) {
  return startNode(
    ["--input-type=module", "--eval", program],
    folder === undefined ? {} : { folder },
  );
}

export function startWithRequire(program: string) {
  return startNode(["--input-type=commonjs", "--eval", program]);
}

export function startOnTheClockOfAFile(program: string, file?: string) {
  const address = import.meta.resolve("small-modules/clock-that-a-file-moves");
  return startNode(
    ["--import", address, "--input-type=module", "--eval", program],
    { file },
  );
}

export function fileThatHolds(content?: string) {
  const folder = mkdtempDisposableSync(join(tmpdir(), "small-modules-"));
  const path = join(folder.path, "milliseconds");
  if (content !== undefined) {
    writeFileSync(path, content);
  }
  return {
    path,
    [Symbol.dispose]() {
      folder.remove();
    },
  };
}
