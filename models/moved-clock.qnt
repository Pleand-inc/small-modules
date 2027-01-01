module sizes {
  type Size = {
    limits: int,
    time: int,
    lengths: Set[int],
    clocks: Set[str],
    functions: Set[str],
  }

  pure val TWO_LIMITS_ON_TWO_CLOCKS: Size = {
    limits: 2,
    time: 3,
    lengths: 0.to(2),
    clocks: Set("one", "other"),
    functions: Set("first", "second"),
  }

  pure val THREE_LIMITS_ON_ONE_CLOCK: Size = {
    limits: 3,
    time: 4,
    lengths: 0.to(3),
    clocks: Set("one"),
    functions: Set("first"),
  }

  pure val TWELVE_LIMITS_ON_TWO_CLOCKS: Size = {
    limits: 12,
    time: 40,
    lengths: 0.to(4),
    clocks: Set("one", "other"),
    functions: Set("first", "second"),
  }
}

module movedClock {
  import sizes.*

  const LEFT_OUT: str
  const SIZE: Size

  type Limit = { clock: str, length: int, start: int, end: int, toldTo: str }
  type Asking = { clock: str, at: int }
  type Ending = { limit: int, by: str, at: int, given: str }
  type Telling = { to: str, length: int, passed: int }

  pure val REAL: str = "real"
  pure val NONE: str = "none"

  var now: str -> int
  var inPlace: str
  var kept: str
  var limits: List[Limit]
  var open: Set[int]
  var stepOf: str
  var codeRuns: bool
  var told: List[Telling]

  var letPass: str -> int
  var putFirst: str
  var given: str
  var askings: List[Asking]
  var ended: List[Ending]

  pure def keeps(safeguard: str): bool = LEFT_OUT != safeguard

  action init = all {
    now' = SIZE.clocks.union(Set(REAL)).mapBy(clock => 0),
    inPlace' = REAL,
    kept' = NONE,
    limits' = List(),
    open' = Set(),
    stepOf' = NONE,
    codeRuns' = true,
    told' = List(),
    letPass' = SIZE.clocks.union(Set(REAL)).mapBy(clock => 0),
    putFirst' = REAL,
    given' = NONE,
    askings' = List(),
    ended' = List(),
  }

  action timeStays = all {
    now' = now,
    letPass' = letPass,
  }

  action placeStays = all {
    inPlace' = inPlace,
    putFirst' = putFirst,
  }

  action functionStays = all {
    kept' = kept,
    given' = given,
  }

  action limitsStay = all {
    limits' = limits,
    askings' = askings,
    endsStay,
  }

  action endsStay = all {
    open' = open,
    ended' = ended,
    told' = told,
  }

  action stepStays = all {
    stepOf' = stepOf,
    codeRuns' = codeRuns,
  }

  def isReached(limit: Limit, clock: str): bool = and {
    limit.clock == clock or not(keeps("a step ends the limits of its clock alone")),
    if (keeps("a limit waits for its whole length")) limit.end <= now.get(clock)
    else limit.end <= now.get(clock) + 1,
  }

  def reached: Set[int] =
    if (stepOf == NONE) Set()
    else open.filter(id => isReached(limits[id], stepOf))

  def goesBefore(id: int, another: int): bool =
    if (keeps("limits end in the order of their ends") and limits[id].end != limits[another].end)
      limits[id].end < limits[another].end
    else id <= another

  def nextToEnd: Set[int] =
    reached.filter(id => reached.forall(another => goesBefore(id, another)))

  def toldAfterTheEndOf(limit: Limit): List[Telling] = {
    val tell = if (keeps("the function is looked up at the end")) kept else limit.toldTo
    val passed =
      if (keeps("the time that passed is measured")) now.get(limit.clock) - limit.start
      else limit.length
    if (tell == NONE and keeps("nothing is told while no function is kept")) told
    else told.append({ to: tell, length: limit.length, passed: passed })
  }

  action pass(clock: str, span: int): bool = all {
    stepOf == NONE,
    now.get(clock) + span <= SIZE.time,
    now' = now.setBy(clock, time => time + span),
    letPass' = letPass.setBy(clock, time => time + span),
    stepOf' = clock,
    codeRuns' = false,
    placeStays,
    functionStays,
    limitsStay,
  }

