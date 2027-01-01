import {
  type Clock,
  clockInPlace,
  type Milliseconds,
  tellTheEndOf,
} from "small-modules/time-limit";

function reasonOfALimit() {
  return new DOMException(
    "The operation was aborted due to timeout",
    "TimeoutError",
  );
}

export function movedClock() {
  let time = 0;

  function now() {
    return time;
  }

  function limitOf(length: Milliseconds) {
    return { controller: new AbortController(), end: time + Number(length) };
  }

  const open = new Set<ReturnType<typeof limitOf>>();

  function endTheLimitsReached() {
    const reached = Array.from(open)
      .filter(({ end }) => end <= time)
      .toSorted((one, other) => one.end - other.end);
    for (const limit of reached) {
      if (open.delete(limit)) {
        limit.controller.abort(reasonOfALimit());
      }
    }
  }

  return {
    now,
    endAfter(length: Milliseconds) {
      const limit = limitOf(length);
      const { signal } = limit.controller;
      tellTheEndOf(signal, length, now);
      open.add(limit);
      if (limit.end === time) {
        endTheLimitsReached();
      }
      return signal;
    },
    pass(length: Milliseconds) {
      time += Number(length);
      endTheLimitsReached();
    },
  };
}

export function putInPlace(clock: Clock) {
  if (clockInPlace() !== undefined) {
    throw new Error("a clock is in place: take it out with takeOut() first");
  }
  clockInPlace({ to: clock });
}

export function takeOut() {
  clockInPlace({ to: undefined });
}
