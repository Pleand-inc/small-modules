module
prelude
public import Init.Conv
public import Spec
public import Bodies
public import Anneal.InitLemmas
public import Anneal.MirWp
public import Anneal.MirTotal.Ops
public import Anneal.MirSymExec
public import Anneal.MirSymExecCall
public import Anneal.MirSymExec.SymTree

@[expose] public section

namespace Numbers

open Trusted.MirAst Trusted.MirSemantics Spec Bodies
open Anneal.InitLemmas Anneal.MirWp Anneal.MirTotal
open Anneal.MirSymExec Anneal.MirSymExecCall Anneal.MirSymExec.SymTree

def unsigned (width : IntWidth) (value : Nat) : ScalarVal :=
  ⟨width, false, BitVec.ofNat 128 value⟩

def signed (width : IntWidth) (bits : Nat) : ScalarVal :=
  ⟨width, true, BitVec.ofNat 128 bits⟩

def gives (number : ScalarVal) : SymPathTree := .ret (.conc (.scalar number)) []

def givesWhatReads (expression : SymScalar) : SymPathTree := .ret (.scalar expression) []

def givesTest (test : SymBool) : SymPathTree := .ret (.bool test) []

def givesTruth (truth : Bool) : SymPathTree := .ret (.conc (.bool truth)) []

def pick : List Val → SymEnv
  | [], _ => .unit
  | first :: _, 0 => first
  | _ :: rest, place + 1 => pick rest place

noncomputable def Kept (number : ScalarVal) : Prop :=
  truncateBits number.width number.bits = number.bits

noncomputable def Reads (env : SymEnv) (expression : SymScalar) (width : IntWidth)
    (isSigned : Bool) (value : Int) : Prop :=
  ∃ bits : BitVec 128, expression.eval env = ⟨width, isSigned, bits⟩ ∧
    truncateBits width bits = bits ∧ decodeScalar ⟨width, isSigned, bits⟩ = value

noncomputable def Holds (program : Program) (env : SymEnv) (isRight : List Int → Int → Prop)
    (read : List Int) (tree : SymPathTree) : Prop :=
  SymTreeHolds program env (fun result => isRight read (reading result)) tree

section Expressions

variable {env : SymEnv} {width : IntWidth} {isSigned : Bool} {left right : SymScalar}
  {first second : Int}

theorem reads_taken {place : Nat} {bits : BitVec 128}
    (known : env place = .scalar ⟨width, isSigned, bits⟩) (kept : truncateBits width bits = bits) :
    Reads env (.var place width isSigned) width isSigned
      (decodeScalar ⟨width, isSigned, bits⟩) := by
  refine ⟨bits, ?_, kept, rfl⟩
  dsimp only [SymScalar.eval]
  rw [known]
  dsimp only
  rw [truncateBitsComp_eq, kept]

theorem bits_of {value : Nat} (small : value < intWidthModulus width) :
    (BitVec.ofNat 128 value).toNat = value :=
  bv_toNat_ofNat_of_lt (Nat.lt_of_lt_of_le small (intWidthModulus_le_pow_128 width))

theorem fits_the_width {value : Nat} (small : value < intWidthModulus width) :
    (BitVec.ofNat 128 value).toNat < intWidthModulus width := by
  rw [bits_of small]
  exact small

theorem decoded {value : Nat} (small : value < intWidthModulus width) :
    decodeScalar (unsigned width value) = Int.ofNat value := by
  dsimp only [unsigned]
  rw [decodeScalar_unsigned_of_lt (fits_the_width small), bits_of small]

theorem decoded_signed {value : Nat} (small : value < intWidthHalfModulus width) :
    decodeScalar (signed width value) = Int.ofNat value := by
  have fits := Nat.lt_trans small (intWidthHalfModulus_lt_modulus width)
  dsimp only [signed]
  rw [decodeScalar_signed_of_lt_half (by rw [bits_of fits]; exact small), bits_of fits]

theorem reads_literal {value : Nat} (small : value < intWidthModulus width) :
    Reads env (.lit (unsigned width value)) width false (Int.ofNat value) := by
  have kept := truncateBits_of_toNat_lt (fits_the_width small)
  refine ⟨BitVec.ofNat 128 value, ?_, kept, decoded small⟩
  dsimp only [SymScalar.eval, unsigned]
  rw [truncateBitsComp_eq, kept]

theorem reads_signed_literal {value : Nat} (small : value < intWidthHalfModulus width) :
    Reads env (.lit (signed width value)) width true (Int.ofNat value) := by
  have kept := truncateBits_of_toNat_lt
    (fits_the_width (Nat.lt_trans small (intWidthHalfModulus_lt_modulus width)))
  refine ⟨BitVec.ofNat 128 value, ?_, kept, decoded_signed small⟩
  dsimp only [SymScalar.eval, signed]
  rw [truncateBitsComp_eq, kept]

