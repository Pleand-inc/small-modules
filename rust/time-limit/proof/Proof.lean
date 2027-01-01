module
prelude
public import Expected
import Spec
import OneAnswer
import Bodies
import Numbers

namespace Proof

open Trusted.MirAst Trusted.MirSemantics Anneal.MirWp Anneal.InitLemmas
open Anneal.MirSymExec Anneal.MirSymExecCall Anneal.MirSymExec.SymTree
open Spec OneAnswer Bodies Numbers

set_option maxRecDepth 100000

def first : SymScalar := .var 0 .i64 false

def second : SymScalar := .var 1 .i64 false

def latest : SymScalar := .lit (unsigned .i64 18446744073709551615)

theorem not_below_itself (value : Int) : ¬ value < value := int_not_lt_of_ge (int_le_refl value)

theorem walked_is_a_length :
    symProgExecTree (entryProgForBody Captured.program 0) [] 100
      (symProgEntry 0 Captured.body_0 [.scalar (.var 0 .i64 true)]) = some
      (.splitBool (.cmp .lt (.var 0 .i64 true) (.lit (signed .i64 0)))
        (givesTest (.cmp .le (.var 0 .i64 true) (.lit (signed .i64 2147483647))))
        (givesTruth false)) := by
  first | exact rfl | (conv => lhs; reduce)

theorem right_is_a_length : Answers Captured.program 0 Captured.body_0 Spec.lengthIsRight := by
  refine one rfl rfl rfl walked_is_a_length fun env value reads => ?_
  refine parts (is_below reads (reads_signed_literal (by decide))) (fun notBelow => ?_)
    (fun below => ?_)
  · exact ends_with_test (is_at_most reads (reads_signed_literal (by decide)))
      (fun tooLong => ⟨fun _ => rfl, fun both => absurd both.2 tooLong, fun _ => rfl⟩)
      (fun within => ⟨fun below => absurd below notBelow, fun _ => rfl,
        fun above => absurd above (int_not_lt_of_ge within)⟩)
  · exact ends_with_false
      ⟨fun _ => rfl, fun both => absurd below (int_not_lt_of_ge both.1), fun _ => rfl⟩

theorem walked_moved_on :
    symProgExecTree (entryProgForBody Captured.program 1) [] 100
      (symProgEntry 1 Captured.body_1 [.scalar first, .scalar second]) = some
      (.splitBool (.cmp .gt second (.binOp .sub latest first))
        (givesWhatReads (.binOp .add first second))
        (gives (unsigned .i64 18446744073709551615))) := by
  first | exact rfl | (conv => lhs; reduce)

theorem right_moved_on : Answers Captured.program 1 Captured.body_1 Spec.movedIsRight := by
  refine two rfl rfl rfl walked_moved_on fun env time length readsTime readsLength => ?_
  have within : time ≤ 18446744073709551615 := Nat.le_of_lt_succ (small_of readsTime)
  have left := reads_difference (reads_literal (by decide)) readsTime within
  have whole : time + (18446744073709551615 - time) = 18446744073709551615 :=
    (Nat.add_comm _ _).trans (Nat.sub_add_cancel within)
  refine parts (is_above readsLength left) (fun fits => ?_) (fun past => ?_)
  · have inside : length ≤ 18446744073709551615 - time :=
      Nat.le_of_not_lt (fun past => fits ((int_ofNat_lt_iff _ _).mpr past))
    have sum : time + length ≤ 18446744073709551615 :=
      Nat.le_trans (Nat.add_le_add_left inside time) (Nat.le_of_eq whole)
    exact ends_with_what_reads (reads_sum readsTime readsLength (Nat.lt_succ_of_le sum))
      ⟨fun _ => rfl,
        fun past => absurd ((int_ofNat_lt_iff _ _).mp past) (Nat.not_lt_of_ge sum)⟩
  · have sum : 18446744073709551615 < time + length :=
      Nat.lt_of_le_of_lt (Nat.le_of_eq whole.symm)
        (Nat.add_lt_add_left ((int_ofNat_lt_iff _ _).mp past) time)
    exact ends_with (decoded (by decide))
      ⟨fun fits => absurd sum (Nat.not_lt_of_ge ((int_ofNat_le_iff _ _).mp fits)), fun _ => rfl⟩

theorem walked_is_reached :
    symProgExecTree (entryProgForBody Captured.program 2) [] 100
      (symProgEntry 2 Captured.body_2 [.scalar first, .scalar second]) = some
      (givesTest (.cmp .le first second)) := by
  first | exact rfl | (conv => lhs; reduce)

theorem right_is_reached : Answers Captured.program 2 Captured.body_2 Spec.reachedIsRight := by
  refine two rfl rfl rfl walked_is_reached fun env finish time readsFinish readsTime => ?_
  exact ends_with_test (is_at_most readsFinish readsTime)
    (fun isOpen => ⟨fun ended => absurd ended isOpen, fun _ => rfl⟩)
    (fun ended => ⟨fun _ => rfl, fun isOpen => absurd isOpen (int_not_lt_of_ge ended)⟩)

theorem walked_order_of_ends :
    symProgExecTree (entryProgForBody Captured.program 3) [] 100
      (symProgEntry 3 Captured.body_3 [.scalar first, .scalar second]) = some
      (.splitBool (.cmp .lt first second)
        (.splitBool (.cmp .gt first second)
          (gives (signed .i32 0))
          (gives (signed .i32 1)))
        (gives (signed .i32 4294967295))) := by
  first | exact rfl | (conv => lhs; reduce)

