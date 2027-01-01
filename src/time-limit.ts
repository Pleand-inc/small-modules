import { calculation } from "small-modules/calculation";

const LONGEST_LENGTH = 2_147_483_647;

const MICROSECONDS_IN_A_MILLISECOND = 1_000;

const keyOfTheClock = Symbol.for("small-modules/time-limit");

const keyOfTheFunction = Symbol.for(
  "small-modules/time-limit/when-a-limit-ends",
);

declare const kind: unique symbol;

export interface Milliseconds {
  readonly [kind]: "milliseconds";
}

function isALength(value: unknown): value is Milliseconds {
  return (
    Number.isSafeInteger(value) &&
    calculation.is_a_length(BigInt(Number(value)))
  );
}

function nameOf(value: unknown) {
  if (typeof value === "string") {
    return JSON.stringify(value);
  }
  if (typeof value === "object" && value !== null) {
    return Object.prototype.toString.call(value);
  }
  return String(value);
}

export function milliseconds(value: unknown) {
  if (!isALength(value)) {
    throw new RangeError(
      `no whole number of milliseconds from 0 to ${LONGEST_LENGTH}: ${nameOf(value)}`,
    );
  }
  return value;
}

function now() {
  return performance.now();
}

function wholeMicroseconds() {
  return BigInt(Math.floor(now() * MICROSECONDS_IN_A_MILLISECOND));
}

interface EndedLimit {
  length: Milliseconds;
  passed: ReturnType<typeof now>;
}

type Tell = (ended: EndedLimit) => void;

interface SharedByEachCopy extends Pick<typeof globalThis, "performance"> {
  [keyOfTheClock]?: Clock | undefined;
  [keyOfTheFunction]?: Tell;
}

function sharedByEachCopy(shared: SharedByEachCopy = globalThis) {
  return shared;
}

export function whenALimitEnds(tell: Tell) {
  sharedByEachCopy()[keyOfTheFunction] = tell;
}

export function tellTheEndOf(
  signal: AbortSignal,
  length: Milliseconds,
  millisecondsSinceTheAsking: typeof now,
) {
  signal.addEventListener(
    "abort",
    () => {
      sharedByEachCopy()[keyOfTheFunction]?.({
        length,
        passed: millisecondsSinceTheAsking(),
      });
    },
    { once: true },
  );
}

const realClock = {
  now,
  endAfter(length: Milliseconds) {
    const signal = AbortSignal.timeout(Number(length));
    const start = wholeMicroseconds();
    tellTheEndOf(
      signal,
      length,
      () =>
        Number(calculation.passed_between(start, wholeMicroseconds())) /
        MICROSECONDS_IN_A_MILLISECOND,
    );
    return signal;
  },
};

export type Clock = typeof realClock;

export function clockInPlace(change?: { to: Clock | undefined }) {
  const shared = sharedByEachCopy();
  if (change !== undefined) {
    shared[keyOfTheClock] = change.to;
  }
  return shared[keyOfTheClock];
}

export const clock = {
  now: () => (clockInPlace() ?? realClock).now(),
  endAfter: (length: Milliseconds) =>
    (clockInPlace() ?? realClock).endAfter(length),
} satisfies Clock;
