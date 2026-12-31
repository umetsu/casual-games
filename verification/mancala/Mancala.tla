---- MODULE Mancala ----
EXTENDS Integers, Sequences, FiniteSets

CONSTANTS Pits, StartBoard, StartTurn, Fault

(* Positions are one-based: side 0 pits, store 0, side 1 pits, store 1.
   Fault is "none" for the model, or one of the deliberately damaged actions. *)
Size == 2 * (Pits + 1)
Players == {0, 1}
Store(p) == (p + 1) * (Pits + 1)
OwnPits(p) == IF p = 0 THEN 1..Pits ELSE (Pits + 2)..(Size - 1)
Other(p) == 1 - p
Opposite(i) == Size - i

SmallStart == <<2, 2, 0, 2, 2, 0>>
(* Reachable standard-board snapshot; the real replay script verifies its
   50 legal preceding moves from the ordinary 48-stone initial position. *)
FullStart == <<0, 0, 0, 1, 2, 0, 23, 1, 1, 1, 1, 0, 0, 18>>

RECURSIVE Total(_)
Total(s) == IF Len(s) = 0 THEN 0 ELSE Head(s) + Total(Tail(s))
InitialTotal == Total(StartBoard)

RECURSIVE Zeros(_)
Zeros(n) == IF n = 0 THEN <<>> ELSE <<0>> \o Zeros(n - 1)

SideTotal(b, p) == Total(SubSeq(b, p * (Pits + 1) + 1, Store(p) - 1))
EmptySide(b) == SideTotal(b, 0) = 0 \/ SideTotal(b, 1) = 0

NextPosition(i) == IF i = Size THEN 1 ELSE i + 1
NextSow(i, p) ==
    LET n == NextPosition(i)
    IN IF n = Store(Other(p)) THEN NextPosition(n) ELSE n

VARIABLES board, turn, phase, hand, actor, cursor,
          beforeCapture, afterCapture, lastEmpty, captured,
          completed, extra, winner

vars == <<board, turn, phase, hand, actor, cursor,
          beforeCapture, afterCapture, lastEmpty, captured,
          completed, extra, winner>>

(* -2 means no winner yet, -1 means a draw. *)
Init ==
    /\ board = StartBoard
    /\ turn = StartTurn
    /\ phase = "ready"
    /\ hand = 0
    /\ actor = StartTurn
    /\ cursor = 0
    /\ beforeCapture = StartBoard
    /\ afterCapture = StartBoard
    /\ lastEmpty = FALSE
    /\ captured = 0
    /\ completed = FALSE
    /\ extra = FALSE
    /\ winner = -2

(* board.ts: availablePits; match.ts: legalMoves; sowing.ts: pickup *)
Pick(i) ==
    /\ phase = "ready"
    /\ i \in OwnPits(turn)
    /\ board[i] > 0
    /\ hand' = board[i]
    /\ board' = [board EXCEPT ![i] = 0]
    /\ phase' = "sowing"
    /\ actor' = turn
    /\ cursor' = i
    /\ beforeCapture' = StartBoard
    /\ afterCapture' = StartBoard
    /\ lastEmpty' = FALSE
    /\ captured' = 0
    /\ completed' = FALSE
    /\ extra' = FALSE
    /\ UNCHANGED <<turn, winner>>

(* sowing.ts: one stone at a time, never the opponent's store.
   Observe whether the landing pit was empty BEFORE the final stone. *)
Sow ==
    /\ phase = "sowing"
    /\ hand > 0
    /\ LET target == NextSow(cursor, actor)
           placed == IF Fault = "stone" \/ (Fault = "negative" /\ hand = 1)
                     THEN 2 ELSE 1
           spent == IF Fault = "negative" /\ hand = 1 THEN 2 ELSE 1
           nextBoard == [board EXCEPT ![target] = @ + placed]
       IN /\ board' = nextBoard
          /\ hand' = hand - spent
          /\ cursor' = target
          /\ phase' = IF hand = 1 THEN "capture" ELSE "sowing"
          /\ beforeCapture' = IF hand = 1 THEN nextBoard ELSE beforeCapture
          /\ lastEmpty' = IF hand = 1 THEN board[target] = 0 ELSE lastEmpty
    /\ UNCHANGED <<turn, actor, afterCapture, captured, completed, extra, winner>>

(* capture.ts: use the post-sowing count and eligible opposite pit.
   The separate invariant below uses the recorded pre-landing fact instead. *)
