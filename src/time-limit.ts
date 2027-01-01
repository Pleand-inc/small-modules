const LONGEST_LENGTH = 2_147_483_647;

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
    Number.isInteger(value) &&
    Number(value) >= 0 &&
    Number(value) <= LONGEST_LENGTH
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

function measureFromNow(length: Milliseconds, nowOfTheClock: typeof now) {
  const start = nowOfTheClock();
  return () => ({ length, passed: nowOfTheClock() - start });
}

type Tell = (ended: ReturnType<ReturnType<typeof measureFromNow>>) => void;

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
  nowOfTheClock: typeof now,
) {
  const measure = measureFromNow(length, nowOfTheClock);
  signal.addEventListener(
    "abort",
    () => {
      sharedByEachCopy()[keyOfTheFunction]?.(measure());
    },
    { once: true },
  );
}

const realClock = {
  now,
  endAfter(length: Milliseconds) {
    const signal = AbortSignal.timeout(Number(length));
    tellTheEndOf(signal, length, now);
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