theorem is_below (l : Reads env left width isSigned first)
    (r : Reads env right width isSigned second) :
    SymBool.eval env (.cmp .lt left right) = decide (first < second) := by
  let ⟨_, leftSays, _, leftIs⟩ := l
  let ⟨_, rightSays, _, rightIs⟩ := r
  dsimp only [SymBool.eval]
  rw [leftSays, rightSays, evalBinOpComp_eq, (evalBinOp_cmp_eq width isSigned _ _).2.2.1, leftIs,
    rightIs]

theorem is_at_most (l : Reads env left width isSigned first)
    (r : Reads env right width isSigned second) :
    SymBool.eval env (.cmp .le left right) = decide (first ≤ second) := by
  let ⟨_, leftSays, _, leftIs⟩ := l
  let ⟨_, rightSays, _, rightIs⟩ := r
  dsimp only [SymBool.eval]
  rw [leftSays, rightSays, evalBinOpComp_eq, (evalBinOp_cmp_eq width isSigned _ _).2.2.2.1, leftIs,
    rightIs]

theorem is_above (l : Reads env left width isSigned first)
    (r : Reads env right width isSigned second) :
    SymBool.eval env (.cmp .gt left right) = decide (second < first) := by
  let ⟨_, leftSays, _, leftIs⟩ := l
  let ⟨_, rightSays, _, rightIs⟩ := r
  dsimp only [SymBool.eval]
  rw [leftSays, rightSays, evalBinOpComp_eq, (evalBinOp_cmp_eq width isSigned _ _).2.2.2.2.1,
    leftIs, rightIs]

end Expressions

section Arithmetic

variable {env : SymEnv} {width : IntWidth} {left right : SymScalar} {first second : Nat}

theorem bits_are {expression : SymScalar} {value : Nat}
    (reads : Reads env expression width false (Int.ofNat value)) :
    ∃ bits : BitVec 128, expression.eval env = ⟨width, false, bits⟩ ∧ bits.toNat = value ∧
      bits.toNat < intWidthModulus width := by
  let ⟨bits, says, kept, is⟩ := reads
  have within : bits.toNat < intWidthModulus width := by
    rw [← kept, toNat_truncateBits]
    exact Nat.mod_lt _ (intWidth_modulus_pos width)
  rw [decodeScalar_unsigned_of_lt within] at is
  exact ⟨bits, says, Int.ofNat.inj is, within⟩

theorem small_of {expression : SymScalar} {value : Nat}
    (reads : Reads env expression width false (Int.ofNat value)) :
    value < intWidthModulus width := by
  let ⟨_, _, same, within⟩ := bits_are reads
  rw [← same]
  exact within

theorem reads_number {expression : SymScalar} {value : Nat}
    (small : value < intWidthModulus width)
    (says : expression.eval env = unsigned width value) :
    Reads env expression width false (Int.ofNat value) :=
  ⟨BitVec.ofNat 128 value, says, truncateBits_of_toNat_lt (fits_the_width small), decoded small⟩

theorem reads_sum (l : Reads env left width false (Int.ofNat first))
    (r : Reads env right width false (Int.ofNat second))
    (fits : first + second < intWidthModulus width) :
    Reads env (.binOp .add left right) width false (Int.ofNat (first + second)) := by
  let ⟨_, leftSays, leftIs, leftFits⟩ := bits_are l
  let ⟨_, rightSays, rightIs, rightFits⟩ := bits_are r
  refine reads_number fits ?_
  dsimp only [SymScalar.eval]
  rw [leftSays, rightSays, evalBinOpComp_eq, evalBinOp_add_unsigned_eq width leftFits rightFits,
    leftIs, rightIs]
  dsimp only [unsigned]
  rw [show Nat.mod (first + second) (intWidthModulus width) = first + second from
    Nat.mod_eq_of_lt fits]

