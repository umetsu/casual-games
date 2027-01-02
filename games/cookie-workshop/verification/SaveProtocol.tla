---- MODULE SaveProtocol ----
EXTENDS Integers, Sequences, FiniteSets

CONSTANT Fault
Tabs == 1..2
Actions == 1..4
Times == 0..1
(* 保存状態: 所持枚数、累計、手伝いのレベル、保存時刻（秒）。
   実装の他設備・端数・上限はこの有限モデルの対象外。 *)
Initial == <<15, 15, 0, 0>>
Price(level) == IF level = 0 THEN 15 ELSE 25
Apply(s, action, time) ==
    IF action = 4 THEN <<0, 0, 0, time>>
    ELSE
        LET at == IF time > s[4] THEN time ELSE s[4]
            produced == (at - s[4]) * s[3]
            cookies == s[1] + produced
            baked == s[2] + produced
            purchased == action = 3 /\ cookies >= Price(s[3])
        IN IF action = 1 THEN <<cookies + 1, baked + 1, s[3], at>>
           ELSE IF purchased THEN <<cookies - Price(s[3]), baked, s[3] + 1, at>>
           ELSE <<cookies, baked, s[3], at>>

VARIABLES saved, expected, pending, snapshot, cached, steps, last
vars == <<saved, expected, pending, snapshot, cached, steps, last>>
Busy == {t \in Tabs : pending[t][1] # 0}

Init ==
    /\ saved = Initial
    /\ expected = Initial
    /\ pending = <<<<0, 0>>, <<0, 0>>>>
    /\ snapshot = <<Initial, Initial>>
    /\ cached = <<Initial, Initial>>
    /\ steps = 0
    /\ last = <<Initial, 0, 0>>

(* Web Locks の排他取得後に共有保存を読む。故障版だけ古いタブ内の状態を使う。 *)
Read(t, action, time) ==
    /\ t \notin Busy
    /\ steps + Cardinality(Busy) < 3
    /\ (Busy = {} \/ Fault = "unlocked")
    /\ pending' = [pending EXCEPT ![t] = <<action, time>>]
    /\ snapshot' = [snapshot EXCEPT ![t] = IF Fault = "stale" THEN cached[t] ELSE saved]
    /\ UNCHANGED <<saved, expected, cached, steps, last>>

(* 同じ排他区間で更新し保存する。逐次仕様 expected は常に直前の正しい保存から計算する。 *)
Commit(t) ==
    /\ t \in Busy
    /\ saved' = Apply(snapshot[t], pending[t][1], pending[t][2])
    /\ expected' = Apply(expected, pending[t][1], pending[t][2])
    /\ cached' = [cached EXCEPT ![t] = saved']
    /\ pending' = [pending EXCEPT ![t] = <<0, 0>>]
    /\ steps' = steps + 1
    /\ last' = <<saved, pending[t][1], pending[t][2]>>
    /\ UNCHANGED snapshot

Next ==
    \/ \E t \in Tabs, action \in Actions, time \in Times: Read(t, action, time)
    \/ \E t \in Tabs: Commit(t)
    \/ /\ steps = 3
       /\ UNCHANGED vars

(* 購入や明示リセットによる減少は正常。直列仕様との完全一致で喪失・重複を検出する。 *)
SaveConsistent == saved = expected
Nonnegative == /\ saved[1] >= 0
               /\ saved[1] <= saved[2]
====
