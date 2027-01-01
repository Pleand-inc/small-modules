module
prelude
public import Trusted.MirSemantics

@[expose] public section

namespace Spec

open Trusted.MirAst Trusted.MirSemantics

def yes : Int := 1

def no : Int := 0

def longestLength : Int := Int.ofNat 2147483647

def latestTime : Int := Int.ofNat 18446744073709551615

def largestExactTime : Int := Int.ofNat 9007199254740991

def lengthIsRight : List Int → Int → Prop
  | [value], answer =>
    (value < 0 → answer = no) ∧
      (0 ≤ value ∧ value ≤ longestLength → answer = yes) ∧
      (longestLength < value → answer = no)
  | _, _ => False

def movedIsRight : List Int → Int → Prop
  | [time, length], later =>
    (time + length ≤ latestTime → later = time + length) ∧
      (latestTime < time + length → later = latestTime)
  | _, _ => False

def reachedIsRight : List Int → Int → Prop
  | [finish, time], answer =>
    (finish ≤ time → answer = yes) ∧
      (time < finish → answer = no)
  | _, _ => False

def orderIsRight : List Int → Int → Prop
  | [one, other], order =>
    (one < other → order = Int.negSucc 0) ∧
      (other < one → order = 1) ∧
      (one = other → order = 0)
  | _, _ => False

def passedIsRight : List Int → Int → Prop
  | [start, now], passed =>
    (start ≤ now → start + passed = now) ∧
      (now < start → passed = 0)
  | _, _ => False

def exactIsRight : List Int → Int → Prop
  | [time], answer =>
    (time ≤ largestExactTime → answer = yes) ∧
      (largestExactTime < time → answer = no)
  | _, _ => False

structure Rule where
  path : String
  takes : List MirTy
  gives : MirTy
  isRight : List Int → Int → Prop

def isALength : Rule where
  path := "rust-path-v1::is_a_length"
  takes := [.int .i64 true]
  gives := .bool
  isRight := lengthIsRight

def movedOn : Rule where
  path := "rust-path-v1::moved_on"
  takes := [.int .i64 false, .int .i64 false]
  gives := .int .i64 false
  isRight := movedIsRight

def isReached : Rule where
  path := "rust-path-v1::is_reached"
  takes := [.int .i64 false, .int .i64 false]
  gives := .bool
  isRight := reachedIsRight

def orderOfEnds : Rule where
  path := "rust-path-v1::order_of_ends"
  takes := [.int .i64 false, .int .i64 false]
  gives := .int .i32 true
  isRight := orderIsRight

def passedBetween : Rule where
  path := "rust-path-v1::passed_between"
  takes := [.int .i64 false, .int .i64 false]
  gives := .int .i64 false
  isRight := passedIsRight

def isKeptExact : Rule where
  path := "rust-path-v1::is_kept_exact"
  takes := [.int .i64 false]
  gives := .bool
  isRight := exactIsRight

def numberFor : Bool → Int
  | true => yes
  | false => no

noncomputable def reading : Val → Int
  | .scalar number => decodeScalar number
  | .bool truth => numberFor truth
  | _ => 0

def takenBy (body : Body) : List MirTy :=
  (body.locals.drop 1).take body.argumentCount

noncomputable def Answers (program : Program) (id : DefId) (body : Body)
    (isRight : List Int → Int → Prop) : Prop :=
  ∀ args : List Val, ValidEntryArgs body args →
    (¬ Diverges (entryProgForBody program id) { args := args }) ∧
    SatisfiesPost (entryProgForBody program id) { args := args }
      (fun outcome => ∃ result : Val,
        outcome = TerminalOut.returned ⟨result, ⟨[]⟩⟩ ∧
          isRight (args.map reading) (reading result)) ∧
    ∃ outcome : TerminalOut,
      Behavior (entryProgForBody program id) { args := args } outcome

noncomputable def Keeps (program : Program) (rule : Rule) : Prop :=
  ∃ (id : DefId) (body : Body),
    Trusted.MirSemantics.getElem? program.bodies id = some body ∧
    body.identity = rule.path ∧
    takenBy body = rule.takes ∧
    Trusted.MirSemantics.getElem? body.locals 0 = some rule.gives ∧
    Answers program id body rule.isRight

def LeavesOneAnswer (rule : Rule) : Prop :=
  ∀ (input : List Int) (one other : Int),
    rule.isRight input one → rule.isRight input other → one = other

noncomputable def specs : Specs :=
  ⟨fun _ _ => True, fun program =>
    (Keeps program isALength ∧
      Keeps program movedOn ∧
      Keeps program isReached ∧
      Keeps program orderOfEnds ∧
      Keeps program passedBetween ∧
      Keeps program isKeptExact) ∧
    (LeavesOneAnswer isALength ∧
      LeavesOneAnswer movedOn ∧
      LeavesOneAnswer isReached ∧
      LeavesOneAnswer orderOfEnds ∧
      LeavesOneAnswer passedBetween ∧
      LeavesOneAnswer isKeptExact)⟩

end Spec

end