  action endTheNextLimit: bool = {
    nondet limit = nextToEnd.oneOf()
    all {
      open' =
        if (keeps("a limit that ended is open no more")) open.exclude(Set(limit)) else open,
      ended' = ended.append({
        limit: limit,
        by: stepOf,
        at: letPass.get(askings[limit].clock),
        given: given,
      }),
      told' = toldAfterTheEndOf(limits[limit]),
      stepOf' = stepOf,
      codeRuns' = (limits[limit].length > 0 or reached == Set(limit)),
      limits' = limits,
      askings' = askings,
      timeStays,
      placeStays,
      functionStays,
    }
  }

  action returnFromPass: bool = all {
    stepOf != NONE,
    reached == Set() or not(keeps("a step ends each limit that it reached")),
    stepOf' = NONE,
    codeRuns' = true,
    timeStays,
    placeStays,
    functionStays,
    limitsStay,
  }

  def startOn(clock: str): int =
    if (keeps("a limit counts from the end of the step") or stepOf != clock) now.get(clock)
    else limits[ended[ended.length() - 1].limit].end

  def limitOn(clock: str, span: int): Limit = {
    clock: clock,
    length: span,
    start: startOn(clock),
    end: startOn(clock) + span,
    toldTo: if (keeps("the function is looked up at the end")) NONE else kept,
  }

  action askForALimit(span: int): bool = {
    val clock = if (keeps("the clock is looked up at each call")) inPlace else REAL
    val limit = limitOn(clock, span)
    val hasNoLength = clock != REAL and limit.end == now.get(clock)
    val waits = and {
      hasNoLength,
      clock == stepOf,
      reached != Set(),
      keeps("a limit without a length ends after those that the step reached"),
    }
    val endsAtOnce = hasNoLength and not(waits)
    all {
      codeRuns,
      limits.length() < SIZE.limits,
      inPlace == REAL implies span > 0,
      limits' = limits.append(limit),
      askings' = askings.append({ clock: putFirst, at: letPass.get(putFirst) }),
      open' = if (endsAtOnce) open else open.union(Set(limits.length())),
      ended' =
        if (endsAtOnce) ended.append({
          limit: limits.length(),
          by: clock,
          at: letPass.get(putFirst),
          given: given,
        })
        else ended,
      told' = if (endsAtOnce) toldAfterTheEndOf(limit) else told,
      stepOf' = stepOf,
      codeRuns' = not(waits),
      timeStays,
      placeStays,
      functionStays,
    }
  }

  action putInPlace(clock: str): bool = all {
    codeRuns,
    inPlace' =
      if (inPlace == REAL or not(keeps("a second clock is refused"))) clock else inPlace,
    putFirst' = if (putFirst == REAL) clock else putFirst,
    timeStays,
    functionStays,
    limitsStay,
    stepStays,
  }

  action takeOut: bool = all {
    codeRuns,
    inPlace' = REAL,
    putFirst' = REAL,
    open' =
      if (keeps("a limit stays open when its clock is taken out")) open
      else open.filter(id => limits[id].clock != inPlace),
    ended' = ended,
    told' = told,
    limits' = limits,
    askings' = askings,
    timeStays,
    functionStays,
    stepStays,
  }

  action giveAFunction(tell: str): bool = all {
    codeRuns,
    kept' =
      if (kept == NONE or keeps("a later function takes the place of the one before")) tell
      else kept,
    given' = tell,
    timeStays,
    placeStays,
    limitsStay,
    stepStays,
  }

  action letRealTimePass: bool = all {
    codeRuns,
    now' =
      if (keeps("real time moves no moved clock")) now
      else now.keys().mapBy(clock => if (clock == REAL) 0 else now.get(clock) + 1),
    letPass' = letPass,
    placeStays,
    functionStays,
    limitsStay,
    stepStays,
  }

  action step = any {
    { nondet clock = SIZE.clocks.oneOf()
      nondet span = SIZE.lengths.oneOf()
      pass(clock, span) },
    endTheNextLimit,
    returnFromPass,
    { nondet span = SIZE.lengths.oneOf()
      askForALimit(span) },
    { nondet clock = SIZE.clocks.oneOf()
      putInPlace(clock) },
    takeOut,
    { nondet tell = SIZE.functions.oneOf()
      giveAFunction(tell) },
    letRealTimePass,
  }

  def waitedAtItsEnd(ending: Ending): int = ending.at - askings[ending.limit].at

  def dueOf(ending: Ending): int =
    askings[ending.limit].at + limits[ending.limit].length

  def hasEnded(id: int): bool =
    ended.indices().exists(place => ended[place].limit == id)

  def wasAskedForWithoutALengthAfter(one: Ending, another: Ending): bool =
    limits[one.limit].length == 0 and one.limit > another.limit

  def endInOrder(one: Ending, later: Ending): bool =
    askings[one.limit].clock == askings[later.limit].clock implies or {
      dueOf(one) < dueOf(later),
      dueOf(one) == dueOf(later) and not(wasAskedForWithoutALengthAfter(one, later)),
    }

  val movesOnlyAsTold = now == letPass

  val endsNotBeforeItsLength =
    ended.indices().forall(place =>
      waitedAtItsEnd(ended[place]) >= limits[ended[place].limit].length
    )

  val endsBeforePassReturns =
    limits.indices().forall(id => or {
      askings[id].clock == REAL,
      askings[id].clock == stepOf,
      hasEnded(id),
      letPass.get(askings[id].clock) - askings[id].at < limits[id].length,
    })

  val endsOnce =
    ended.indices().forall(place =>
      ended.indices().forall(another =>
        ended[place].limit == ended[another].limit implies place == another
      )
    )

  val endsInTheOrderOfTheEnds =
    ended.indices().forall(later =>
      ended.indices().forall(place =>
        place < later implies endInOrder(ended[place], ended[later])
      )
    )

  val endsByTheClockThatItWasAskedForOn =
    ended.indices().forall(place =>
      ended[place].by == askings[ended[place].limit].clock
    )

  val isMadeByTheClockInPlace =
    limits.indices().forall(id => limits[id].clock == askings[id].clock)

  val theFirstClockStaysInPlace = inPlace == putFirst

  val isToldEachEndOnceAsItWas =
    told == ended.foldl(List(), (tellings, ending) =>
      if (ending.given == NONE) tellings
      else tellings.append({
        to: ending.given,
        length: limits[ending.limit].length,
        passed: waitedAtItsEnd(ending),
      })
    )
}

