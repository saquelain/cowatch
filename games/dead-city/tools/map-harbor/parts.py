"""parts.py: building kit of the harbour, on top of ../map/kit.py. The west half is built once and once more in the mirror (x -> -x) with other colours, so both teams get the same ground"""
import sys,os; sys.path.insert(0,os.environ.get('MAPKIT',os.path.join(os.path.dirname(os.path.abspath(__file__)),'../map')))
import numpy as np,math,kit
from kit import *
from htex import REG as DREG
from tex import vn
TILE.update(slab=5.,asphalt=4.,gravel=3.,concrete=3.,corr=2.224,sheet=3.,steel=2.,plate=1.2,hbrick=2.1,water=8.,glass=1.,fence=.5,puddle=1.); NP.pop('paint',None); kit.REG.clear(); kit.REG.update(DREG); kit.PC['drums']=[]
G.xf=[]; G.top={}; W_=kit.WD
nz=lambda x,z,f,s:vn(np.asarray(x,float)*f+500,np.asarray(z,float)*f+500,4096,4096,s)
# ---- turned and moved groups, and the mirror
def xf(p):
    p=np.asarray(p,float)
    for R,t in reversed(G.xf): p=p@R.T+t
    return p
def rot(p): p=xf(p); return p*A(-1,1,1) if G.side else p
class at:
    def __init__(s,x,z,turn=0,y=0.,R=None): s.v=(Rm((0,1,0),turn) if R is None else R,A(x,y,z))
    def __enter__(s): G.xf.append(s.v)
    def __exit__(s,*a): G.xf.pop()
def emit(mat,P,UV,C,ang=30,dirt=1.):
    P=np.asarray(P,float).reshape(-1,3,3); n=len(P); C=np.broadcast_to(np.asarray(C,float),(n,3,3)) if np.ndim(C)<3 else np.asarray(C,float); UV=np.asarray(UV,float).reshape(-1,3,2); P=rot(P)
    if G.side: P,UV,C=P[:,::-1],UV[:,::-1],C[:,::-1]
    G.m.setdefault((G.obj,mat),[]).append((P,UV,C.copy(),np.full(n,ang,float),np.full(n,G.dens),np.full(n,dirt),np.full(n,G.warp)))
def prop(name,x,z,turn=0,y=0.,c=True):
    p=xf((x,y,z)); a=turn+sum(math.degrees(math.atan2(R[0,2],R[0,0])) for R,_ in G.xf); G.props.append(dict(name=name,p=[float(v) for v in (p*A(-1,1,1) if G.side else p)],turn=((-a if G.side else a))%360)); (kit.pcol(name,x,z,turn,y) if c else None)
kit.rot,kit.emit,kit.prop=rot,emit,prop
def clip(x0,y0,z0,x1,y1,z1,name=''): col(x0,y0,z0,x1,y1,z1,'none','clip',name)
def mixc(a,k): return tuple(float(v)*k for v in a)
# paint colours, faded
RD=(.60,.25,.20); BL=(.24,.38,.50); GN=(.28,.44,.37); OR=(.74,.42,.22); GY=(.62,.63,.62); WT=(.86,.85,.80); YL=(.80,.62,.26); BR=(.48,.33,.26); TL=(.30,.50,.52); DK=(.16,.17,.18); CR=(.80,.74,.60)
# ---- text and marks: never mirrored
def mark(f,w,y,sw,sh,reg,c=(1,1,1),d=.012,**k):
    decal(f,w,y,sw,sh,reg,c,d,flip=bool(G.side)^k.pop('flip',False),**k)
def number(f,w,y,h,txt,c=(1,1,1),d=.013):
    t=txt[::-1] if (f.left<0)^bool(G.side) else txt; n=len(t); s=h*.56
    for i,ch in enumerate(t):
        if ch!=' ': mark(f,w+(i-(n-1)/2)*s,y,h*.5,h,'n'+ch,c,d)
def floor_mark(x,z,sx,sz,reg,deg=0,y=.012,c=(1,1,1)): gdecal(x,z,sx,sz,reg,y=y,deg=deg,c=c)
def puddle(x,z,sx,sz,k='B',deg=0,y=.010):
    n=len(G.m.get((G.obj,'decals'),[])); gdecal(x,z,sx,sz,'puddle'+k,y=y,deg=deg); L=G.m[G.obj,'decals']; G.m.setdefault((G.obj,'puddle'),[]).extend(L[n:]); del L[n:]
