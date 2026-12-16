# Builds Project Eclipse weapon/impact sounds from real CC0 Freesound recordings (see manifest.json).
import numpy as np, wave, subprocess, os
SR=44100; W='/tmp/snd2/wav/'; OUT='/tmp/snd2/out/'; os.makedirs(OUT,exist_ok=True)
rng=np.random.default_rng(7)
def load(i):
    w=wave.open(W+i+'.wav'); x=np.frombuffer(w.readframes(w.getnframes()),dtype=np.int16).astype(float)/32768
    return x/ (np.abs(x).max()+1e-9)
def seg(x,start,dur,fi=0.002,fo=None):
    a=int(start*SR); y=x[a:a+int(dur*SR)].copy()
    n=len(y); fo=fo if fo is not None else dur*0.5
    k=max(1,int(fi*SR)); y[:k]*=np.linspace(0,1,k)
    k=min(n,int(fo*SR)); y[n-k:]*=np.linspace(1,0,k)**2
    return y
def filt(x,lo=None,hi=None):
    X=np.fft.rfft(x); f=np.fft.rfftfreq(len(x),1/SR); g=np.ones_like(f)
    if lo: g*=1/(1+(lo/np.maximum(f,1))**4)
    if hi: g*=1/(1+(f/hi)**4)
    return np.fft.irfft(X*g,len(x))
def pitch(x,r):  # resample: r>1 = higher/shorter
    idx=np.arange(0,len(x)-1,r); return np.interp(idx,np.arange(len(x)),x)
def sub(f0,f1,dur,decay):
    t=np.arange(int(dur*SR))/SR; fr=f0*(f1/f0)**(t/dur); ph=2*np.pi*np.cumsum(fr)/SR
    return np.sin(ph)*np.exp(-t/decay)*np.minimum(1,t/0.002)
def tail(x,dur,decay,hi=3000,lo=120):
    t=np.arange(int(dur*SR))/SR; ir=rng.standard_normal(len(t))*np.exp(-t/decay); ir[:int(0.012*SR)]=0
    ir=filt(ir,lo,hi); y=np.convolve(x,ir)[:len(x)+len(ir)]
    return y/(np.abs(y).max()+1e-9)
def mix(*parts,length=None):
    n=max(int(off*SR)+len(p) for p,off,g in parts) if length is None else int(length*SR)
    y=np.zeros(n)
    for p,off,g in parts:
        a=int(off*SR); b=min(n,a+len(p)); y[a:b]+=p[:b-a]*g
    return y
def save(name,y,fade=0.05):
    k=int(fade*SR); y=y.copy(); y[-k:]*=np.linspace(1,0,k)
    y=np.tanh(y/np.abs(y).max()*1.4)/np.tanh(1.4)   # gentle saturation for punch
    y=y/np.abs(y).max()*0.68
    tmp=OUT+name+'.wav'; w=wave.open(tmp,'wb'); w.setnchannels(1); w.setsampwidth(2); w.setframerate(SR)
    w.writeframes((y*32767).astype(np.int16).tobytes()); w.close()
    subprocess.run(['ffmpeg','-loglevel','error','-y','-i',tmp,'-codec:a','libmp3lame','-q:a','3',OUT+name+'.mp3'],check=True)
    print(name,'%.2fs'%(len(y)/SR),os.path.getsize(OUT+name+'.mp3'))

ar=load('427596'); p9=load('427592'); sg=load('427595'); arp=load('427598'); sn=load('816114')
bolt=load('620928'); ar15=load('263513'); case30=load('205126'); sgshell=load('773860')
flesh=load('423301'); head=load('511194'); imp=load('144444'); boom=load('251759'); far=load('264031')
expl=load('235968'); fall=load('504626'); clang=load('435681'); mhit=load('406562'); rico=load('392975')

def gun(name,shot,on,dur,crack_hi,subf,subg,mech,mechg,tl,tlg,rate=1.0,extra=()):
    body=seg(shot,max(0,on-0.004),dur,fo=dur*0.6)
    if rate!=1: body=pitch(body,rate)
    crack=filt(seg(shot,max(0,on-0.002),0.06,fo=0.04),lo=crack_hi)
    s=sub(subf[0],subf[1],0.35,0.09)
    room=tail(seg(shot,max(0,on-0.002),0.25),tl,tl/3.5,hi=2600)
    parts=[(body,0,1.0),(crack,0,0.55),(s,0,subg),(room,0.01,tlg)]
    if mech is not None: parts.append((mech,0.045,mechg))
    parts+=list(extra)
    save(name,mix(*parts))