module asBuilt {
  import sizes.*
  import movedClock(
    LEFT_OUT = "nothing",
    SIZE = TWELVE_LIMITS_ON_TWO_CLOCKS
  ).*

  run aLimitEndsInTheStepThatReachesItsLengthTest =
    init
      .then(putInPlace("one"))
      .then(askForALimit(2))
      .then(pass("one", 1))
      .then(returnFromPass)
      .expect(ended == List())
      .then(pass("one", 1))
      .then(endTheNextLimit)
      .then(returnFromPass)
      .expect(ended.length() == 1 and open == Set())

  run theLimitThatWasAskedForLastEndsFirstTest =
    init
      .then(putInPlace("one"))
      .then(askForALimit(2))
      .then(askForALimit(1))
      .then(pass("one", 2))
      .then(endTheNextLimit)
      .expect(ended[0].limit == 1)
      .then(endTheNextLimit)
      .expect(ended[1].limit == 0)
      .then(returnFromPass)
      .expect(stepOf == NONE)

  run aLimitThatIsAskedForInAStepCountsFromItsEndTest =
    init
      .then(putInPlace("one"))
      .then(askForALimit(1))
      .then(pass("one", 2))
      .then(endTheNextLimit)
      .then(askForALimit(1))
      .then(returnFromPass)
      .expect(open == Set(1))
      .then(pass("one", 1))
      .then(endTheNextLimit)
      .then(returnFromPass)
      .expect(open == Set())

  run aLimitWithoutALengthEndsAfterThoseThatTheStepReachedTest =
    init
      .then(putInPlace("one"))
      .then(askForALimit(1))
      .then(askForALimit(2))
      .then(pass("one", 2))
      .then(endTheNextLimit)
      .then(askForALimit(0))
      .then(endTheNextLimit)
      .expect(ended[1].limit == 1)
      .then(endTheNextLimit)
      .expect(ended[2].limit == 2)
      .then(returnFromPass)
      .expect(stepOf == NONE)

  run aLimitEndsOnItsClockAfterThatWasTakenOutTest =
    init
      .then(putInPlace("one"))
      .then(askForALimit(1))
      .then(takeOut)
      .then(putInPlace("other"))
      .then(pass("other", 2))
      .then(returnFromPass)
      .expect(open == Set(0))
      .then(pass("one", 1))
      .then(endTheNextLimit)
      .expect(open == Set())

  run aSecondClockIsRefusedTest =
    init
      .then(putInPlace("one"))
      .then(putInPlace("other"))
      .expect(inPlace == "one")
      .then(takeOut)
      .then(putInPlace("other"))
      .expect(inPlace == "other")