theorem minus_one : decodeScalar (signed .i32 4294967295) = Int.negSucc 0 :=
  decodeScalar_signed_of_ge_half (w := .i32) (b := BitVec.ofNat 128 4294967295) (by decide)
    (by decide)

theorem right_order_of_ends : Answers Captured.program 3 Captured.body_3 Spec.orderIsRight := by
  refine two rfl rfl rfl walked_order_of_ends fun env one other readsOne readsOther => ?_
  refine parts (is_below readsOne readsOther) (fun notBefore => ?_) (fun before => ?_)
  · refine parts (is_above readsOne readsOther) (fun notAfter => ?_) (fun after => ?_)
    · exact ends_with (decoded_signed (by decide))
        ⟨fun before => absurd before notBefore, fun after => absurd after notAfter, fun _ => rfl⟩
    · exact ends_with (decoded_signed (by decide))
        ⟨fun before => absurd before notBefore, fun _ => rfl,
          fun same => absurd (same ▸ after) (not_below_itself _)⟩
  · exact ends_with minus_one
      ⟨fun _ => rfl,
        fun after => absurd ((int_ofNat_lt_iff _ _).mp after)
          (Nat.lt_asymm ((int_ofNat_lt_iff _ _).mp before)),
        fun same => absurd (same ▸ before) (not_below_itself _)⟩

theorem walked_passed_between :
    symProgExecTree (entryProgForBody Captured.program 4) [] 100
      (symProgEntry 4 Captured.body_4 [.scalar first, .scalar second]) = some
      (.splitBool (.cmp .lt second first)
        (givesWhatReads (.binOp .sub second first))
        (gives (unsigned .i64 0))) := by
  first | exact rfl | (conv => lhs; reduce)

theorem right_passed_between : Answers Captured.program 4 Captured.body_4 Spec.passedIsRight := by
  refine two rfl rfl rfl walked_passed_between fun env start now readsStart readsNow => ?_
  refine parts (is_below readsNow readsStart) (fun notBefore => ?_) (fun before => ?_)
  · have within : start ≤ now :=
      Nat.le_of_not_lt (fun before => notBefore ((int_ofNat_lt_iff _ _).mpr before))
    have back : start + (now - start) = now :=
      (Nat.add_comm _ _).trans (Nat.sub_add_cancel within)
    exact ends_with_what_reads (reads_difference readsNow readsStart within)
      ⟨fun _ => congrArg Int.ofNat back, fun before => absurd before notBefore⟩
  · exact ends_with (decoded (by decide))
      ⟨fun within => absurd ((int_ofNat_lt_iff _ _).mp before)
          (Nat.not_lt_of_ge ((int_ofNat_le_iff _ _).mp within)),
        fun _ => rfl⟩

theorem walked_is_kept_exact :
    symProgExecTree (entryProgForBody Captured.program 5) [] 100
      (symProgEntry 5 Captured.body_5 [.scalar first]) = some
      (givesTest (.cmp .le first (.lit (unsigned .i64 9007199254740991)))) := by
  first | exact rfl | (conv => lhs; reduce)

theorem right_is_kept_exact : Answers Captured.program 5 Captured.body_5 Spec.exactIsRight := by
  refine one rfl rfl rfl walked_is_kept_exact fun env time reads => ?_
  exact ends_with_test (is_at_most reads (reads_literal (by decide)))
    (fun past => ⟨fun exact => absurd exact past, fun _ => rfl⟩)
    (fun exact => ⟨fun _ => rfl, fun past => absurd past (int_not_lt_of_ge exact)⟩)

theorem all_kept :
    Keeps Captured.program Spec.isALength ∧
      Keeps Captured.program Spec.movedOn ∧
      Keeps Captured.program Spec.isReached ∧
      Keeps Captured.program Spec.orderOfEnds ∧
      Keeps Captured.program Spec.passedBetween ∧
      Keeps Captured.program Spec.isKeptExact :=
  ⟨⟨0, Captured.body_0, rfl, rfl, rfl, rfl, right_is_a_length⟩,
    ⟨1, Captured.body_1, rfl, rfl, rfl, rfl, right_moved_on⟩,
    ⟨2, Captured.body_2, rfl, rfl, rfl, rfl, right_is_reached⟩,
    ⟨3, Captured.body_3, rfl, rfl, rfl, rfl, right_order_of_ends⟩,
    ⟨4, Captured.body_4, rfl, rfl, rfl, rfl, right_passed_between⟩,
    ⟨5, Captured.body_5, rfl, rfl, rfl, rfl, right_is_kept_exact⟩⟩

public theorem verify : Expected.claim :=
  ⟨rfl, rfl, rfl, rfl, rfl, rfl,
    each_verified ⟨sound_of rfl right_is_a_length, sound_of rfl right_moved_on,
      sound_of rfl right_is_reached, sound_of rfl right_order_of_ends,
      sound_of rfl right_passed_between, sound_of rfl right_is_kept_exact, True.intro⟩,
    all_kept,
    ⟨one_is_a_length, one_moved_on, one_is_reached, one_order_of_ends, one_passed_between,
      one_is_kept_exact⟩⟩

end Proof
