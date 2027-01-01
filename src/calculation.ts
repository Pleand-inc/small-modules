import { bytesInBase64 } from "small-modules/bytes-of-the-calculation";

interface FunctionsOfTheTable {
  is_a_length: (value: bigint) => 0 | 1;
  moved_on: (time: bigint, length: bigint) => bigint;
  is_reached: (end: bigint, time: bigint) => 0 | 1;
  order_of_ends: (one: bigint, other: bigint) => -1 | 0 | 1;
  passed_between: (start: bigint, now: bigint) => bigint;
  is_kept_exact: (time: bigint) => 0 | 1;
}

const namesInTheOrderOfTheTable = [
  "is_a_length",
  "moved_on",
  "is_reached",
  "order_of_ends",
  "passed_between",
  "is_kept_exact",
] as const satisfies (keyof FunctionsOfTheTable)[];

const PLACE_OF_THE_FIRST_FUNCTION = 1;

function areTheFunctions(named: object): named is FunctionsOfTheTable {
  return Object.values(named).every((found) => typeof found === "function");
}

function functionsOfTheTable() {
  const { exports } = new WebAssembly.Instance(
    new WebAssembly.Module(Uint8Array.fromBase64(bytesInBase64)),
  );
  const table = exports["__indirect_function_table"];
  if (!(table instanceof WebAssembly.Table)) {
    throw new Error("the built calculation holds no table of its functions");
  }
  const named = Object.fromEntries(
    namesInTheOrderOfTheTable.map((name, index) => [
      name,
      table.get(PLACE_OF_THE_FIRST_FUNCTION + index),
    ]),
  );
  if (!areTheFunctions(named)) {
    throw new Error("the built calculation lacks one of its functions");
  }
  return named;
}

const functions = functionsOfTheTable();

function withoutASign(number: bigint) {
  return BigInt.asUintN(64, number);
}

export const calculation = {
  is_a_length: (value: bigint) => functions.is_a_length(value) === 1,
  moved_on: (time: bigint, length: bigint) =>
    withoutASign(functions.moved_on(time, length)),
  is_reached: (end: bigint, time: bigint) =>
    functions.is_reached(end, time) === 1,
  order_of_ends: functions.order_of_ends,
  passed_between: (start: bigint, now: bigint) =>
    withoutASign(functions.passed_between(start, now)),
  is_kept_exact: (time: bigint) => functions.is_kept_exact(time) === 1,
};