def leaks(f,n,y0,y1,reg=('rust','streak'),clip=None,s=(.4,1.1)):
    for _ in range(n):
        w=G.r.uniform(f.w0+.3,f.w1-.3); h=G.r.uniform(.8,1.9); k=G.r.choice(reg); decal(f,w,min(y1,G.r.uniform(y0+h*.5,y1))-h/2,G.r.uniform(*s),h,k,flip=G.r.uniform()<.5,clip=clip or (f.w0,f.w1,y0,y1))
# ---- freight container, middle of its floor at 0,0, long side along x
CW,CH=2.438,2.591
def cont(x,z,turn=0,L=6.06,y=0.,c=RD,ends=('shut','shut'),cut=((),()),num=None,lod=1,coll=True,stripe=None,top=True,under=False,inner=None):
    """ends: shut, open (leaves folded back) or doors. cut: window holes (w0,w1,y0,y1) in the -z and +z side"""
    r=G.r; c=tuple(np.clip(np.array(c)*r.uniform(.90,1.08)+r.uniform(-.02,.02,3),.05,.95)); cd=mixc(c,.86); X=L/2; Z=CW/2; op='open' in ends or 'gate' in ends; inner=inner or mixc(c,.92)
    with at(x,z,turn,y):
        if coll: # nobody stands on the top one
            a,b=rot((-X,CH,-Z)),rot((X,CH,Z)); a,b=np.minimum(a,b),np.maximum(a,b); b[1]=14.; k=(round(float(a[0]+b[0])/1.2),round(float(a[2]+b[2])/1.2)); G.top[k]=max(G.top.get(k,(-1,)),(float(a[1]),a.tolist(),b.tolist()))
        fs=[Face('z',-Z+.035,-X,X),Face('Z',Z-.035,-X,X)]
        if not op:
            for f in fs: panel(f,.14,CH-.10,(),'corr',c,w0=-X+.12,w1=X-.12,cell=1.5 if lod else 6,off=(0,r.uniform(0,3)),ang=20)
            if coll: col(-X,0,-Z,X,CH,Z,'metal',name='container')
        else:
            for k,(a,b) in enumerate(((-Z+.03,-Z+.09),(Z-.09,Z-.03))): 
                h=[q for q in cut[k]]; wallgeo('x',-X+.10,X-.10,a,b,.10,CH-.08,h,front=('corr',c if k else inner),back=('corr',inner if k else c),ends=(False,False),surf='metal',cell=1.25,name='container')
                f=Face('Z' if k else 'z',(Z-.03) if k else (-Z+.03),-X,X)
                for w0,w1,y0,y1 in h: # angle iron round the cut
                    for q in((w0-.06,w0,y0-.06,y1+.06),(w1,w1+.06,y0-.06,y1+.06),(w0,w1,y0-.06,y0),(w0,w1,y1,y1+.06)): f.box(*q,-.09,.035,'steel',mixc(c,.7),R=np.eye(3))
                decal(f,X*.45,.9,1.3,1.1,'rust'); col(-X,0,(-Z if not k else Z-.09),X,.12,(-Z+.09 if not k else Z),'metal',name='container')
            flat(-X+.02,-Z+.05,X-.02,Z-.05,.12,'wood',(.62,.56,.50),cell=1.2,turn=False); col(-X,0,-Z,X,.12,Z,'wood',kind='step',name='container'); flat(-X,-Z+.05,X,Z-.05,CH-.12,'corr',inner,up=False,cell=1.4); col(-X,CH-.12,-Z,X,CH,Z,'metal',name='container')
            for sx in(-X+.02,X-.02): f=Face('X' if sx>0 else 'x',sx,-Z,Z); f.box(-Z+.1,Z-.1,0,.12,-.05,.0,'steel',cd)
        if top: flat(-X+.05,-Z+.04,X-.05,Z-.04,CH-.035,'corr',mixc(c,.95),cell=1.5 if lod else 6)
        if under: flat(-X+.05,-Z+.04,X-.05,Z-.04,.05,'steel',(.3,.26,.24),up=False,cell=3); [abox((q-.04,.0,-Z+.05),(q+.04,.12,Z-.05),'steel',(.34,.28,.25)) for q in np.arange(-X+.5,X-.3,.8)]
        for sz in(-1,1):
            abox((-X+.1,0,min(sz*Z,sz*(Z-.06))),(X-.1,.15,max(sz*Z,sz*(Z-.06))),'steel',cd,vary=.04); abox((-X+.1,CH-.10,min(sz*Z,sz*(Z-.07))),(X-.1,CH-.006,max(sz*Z,sz*(Z-.07))),'steel',cd,vary=.04)
        for sx in(-1,1):
            a,b=sorted((sx*X,sx*(X-.13)))
            for sz in(-1,1):
                e,g=sorted((sz*Z,sz*(Z-.13))); abox((a,.1,e),(b,CH-.1,g),'steel',cd,vary=.04,skip='yY'); 
                if lod:
                    for yy in(0,CH-.118): aa,bb=sorted((sx*(X+.006),sx*(X-.178))); ee,gg=sorted((sz*(Z+.006),sz*(Z-.162))); abox((aa,yy,ee),(bb,yy+.118,gg),'steel',mixc(c,.62),bev=.008 if lod>1 else 0)
            a,b=sorted((sx*X,sx*(X-.07))); abox((a,CH-.12,-Z+.1),(b,CH-.006,Z-.1),'steel',cd); 
            st=ends[0 if sx<0 else 1]; f=Face('X' if sx>0 else 'x',sx*(X-.03),-Z,Z)
            if st in('shut','doors'): abox((a,0,-Z+.1),(b,.13,Z-.1),'steel',cd)
            if st=='shut': panel(f,.13,CH-.12,(),'corr',c,w0=-Z+.12,w1=Z-.12,cell=1.5,off=(0,.3),ang=20)
            elif st=='doors':
                for q in(-1,1): leaf(f,q*(Z-.12),q*.006,c,lod)
            elif st=='open': # leaves turned right back along the sides
                for q in(-1,1):
                    with at(sx*(X-.02),q*(Z+.05),0): g=Face('Z' if q>0 else 'z',0,-1.13 if sx>0 else 0,0 if sx>0 else 1.13); leaf(g,g.w0,g.w1,c,lod,both=True)
                    e=sorted((sx*X,sx*(X-1.15))); k=sorted((q*Z,q*(Z+.12))); col(e[0],0,k[0],e[1],CH,k[1],'metal',name='container door')
        n=num or ''.join(r.choice(list('0123456789')) for _ in range(4))
        if lod:
            for f in fs:
                g=Face(f.n,f.c+f.sg*.022,f.w0,f.w1); q=1 if r.uniform()<.5 else -1
                if r.uniform()<.85: number(g,q*(X-1.1),2.12,.30,'%s %s'%(r.choice(['A','B']),n[:3]),(.95,.95,.92) if sum(c)<1.9 else (.16,.17,.2))
                if stripe and not cut[0 if f.n=='z' else 1]:
                    for i in range(max(1,int(L*.7/2.4))): 
                        mark(g,-L*.33+2.4*i+1.0,1.25,2.4,.5,'line',stripe) 
                if not op or not cut[0 if f.n=='z' else 1]: leaks(g,int(L/2.6),.2,2.45)
    return