ResolveCapture ==
    /\ phase = "capture"
    /\ LET eligible ==
             IF cursor \in OwnPits(actor)
             THEN (board[cursor] = 1 \/ Fault = "capture") /\ board[Opposite(cursor)] > 0
                  /\ Fault # "misscapture"
             ELSE FALSE
           count == IF eligible THEN board[cursor] + board[Opposite(cursor)] ELSE 0
           targetStore == IF Fault = "credit" THEN Store(Other(actor)) ELSE Store(actor)
           nextBoard == IF eligible
                        THEN [board EXCEPT ![cursor] = 0,
                                           ![Opposite(cursor)] = 0,
                                           ![targetStore] = @ + count]
                        ELSE board
       IN /\ board' = nextBoard
          /\ afterCapture' = nextBoard
          /\ captured' = count
          /\ phase' = "settle"
    /\ UNCHANGED <<turn, hand, actor, cursor, beforeCapture, lastEmpty,
                   completed, extra, winner>>

(* result.ts: sweep the remaining stones; match.ts: decide the next turn. *)
Continue ==
    /\ phase = "settle"
    /\ (~EmptySide(board) \/ Fault = "finish")
    /\ phase' = "ready"
    /\ turn' = IF cursor = Store(actor) /\ Fault # "turn" THEN actor ELSE Other(actor)
    /\ extra' = (cursor = Store(actor) /\ Fault # "turn")
    /\ completed' = TRUE
    /\ winner' = -2
    /\ UNCHANGED <<board, hand, actor, cursor, beforeCapture, afterCapture, lastEmpty, captured>>

Finish ==
    /\ phase = "settle"
    /\ EmptySide(board)
    /\ Fault # "finish"
    /\ LET first == board[Store(0)] + SideTotal(board, 0)
           second == board[Store(1)] + SideTotal(board, 1)
       IN /\ board' = Zeros(Pits) \o <<first>> \o Zeros(Pits) \o <<second>>
          /\ winner' = IF Fault = "winner"
                       THEN IF first >= second THEN 1 ELSE 0
                       ELSE IF first = second THEN -1 ELSE IF first > second THEN 0 ELSE 1
    /\ phase' = "done"
    /\ turn' = IF cursor = Store(actor) /\ Fault # "turn" THEN actor ELSE Other(actor)
    /\ extra' = FALSE
    /\ completed' = TRUE
    /\ UNCHANGED <<hand, actor, cursor, beforeCapture, afterCapture, lastEmpty, captured>>

Done == /\ phase = "done" /\ UNCHANGED vars
Next == (\E i \in 1..Size : Pick(i)) \/ Sow \/ ResolveCapture \/ Continue \/ Finish \/ Done

(* A: count the stones still in hand, including pickup and every sowing step. *)
StoneConservation == Total(board) + hand = InitialTotal
Nonnegative == /\ board \in [1..Size -> Nat] /\ hand \in Nat

(* B: independently inspect the post-capture snapshot, not the transition's
   terminal flag, and check the completed move including the sweep and winner. *)
TurnAndEnd ==
    IF completed /\ phase \in {"ready", "done"}
    THEN
      IF SideTotal(afterCapture, 0) = 0 \/ SideTotal(afterCapture, 1) = 0
      THEN /\ phase = "done"
           /\ ~extra
           /\ \A p \in Players : \A i \in OwnPits(p) : board[i] = 0
           /\ \A p \in Players :
                 board[Store(p)] = afterCapture[Store(p)] + SideTotal(afterCapture, p)
           /\ winner = IF board[Store(0)] = board[Store(1)] THEN -1
                       ELSE IF board[Store(0)] > board[Store(1)] THEN 0 ELSE 1
      ELSE /\ phase = "ready"
           /\ board = afterCapture
           /\ winner = -2
           /\ extra = (cursor = Store(actor))
           /\ turn = IF cursor = Store(actor) THEN actor ELSE Other(actor)
    ELSE TRUE

(* C: read the fact recorded before landing; compare every cell to the
   pre-capture snapshot and require the precise transfer, or no transfer. *)
CaptureCorrect ==
    IF phase = "settle" \/ completed
    THEN
      LET shouldCapture ==
             IF cursor \in OwnPits(actor) /\ lastEmpty
             THEN beforeCapture[Opposite(cursor)] > 0
             ELSE FALSE
          expectedCount == IF shouldCapture THEN 1 + beforeCapture[Opposite(cursor)] ELSE 0
      IN /\ captured = expectedCount
         /\ \A i \in 1..Size :
              afterCapture[i] =
                IF ~shouldCapture THEN beforeCapture[i]
                ELSE IF i = cursor \/ i = Opposite(cursor) THEN 0
                ELSE IF i = Store(actor) THEN beforeCapture[i] + expectedCount
                ELSE beforeCapture[i]
    ELSE TRUE

====
