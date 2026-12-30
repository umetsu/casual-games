"""Render the game's original ambient loop and stone impacts; requires numpy/ffmpeg."""
from pathlib import Path
import numpy as np
import subprocess, tempfile, wave

RATE=22050
OUT=Path(__file__).resolve().parents[1]/"games/mancala/assets/audio"
OUT.mkdir(exist_ok=True)
rng=np.random.default_rng(1903)
def add(dst,start,signal):
    offset=round(start*RATE); end=min(len(dst),offset+len(signal))
    if end>offset:dst[offset:end]+=signal[:end-offset]
def tone(midi,duration,amplitude,attack,release):
    t=np.arange(round(duration*RATE))/RATE
    f=440*2**((midi-69)/12)
    env=np.minimum(t/attack,1)*np.minimum((duration-t)/release,1)
    return amplitude*np.maximum(0,env)*(np.sin(2*np.pi*f*t)+.09*np.sin(2*np.pi*f*2*t))
def mp3(name,data,bitrate="48k"):
    data=np.clip(data,-1,1)
    with tempfile.TemporaryDirectory() as d:
        p=Path(d)/"sound.wav"
        with wave.open(str(p),"wb") as out:
            out.setparams((1,2,RATE,0,"NONE","not compressed"))
            out.writeframes((data*32767).astype("<i2").tobytes())
        subprocess.run(["ffmpeg","-hide_banner","-loglevel","error","-y","-i",str(p),"-codec:a","libmp3lame","-b:a",bitrate,str(OUT/(name+".mp3"))],check=True)
chords=[[48,55,62,64],[45,52,59,60],[41,48,55,57],[43,50,57,62],
        [48,55,60,67],[45,52,55,64],[41,48,57,60],[43,50,55,62]]
ornaments=[[76,None,74,None],[72,None,71,None],[69,None,72,None],[74,None,None,67],
           [72,None,79,None],[76,None,None,71],[69,None,72,None],[74,None,67,None]]
beat=1.06
bg=np.zeros(round(32*beat*RATE))
for bar,chord in enumerate(chords):
    for i,n in enumerate(chord):add(bg,bar*4*beat+i*.035,tone(n,3.75,.055,.58,1.35))
    for i,n in enumerate(ornaments[bar]):
        if n is not None:add(bg,(bar*4+i)*beat+.055,tone(n,1.5,.045,.08,1.05))
for d,level in [(0.12,.14),(0.24,.055)]:
    delay=round(d*RATE);bg[delay:]+=bg[:-delay].copy()*level
fade=round(.10*RATE);bg[:fade]*=np.linspace(0,1,fade);bg[-fade:]*=np.linspace(1,0,fade)
bg*=.64/max(abs(bg))
mp3("ambience-v1",bg,"48k")
def knock(store=False,energy=1):
    t=np.arange(round(.15*RATE))/RATE
    noise=rng.uniform(-1,1,len(t))
    edge=np.concatenate([[0],np.diff(noise)])*.10*np.exp(-t*70)
    f=245 if store else 380
    modes=(.27*np.sin(2*np.pi*f*t)*np.exp(-t*42)+.09*np.sin(2*np.pi*(710 if store else 970)*t)*np.exp(-t*76))
    env=np.minimum(1,t*400)*np.minimum(1,(.15-t)*120)
    return energy*(edge+modes)*np.clip(env,0,1)
for name,pattern in [
    ("pickup-v1",[(0,False,.62),(.065,False,.4)]),
    ("stone-v1",[(0,False,1)]),
    ("store-v1",[(0,True,1)]),
    ("capture-v1",[(0,True,1),(.095,False,.8),(.19,True,.55)]),
    ("finish-v1",[(0,True,.8),(.15,True,.5)])]:
    result=np.zeros(round((pattern[-1][0]+.18)*RATE))
    for t,store,level in pattern:add(result,t,knock(store,level))
    mp3(name,result,"32k")