def leaf(f,w0,w1,c,lod=1,both=False):
    """one door leaf with its lock rods on face f"""
    a,b=min(w0,w1),max(w0,w1); y0,y1=.14,CH-.13; f.box(a+.008,b-.008,y0,y1,-.03 if both else -.02,.02,'steel',c,vary=.03,**({'R':np.eye(3)} if both else {})); m=(a+b)/2
    if not lod: return
    for yy in(.62,1.32,2.0): f.box(a+.06,b-.06,yy,yy+.10,.0,.032,'steel',mixc(c,.93),vary=.03)
    for w in(m-.24,m+.24):
        tube([f.P(w,y0-.03,.055),f.P(w,y1+.03,.055)],.017,'steel',(.70,.70,.67),n=6)
        for yy in(.32,1.2,2.18): f.box(w-.05,w+.05,yy,yy+.07,.01,.075,'steel',(.55,.54,.51),skip='')
        f.box(w-.02,w+.30 if w<m else w+.02,.98,1.025,.05,.078,'steel',(.62,.61,.58))
    for yy in(.3,.95,1.6,2.25): f.box((a if abs(w0)>abs(w1) and w0<0 else b-.05),(a+.05 if abs(w0)>abs(w1) and w0<0 else b),yy,yy+.12,.01,.05,'steel',mixc(c,.75))
# ---- small things
def drum(x,z,y=0.,c=BL,lid=True,tip=None,h=.88,r=.29):
    pr=[(r*.94,.0),(r,.03),(r,.28),(r*1.045,.30),(r,.32),(r,.57),(r*1.045,.59),(r,.61),(r,h-.03),(r*1.04,h-.012),(r*1.0,h),(r*.93,h-.012),(r*.92,h-.03),(0,h-.03)]
    lathe((x,y,z),pr,'steel',c,n=14,ang=38,R=tip)
