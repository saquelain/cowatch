"""hgame.py: checks the layout with the boxes only (walking grid, lines of sight, run times) and draws plan.png. hdata.py uses its functions"""
import numpy as np,pickle,heapq,sys,collections
T=pickle.load(open('town.pkl','rb')); G_=T['col']; C=[c for c in G_ if c['kind']!='clip']; CL=[c for c in G_ if c['kind']=='clip']; arr=lambda L,k:np.array([c[k] for c in L],float).reshape(-1,3)
MN,MX=arr(C,'min'),arr(C,'max'); AN,AX=arr(C+CL,'min'),arr(C+CL,'max'); SO=[c for c in C if c['kind'] in('solid','step') ]; SN,SX=arr([c for c in C if c['kind']=='solid'],'min'),arr([c for c in C if c['kind']=='solid'],'max'); NAME=[c['name'] for c in C+CL]
R=.336; H=1.8; ST=.36; g=.5; X0,X1,Z0,Z1=-45.,45.,-28.,28.; NX,NZ=int((X1-X0)/g)+1,int((Z1-Z0)/g)+1
CELL=2.; GR=collections.defaultdict(list)
for i,(a,b) in enumerate(zip(AN,AX)):
    for p in range(int((a[0]-.7+80)//CELL),int((b[0]+.7+80)//CELL)+1):
        for q in range(int((a[2]-.7+80)//CELL),int((b[2]+.7+80)//CELL)+1): GR[p,q].append(i)
GR={k:np.array(v) for k,v in GR.items()}; NO=np.zeros(0,int); cell=lambda x,z:GR.get((int((x+80)//CELL),int((z+80)//CELL)),NO)
def hits(x,y,z,h=H,r=R,st=ST):
    i=cell(x,z); mn,mx=AN[i],AX[i]; return i[(mn[:,0]<x+r-1e-6)&(mx[:,0]>x-r+1e-6)&(mn[:,2]<z+r-1e-6)&(mx[:,2]>z-r+1e-6)&(mn[:,1]<y+h)&(mx[:,1]>y+st)]
blocked=lambda *a,**k:len(hits(*a,**k))>0
nC=len(C)
def floors(x,z):
    i=cell(x,z); i=i[i<nC]; q=(AN[i,0]<x+.12)&(AX[i,0]>x-.12)&(AN[i,2]<z+.12)&(AX[i,2]>z-.12); return sorted({0.}|{round(float(v),3) for v in AX[i[q],1] if v<6.6})
nodes=[];by={}
for i in range(NX):
    for k in range(NZ):
        x,z=X0+i*g,Z0+k*g
        for y in floors(x,z):
            if not blocked(x,y,z): by.setdefault((i,k),[]).append(len(nodes)); nodes.append((x,y,z,i,k))
E=[[] for _ in nodes]; drop=[[] for _ in nodes]
for n,(x,y,z,i,k) in enumerate(nodes):
    for di in(-1,0,1):
        for dk in(-1,0,1):
            if not(di or dk): continue
            if di and dk and not(any(abs(nodes[m][1]-y)<=.42 for m in by.get((i+di,k),[])) and any(abs(nodes[m][1]-y)<=.42 for m in by.get((i,k+dk),[]))): continue
            for m in by.get((i+di,k+dk),[]):
                q=nodes[m]; d=q[1]-y; w=g*(di*di+dk*dk)**.5; mx_,mz_=(x+q[0])/2,(z+q[2])/2
                if (abs(d)<=.36 or (abs(d)<=.42 and any(abs(f-y)<=.23 and abs(f-q[1])<=.23 for f in floors(mx_,mz_)))) and not blocked(mx_,max(y,q[1]),mz_): E[n].append((m,w))
                elif -5<d<-.42 and not any(blocked(x+(q[0]-x)*t,y,z+(q[2]-z)*t) for t in(.25,.5,.75,1)) and not blocked(q[0],q[1],q[2],h=H-d): drop[n].append((m,w))
EE=[{m for m,_ in e} for e in E]; E=[[(m,w) for m,w in e if n in EE[m]] for n,e in enumerate(E)]; NP_=np.array([q[:3] for q in nodes])
def near(x,z,y=0): return int(((NP_[:,0]-x)**2+(NP_[:,2]-z)**2+4*(NP_[:,1]-y)**2).argmin())
def dij(s,dr=False,shut=None):
    D=np.full(len(nodes),np.inf); D[s]=0; h=[(0,s)]
    while h:
        d,n=heapq.heappop(h)
        if d>D[n]: continue
        for m,w in E[n]+(drop[n] if dr else []):
            if shut is not None and shut[m]: continue
            if d+w<D[m]-1e-9: D[m]=d+w; heapq.heappush(h,(d+w,m))
    return D
def see(P,Q,mn=None,mx=None):
    """P (n,3) Q (n,3): True where nothing is between"""
    mn=SN if mn is None else mn; mx=SX if mx is None else mx; P,Q=np.asarray(P,float),np.asarray(Q,float); o=np.ones(len(P),bool); d=Q-P; d=np.where(abs(d)<1e-9,1e-9,d)
    for s in range(0,len(P),20000):
        p,e=P[s:s+20000],d[s:s+20000]; ok=np.arange(len(p))
        for a in range(0,len(mn),32):
            t0=(mn[a:a+32][None]-p[ok][:,None])/e[ok][:,None]; t1=(mx[a:a+32][None]-p[ok][:,None])/e[ok][:,None]; lo=np.minimum(t0,t1).max(2); hi=np.maximum(t0,t1).min(2); b=((lo<hi)&(hi>0)&(lo<1)).any(1); o[s+ok[b]]=False; ok=ok[~b]
            if not len(ok): break
    return o
gate_shut=lambda names:np.array([any(q['name'] in names and x>q['min'][0]-R and x<q['max'][0]+R and z>q['min'][2]-R and z<q['max'][2]+R and y<q['max'][1] for q in T['gates']) for x,y,z,_,_ in nodes])
# starting places, west; the east is the mirror picture
SA=[(-42.8,0,-5.2),(-42.6,0,-7.2),(-42.6,0,-3.2),(-42.8,0,-9.2),(-42.8,0,-1.2)]; S1=[(-17.4,0,14.6),(-17.4,0,17.4)]
DM=[(-42.6,0,-5.4),(-42.6,0,.6),(-41.6,0,-18.6),(-42.0,0,25.6),(-36.0,0,24.6),(-34.4,0,-3.2),(-28.4,1.4,-22.6),(-30.4,0,18.4),(-25.0,3.4,18.0),(-24.0,0,23.0)]; DS=[(-17.4,0,14.6),(-17.4,0,17.4),(-17.0,0,-17.2),(-12.0,0,25.0),(-13.0,3.4,20.0),(-17.8,0,3.0),(-13.2,1.4,-22.4),(-17.6,0,-4.6)]
mir=lambda p:(-p[0],p[1],p[2])
def plan(path='plan.png',D=None):
    from PIL import Image,ImageDraw
    K=20; W=lambda x,z:((x+47)*K,(z+35)*K); I=Image.new('RGB',(94*K,71*K),(28,30,34)); d=ImageDraw.Draw(I,'RGBA'); cm={'solid':(150,160,170),'step':(90,110,90),'rail':(220,180,60)}
    for c in sorted(C,key=lambda c:c['max'][1]):
        if c['name'] in('floor','roof','mezzanine','bridge') or c['min'][1]>3 or c['name'] in('hull',): d.rectangle([*W(c['min'][0],c['min'][2]),*W(c['max'][0],c['max'][2])],outline=(80,120,200,90)); continue
        h=c['max'][1]-(1.4 if c['min'][2]<-21.05 and c['max'][2]<-20.9 else 0); a=cm[c['kind']]; a=a if h>1.45 or c['kind']!='solid' else (190,120,70); d.rectangle([*W(c['min'][0],c['min'][2]),*W(c['max'][0],c['max'][2])],fill=a+(200,),outline=(20,20,20))
    for q in T['gates']: d.rectangle([*W(q['min'][0]-.1,q['min'][2]),*W(q['max'][0]+.1,q['max'][2])],fill=(230,60,50,220))
    for n,(x,y,z,_,_) in enumerate(nodes):
        ok=D is None or np.isfinite(D[n]); p=W(x,z); r=2; d.ellipse([p[0]-r,p[1]-r,p[0]+r,p[1]+r],fill=((90,200,110) if y<.3 else (90,170,255) if y<2 else (240,120,240)) if ok else (255,40,40))
    for x in range(-45,46,5): d.text(W(x,-34.5),str(x),fill=(255,255,255))
    for z in range(-30,31,5): d.text(W(-46.8,z),str(z),fill=(255,255,255))
    I.save(path)
if __name__=='__main__':
    for p in SA+S1+DM+DS:
        for q in(p,mir(p)):
            h=hits(*q); 
            if len(h): print('BLOCKED',q,[NAME[i] for i in h])
    s=near(*SA[1][::2]); D=dij(s); live=np.isfinite(D); print('nodes',len(nodes),'reachable on foot',int(live.sum()),{k:int(((NP_[live,1]>a)&(NP_[live,1]<b)).sum()) for k,a,b in(('ground',-1,.3),('deck',1.3,1.5),('upper',3.3,3.6))}); bad=[tuple(np.round(NP_[n],1).tolist()) for n in range(len(nodes)) if not live[n]]; print('cut off',len(bad),collections.Counter(b[1] for b in bad).most_common(12)); print([b for b in bad if b[1]<.2][:40])
    plan(D=D)
    for nm,q in(('enemy spawn',(42.8,-4.4,0)),('centre',(0,-6.8,.12)),('deck middle',(0,-22.5,1.4)),('customs upstairs',(-25,12,3.4)),('mezzanine',(-10,19,3.4)),('back alley middle',(0,25.3,0)),('street middle',(0,5,0))): print(f'  run to {nm}: {D[near(*q)]/5.8:.1f} s')
    eye=np.array([0,1.62,0]); P=NP_[live]+eye; rng=np.random.default_rng(1); q=rng.integers(0,len(P),(30000,2)); L=np.linalg.norm(P[q[:,0]]-P[q[:,1]],axis=1); v=see(P[q[:,0]],P[q[:,1]]); l=L[v]; print(f'sight: {v.mean()*100:.0f}% of pairs see each other, median {np.median(l):.0f} m, 95% {np.percentile(l,95):.0f} m, longest {l.max():.0f} m')
    k=np.flatnonzero(v&(L>48)); print('  over 48 m:',len(k),[(P[q[i,0]].round(1).tolist(),P[q[i,1]].round(1).tolist()) for i in k[:14]])
    a=np.repeat(np.array(SA)+eye,len(SA),0); b=np.tile(np.array([mir(p) for p in SA])+eye,(len(SA),1)); print('spawn sees spawn',see(a,b).any(),'small',see(np.array(S1)+eye,np.array([mir(p) for p in S1])+eye).any())
    for p in SA+S1: far=P[P[:,0]>p[0]+18]; c=see(np.repeat((np.array(p)+eye)[None],len(far),0),far); print('seen from farther than 18 m:',p,int(c.sum()),'of',len(far),end=' ; ')
    names=[q['name'] for q in T['gates']]; sh=gate_shut(names); D3=dij(near(*S1[0][::2]),True,sh); a=NP_[np.isfinite(D3)]; print('\nsmall part: places',len(a),'x',a[:,0].min(),a[:,0].max(),'z',a[:,2].min(),a[:,2].max(),'enemy',D3[near(17.4,14.6)]/5.8)
