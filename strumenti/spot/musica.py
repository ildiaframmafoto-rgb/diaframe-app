"""Musica originale dello spot: pianoforte, archi, pizzicati e pochi rumori. 60 secondi, 80 battiti al minuto, re maggiore."""
import numpy as np,sys,wave
SR=48000;N=60*SR;mix=np.zeros((N+SR*6,2));rev=np.zeros_like(mix);rg=np.random.default_rng(4)
f=lambda m:440*2**((m-69)/12)
def put(x,t,g=1,pan=0,r=.3):
    i=int(t*SR);
    if i<0 or i>=N:return
    x=x[:len(mix)-i];s=np.stack([x*np.cos((pan+1)*np.pi/4),x*np.sin((pan+1)*np.pi/4)],1)*g*1.3;mix[i:i+len(x)]+=s;rev[i:i+len(x)]+=s*r
def piano(m,v=.5,d=4):
    t=np.arange(int(d*SR))/SR;F=f(m);x=np.zeros_like(t)
    for n in range(1,11):
        fn=F*n*np.sqrt(1+.0004*n*n)
        if fn>9000:break
        a=v**(.25*n)/n**1.35
        for det in(-.4,.5):x+=a*.5*np.sin(2*np.pi*(fn+det*.35)*t+n)*np.exp(-t*(.55+.32*n)*(F/262)**.4)
    x*=1-np.exp(-t*240);h=rg.standard_normal(len(t))*np.exp(-t*75);h=np.convolve(h,np.ones(50)/50,'same');x+=h*.10
    return x*v*np.minimum(1,(d-t)*4)
def pad(ms,d,a=1.2,r=1.5,br=1.):
    t=np.arange(int((d+r)*SR))/SR;x=np.zeros_like(t)
    for m in ms:
        for det in(-.09,-.03,.04,.1):
            F=f(m+det*.6);ph=rg.random()*6.28
            for n in range(1,8):
                if F*n<6500:x+=np.sin(2*np.pi*F*n*t+ph*n+.5*np.sin(2*np.pi*(4.8+det)*t)*.3*n*.4)/n**(2.1-.5*br)
    e=np.minimum(1,t/a)**1.5*np.clip((d+r-t)/r,0,1);return x*e*.05
def pizz(m,v=.5):
    n=int(1.1*SR);F=f(m);t=np.arange(n)/SR;x=sum(np.sin(2*np.pi*F*k*t)*np.exp(-t*(5+3.2*k))/k**1.2 for k in range(1,8));return x*v*(1-np.exp(-t*900))
def basso(m,d,v=.5):
    t=np.arange(int(d*SR))/SR;F=f(m);return v*(np.sin(2*np.pi*F*t)+.35*np.sin(4*np.pi*F*t)+.12*np.sin(6*np.pi*F*t))*np.minimum(1,t*60)*np.minimum(1,(d-t)*9)*np.exp(-t*.5)
def cassa(v=.6):
    t=np.arange(int(.45*SR))/SR;return v*np.sin(2*np.pi*(46*t+9*(1-np.exp(-t*28))/2.2))*np.exp(-t*9)
def rum(d,lo,hi):
    n=int(d*SR);X=np.fft.rfft(rg.standard_normal(n));q=np.fft.rfftfreq(n,1/SR);X*=np.exp(-((np.log2(np.maximum(q,1))-np.log2(np.sqrt(lo*hi)))/(np.log2(hi/lo)/2))**2);x=np.fft.irfft(X,n);return x/np.abs(x).max()
def schiocco(v=.2):
    n=int(.16*SR);t=np.arange(n)/SR;return rum(.16,1500,6000)[:n]*np.exp(-t*42)*v
B=.75
CH=[(50,[62,66,69,73]),(47,[62,66,69,71]),(43,[62,67,71,74]),(45,[61,64,69,74])]   # Re, Si-, Sol, La
# 0-9: pianoforte solo, melodia da bambino
mel=[(0.6,78),(1.5,81),(2.25,78),(3,74),(3.75,76),(4.5,78),(5.25,74),(6,79),(6.75,78),(7.5,76),(8.25,73)]
for t,m in mel:put(piano(m,.5),t,.42,.15,.55)
for i in range(3):
    b,c=CH[i];put(piano(b,.4,5),i*3+.0 if i else .6,.42,-.2,.5)
    for j,m in enumerate(c[:3]):put(piano(m,.28),i*3+.75*(j+1),.26,-.1,.5)