def drums(x,z,n=3,cs=(BL,OR,GN),y=0.,box=True):
    P=((-.31,-.2),(.31,-.22),(.0,.34),(-.6,.42),(.62,.36))[:n]
    for i,(a,b) in enumerate(P): drum(x+a+G.r.uniform(-.02,.02),z+b,y,cs[i%len(cs)])
    if box:
        for a,b in P: col(x+a-.27,y,z+b-.27,x+a+.27,y+.88,z+b+.27,'metal',name='drum')
def pallet(x,z,y=0.,turn=0,n=1,c=(.95,.88,.78),box=True):
    with at(x,z,turn,y):
        for k in range(n):
            y0=k*.145; d=G.r.uniform(-.03,.03,2) if k else (0,0)
            for i in range(5): q=-.36+.18*i; abox((-.6+d[0],y0+.122,q-.06+d[1]),(.6+d[0],y0+.144,q+.06+d[1]),'wood',c,vary=.16)
            for q in(-.35,0,.35): abox((-.6+d[0],y0,q-.05+d[1]),(.6+d[0],y0+.022,q+.05+d[1]),'wood',c,vary=.12); [abox((p-.07+d[0],y0+.022,q-.05+d[1]),(p+.07+d[0],y0+.122,q+.05+d[1]),'wood',c,skip='yY') for p in(-.53,0,.53)]
        if box and n>1: col(-.6,0,-.42,.6,.145*n,.42,'wood',name='pallets')
def sack(x,z,y,w,d,h,c):
    """a full bag lying flat: rounded all over, a little sunk in the middle"""
    n=12; T_=np.linspace(0,2*np.pi,n,endpoint=False)+np.pi/n; se=lambda t,p:np.sign(t)*np.abs(t)**p; X,Z=se(np.cos(T_),.42),se(np.sin(T_),.42); R=[(.80,0.),(1.,.30),(1.,.62),(.86,.90),(.45,1.0)]
    P=[[(x+w*k*X[i],y+h*v,z+d*k*Z[i]) for i in range(n)] for k,v in R]; f=1/TILE['cloth']; ln=2*(w+d); T3=[];U3=[]
    for a in range(len(P)-1):
        for i in range(n): j=(i+1)%n; q=[P[a][i],P[a+1][i],P[a+1][j],P[a][j]]; u=[(i/n*ln*2*f,-R[a][1]*h*f*1.6),(i/n*ln*2*f,-R[a+1][1]*h*f*1.6),((i+1)/n*ln*2*f,-R[a+1][1]*h*f*1.6),((i+1)/n*ln*2*f,-R[a][1]*h*f*1.6)]; T3+=[[q[0],q[1],q[2]],[q[0],q[2],q[3]]]; U3+=[[u[0],u[1],u[2]],[u[0],u[2],u[3]]]
    t=P[-1]; m=(x,y+h*.99,z)
    for i in range(n): j=(i+1)%n; q=[m,t[j],t[i]]; T3.append(q); U3.append([(k[0]*f,k[2]*f) for k in q])
    emit('cloth',T3,U3,c,ang=75)