theorem reads_difference (l : Reads env left width false (Int.ofNat first))
    (r : Reads env right width false (Int.ofNat second)) (fits : second ≤ first) :
    Reads env (.binOp .sub left right) width false (Int.ofNat (first - second)) := by
  let ⟨_, leftSays, leftIs, leftFits⟩ := bits_are l
  let ⟨_, rightSays, rightIs, rightFits⟩ := bits_are r
  have small : first - second < intWidthModulus width :=
    Nat.lt_of_le_of_lt (Nat.sub_le first second) (small_of l)
  have around : Nat.mod (first + (intWidthModulus width - second)) (intWidthModulus width) =
      first - second := by
    have same : first + (intWidthModulus width - second) =
        (first - second) + intWidthModulus width := by
      have back : (first - second) + second = first := Nat.sub_add_cancel fits
      have filled : second + (intWidthModulus width - second) = intWidthModulus width :=
        (Nat.add_comm _ _).trans (Nat.sub_add_cancel (Nat.le_of_lt (small_of r)))
      have joined := Nat.add_assoc (first - second) second (intWidthModulus width - second)
      rw [back, filled] at joined
      exact joined
    rw [same]
    exact (Nat.add_mod_right (first - second) (intWidthModulus width)).trans
      (Nat.mod_eq_of_lt small)
  refine reads_number small ?_
  dsimp only [SymScalar.eval]
  rw [leftSays, rightSays, evalBinOpComp_eq, evalBinOp_sub_unsigned_eq width leftFits rightFits,
    leftIs, rightIs, around]
  rfl

end Arithmetic

section Trees

variable {program : Program} {env : SymEnv} {isRight : List Int → Int → Prop} {read : List Int}

theorem parts {test : SymBool} {asked : Prop} {_ : Decidable asked} {no yes : SymPathTree}
    (told : test.eval env = decide asked) (whenNot : ¬ asked → Holds program env isRight read no)
    (whenSo : asked → Holds program env isRight read yes) :
    Holds program env isRight read (.splitBool test no yes) := by
  show (test.eval env = false → Holds program env isRight read no) ∧
    (test.eval env = true → Holds program env isRight read yes)
  exact And.intro
    (fun answer => whenNot (of_decide_eq_false (told.symm.trans answer)))
    (fun answer => whenSo (of_decide_eq_true (told.symm.trans answer)))

theorem ends_with {number : ScalarVal} {value : Int} (is : decodeScalar number = value)
    (right : isRight read value) : Holds program env isRight read (gives number) := by
  show condsHold env [] = true ∧ isRight read (decodeScalar number)
  rw [is]
  exact And.intro rfl right

theorem ends_with_what_reads {width : IntWidth} {isSigned : Bool} {expression : SymScalar}
    {value : Int} (reads : Reads env expression width isSigned value)
    (right : isRight read value) :
    Holds program env isRight read (givesWhatReads expression) := by
  let ⟨_, says, _, is⟩ := reads
  show condsHold env [] = true ∧ isRight read (decodeScalar (expression.eval env))
  rw [says, is]
  exact And.intro rfl right

theorem ends_with_test {test : SymBool} {asked : Prop} {_ : Decidable asked}
    (told : test.eval env = decide asked) (whenNot : ¬ asked → isRight read no)
    (whenSo : asked → isRight read yes) : Holds program env isRight read (givesTest test) := by
  show condsHold env [] = true ∧ isRight read (numberFor (test.eval env))
  rw [told]
  refine And.intro rfl ?_
  cases Decidable.em asked with
  | inl so =>
    rw [decide_eq_true so]
    exact whenSo so
  | inr so =>
    rw [decide_eq_false so]
    exact whenNot so

theorem ends_with_false (right : isRight read no) :
    Holds program env isRight read (givesTruth false) := by
  show condsHold env [] = true ∧ isRight read (numberFor false)
  exact And.intro rfl right

end Trees

section Calls

variable {program : Program} {id : DefId} {body : Body} {isRight : List Int → Int → Prop}
  {fuel : Nat} {tree : SymPathTree} {width : IntWidth} {isSigned : Bool}

theorem answer {args : List Val} {symbols : List SymVal} (env : SymEnv)
    (found : Trusted.MirSemantics.getElem? program.bodies id = some body)
    (admitted : BodyStaticAdmitted program body = true)
    (walked : symProgExecTree (entryProgForBody program id) [] fuel
      (symProgEntry id body symbols) = some tree)
    (valid : ValidEntryArgs body args) (same : symbols.map (SymVal.eval env) = args)
    (holds : Holds (entryProgForBody program id) env isRight (args.map reading) tree) :
    (¬ Diverges (entryProgForBody program id) { args := args }) ∧
    SatisfiesPost (entryProgForBody program id) { args := args }
      (fun outcome => ∃ result : Val,
        outcome = TerminalOut.returned ⟨result, ⟨[]⟩⟩ ∧
          isRight (args.map reading) (reading result)) ∧
    ∃ outcome : TerminalOut,
      Behavior (entryProgForBody program id) { args := args } outcome := by
  have validHere : ValidEntryArgs body (symbols.map (SymVal.eval env)) := by
    rw [same]
    exact valid
  have said := symProgExecTree_entry_behavior found admitted env validHere walked holds
  try dsimp only at said
  rw [same] at said
  let ⟨_, ends, every, result, behaves, _⟩ := said
  exact ⟨ends, every, _, behaves⟩