mech_click=filt(seg(bolt,0.14,0.12,fo=0.08),lo=900)
mech_ar=filt(seg(ar15,1.06,0.14,fo=0.09),lo=700)
gun('gun-rifle',ar,0.08,0.75,2500,(95,45),0.55,mech_ar,0.22,1.1,0.18)
gun('gun-smg',arp,0.03,0.42,3000,(120,55),0.35,mech_click,0.16,0.7,0.12,rate=1.06)
gun('gun-sidearm',p9,0.12,0.55,2800,(130,60),0.4,mech_click,0.2,0.8,0.14)
gun('gun-shotgun',sg,0.06,1.0,1800,(70,34),0.9,filt(seg(bolt,1.0,0.2,fo=0.1),lo=500),0.28,1.4,0.22,
    extra=[(filt(seg(boom,0.09,0.4,fo=0.3),hi=220),0,0.5)])
gun('gun-heavy',sn,0.0,1.1,1500,(60,30),1.0,None,0,1.8,0.25,rate=0.9,
    extra=[(filt(seg(boom,0.09,0.6,fo=0.4),hi=300),0,0.55)])
# Lance: sniper crack with a metallic rail ring.
ring=filt(pitch(seg(clang,0.01,1.2,fo=1.0),0.8),lo=600)
gun('gun-lance',sn,0.0,1.0,2200,(80,38),0.7,None,0,1.6,0.2,extra=[(ring,0.0,0.22)])
# Blaster: pistol shot pitched up with a short metal zing.
zing=filt(pitch(seg(mhit,0.0,0.5,fo=0.4),1.6),lo=1500)
gun('gun-blaster',p9,0.12,0.5,3000,(150,70),0.4,None,0,0.7,0.14,rate=1.12,extra=[(zing,0,0.3)])
# Fusion: a rifle crack over a short close explosion.
gun('gun-fusion',ar,0.08,0.6,2200,(90,40),0.6,None,0,1.0,0.2,rate=1.15,extra=[(seg(boom,0.09,0.5,fo=0.4),0.0,0.45)])

# Explosion: close punchy boom + far rolling tail + sub.
save('blast',mix((seg(boom,0.08,2.2,fo=1.6),0,1.0),(filt(seg(far,0.0,3.0,fo=2.0),hi=900),0.05,0.5),(sub(55,28,1.2,0.35),0,0.8)))
# Armor: bullet on metal plate + short metallic ring.
save('armor-hit',mix((filt(seg(imp,0.02,0.18,fo=0.12),lo=400),0,1.0),(filt(seg(mhit,0.0,0.35,fo=0.3),lo=900),0.005,0.45)))
save('armor-break',mix((seg(clang,0.0,1.2,fo=0.9),0,0.8),(filt(seg(imp,0.36,0.5,fo=0.3),lo=300),0.02,0.8),(sub(90,40,0.4,0.12),0,0.5)))
# New: flesh hits, headshot crit, body fall death, shell casings, reload, ricochet.
for i,o in enumerate([0.13,0.48,0.82]): save('flesh-hit-%d'%(i+1),seg(flesh,o-0.01,0.28,fo=0.2))
save('crit-hit',mix((seg(head,0.06,0.5,fo=0.35),0,1.0),(filt(seg(mhit,0.0,0.3,fo=0.25),lo=1800),0,0.25)))
save('enemy-death',mix((seg(fall,0.38,1.1,fo=0.7),0,1.0),(sub(70,32,0.6,0.18),0.04,0.6),(tail(seg(fall,0.4,0.2),0.6,0.15,hi=1500),0.03,0.15)))
for i,o in enumerate([2.9,5.18,7.08]): save('shell-casing-%d'%(i+1),seg(case30,o-0.01,0.55,fo=0.35))
save('shell-shotgun',seg(sgshell,0.0,0.9,fo=0.5))

save('ricochet',seg(rico,0.0,0.7,fo=0.4))