def load(x,z,turn=0,h=1.05,kind='sacks',y=0.,box=True):
    """pallet with goods"""
    r=G.r; pallet(x,z,y,turn,box=False)
    with at(x,z,turn,y+.145):
        if kind=='sacks':
            n=max(1,int(round((h-.145)/.17))); hh=(h-.145)/n
            for k in range(n): # full bags, two and two, every layer turned the other way round
                for a,b,ww,dd in(((-.29,-.20,.31,.215),(.29,-.20,.31,.215),(-.29,.20,.31,.215),(.29,.20,.31,.215)) if k%2 else ((-.385,0,.205,.405),(0,0,.205,.405),(.385,0,.205,.405))):
                    e=r.uniform(-.018,.018,3); w=(1+e[2],1,1-e[2]); sack(a+e[0],b+e[1],k*hh-.012,ww,dd,hh+.03,mixc((.80,.75,.65),r.uniform(.94,1.06)))
        elif kind=='tarp':
            hh=h-.145; f=lambda u,v:A((u-.5)*1.26,0,(v-.5)*.94)
            def g(u,v):
                p=f(u,v); e=min(u,1-u,v,1-v); drop=1 if e<.001 else 0; q=max(0,1-e/.12); return A(p[0]*(1+.05*drop),(hh*(1-.05*q*q)-.02*math.sin(u*13+v*9)-.05*math.sin(u*5)*math.sin(v*4))*(1-drop)+.03*drop+.05*math.sin(u*21+v*17)*drop,p[2]*(1+.05*drop))
            grid(g,8,7,'cloth',(.36,.45,.42),ang=75)
            for q in(-.3,.3): tube([(q,.0,-.50),(q,hh+.015,-.44),(q,hh+.02,.44),(q,.0,.50)],.012,'cloth',(.75,.68,.52),n=4,caps=False)
        elif kind=='boxes':
            hh=(h-.145)/2
            for k in range(2):
                for i in range(2):
                    for j in range(2):
                        if k==1 and r.uniform()<.12: continue
                        abox((-.59+.59*i+.008,k*hh+.004,-.39+.39*j+.008),(-.01+.59*i,k*hh+hh-.004,-.01+.39*j),'wood',(1.0,.88,.70),vary=.10,board=0)
        if box: col(-.6,-.145,-.42,.6,h-.145,.42,{'sacks':'cloth','tarp':'cloth','boxes':'wood'}[kind],name='goods')
def jersey(x,z,turn=0,L=2.,c=(1,1,1),hz=False):
    pf=[(-.30,0),(-.30,.08),(-.18,.26),(-.115,.80),(.115,.80),(.18,.26),(.30,.08),(.30,0)]; T=TILE['concrete']; o=G.r.uniform(0,4,2)
    with at(x,z,turn):
        t=0.
        for (a,b),(d,e) in zip(pf,pf[1:]):
            s=t; t=s+float(np.hypot(d-a,e-b))
            for i in range(2):
                x0,x1=-L/2+L/2*i,-L/2+L/2*(i+1); q=[(x1,b,a),(x0,b,a),(x0,e,d),(x1,e,d)]; quad('concrete',q,[(x1/T+o[0],-s/T),(x0/T+o[0],-s/T),(x0/T+o[0],-t/T),(x1/T+o[0],-t/T)],c,ang=20)
        for sx in(-1,1): 
            P=[(sx*L/2,b,a) for a,b in pf]; m=(sx*L/2,.3,0); t=[[m,P[i],P[i+1]] for i in range(7)]; t=t if sx<0 else [k[::-1] for k in t]; emit('concrete',t,[[(p[2]/T,-p[1]/T) for p in k] for k in t],c)
        if hz:
            for n_ in 'zZ': pass
        col(-L/2,0,-.22,L/2,.8,.22,'stone',name='barrier'); 
def bollard(x,z,y=0.,c=(.20,.19,.18)): lathe((x,y,z),[(.30,0),(.30,.05),(.20,.09),(.17,.34),(.27,.44),(.29,.52),(.22,.60),(0,.62)],'steel',c,n=14,ang=45); col(x-.2,y,z-.2,x+.2,y+.6,z+.2,'metal',name='bollard')
def wheel(p,r,w,ax='z',c=(.13,.13,.13),hub=(.5,.5,.48),mat='steel',n=16):
    R=Rm((1,0,0),90) if ax=='z' else Rm((0,0,1),90); p=np.asarray(p,float); o=R@A(0,w/2,0); lathe(p-o,[(r*.55,0),(r*.92,.0),(r,w*.14),(r,w*.86),(r*.92,w),(r*.55,w)],'cloth' if c[0]<.2 else mat,c,n=n,R=R,ang=40)
    for s,k in((0,1),(w,-1)): lathe(p-o+R@A(0,s,0),[(0,w*.10*k),(r*.30,w*.10*k),(r*.34,w*.22*k),(r*.55,w*.14*k),(r*.56,0)] if k<0 else [(r*.56,0),(r*.55,w*.14*k),(r*.34,w*.22*k),(r*.30,w*.10*k),(0,w*.10*k)],mat,hub,n=n,R=R,ang=40)
