# 取りこんだ材料を1つずつ調べて、高さ・立ち上がり・大きさの一覧（index.json）を作る。
# 使い方：python -I tools/music/an.py 置き場
# 取りこんだ音を調べる：高さ（実測）・出だし・大きさ。結果を index.json へ
import sys, os, json, re, struct, math
import site; sys.path.append(site.getusersitepackages())
import numpy as np
from concurrent.futures import ProcessPoolExecutor
ROOT=sys.argv[1]; SRC=os.path.join(ROOT,'src')
def rd(path):
    b=open(path,'rb').read()
    if b[:4]!=b'RIFF' or b[8:12]!=b'WAVE': raise ValueError('not wav')
    p=12; fmt=None; data=None
    while p+8<=len(b):
        cid=b[p:p+4]; n=struct.unpack('<I',b[p+4:p+8])[0]
        if cid==b'fmt ': fmt=struct.unpack('<HHIIHH',b[p+8:p+24]); ext=b[p+8:p+8+n]
        elif cid==b'data': data=b[p+8:p+8+n]; break
        p+=8+n+(n&1)
    tag,ch,sr,_,_,bits=fmt
    if tag==0xFFFE: tag=struct.unpack('<H',ext[24:26])[0]
    if tag==3 and bits==32: x=np.frombuffer(data[:len(data)//4*4],dtype='<f4').astype(np.float32)
    elif bits==16: x=np.frombuffer(data[:len(data)//2*2],dtype='<i2').astype(np.float32)/32768
    elif bits==24:
        a=np.frombuffer(data[:len(data)//3*3],dtype=np.uint8).reshape(-1,3).astype(np.int32)
        v=(a[:,0]|(a[:,1]<<8)|(a[:,2]<<16)); v=np.where(v&0x800000,v-0x1000000,v); x=v.astype(np.float32)/8388608
    elif bits==32: x=np.frombuffer(data[:len(data)//4*4],dtype='<i4').astype(np.float32)/2147483648
    else: raise ValueError(f'bits {bits} tag {tag}')
    n=len(x)//ch*ch
    return sr, x[:n].reshape(-1,ch)
SEMI=dict(C=0,D=2,E=4,F=5,G=7,A=9,B=11)
def name_midi(fn):
    # 名前の中の音名（C4=60 とみなす）
    s=os.path.splitext(fn)[0]
    m=[x for x in re.finditer(r'(?:^|[_\- ])([A-Ga-g])(#|b)?(-?\d)(?=$|[_\- ])',s)]
    if not m: return None
    g=m[0]; n=SEMI[g.group(1).upper()]+(1 if g.group(2)=='#' else -1 if g.group(2)=='b' else 0)+(int(g.group(3))+1)*12
    return n
def env(m,sr,w=0.01):
    k=max(1,int(sr*w)); n=len(m)//k
    return np.sqrt((m[:n*k].reshape(n,k)**2).mean(1)+1e-12)
def f0(m,sr,lo,hi):
    # 自己相関（FFT）で周期を探す
    n=min(len(m),int(sr*1.2)); x=m[:n]-m[:n].mean(); x=x*np.hanning(n)
    N=1<<int(math.ceil(math.log2(2*n))); S=np.fft.rfft(x,N); r=np.fft.irfft(np.abs(S)**2,N)[:n]
    w=np.hanning(n); W=np.fft.irfft(np.abs(np.fft.rfft(w,N))**2,N)[:n]
    r=r/r[0]; r=r/(W/W[0]+1e-6)
    a=max(2,int(sr/hi)); b=min(n//2,int(sr/lo)+2)
    seg=r[a:b]
    if len(seg)<5: return 0,0
    k=int(np.argmax(seg)); best=seg[k]
    # もっと短い周期で、ほとんど同じ高さの山があればそちら（倍の周期を選ばない）
    for d in (4,3,2):
        q=(k+a)/d
        if q>=a:
            i=int(round(q))-a; j0=max(0,i-3); j1=min(len(seg),i+4)
            if j1>j0 and seg[j0:j1].max()>0.93*best: k=j0+int(np.argmax(seg[j0:j1])); break
    i=k+a
    if 1<=i<len(r)-1:
        y0,y1,y2=r[i-1],r[i],r[i+1]; d=(y0-y2)/(2*(y0-2*y1+y2)+1e-12); i=i+float(np.clip(d,-1,1))
    return sr/i, float(seg[k])
def one(a):
    d,fn=a; p=os.path.join(SRC,*d.split('/'),fn)
    try: sr,x=rd(p)
    except Exception as e: return dict(d=d,f=fn,err=str(e))
    m=x.mean(1); e=env(m,sr); pk=float(e.max()); ip=int(e.argmax())
    on=0
    first=e[:max(ip+1,int(1.0/0.01))]
    loc=float(first.max())
    idx=np.nonzero(first>loc*0.12)[0]; on=float(idx[0]*0.01) if len(idx) else 0.0
    idx=np.nonzero(first>loc*0.5)[0]; half=float(idx[0]*0.01) if len(idx) else on
    i0=int((half+0.12)*sr); seg=m[i0:i0+int(1.2*sr)]
    if len(seg)<sr*0.15: seg=m[int(half*sr):]
    nm=name_midi(fn); f=c=0
    if len(seg)>sr*0.08: f,c=f0(seg.astype(np.float64),sr,28,4300)
    midi=69+12*math.log2(f/440) if f>0 else None
    # 使える長さ（ピークから-30dBになるまで）
    alive=np.nonzero(e>loc*0.03)[0]; end=float(alive[-1]*0.01+0.01) if len(alive) else len(m)/sr
    w=m[int(on*sr):int((on+0.8)*sr)]
    return dict(d=d,f=fn,sr=sr,ch=x.shape[1],len=len(m)/sr,on=on,half=half,end=end,peak=float(np.abs(x).max()),rms=float(np.sqrt((w**2).mean()+1e-12)),name=nm,midi=midi,conf=c)
if __name__=='__main__':
    jobs=[]
    for r,_,fs in os.walk(SRC):
        d=os.path.relpath(r,SRC).replace('\\','/')
        for f in sorted(fs):
            if f.lower().endswith('.wav'): jobs.append((d,f))
    out=[]
    with ProcessPoolExecutor(4) as ex:
        for r in ex.map(one,jobs,chunksize=8): out.append(r)
    json.dump(out,open(os.path.join(ROOT,'index.json'),'w'))
    print(len(out),'files; errors',[ (o['f'],o['err']) for o in out if 'err' in o][:8])
