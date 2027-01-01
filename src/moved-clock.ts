import { calculation } from "small-modules/calculation";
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
  let time = 0n;

  function timeAfter(length: Milliseconds) {
    return calculation.moved_on(time, BigInt(Number(length)));
  }

  function limitOf(length: Milliseconds) {
    return { controller: new AbortController(), end: timeAfter(length) };
  }

  type Limit = ReturnType<typeof limitOf>;

  const open = new Set<Limit>();

  function isReached({ end }: Limit) {
    return calculation.is_reached(end, time);
  }

  function endTheLimitsReached() {
    const reached = Array.from(open)
      .filter(isReached)
      .toSorted((one, other) => calculation.order_of_ends(one.end, other.end));
    for (const limit of reached) {
      if (open.delete(limit)) {
        limit.controller.abort(reasonOfALimit());
      }
    }
  }

  return {
    now: () => Number(time),
    endAfter(length: Milliseconds) {
      const limit = limitOf(length);
      const { signal } = limit.controller;
      const start = time;
      tellTheEndOf(signal, length, () =>
        Number(calculation.passed_between(start, time)),
      );
      open.add(limit);
      if (isReached(limit)) {
        endTheLimitsReached();
      }
      return signal;
    },
    pass(length: Milliseconds) {
      const later = timeAfter(length);
      if (!calculation.is_kept_exact(later)) {
        throw new RangeError(
          `a moved clock goes no further than ${Number.MAX_SAFE_INTEGER} milliseconds: it is at ${time}, and ${Number(length)} more were to pass`,
        );
      }
      time = later;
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