def forklift(x,z,turn=0,c=YL):
    """front (forks) to +x"""
    with at(x,z,turn):
        for sx,rr in((.52,.33),(-.72,.26)):
            for s in(-1,1): wheel((sx,rr,s*.46),rr,.22)
        abox((-1.12,.28,-.48),(-.42,1.02,.48),'steel',mixc(c,.45),bev=.09,ang=40); abox((-1.05,1.0,-.44),(-.40,1.12,.44),'steel',c,bev=.05); abox((-.45,.24,-.42),(.72,.60,.42),'steel',c,bev=.03); abox((.42,.58,-.42),(.74,1.02,.42),'steel',c,bev=.04); abox((-.40,.60,-.26),(.05,.76,.26),'cloth',(.16,.16,.17),bev=.05,ang=60); abox((-.46,.74,-.24),(-.36,1.22,.24),'cloth',(.16,.16,.17),bev=.04,ang=60)
        tube([(.46,1.0,0),(.28,1.18,0)],.022,'steel',DK); lathe((.27,1.19,0),[(.15,0),(.17,.015),(.15,.03)],'steel',DK,n=12,R=Rm((0,0,1),35))
        for s in(-1,1): beam((-.98,1.1,s*.42),(-.78,2.08,s*.42),.05,.06,'steel',DK); beam((.66,.95,s*.42),(.40,2.08,s*.42),.05,.05,'steel',DK); beam((-.80,2.08,s*.42),(.44,2.08,s*.42),.05,.05,'steel',DK)
        for q in np.linspace(-.7,.34,7): abox((q-.015,2.06,-.42),(q+.015,2.10,.42),'steel',DK)
        for s in(-1,1): abox((.86,.06,s*.34-.05),(.98,2.15,s*.34+.05),'steel',(.34,.34,.34)); abox((1.03,.05,s*.24-.055),(2.05,.09,s*.24+.055),'steel',(.46,.45,.43)); abox((1.02,.05,s*.24-.055),(1.06,.62,s*.24+.055),'steel',(.46,.45,.43))
        for yy in(.18,1.1,2.08): abox((.87,yy,-.34),(.95,yy+.09,.34),'steel',(.34,.34,.34))
        for yy in(.22,.55): abox((.98,yy,-.46),(1.03,yy+.08,.46),'steel',(.36,.35,.34))
        for q in(-.32,-.1,.1,.32): abox((.985,.6,q-.015),(1.02,1.2,q+.015),'steel',(.36,.35,.34))
        col(-1.12,0,-.56,.98,1.15,.56,'metal',name='forklift'); col(-.98,1.15,-.46,.98,2.12,.46,'metal',kind='rail',name='forklift')
def reel(x,z,turn=0,r=.62,w=.7):
    with at(x,z,turn):
        R=Rm((1,0,0),90)
        for s in(-1,1): lathe((0,r,s*w/2-.03),[(.06,0),(r,0),(r,.06),(.06,.06)],'wood',(.95,.88,.78),n=18,R=R,ang=30)
        lathe((0,r,-w/2),[(r*.72,0),(r*.74,w*.2),(r*.72,w*.4),(r*.75,w*.6),(r*.72,w*.8),(r*.73,w)],'cloth',(.15,.15,.16),n=18,R=R,ang=40); col(-r*.8,0,-w/2-.04,r*.8,2*r-.05,w/2+.04,'wood',name='reel')
def pipes(x,z,turn=0,L=5.6,rows=(5,4,3),r=.15,y=0.,c=(.50,.40,.35),box=True):
    with at(x,z,turn,y):
        for k,n in enumerate(rows):
            for i in range(n):
                q=(i-(n-1)/2)*2.02*r; yy=.10+r+k*r*1.75; o=G.r.uniform(-.12,.12); tube([(-L/2+o,yy,q),(L/2+o,yy,q)],r,'steel',mixc(c,G.r.uniform(.85,1.15)),n=9,caps=False,ang=60)
                for s in(-1,1): lathe((s*L/2+o,yy,q),[(r,0),(r*.86,0)],'steel',c,n=9,R=Rm((0,0,1),-90*s)); lathe((s*(L/2-.02)+o,yy,q),[(r*.87,0),(0,0)],'steel',(.05,.05,.05),n=9,R=Rm((0,0,1),-90*s)[:,:]*1.)
        for q in(-L*.36,0,L*.36): abox((q-.05,0,-rows[0]*r-.08),(q+.05,.10,rows[0]*r+.08),'wood',W_)
        if box: col(-L/2,0,-rows[0]*r,L/2,.1+len(rows)*r*1.85,rows[0]*r,'metal',name='pipes')
