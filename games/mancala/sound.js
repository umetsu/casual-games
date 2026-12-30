// Original procedural audio: quiet ambient instrument tones + tactile wood/stone impacts.
// No external assets, network calls or audio recording are used.
const chords = [[48,55,62,64],[45,52,59,60],[41,48,55,57],[43,50,57,62],
                [48,55,60,67],[45,52,55,64],[41,48,57,60],[43,50,55,62]];
const ornaments = [[76,null,74,null],[72,null,71,null],[69,null,72,null],[74,null,null,67],
                   [72,null,79,null],[76,null,null,71],[69,null,72,null],[74,null,67,null]];
const frequency = midi=>440*2**((midi-69)/12);
const clamp = x=>Math.max(0.0001,x);
export function createSound(){
  let ctx, master, effectsBus, musicBus, noise, timer=null, next=0, beat=0, fx=true, bgm=true;
  let musicVoices=new Set();
  function initialize(){
    const Audio=window.AudioContext||window.webkitAudioContext;
    if(!Audio)return false;
    ctx=new Audio();
    master=ctx.createGain(); effectsBus=ctx.createGain(); musicBus=ctx.createGain();
    master.gain.value=.75;effectsBus.gain.value=fx?.65:0;musicBus.gain.value=bgm?.24:0;
    effectsBus.connect(master);musicBus.connect(master);master.connect(ctx.destination);
    noise=ctx.createBuffer(1,Math.round(ctx.sampleRate*.12),ctx.sampleRate);
    const samples=noise.getChannelData(0);let seed=1029;
    for(let i=0;i<samples.length;i++){seed=(seed*1664525+1013904223)>>>0;samples[i]=seed/2147483648-1;}
    return true;
  }
  function tone(bus,hz,t,length,level,type='sine',attack=.008,decay=length,track=false){
    const osc=ctx.createOscillator(),gain=ctx.createGain();
    osc.type=type;osc.frequency.value=hz;
    gain.gain.setValueAtTime(.0001,t);
    gain.gain.exponentialRampToValueAtTime(clamp(level),t+attack);
    gain.gain.exponentialRampToValueAtTime(.0001,t+Math.max(attack+.01,decay));
    osc.connect(gain);gain.connect(bus);
    if(track)musicVoices.add(osc);
    osc.onended=()=>{musicVoices.delete(osc);osc.disconnect();gain.disconnect();};
    osc.start(t);osc.stop(t+length+.02);
  }
  function knock(t,hardness=1,store=false){
    const source=ctx.createBufferSource(), filter=ctx.createBiquadFilter(), gain=ctx.createGain();
    source.buffer=noise; filter.type='bandpass';filter.frequency.value=store?820:1400+180*hardness;filter.Q.value=.85;
    gain.gain.setValueAtTime(.0001,t);gain.gain.exponentialRampToValueAtTime(.14*hardness,t+.003);gain.gain.exponentialRampToValueAtTime(.0001,t+.07);
    source.connect(filter);filter.connect(gain);gain.connect(effectsBus);
    source.onended=()=>{source.disconnect();filter.disconnect();gain.disconnect();};
    source.start(t);source.stop(t+.085);
    tone(effectsBus,store?245:355+hardness*36,t,.095,.078*hardness,'sine',.003,.08);
    tone(effectsBus,store?710:970,t,.05,.025*hardness,'sine',.002,.043);
  }
  function sound(kind,store=false){
    if(!fx||ctx?.state!=='running'||document.hidden)return;
    const t=ctx.currentTime+.008;
    switch(kind){
      case 'pickup': knock(t,.42);knock(t+.055,.35);break;
      case 'sow': knock(t,.83+(Math.random()-.5)*.18,store);break;
      case 'capture': knock(t,1,true);knock(t+.10,.72);knock(t+.19,.55,true);break;
      case 'sweep': knock(t,.8,true);knock(t+.11,.6,true);break;
      case 'finish': knock(t,.65,true);tone(effectsBus,190,t+.02,.32,.055,'sine',.02,.30);break;
      default: break;
    }
  }
  function musicTick(){
    if(!bgm||ctx?.state!=='running'||document.hidden)return;
    const now=ctx.currentTime;
    if(next<now-.3)next=now+.05;
    while(next<now+.22){
      const bar=Math.floor(beat/4)%chords.length, index=beat%4;
      if(index===0){
        chords[bar].forEach((note,i)=>{
          tone(musicBus,frequency(note),next+i*.035,3.75,.09/(i===0?1:1.3),'sine',.55,3.6,true);
        });
      }
      const note=ornaments[bar][index];
      if(note!==null){
        const hz=frequency(note);
        tone(musicBus,hz,next+.055,1.6,.06,'sine',.075,1.48,true);
        tone(musicBus,hz*2,next+.055,.65,.012,'sine',.045,.55,true);
      }
      beat=(beat+1)%(chords.length*4);next+=1.06;
    }
  }
  function musicStart(){
    if(timer!==null||!bgm||document.hidden||ctx?.state!=='running')return;
    beat=0;next=ctx.currentTime+.08;musicTick();timer=setInterval(musicTick,150);
  }
  function musicStop(){
    clearInterval(timer);timer=null;
    for(const voice of musicVoices){try{voice.stop();}catch{}}musicVoices.clear();
  }
  async function unlock(){
    try {
      if(!fx&&!bgm)return;
      if(!ctx&&!initialize())return;
      if(ctx.state!=='running')await ctx.resume();
      musicStart();
    } catch { /* Audio is optional; gameplay remains available on unsupported browsers. */ }
  }
  function setEffect(value){fx=value;if(ctx)effectsBus.gain.setTargetAtTime(value?.65:0,ctx.currentTime,.025);if(value)void unlock();}
  function setMusic(value){
    bgm=value;
    if(ctx)musicBus.gain.setTargetAtTime(value?.24:0,ctx.currentTime,.08);
    if(value)void unlock();else musicStop();
  }
  function visibility(){
    if(document.hidden){musicStop();if(ctx?.state==='running')void ctx.suspend().catch(()=>{});}
    else if(ctx)void unlock();
  }
  document.addEventListener('visibilitychange',visibility);
  return {unlock,sound,setEffect,setMusic};
}
