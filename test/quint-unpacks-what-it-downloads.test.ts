import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { once } from "node:events";
import {
  accessSync,
  constants,
  mkdirSync,
  readFileSync,
  writeFileSync,
} from "node:fs";
import { createServer, type Server } from "node:http";
import { createRequire } from "node:module";
import { join } from "node:path";
import { test } from "node:test";

import { temporaryFolder } from "small-modules/test/model-of-the-moved-clock";
import * as z from "zod";

type DownloadAndUnpack = (
  address: string,
  folder: string,
  entry: string,
) => Promise<unknown>;

const packageOfTheTools = join(
  import.meta.dirname,
  "..",
  "code-checks",
  "package.json",
);

const { downloadAndUnpack } = z
  .object({
    downloadAndUnpack: z.custom<DownloadAndUnpack>(
      (value) => typeof value === "function",
    ),
  })
  .parse(
    createRequire(packageOfTheTools)(
      "@informalsystems/quint/dist/src/download",
    ),
  );

function addressOf(server: Server) {
  const address = server.address();
  if (address === null || typeof address === "string") {
    throw new Error("the server has no port");
  }
  return `http://127.0.0.1:${address.port}` as const;
}

test("Quint unpacks an archive that it downloads, with a file that can be run", async () => {
  using folder = temporaryFolder();
  const content = "#!/bin/sh\n";
  mkdirSync(join(folder.path, "checker"));
  writeFileSync(join(folder.path, "checker", "start"), content, {
    mode: 0o755,
  });
  const packed = spawnSync("tar", ["-czf", "-", "-C", folder.path, "checker"]);
  assert.equal(packed.status, 0);
  const server = createServer((_, response) => {
    response.end(packed.stdout);
  }).listen(0, "127.0.0.1");
  await once(server, "listening");
  const target = join(folder.path, "unpacked");
  mkdirSync(target);

  await downloadAndUnpack(
    `${addressOf(server)}/checker.tar.gz`,
    target,
    "checker",
  );
  server.close();
  server.closeAllConnections();

  const start = join(target, "checker", "start");
  assert.equal(readFileSync(start, "utf8"), content);
  accessSync(start, constants.X_OK);
});
