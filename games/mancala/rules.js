// Kalah board: player 1 pits 0–5, store 6; player 2 pits 7–12, store 13.
export const store = p => p === 0 ? 6 : 13;
export const pits = p => Array.from({length: 6}, (_, i) => i + p * 7);
export function initial(stones = 4) {
  const board = Array(14).fill(stones); board[6] = board[13] = 0;
  return {board, turn: 0, over: false, winner: null, last: null};
}
export const legal = state => state.over ? [] : pits(state.turn).filter(i => state.board[i] > 0);
function applyMove(state, start, steps) {
  if (!legal(state).includes(start)) throw new Error('Invalid move');
  const board = [...state.board], player = state.turn, own = store(player);
  let count = board[start], i = start;
  board[start] = 0;
  const record = (kind, target, extra={}) => { if(steps) steps.push({kind,target,board:[...board],remaining:count,...extra}); };
  record("pickup",start);
  while (count > 0) {
    i = (i + 1) % 14;
    if (i === store(1-player)) continue;
    board[i]++; count--; record("sow",i);
  }
  let captured = 0;
  if (pits(player).includes(i) && board[i] === 1 && board[12-i] > 0) {
    captured = board[12-i] + 1;
    board[own] += captured; board[i] = board[12-i] = 0;
    record("capture",own,{captured,from:[i,12-i]});
  }
  const extra = i === own;
  const over = [0,1].some(p => pits(p).every(j => board[j] === 0));
  let winner = null;
  if (over) {
    for (const p of [0,1]) for (const j of pits(p)) {
      board[store(p)] += board[j]; board[j] = 0;
    }
    record("sweep",null);
    winner = board[6] === board[13] ? -1 : board[6] > board[13] ? 0 : 1;
  }
  return {board, turn: extra ? player : 1-player, over, winner,
    last: {player, start, end: i, captured, extra: extra && !over}};
}
export function move(state,start) {return applyMove(state,start);}
export function traceMove(state,start) {const steps=[];const result=applyMove(state,start,steps);return {steps,result};}
function evaluate(s,p) {
  if(s.over) return s.winner === p ? 1000 + s.board[store(p)] : s.winner === -1 ? 0 : -1000 - s.board[store(1-p)];
  return (s.board[store(p)]-s.board[store(1-p)])*6 +
    (pits(p).reduce((sum,i)=>sum+s.board[i],0)-pits(1-p).reduce((sum,i)=>sum+s.board[i],0))*0.25;
}
function search(s,p,depth) {
  if(s.over || depth === 0) return evaluate(s,p);
  const scores = legal(s).map(i=>search(move(s,i),p,depth-1));
  return s.turn === p ? Math.max(...scores) : Math.min(...scores);
}
export function cpuMove(s,depth=3) {
  const choices = legal(s);
  if(!choices.length) return null;
  return choices.reduce((best,i)=>search(move(s,i),s.turn,depth-1)>search(move(s,best),s.turn,depth-1)?i:best);
}