put(pad([62,69],7,3,2),2.5,.35)
# 9-13.5: cassetto
put(piano(47,.4,5),9,.45,-.2,.6);put(piano(66,.35),9.75,.35,.1,.6);put(piano(62,.3),10.5,.32,.1,.6);put(piano(59,.25,4),11.6,.3,0,.7);put(pad([47,54,62],3.2,1.2,1.2,.5),9.2,.5)
# 13.5-18: si riapre, crescendo
put(pad([55,62,67,71],4.2,3.4,.5,1.1),13.9,.85);put(pad([79,83],3,2.7,.4,1),15.1,.35)
for i,m in enumerate([67,71,74,79,78,74,76,81]):put(piano(m,.3+.04*i),14.6+i*.42,.32+.02*i,.2*(-1)**i,.6)
x=rum(2.4,400,5000);x*=np.linspace(0,1,len(x))**3;put(x,15.58,.13,0,.6)
# 18: accordo del logo
for m in(38,50,57,62,66,69,74):put(piano(m,.62,6),18,.36,(m-56)/40,.6)
put(pad([50,57,62,66,69],2.8,.15,1,1),18,.7);put(cassa(.8),18,.7,0,.5)
for i,m in enumerate([81,86,90]):put(piano(m,.35),19.3+i*.25,.25,.3,.7)
# 21-51: ritmo
ost=[0,2,1,3,2,1,3,2]
for bar in range(7,17):
    T=bar*3;b,c=CH[(bar-7)%4];P=1 if bar<9 else 1.15 if bar<13 else 1.25
    if bar in(9,):P=.95
    put(pad([b+12]+c,2.9,.35,.7,.8),T,.55*P)
    for q in range(4):
        put(cassa(.6),T+q*B,.55 if q%2==0 else .33,0,.08)
        if q%2:put(schiocco(),T+q*B,.55,.1,.35)
        for h in range(2):put(rum(.05,5000,11000)*np.exp(-np.arange(int(.05*SR))/SR*90),T+q*B+h*B/2,.045 if h else .025,.4,.1)
    put(basso(b-12,1.05,.5),T,.62);put(basso(b-12,.32,.45),T+1.125,.5);put(basso(b-12 if bar%2 else b-5,1.0,.45),T+1.5,.55)
    for e in range(8):put(pizz(c[ost[e]]+12,.45),T+e*B/2,.28*P,.45*(-1)**e,.45)
    if bar>=9:
        for e,m in[(0,0),(1.5,2),(2,1),(3,3)]:put(piano(c[m]+12,.45,3),T+e*B,.27*P,-.2,.45)
    if bar>=13:put(pad([c[1]+12,c[3]+12],2.9,.3,.6,1.2),T,.34)
x=rum(1.4,300,6000);x*=np.linspace(0,1,len(x))**3;put(x,49.6,.12,0,.5)
# 51-60: finale, torna la melodia piena
for i,(b,c)in enumerate([(43,[62,67,71,74]),(45,[61,64,69,73]),(38,[62,66,69,74])]):
    T=51+i*3 if i<2 else 56.25;d=3 if i==0 else 2.25 if i==1 else 3.4
    put(pad([b,b+12]+c+[c[2]+12],d,.25,1.0 if i<2 else .5,1.1),T,.85);put(cassa(.8),T,.6,0,.5);put(basso(b-12 if b>40 else b,d,.5),T,.5)
    for m in[b,b+12]+c:put(piano(m,.55,5),T,.3,(m-60)/40,.55)
for t,m in[(51,83),(51.75,86),(52.5,83),(53.25,81),(54,81),(54.75,78),(55.5,76),(56.25,78),(57,81),(57.75,86)]:put(piano(m,.55,4),t,.42,.15,.6)
# rumori: pastello, cassetto, carta, tocchi
for i in range(13):
    d=.13;x=rum(d,1800,5200)*np.sin(np.linspace(0,np.pi,int(d*SR)));put(x,.4+i*.165,.05+.02*(i%2),-.3,.1)
x=rum(4.6,1700,5000);m=np.abs(np.sin(np.arange(len(x))/SR*np.pi*5.2))**.7;x*=m*np.sin(np.linspace(0,np.pi,len(x)));put(x,3.1,.028,-.1,.1)
def scorre(t,d,g):
    x=rum(d,120,900)+.4*rum(d,900,3000);x*=np.sin(np.linspace(0,np.pi,len(x)))**.8;put(x,t,g,0,.2)
scorre(9.95,2.1,.13);put(cassa(.9),12.02,.8,0,.5);put(rum(.1,200,1500)*np.exp(-np.arange(int(.1*SR))/SR*50),12.02,.3,0,.4);scorre(14.0,1.9,.12)
for t in(22.5,23.25,24,24.75,25.5,26.25,36,37.5,38.25,39,39.75,42,43.5,45):put(rum(.03,1800,5000)*np.exp(-np.arange(int(.03*SR))/SR*160),t,.16,.2,.15)
for t in(46.8,47.4,48):
    x=rum(.4,2500,8000)*np.abs(rum(.4,20,60))**.6;x*=np.sin(np.linspace(0,np.pi,len(x)));put(x,t,.07,.3,.2)
# riverbero e chiusura
n=int(2.6*SR);t=np.arange(n)/SR;L=len(mix)+n;out=mix.copy()
for c in(0,1):
    ir=rg.standard_normal(n)*np.exp(-t*2.6);ir=np.convolve(ir,np.ones(6)/6,'same');ir[:int(.018*SR)]=0;ir/=np.sqrt((ir**2).sum())
    out[:,c]+=.55*np.fft.irfft(np.fft.rfft(rev[:,c],L)*np.fft.rfft(ir,L),L)[:len(mix)]
out=out[:N];X=np.arange(N)/SR;out*=np.clip((60-X)/1.4,0,1)[:,None]
out/=np.percentile(np.abs(out),99.9);out=np.tanh(out*.85)*.88
w=wave.open(sys.argv[1],'wb');w.setnchannels(2);w.setsampwidth(2);w.setframerate(SR);w.writeframes((out*32767).astype('<i2').tobytes())
r=[float(np.sqrt((out[i*3*SR:(i+1)*3*SR]**2).mean())) for i in range(20)];print('picco',abs(out).max(),'volume per battuta',np.round(r,3))