  run theFunctionThatIsKeptAtTheEndIsToldTheTimeThatPassedTest =
    init
      .then(putInPlace("one"))
      .then(askForALimit(0))
      .expect(told == List())
      .then(giveAFunction("first"))
      .then(askForALimit(1))
      .then(giveAFunction("second"))
      .then(pass("one", 2))
      .then(endTheNextLimit)
      .expect(told == List({ to: "second", length: 1, passed: 2 }))
}

module asBuiltOnOneClock {
  import sizes.*
  import movedClock(
    LEFT_OUT = "nothing",
    SIZE = THREE_LIMITS_ON_ONE_CLOCK
  ).*
}

module asBuiltOnTwoClocks {
  import sizes.*
  import movedClock(
    LEFT_OUT = "nothing",
    SIZE = TWO_LIMITS_ON_TWO_CLOCKS
  ).*
}

module movedByRealTime {
  import sizes.*
  import movedClock(
    LEFT_OUT = "real time moves no moved clock",
    SIZE = TWELVE_LIMITS_ON_TWO_CLOCKS
  ).*
}

module endedEarly {
  import sizes.*
  import movedClock(
    LEFT_OUT = "a limit waits for its whole length",
    SIZE = TWELVE_LIMITS_ON_TWO_CLOCKS
  ).*
}

module countedFromTheLastEnd {
  import sizes.*
  import movedClock(
    LEFT_OUT = "a limit counts from the end of the step",
    SIZE = TWELVE_LIMITS_ON_TWO_CLOCKS
  ).*
}

module leftOpenAfterPass {
  import sizes.*
  import movedClock(
    LEFT_OUT = "a step ends each limit that it reached",
    SIZE = TWELVE_LIMITS_ON_TWO_CLOCKS
  ).*
}

module lostWithItsClock {
  import sizes.*
  import movedClock(
    LEFT_OUT = "a limit stays open when its clock is taken out",
    SIZE = TWELVE_LIMITS_ON_TWO_CLOCKS
  ).*
}

module endedTwice {
  import sizes.*
  import movedClock(
    LEFT_OUT = "a limit that ended is open no more",
    SIZE = TWELVE_LIMITS_ON_TWO_CLOCKS
  ).*
}

module endedInTheOrderOfTheAsking {
  import sizes.*
  import movedClock(
    LEFT_OUT = "limits end in the order of their ends",
    SIZE = TWELVE_LIMITS_ON_TWO_CLOCKS
  ).*
}

module endedAheadOfTheStep {
  import sizes.*
  import movedClock(
    LEFT_OUT = "a limit without a length ends after those that the step reached",
    SIZE = TWELVE_LIMITS_ON_TWO_CLOCKS
  ).*
}

module endedByAnotherClock {
  import sizes.*
  import movedClock(
    LEFT_OUT = "a step ends the limits of its clock alone",
    SIZE = TWELVE_LIMITS_ON_TWO_CLOCKS
  ).*
}

module madeByTheRealClock {
  import sizes.*
  import movedClock(
    LEFT_OUT = "the clock is looked up at each call",
    SIZE = TWELVE_LIMITS_ON_TWO_CLOCKS
  ).*
}

module secondClockTaken {
  import sizes.*
  import movedClock(
    LEFT_OUT = "a second clock is refused",
    SIZE = TWELVE_LIMITS_ON_TWO_CLOCKS
  ).*
}

module toldToTheFunctionOfTheAsking {
  import sizes.*
  import movedClock(
    LEFT_OUT = "the function is looked up at the end",
    SIZE = TWELVE_LIMITS_ON_TWO_CLOCKS
  ).*
}

module toldToTheFirstFunction {
  import sizes.*
  import movedClock(
    LEFT_OUT = "a later function takes the place of the one before",
    SIZE = TWELVE_LIMITS_ON_TWO_CLOCKS
  ).*
}

module toldTheLengthAsTheTime {
  import sizes.*
  import movedClock(
    LEFT_OUT = "the time that passed is measured",
    SIZE = TWELVE_LIMITS_ON_TWO_CLOCKS
  ).*
}

module toldToNobody {
  import sizes.*
  import movedClock(
    LEFT_OUT = "nothing is told while no function is kept",
    SIZE = TWELVE_LIMITS_ON_TWO_CLOCKS
  ).*
}
