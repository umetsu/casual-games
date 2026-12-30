import {initial,legal,move,cpuMove,store} from './rules.js';
const $ = id=>document.getElementById(id);
let state=initial(), mode='cpu', timer=null;
const elements=new Map();
function names(){return mode==='cpu'?['あなた','CPU']:['プレイヤー1','プレイヤー2'];}
function cell(i,col,row,isStore=false){
 const el=document.createElement(isStore?'div':'button');
 if(!isStore){el.type='button';el.className='pit';el.addEventListener('click',()=>play(i));}
 else el.className='store';
 el.dataset.pit=i; el.style.gridColumn=col;
 if(!isStore)el.style.gridRow=row;
 const count=document.createElement('span');count.className='count';
 const stones=document.createElement('span');stones.className='stones';stones.setAttribute('aria-hidden','true');
 el.append(count,stones);
 $('board').append(el);elements.set(i,{el,count,stones,isStore});
}
cell(13,1,1,true); for(let i=12;i>=7;i--)cell(i,14-i,1); for(let i=0;i<6;i++)cell(i,i+2,2);cell(6,8,1,true);
function render(){
 const n=names(), allowed=legal(state), waiting=mode==='cpu'&&state.turn===1&&!state.over;
 $('name1').textContent=n[0];$('name2').textContent=n[1];
 $('top-label').textContent=n[1]+' 側 ←';$('bottom-label').textContent=n[0]+' 側 →';
 $('score1').textContent=state.board[6];$('score2').textContent=state.board[13];
 $('turn').textContent=state.over?'対戦終了':waiting?'CPUが考えています…':n[state.turn]+'の番';
 for(const [i,{el,count,stones,isStore}] of elements){
   const owner=i<7?0:1, num=state.board[i];
   count.textContent=num;el.setAttribute('aria-label',n[owner]+' '+(isStore?'貯蔵庫':'くぼみ '+(i-owner*7+1))+'：'+num+'個');
   if(!isStore)el.disabled=waiting||!allowed.includes(i);
   el.classList.toggle('last',state.last?.end===i);
   const dots=Array.from({length:Math.min(num,12)},()=>{const dot=document.createElement('i');dot.className='stone';return dot;});
   stones.replaceChildren(...dots);
 }
 const last=state.last;
 $('event').textContent=!last?'手前のくぼみを選んで、石を反時計回りにまきましょう。':
   state.over?'全ての石を貯蔵庫に集めました。':last.captured?n[last.player]+'が '+last.captured+' 個の石を獲得！':last.extra?n[last.player]+'はもう一度！':'石をまきました。';
 $('finish').hidden=!state.over;
 if(state.over)$('result').textContent=state.winner===-1?'引き分け！':n[state.winner]+'の勝ち！';
}
function play(i,computer=false){
 if(state.over||(!computer&&mode==='cpu'&&state.turn===1)||!legal(state).includes(i))return;
 state=move(state,i);render();schedule();
}
function schedule(){
 clearTimeout(timer);
 if(mode==='cpu'&&!state.over&&state.turn===1)timer=setTimeout(()=>play(cpuMove(state),true),500);
}
function reset(){clearTimeout(timer);state=initial();render();}
$('mode').addEventListener('change',e=>{mode=e.target.value;reset();});
$('reset').addEventListener('click',reset);$('again').addEventListener('click',reset);render();