def skip_bin(x,z,turn=0,c=GN):
    """steel rubbish bin 2.4 x 1.3"""
    with at(x,z,turn):
        P=[(-1.2,.25,-.60),(1.2,.25,-.60),(1.2,.25,.60),(-1.2,.25,.60),(-1.2,1.25,-.66),(1.2,1.25,-.66),(1.2,1.12,.72),(-1.2,1.12,.72)]
        for q in((1,0,4,5),(3,2,6,7),(0,3,7,4),(2,1,5,6)): p=[P[i] for i in q]; u=[((a[0]+a[2])/2,-a[1]/2) for a in p]; quad('steel',p,u,c)
        for a,b in((4,5),(5,6),(6,7),(7,4)): beam(P[a],P[b],.07,.06,'steel',mixc(c,.8))
        for a,b in((-1.19,-.02),(.02,1.19)): abox((a,1.18,-.66),(b,1.215,.72),'steel',DK,R=Rm((1,0,0),5.4),at=(0,1.2,0))
        for a in(-.95,.95):
            for b in(-.45,.45): wheel((a,.11,b),.11,.07,n=8)
        for a in(-.8,-.27,.27,.8): abox((a-.03,.27,.60),(a+.03,1.12,.70),'steel',mixc(c,.9),R=Rm((1,0,0),5),at=(a,.7,.62))
        col(-1.2,0,-.66,1.2,1.24,.72,'metal',name='bin')
def rail(P,y,h=1.0,c=YL,posts=1.4,mid=2,name='railing',box=True,r=.022,toe=True):
    """tube railing through floor points (x,z); each piece runs along one axis"""
    P=[np.array(p,float) for p in P]
    for a,b in zip(P,P[1:]):
        L=np.linalg.norm(b-a); n=max(1,round(L/posts)); d=(b-a)/L; Q=lambda t,yy:A(a[0]+d[0]*t,yy,a[1]+d[1]*t)
        for i in range(n+1): tube([Q(L*i/n,y),Q(L*i/n,y+h)],r,'steel',c,n=6,caps=False)
        for k in range(mid+1): yy=y+h-.012 if k==0 else y+h*(1-k/(mid+1)); tube([Q(-.0,yy),Q(L,yy)],r if k==0 else r*.75,'steel',c,n=6,caps=k==0)
        if toe: p,q=Q(0,y),Q(L,y+.10); e=A(abs(d[1]),0,abs(d[0]))*.006; abox(np.minimum(p,q)-e,np.maximum(p,q)+e,'steel',c)
        if box: p,q=Q(0,y),Q(L,y+h+.02); e=A(abs(d[1]),0,abs(d[0]))*.045; lo,hi=np.minimum(p,q)-e,np.maximum(p,q)+e; col(*lo,*hi,'metal','rail',name)
def fence(P,h=2.5,y=0.,c=(.55,.56,.55),box=True,posts=2.2,wire=True):
    P=[np.array(p,float) for p in P]
    for a,b in zip(P,P[1:]):
        L=np.linalg.norm(b-a); n=max(1,round(L/posts)); d=(b-a)/L; Q=lambda t,yy:A(a[0]+d[0]*t,yy,a[1]+d[1]*t)
        for i in range(n+1): tube([Q(L*i/n,y),Q(L*i/n,y+h+.05)],.030,'steel',c,n=6)
        for yy in(y+h,y+.06): tube([Q(0,yy),Q(L,yy)],.018,'steel',c,n=5,caps=False)
        o=G.obj; G.obj='far'; q=[Q(0,y+.05),Q(L,y+.05),Q(L,y+h),Q(0,y+h)]; u=[(0,0),(L/.5,0),(L/.5,-(h-.05)/.5),(0,-(h-.05)/.5)]; quad('fence',q,u,(1,1,1),dirt=0.); G.obj=o
        if box: p,q=Q(0,y),Q(L,y+h); e=A(abs(d[1]),0,abs(d[0]))*.04; lo,hi=np.minimum(p,q)-e,np.maximum(p,q)+e; col(*lo,*hi,'metal','rail','fence')
