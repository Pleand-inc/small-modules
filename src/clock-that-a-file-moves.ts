import { readFileSync } from "node:fs";

import { calculation } from "small-modules/calculation";
import { movedClock, putInPlace } from "small-modules/moved-clock";
import { type Milliseconds, milliseconds } from "small-modules/time-limit";

const MILLISECONDS_BETWEEN_TWO_READINGS = 10;

function pathOfTheFile() {
  const path = process.env["FILE_THAT_MOVES_THE_CLOCK"];
  if (path === undefined || path === "") {
    throw new Error(
      "FILE_THAT_MOVES_THE_CLOCK is to hold the path of the file that moves the clock",
    );
  }
  return path;
}

function isOfAMissingFile(error: unknown) {
  return error instanceof Error && "code" in error && error.code === "ENOENT";
}

function textOf(path: string) {
  try {
    return readFileSync(path, "utf8").trim();
  } catch (error) {
    if (isOfAMissingFile(error)) {
      return "";
    }
    throw new Error(`the file that moves the clock cannot be read: ${path}`, {
      cause: error,
    });
  }
}

function timeIn(path: string) {
  const text = textOf(path);
  if (text === "") {
    return milliseconds(0);
  }
  try {
    return milliseconds(Number(text));
  } catch (error) {
    throw new Error(
      `the file that moves the clock holds no length: ${path} holds ${JSON.stringify(text)}`,
      { cause: error },
    );
  }
}

const file = pathOfTheFile();
const moved = movedClock();

function follow() {
  const told = BigInt(Number(timeIn(file)));
  const time = BigInt(moved.now());
  if (!calculation.is_reached(told, time)) {
    moved.pass(milliseconds(Number(calculation.passed_between(time, told))));
  }
}

function followForACall() {
  try {
    follow();
  } catch (error) {
    process.nextTick(() => {
      throw error;
    });
    throw error;
  }
}

follow();
putInPlace({
  now() {
    followForACall();
    return moved.now();
  },
  endAfter(length: Milliseconds) {
    followForACall();
    return moved.endAfter(length);
  },
});
setInterval(follow, MILLISECONDS_BETWEEN_TWO_READINGS).unref();
