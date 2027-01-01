module
prelude
public import Init.Data.Int.Lemmas
public import Init.Data.Int.Order
public import Spec

public section

namespace OneAnswer

open Spec

theorem both_are {one other answer : Int} (first : one = answer) (second : other = answer) :
    one = other :=
  first.trans second.symm

theorem one_is_a_length : LeavesOneAnswer isALength
  | [value], _, _, ⟨belowOne, withinOne, aboveOne⟩, ⟨belowOther, withinOther, aboveOther⟩ =>
    (Int.lt_or_le value 0).elim
      (fun below => both_are (belowOne below) (belowOther below))
      (fun from0 => (Int.lt_or_le longestLength value).elim
        (fun above => both_are (aboveOne above) (aboveOther above))
        (fun within => both_are (withinOne ⟨from0, within⟩) (withinOther ⟨from0, within⟩)))

theorem one_moved_on : LeavesOneAnswer movedOn
  | [time, length], _, _, ⟨fitsOne, pastOne⟩, ⟨fitsOther, pastOther⟩ =>
    (Int.lt_or_le latestTime (time + length)).elim
      (fun past => both_are (pastOne past) (pastOther past))
      (fun fits => both_are (fitsOne fits) (fitsOther fits))

theorem one_is_reached : LeavesOneAnswer isReached
  | [finish, time], _, _, ⟨endedOne, openOne⟩, ⟨endedOther, openOther⟩ =>
    (Int.lt_or_le time finish).elim
      (fun isOpen => both_are (openOne isOpen) (openOther isOpen))
      (fun ended => both_are (endedOne ended) (endedOther ended))

theorem one_order_of_ends : LeavesOneAnswer orderOfEnds
  | [one, other], _, _, ⟨beforeOne, afterOne, sameOne⟩, ⟨beforeOther, afterOther, sameOther⟩ =>
    (Int.lt_trichotomy one other).elim
      (fun before => both_are (beforeOne before) (beforeOther before))
      (fun notBefore => notBefore.elim
        (fun same => both_are (sameOne same) (sameOther same))
        (fun after => both_are (afterOne after) (afterOther after)))

theorem one_passed_between : LeavesOneAnswer passedBetween
  | [start, now], _, _, ⟨onOne, backOne⟩, ⟨onOther, backOther⟩ =>
    (Int.lt_or_le now start).elim
      (fun back => both_are (backOne back) (backOther back))
      (fun on => Int.add_left_cancel (both_are (onOne on) (onOther on)))

theorem one_is_kept_exact : LeavesOneAnswer isKeptExact
  | [time], _, _, ⟨exactOne, pastOne⟩, ⟨exactOther, pastOther⟩ =>
    (Int.lt_or_le largestExactTime time).elim
      (fun past => both_are (pastOne past) (pastOther past))
      (fun exact => both_are (exactOne exact) (exactOther exact))

end OneAnswer

end