theorem symbol_of {env : SymEnv} {place : Nat} {bits : BitVec 128}
    (known : env place = .scalar ⟨width, isSigned, bits⟩) (kept : truncateBits width bits = bits) :
    SymVal.eval env (.scalar (.var place width isSigned)) = .scalar ⟨width, isSigned, bits⟩ := by
  dsimp only [SymVal.eval, SymScalar.eval]
  rw [known]
  dsimp only
  rw [truncateBitsComp_eq, kept]

theorem one (found : Trusted.MirSemantics.getElem? program.bodies id = some body)
    (admitted : BodyStaticAdmitted program body = true)
    (takes : takenBy body = [.int width isSigned])
    (walked : symProgExecTree (entryProgForBody program id) [] fuel
      (symProgEntry id body [.scalar (.var 0 width isSigned)]) = some tree)
    (holds : ∀ env first, Reads env (.var 0 width isSigned) width isSigned first →
      Holds (entryProgForBody program id) env isRight [first] tree) :
    Answers program id body isRight := by
  intro args valid
  have matched : checkArgsMatch args [.int width isSigned] = true := by
    rw [← takes]
    exact valid
  let ⟨first, last, sameFirst, validFirst, nothing⟩ := checkArgsMatch_cons_iff.mp matched
  let ⟨bits, isFirst, kept⟩ := checkVal_int_iff.mp validFirst
  have empty := checkArgsMatch_nil_iff.mp nothing
  subst empty
  subst isFirst
  subst sameFirst
  have known : pick [.scalar ⟨width, isSigned, bits⟩] 0 = .scalar ⟨width, isSigned, bits⟩ := rfl
  refine answer (pick [.scalar ⟨width, isSigned, bits⟩]) found admitted walked valid ?_
    (holds _ _ (reads_taken known kept))
  dsimp only [List.map]
  rw [symbol_of known kept]

theorem natural_of {bits : BitVec 128} (kept : truncateBits width bits = bits) :
    decodeScalar ⟨width, false, bits⟩ = Int.ofNat bits.toNat := by
  rw [decodeScalar_unsigned, ← toNat_truncateBits, kept]

theorem two (found : Trusted.MirSemantics.getElem? program.bodies id = some body)
    (admitted : BodyStaticAdmitted program body = true)
    (takes : takenBy body = [.int width false, .int width false])
    (walked : symProgExecTree (entryProgForBody program id) [] fuel
      (symProgEntry id body [.scalar (.var 0 width false), .scalar (.var 1 width false)]) =
        some tree)
    (holds : ∀ env (first second : Nat),
      Reads env (.var 0 width false) width false (Int.ofNat first) →
      Reads env (.var 1 width false) width false (Int.ofNat second) →
      Holds (entryProgForBody program id) env isRight [Int.ofNat first, Int.ofNat second] tree) :
    Answers program id body isRight := by
  intro args valid
  have matched : checkArgsMatch args [.int width false, .int width false] = true := by
    rw [← takes]
    exact valid
  let ⟨first, more, sameFirst, validFirst, afterFirst⟩ := checkArgsMatch_cons_iff.mp matched
  let ⟨second, last, sameSecond, validSecond, nothing⟩ := checkArgsMatch_cons_iff.mp afterFirst
  let ⟨bitsFirst, isFirst, keptFirst⟩ := checkVal_int_iff.mp validFirst
  let ⟨bitsSecond, isSecond, keptSecond⟩ := checkVal_int_iff.mp validSecond
  have empty := checkArgsMatch_nil_iff.mp nothing
  subst empty
  subst isSecond
  subst isFirst
  subst sameSecond
  subst sameFirst
  have knownFirst : pick [.scalar ⟨width, false, bitsFirst⟩, .scalar ⟨width, false, bitsSecond⟩] 0 =
    .scalar ⟨width, false, bitsFirst⟩ := rfl
  have knownSecond : pick [.scalar ⟨width, false, bitsFirst⟩, .scalar ⟨width, false, bitsSecond⟩] 1 =
    .scalar ⟨width, false, bitsSecond⟩ := rfl
  have readsFirst := reads_taken knownFirst keptFirst
  have readsSecond := reads_taken knownSecond keptSecond
  rw [natural_of keptFirst] at readsFirst
  rw [natural_of keptSecond] at readsSecond
  refine answer (pick [.scalar ⟨width, false, bitsFirst⟩, .scalar ⟨width, false, bitsSecond⟩])
    found admitted walked valid ?_ ?_
  · dsimp only [List.map]
    rw [symbol_of knownFirst keptFirst, symbol_of knownSecond keptSecond]
  · dsimp only [List.map, reading]
    rw [natural_of keptFirst, natural_of keptSecond]
    exact holds _ _ _ readsFirst readsSecond

end Calls

end Numbers

end
