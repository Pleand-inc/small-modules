import { spawnSync } from "node:child_process";
import { join } from "node:path";

const crateOfTheRepository = join(
  import.meta.dirname,
  "..",
  "rust",
  "time-limit",
);

const [crate = crateOfTheRepository] = process.argv.slice(2);

const { error, status } = spawnSync(
  "cargo-anneal",
  ["verify", "--request", join(crate, "proof", "request.json")],
  { stdio: "inherit" },
);
if (error !== undefined) {
  throw new Error(
    "cargo-anneal did not start. It proves the calculation on x86-64 Linux alone",
    { cause: error },
  );
}
process.exitCode = status ?? 1;
