# 音の材料（録音された楽器の音。どちらも CC0）を、使う分だけ取りこむ。公開物には入れない。
#   VSCO 2 Community Edition  https://github.com/sgossner/VSCO-2-CE
#   VCSL                      https://github.com/sgossner/VCSL
# 使い方：python -I tools/music/fetch.py 置き場
#   先に、2つの倉庫のファイル一覧を 置き場/tree_vsco.json・tree_vcsl.json に取っておく
#   （https://api.github.com/repos/sgossner/VSCO-2-CE/git/trees/master?recursive=1 など）
import json, os, sys, time, urllib.request, urllib.parse
from concurrent.futures import ThreadPoolExecutor
base=sys.argv[1]; dst=os.path.join(base,'src')
VS=["Strings/Violin Section/susVib","Strings/Violin Section/Pizz","Strings/Violin Section/Spic","Strings/Violin Section/Trem",
"Strings/Viola Section/susvib","Strings/Viola Section/spic","Strings/Viola Section/pizz",
"Strings/Cello Section/susvib","Strings/Cello Section/pizzT","Strings/Cello Section/spic","Strings/Cello Section/trem",
"Strings/Solo Contrabass/SusVib","Strings/Solo Contrabass/Pizz","Strings/Solo Violin/Arco Vib","Strings/Harp",
"Woodwinds/Flute/susvib","Woodwinds/Oboe/Vib","Woodwinds/Clarinet/susLong","Woodwinds/Bassoon/vib","Woodwinds/Piccolo/Sus",
"Brass/F Horn/sus","Brass/F Horn/stac","Brass/Trumpet/susvib","Brass/Trumpet/sus","Brass/Trumpet/stac","Brass/Tenor Trombone/sus","Brass/Tenor Trombone/stac","Brass/Tuba/sus",
"Percussion/Timpani","Percussion/Timpani/Rolls",
"VSCO 1 Percussion/drums/other/ethnic/giant","VSCO 1 Percussion/drums/other/ethnic/giant/hand","VSCO 1 Percussion/drums/other/ethnic/giant/mallet","VSCO 1 Percussion/drums/other/ethnic/giant/sticks",
"VSCO 1 Percussion/drums/snare/drum3_marching","VSCO 1 Percussion/varMetal/Cymbals/clash"]
E="Aerophones/Edge-blown Aerophones/"; I="Idiophones/Struck Idiophones/"; M="Membranophones/Struck Membranophones/"
VC=[E+"Ocarina, Typical/Sustains/SusVib",E+"Ocarina, Typical/Sustains/Sus",E+"Baroque Tenor Recorder/SusVib",E+"Baroque Alto Recorder/SusVib",
E+"Pipe Organ/Quiet",E+"Renaissance Organ/8'",
"Chordophones/Composite Chordophones/Folk Harp","Chordophones/Composite Chordophones/Strumstick/Finger",
"Chordophones/Zithers/Dan Tranh/Normal","Chordophones/Zithers/Dan Tranh/Vibrato","Chordophones/Zithers/Grand Piano, Steinway B/Sus",
"Chordophones/Zithers/Psaltery, Bowed and Plucked/LongBow","Chordophones/Zithers/Psaltery, Bowed and Plucked/Pluck",
I+"Hand Chimes",I+"Tubular Bells 1",I+"Glockenspiel",I+"Vibraphone/Soft Mallets",I+"Vibraphone/Bowed",I+"Marimba",I+"Balafon/Soft Mallet",
"Idiophones/Plucked Idiophones/Kalimba, Kenya","Idiophones/Plucked Idiophones/Kalimba, Tanzania",
M+"Frame Drum",M+"Darbuka","Membranophones/Other Membranophones/Ocean Drum",M+"Bass Drum 1",M+"Bass Drum 2",M+"Tom 1/Mallet",M+"Tom 2/Mallet",M+"Conga",M+"Bongos",
I+"Shaker, Large",I+"Shaker, Small",I+"Tambourine 1",I+"Triangles",I+"Gong 1",I+"Suspended Cymbal 1",I+"Slit Drum",I+"Woodblock",I+"Claps",
I+"Bell Tree/Stroke",I+"Mark Trees/Legacy",I+"Anvil",I+"Hand Bells, Nepalese",I+"Finger Cymbals",I+"Cajon",I+"Sleigh Bells",I+"Claves",
"Idiophones/Friction Idiophones/Wine Glasses/Sustains/Slow","Aerophones/Lip Aerophones/Didgeridoo",
"Aerophones/Free Aerophones/Harmonica-Hohner-Super64/Sustains/Vib"]
jobs=[]
for repo,tree,dirs in [("VSCO-2-CE","tree_vsco.json",VS),("VCSL","tree_vcsl.json",VC)]:
    T=[x for x in json.load(open(os.path.join(base,tree),encoding='utf-8'))['tree'] if x['type']=='blob']
    for d in dirs:
        hit=[x for x in T if x['path'].startswith(d+'/') and x['path'].count('/')==d.count('/')+1 and x['path'].lower().endswith('.wav')]
        if not hit: print('NONE',repo,d)
        for x in hit:
            if 'Steinway' in d and '_vl4_' in x['path']: continue
            jobs.append((repo,x['path'],x['size']))
    for x in T:
        if x['path'] in ('README.md','Readme.txt'): jobs.append((repo,x['path'],x['size']))
print(len(jobs),'files',round(sum(j[2] for j in jobs)/1e6),'MB',flush=True)
def one(j):
    repo,p,sz=j; out=os.path.join(dst,repo,*p.split('/'))
    if os.path.exists(out) and os.path.getsize(out)==sz: return 0
    os.makedirs(os.path.dirname(out),exist_ok=True)
    url=f"https://raw.githubusercontent.com/sgossner/{repo}/master/"+urllib.parse.quote(p)
    for k in range(4):
        try:
            with urllib.request.urlopen(urllib.request.Request(url,headers={'User-Agent':'curl/8'}),timeout=60) as r: b=r.read()
            if len(b)!=sz: raise IOError(f'size {len(b)} != {sz}')
            open(out+'.part','wb').write(b); os.replace(out+'.part',out); return sz
        except Exception as e:
            err=e; time.sleep(1+2*k)
    print('FAIL',p,err,flush=True); return 0
t=time.time(); done=0; n=0
with ThreadPoolExecutor(10) as ex:
    for s in ex.map(one,jobs):
        done+=s; n+=1
        if n%200==0: print(n,round(done/1e6),'MB',round(time.time()-t),'s',flush=True)
print('done',n,round(done/1e6),'MB',round(time.time()-t),'s')
