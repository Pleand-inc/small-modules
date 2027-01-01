import assert from "node:assert/strict";
import { once } from "node:events";
import { createServer } from "node:net";
import { test } from "node:test";

import {
  CHANGED_MODELS,
  type ModelName,
  runQuint,
  settingsOfTlc,
  temporaryFolder,
} from "small-modules/test/model-of-the-moved-clock";

const INVARIANTS = new Set(CHANGED_MODELS.map(({ breaks }) => breaks));

const LINE_OF_A_SEARCH_THAT_LEFT_NO_STATE =
  /^\d+ states generated, \d+ distinct states found, 0 states left on queue\.$/;

async function addressThatIsFree() {
  await using server = createServer().listen(0, "localhost");
  await once(server, "listening");
  const address = server.address();
  if (address === null || typeof address === "string") {
    throw new Error("the server has no port");
  }
  return `localhost:${address.port}` as const;
}

async function searchEveryStateOf(model: ModelName, invariants: string[]) {
  using folder = temporaryFolder();
  const address = await addressThatIsFree();
  return runQuint(
    [
      "verify",
      `--main=${model}`,
      `--invariant=${invariants.join(",")}`,
      "--backend=tlc",
      `--tlc-config=${settingsOfTlc}`,
      `--server-endpoint=${address}`,
      "--verbosity=3",
    ],
    folder.path,
  );
}

for (const model of ["asBuiltOnOneClock", "asBuiltOnTwoClocks"] as const) {
  test(`No state of ${model} breaks an invariant`, async (context) => {
    const { status, printed } = await searchEveryStateOf(
      model,
      Array.from(INVARIANTS),
    );

    assert.equal(status, 0, printed);
    const states = printed
      .split("\n")
      .find((line) => LINE_OF_A_SEARCH_THAT_LEFT_NO_STATE.test(line));
    assert.ok(states !== undefined, printed);
    context.diagnostic(states);
  });
}

for (const { name, breaks } of CHANGED_MODELS) {
  test(`A state of the changed model ${name} breaks ${breaks}`, async () => {
    const { status, printed } = await searchEveryStateOf(name, [breaks]);

    assert.equal(status, 1, printed);
    assert.match(printed, /Invariant \S+ is violated/);
  });
}