def stairs(x0,z0,dx,dz,n,w0,w1,y0=0.,h=.2,mat='concrete',c=(1,1,1),rise=None,side=True,surf='stone',nose=None):
    """solid stair. Runs from (x0) along dx or from z0 along dz, n steps; w0..w1 is the width on the other axis"""
    ax=0 if dx else 2; s=x0 if dx else z0; d=dx or dz
    for i in range(n):
        a,b=sorted((s+d*i,s+d*(i+1))); y=y0+h*(i+1); lo=(a,y-h,w0) if ax==0 else (w0,y-h,a); hi=(b,y,w1) if ax==0 else (w1,y,b); e=.02; lo=list(lo); hi=list(hi)
        if d>0: lo[ax]-=e
        else: hi[ax]+=e
        abox(lo,hi,mat,c,bev=.012,skip='y'+(('X' if d>0 else 'x') if ax==0 else ('Z' if d>0 else 'z')),vary=.05,board=0); 
        col(a if ax==0 else w0,y0,w0 if ax==0 else a,b if ax==0 else w1,y,w1 if ax==0 else b,surf,'solid','stairs')
        if nose: lo2=list(lo); hi2=list(hi); lo2[1]=y-.035; hi2[1]=y+.004; k=(ax,); (hi2.__setitem__(ax,lo[ax]+.05),lo2.__setitem__(ax,lo[ax]-.004)) if d>0 else (lo2.__setitem__(ax,hi[ax]-.05),hi2.__setitem__(ax,hi[ax]+.004)); abox(lo2,hi2,'steel',nose)
    if side:
        for n_,w in(('z' if ax==0 else 'x',w0),('Z' if ax==0 else 'X',w1)):
            f=Face(n_,w,min(s,s+d*n),max(s,s+d*n))
            for i in range(n): a,b=sorted((s+d*i,s+d*(i+1))); panel(f,y0,y0+h*(i+1)-.001,(),mat,c,w0=a,w1=b,cell=1.4,d=-.002)
        if mat=='concrete': e=s+d*n; panel(Face(('X' if d>0 else 'x') if ax==0 else ('Z' if d>0 else 'z'),e,w0,w1),y0,y0+h*n-.21,(),mat,c,cell=1.4,d=-.004) # closed at the back
def ibeam(a,b,w=.2,h=.24,c=GY,up=(0,1,0),t=.02):
    a,b=A(*a),A(*b); u=np.array(up,float); d=nrm(b-a); u=nrm(u-d*(u@d))
    for s in(-1,1): beam(a+u*s*(h/2-t/2),b+u*s*(h/2-t/2),w,t,'steel',c,up=u)
    beam(a,b,t,h-2*t,'steel',c,up=u)
def lamp(x,z,h=7.5,turn=0,arm=1.4,c=GY):
    with at(x,z,turn): tube([(0,0,0),(0,h*.5,0),(0,h,0)],[.09,.075,.055],'steel',c,n=8); tube([(0,h-.05,0),(arm*.6,h+.25,0),(arm,h+.28,0)],.035,'steel',c,n=6); abox((arm-.10,h+.20,-.14),(arm+.45,h+.32,.14),'steel',mixc(c,.8),bev=.03); abox((-.16,0,-.16),(.16,.5,.16),'steel',mixc(c,.9),bev=.02); col(-.14,0,-.14,.14,h,.14,'metal',name='lamp')
def grille(f,w0,w1,y0,y1,nx,ny,d=-.06,c=DK,glass=(.20,.25,.27),t=.02,back=-.09):
    """steel window with panes"""
    if glass is not None: 
        for i in range(nx):
            for j in range(ny):
                k=G.r.uniform(); g=glass if k<.78 else mixc(glass,.45) if k<.92 else mixc(glass,1.7); a,b=w0+(w1-w0)*i/nx,w0+(w1-w0)*(i+1)/nx; e,h=y0+(y1-y0)*j/ny,y0+(y1-y0)*(j+1)/ny; panel(f,e,h,(),'glass',g,d=back,w0=a,w1=b,cell=9,dirt=0.)
    for i in range(nx+1): w=w0+(w1-w0)*i/nx; f.box(max(w0,w-t),min(w1,w+t),y0,y1,back,d+.03,'steel',c,R=np.eye(3))
    for j in range(ny+1): y=y0+(y1-y0)*j/ny; f.box(w0,w1,max(y0,y-t),min(y1,y+t),back,d+.028,'steel',c,R=np.eye(3))
def wframe(f,w0,w1,y0,y1,c=DK,sill=True,th=.35,lint='concrete'):
    """frame of an opening you can climb through"""
    for q in((w0,w0+.05,y0,y1),(w1-.05,w1,y0,y1),(w0+.05,w1-.05,y1-.05,y1)): f.box(*q,-th*.6,-th*.6+.07,'steel',c,R=np.eye(3))
    if sill: f.box(w0-.10,w1+.10,y0-.10,y0+.012,-th-.03,.07,lint,(1,1,.98),bev=.015,R=np.eye(3),board=0)
    if lint: f.box(w0-.18,w1+.18,y1,y1+.20,-.05,.03,lint,(.98,.98,.96),bev=.012,board=0)
