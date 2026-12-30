// Original rendered MP3 ambience and stone impacts. Standard HTML audio allows
// playback from an explicit mobile tap even if Web Audio is unavailable.
export function createSound(){
  const $=id=>document.getElementById(id);
  const files={pickup:'pickup',sow:'stone',store:'store',capture:'capture',sweep:'capture',finish:'finish'};
  const makeAudio=(name,volume,loop=false)=>{
    const el=document.createElement('audio');
    el.src=new URL('./audio/'+name+'-v1.mp3',import.meta.url).href;
    el.preload='auto';el.volume=volume;el.loop=loop;el.hidden=true;el.dataset.sound=name;
    document.body.append(el);return el;
  };
  const music=makeAudio('ambience',.6,true);
  const effects=new Map([...new Set(Object.values(files))].map(name=>[name,makeAudio(name,.88)]));
  let fx=true,bgm=true,activated=false,pending=false,blocked=false;
  const report=()=>{
    const el=$('sound-status');if(!el)return;
    el.textContent=blocked?'再生できません。「音を試す」を押してメディア音量をご確認ください。':
      !fx&&!bgm?'消音中':!activated?'最初の操作、または「音を試す」で再生開始':
      bgm&&!music.paused?'BGM 再生中':bgm?'BGM 準備中':'効果音のみ';
  };
  function unlock(){
    activated=true;
    if(bgm&&music.paused&&!pending){
      pending=true;
      // Call play synchronously during a click; do not await another operation first.
      try {const playing=music.play();
        Promise.resolve(playing).then(()=>{pending=false;blocked=false;if(!bgm)music.pause();report();},()=>{pending=false;blocked=true;report();});
      } catch {pending=false;blocked=true;}
    }
    report();
  }
  function sound(kind,store=false){
    if(!fx)return;
    const el=effects.get(store&&kind==='sow'?'store':files[kind]);if(!el)return;
    activated=true;
    try {
      el.currentTime=0;
      // Each effect is a short preloaded media clip; replay on each stone.
      Promise.resolve(el.play()).then(()=>{blocked=false;report();},()=>{blocked=true;report();});
    } catch {blocked=true;report();}
  }
  function setEffect(value){
    fx=value;
    if(!fx)for(const el of effects.values()){el.pause();el.currentTime=0;}
    blocked=false;report();
  }
  function setMusic(value){
    bgm=value;blocked=false;
    if(bgm)unlock();else music.pause();
    report();
  }
  function test(){blocked=false;unlock();sound('sow',true);report();}
  music.addEventListener('playing',()=>{blocked=false;report();});
  music.addEventListener('error',()=>{if(bgm){blocked=true;report();}});
  document.addEventListener('visibilitychange',()=>{
    if(document.hidden)music.pause();
    else if(activated&&bgm)unlock();
  });
  report();
  return {unlock,sound,setEffect,setMusic,test};
}
