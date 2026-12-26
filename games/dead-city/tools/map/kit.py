"""kit.py: town building kit. metres, y up. Everything goes through emit(); real walls also write axis-aligned colliders"""
import numpy as np,math
PI=math.pi; TILE=dict(plaster=3.,brick=2.,stone=2.4,sand=4.,paving=4.,wood=2.,paint=2.,cloth=2.,metal=2.,tiles=2.,decals=1.,grass=1.); A=lambda *a:np.array(a,float); NP=dict(wood=12,paint=14)
def sr(c): c=np.asarray(c,float); return np.where(c<.04045,c/12.92,((c+.055)/1.055)**2.4)
class State: pass
G=State(); G.m={}; G.col=[]; G.side=0; G.dens=1.; G.obj='town'; G.r=np.random.default_rng(1); G.props=[]; G.warp=True
nrm=lambda v:v/max(1e-12,float(np.linalg.norm(v)))
def rot(p): p=np.asarray(p,float); return p*A(-1,1,-1) if G.side else p
def emit(mat,P,UV,C,ang=30,dirt=1.):
    """P (n,3,3) UV (n,3,2) C (3,) or (n,3,3) in sRGB"""
    P=np.asarray(P,float).reshape(-1,3,3); n=len(P); C=np.broadcast_to(np.asarray(C,float),(n,3,3)) if np.ndim(C)<3 else np.asarray(C,float); D=G.m.setdefault((G.obj,mat),[]); D.append((rot(P),np.asarray(UV,float).reshape(-1,3,2),C.copy(),np.full(n,ang,float),np.full(n,G.dens),np.full(n,dirt),np.full(n,G.warp)))
def quad(mat,q,uv,c,**k): q=np.asarray(q,float); uv=np.asarray(uv,float); emit(mat,[q[[0,1,2]],q[[0,2,3]]],[uv[[0,1,2]],uv[[0,2,3]]],c,**k)
def col(x0,y0,z0,x1,y1,z1,surf='stone',kind='solid',name=''):
    a=rot((x0,y0,z0)); b=rot((x1,y1,z1)); lo,hi=np.minimum(a,b),np.maximum(a,b); G.col.append(dict(min=[round(float(v),3) for v in lo],max=[round(float(v),3) for v in hi],surface=surf,kind=kind,name=name))
# ---- faces: a vertical plane with an outward side. w = world coordinate along the wall, y = height, d = distance outwards
class Face:
    def __init__(s,n,c,w0,w1): s.n,s.c,s.w0,s.w1=n,c,min(w0,w1),max(w0,w1); s.ax=2 if n in 'Zz' else 0; s.sg=1 if n in 'ZX' else -1; s.left=1 if n in 'Zx' else -1; s.off=G.r.uniform(0,7,2)
    def P(s,w,y,d=0.): v=s.c+s.sg*d; return A(w,y,v) if s.ax==2 else A(v,y,w)
    def box(s,w0,w1,y0,y1,d0,d1,mat,c,**k):
        if d0<=0 and d1>0 and 'R' not in k: k['skip']=k.get('skip','')+s.n.swapcase()
        a,b=s.P(w0,y0,d0),s.P(w1,y1,d1); abox(np.minimum(a,b),np.maximum(a,b),mat,c,**k)
def cuts(lo,hi,marks,cell):
    m=sorted({round(float(x),4) for x in [lo,hi]+[x for x in marks if lo<x<hi]}); o=[m[0]]
    for a,b in zip(m,m[1:]):
        n=max(1,int(round((b-a)/cell))); o+= [a+(b-a)*(i+1)/n for i in range(n)]
    return o
def panel(f,y0,y1,holes=(),mat='plaster',c=(1,1,1),d=0.,cell=1.25,w0=None,w1=None,off=None,top=None,**k):
    """wall skin on a face, with rectangular holes (w0,w1,y0,y1). top(w): height of a broken upper edge"""
    w0=f.w0 if w0 is None else w0; w1=f.w1 if w1 is None else w1; T=TILE[mat]; off=f.off if off is None else off; X=cuts(w0,w1,[v for h in holes for v in h[:2]],cell); Y=cuts(y0,y1,[v for h in holes for v in h[2:4]]+([y0+.3,y0+.8] if y0<.1 and mat!='tiles' else []),cell); P=[];U=[]
    uv=lambda w,y:((f.left*w)/T+off[0],-y/T+off[1])
    for a,b in zip(X,X[1:]):
        for e,g in zip(Y,Y[1:]):
            cx,cy=(a+b)/2,(e+g)/2
            if any(h[0]<cx<h[1] and h[2]<cy<h[3] for h in holes): continue
            ga,gb=g,g
            if top is not None and g==Y[-1]: ga,gb=top(a),top(b)
            q=[(a,e),(b,e),(b,gb),(a,ga)] if f.left>0 else [(b,e),(a,e),(a,ga),(b,gb)]
            p=[f.P(w,y,d) for w,y in q]; u=[uv(w,y) for w,y in q]; P+=[[p[0],p[1],p[2]],[p[0],p[2],p[3]]]; U+=[[u[0],u[1],u[2]],[u[0],u[2],u[3]]]
    if P: emit(mat,P,U,c,**k)
def flat(x0,z0,x1,z1,y,mat,c=(1,1,1),holes=(),up=True,cell=1.25,off=(0,0),turn=False,**k):
    X=cuts(x0,x1,[v for h in holes for v in (h[0],h[2])],cell); Z=cuts(z0,z1,[v for h in holes for v in (h[1],h[3])],cell); T=TILE[mat]; P=[];U=[]
    for a,b in zip(X,X[1:]):
        for e,g in zip(Z,Z[1:]):
            if any(h[0]<(a+b)/2<h[2] and h[1]<(e+g)/2<h[3] for h in holes): continue
            q=[(a,g),(b,g),(b,e),(a,e)]; q=q if up else q[::-1]; p=[A(x,y,z) for x,z in q]; u=[((z,x) if turn else (x,z)) for x,z in q]; u=[(s/T+off[0],t/T+off[1]) for s,t in u]; P+=[[p[0],p[1],p[2]],[p[0],p[2],p[3]]]; U+=[[u[0],u[1],u[2]],[u[0],u[2],u[3]]]
    emit(mat,P,U,c,**k)
def _uv(P,mat,ax,ln,off,lo,hi,board):
    """box mapping. ln = long axis (grain)"""
    T=TILE[mat]; o=[i for i in range(3) if i!=ax]; 
    if mat in NP: u=ln if ln!=ax else o[0]; v=[i for i in o if i!=u][0]
    else: u,v=(2,1) if ax==0 else ((0,2) if ax==1 else (0,1))
    X,Y=P[...,u],P[...,v]
    if board and mat in NP: n=NP[mat]; k=board-1; w=max(1e-6,hi[v]-lo[v]); f=(Y-lo[v])/w; return np.stack([X/T+off[0],-(k+.09+.82*f)/n],-1)
    return np.stack([X/T+off[0],-Y/T+off[1]],-1)
def abox(lo,hi,mat='stone',c=(1,1,1),bev=0.,skip='',board=None,R=None,at=None,off=None,jit=0.,vary=.10,ang=25,**k):
    """box lo..hi. bev = chamfer. skip: faces x X y Y z Z. R, at: turned about the point at"""
    lo,hi=np.asarray(lo,float),np.asarray(hi,float); sz=hi-lo; ln=int(np.argmax(sz)); r=G.r; off=r.uniform(0,9,2) if off is None else off; board=(1+int(r.integers(NP[mat]))) if (mat in NP and board is None and sorted(sz)[1]<.34) else (board or 0); c=np.asarray(c,float)*(1+vary*(r.uniform()-.5)*2); ct=(lo+hi)/2; T=[]; b=min(bev,sz.min()*.45)
    def fin(P,ax): P=np.asarray(P,float); n=np.cross(P[1]-P[0],P[2]-P[0]); P=P if n@(P.mean(0)-ct)>0 else P[::-1]; T.append((P,ax))
    J=r.uniform(-1,1,(2,2,2,3))*jit; co=lambda i,j,l:np.array([[lo,hi][i][0],[lo,hi][j][1],[lo,hi][l][2]])+J[i,j,l]; nm=('xX','yY','zZ')
    def v(i,j,l,ax): s=A(1 if i==0 else -1,1 if j==0 else -1,1 if l==0 else -1)*b; s[ax]=0; return co(i,j,l)+s
    for ax in range(3):
        o=[i for i in range(3) if i!=ax]
        for e in(0,1):
            if nm[ax][e] in skip: continue
            q=[]
            for a,d in((0,0),(1,0),(1,1),(0,1)): I=[0,0,0]; I[ax]=e; I[o[0]]=a; I[o[1]]=d; q.append(v(*I,ax))
            fin([q[0],q[1],q[2]],ax); fin([q[0],q[2],q[3]],ax)
    if b>0:
        for ax in range(3): # edges along ax
            o=[i for i in range(3) if i!=ax]
            for a in(0,1):
                for d in(0,1):
                    if nm[o[0]][a] in skip or nm[o[1]][d] in skip: continue
                    I=[0,0,0]; I[o[0]]=a; I[o[1]]=d; K=list(I); K[ax]=1; q=[v(*I,o[0]),v(*K,o[0]),v(*K,o[1]),v(*I,o[1])]; fin([q[0],q[1],q[2]],o[0]); fin([q[0],q[2],q[3]],o[0])
        for i in(0,1):
            for j in(0,1):
                for l in(0,1):
                    if nm[0][i] in skip or nm[1][j] in skip or nm[2][l] in skip: continue
                    fin([v(i,j,l,0),v(i,j,l,1),v(i,j,l,2)],1)
    if not T: return
    P=np.array([t[0] for t in T]); U=np.array([_uv(t[0],mat,t[1],ln,off,lo,hi,board) for t in T])
    if R is not None: at=ct if at is None else np.asarray(at,float); P=(P-at)@np.asarray(R).T+at
    emit(mat,P,U,c,ang=ang,**k)
def Rm(ax,deg): a=nrm(np.array(ax,float)); t=math.radians(deg); K=np.array([[0,-a[2],a[1]],[a[2],0,-a[0]],[-a[1],a[0],0]]); return np.eye(3)+math.sin(t)*K+(1-math.cos(t))*K@K
def beam(a,b,w,t,mat='wood',c=(1,1,1),up=(0,1,0),bev=0.,**k):
    """board from a to b, w wide, t thick along up"""
    a,b=np.array(a,float),np.array(b,float); L=np.linalg.norm(b-a); x=(b-a)/L; u=np.array(up,float); u=nrm(u-x*(u@x)); z=np.cross(x,u); m=(a+b)/2; abox(m-A(L,t,w)/2,m+A(L,t,w)/2,mat,c,bev,R=np.stack([x,u,z],1),at=m,**k)
def tube(pts,r,mat,c=(1,1,1),n=6,caps=True,ang=60,**k):
    pts=[np.asarray(p,float) for p in pts]; T=TILE[mat]; R=[r]*len(pts) if np.ndim(r)==0 else r; rings=[];L=0;Ls=[0]
    for i in range(1,len(pts)): L+=np.linalg.norm(pts[i]-pts[i-1]); Ls.append(L)
    ref=A(0,1,0) if abs(nrm(pts[-1]-pts[0])[1])<.9 else A(1,0,0); o=G.r.uniform(0,5,2)
    for i,p in enumerate(pts):
        d=nrm(pts[min(i+1,len(pts)-1)]-pts[max(i-1,0)]); a=nrm(np.cross(ref,d)); b=np.cross(d,a); rings.append([p+R[i]*(a*math.cos(2*PI*j/n)+b*math.sin(2*PI*j/n)) for j in range(n+1)])
    P=[];U=[]
    for i in range(len(pts)-1):
        for j in range(n):
            q=[rings[i][j],rings[i][j+1],rings[i+1][j+1],rings[i+1][j]]; vv=(lambda jj:-(3+.1+.8*jj/n)/NP[mat]) if mat in NP else (lambda jj:jj/n*.6); u=[(Ls[i]/T+o[0],vv(j)),(Ls[i]/T+o[0],vv(j+1)),(Ls[i+1]/T+o[0],vv(j+1)),(Ls[i+1]/T+o[0],vv(j))]; P+=[[q[0],q[1],q[2]],[q[0],q[2],q[3]]]; U+=[[u[0],u[1],u[2]],[u[0],u[2],u[3]]]
    if caps:
        for i,f in((0,1),(-1,0)):
            for j in range(1,n-1): t=[rings[i][0],rings[i][j],rings[i][j+1]]; t=t[::-1] if f else t; P.append(t); U.append([(o[0]+x_[0]/T+x_[2]/T,x_[1]/T) for x_ in t])
    emit(mat,P,U,c,ang=ang,**k)
def lathe(at,prof,mat,c=(1,1,1),n=12,ang=50,R=None,**k):
    at=np.asarray(at,float); T=TILE[mat]; R=np.eye(3) if R is None else R; o=G.r.uniform(0,5,2); P=[];U=[]; rm=max(p[0] for p in prof); rp=max(1,round(2*PI*rm/T)); s=0; S=[0]
    for a,b in zip(prof,prof[1:]): s+=math.hypot(b[0]-a[0],b[1]-a[1]); S.append(s)
    f=lambda i,j:at+R@A(prof[j][0]*math.cos(2*PI*i/n),prof[j][1],-prof[j][0]*math.sin(2*PI*i/n)); g=lambda i,j:(i/n*rp+o[0],-S[j]/T+o[1])
    for i in range(n):
        for j in range(len(prof)-1):
            for t in(((i,j),(i+1,j),(i+1,j+1)),((i,j),(i+1,j+1),(i,j+1))):
                p=[f(*x) for x in t]
                if np.linalg.norm(np.cross(p[1]-p[0],p[2]-p[0]))>1e-7: P.append(p); U.append([g(*x) for x in t])
    emit(mat,P,U,c,ang=ang,**k)
def grid(f,nu,nv,mat,c,ang=80,uv=None,cf=None,skipf=None,**k):
    """surface f(u,v) in 0..1"""
    T=TILE[mat]; V=np.array([[f(i/nu,j/nv) for j in range(nv+1)] for i in range(nu+1)]); P=[];U=[];C=[]; uv=uv or (lambda u,v:(u,v))
    for i in range(nu):
        for j in range(nv):
            if skipf and skipf((i+.5)/nu,(j+.5)/nv): continue
            q=[(i,j),(i+1,j),(i+1,j+1),(i,j+1)]
            for t in((0,1,2),(0,2,3)): P.append([V[q[a]] for a in t]); U.append([uv(q[a][0]/nu,q[a][1]/nv) for a in t]); C.append([c if cf is None else cf(q[a][0]/nu,q[a][1]/nv) for a in t])
    emit(mat,P,U,np.array(C,float),ang=ang,**k)
def rock(p,s,mat='stone',c=(1,1,1),flat_=.7,**k):
    r=G.r; h=A(s*r.uniform(.7,1.2),s*flat_*r.uniform(.6,1.1),s*r.uniform(.6,1.1))/2; p=np.asarray(p,float); abox(p-h,p+h,mat,c,R=Rm(r.normal(size=3),r.uniform(0,38))@Rm((0,1,0),r.uniform(0,360)),jit=s*.13,vary=.14,**k)
# ---- decals
REG=dict(brickA=(0,.5,.5,1),brickB=(.5,.5,1,1),streak=(0,0,.25,.5),crack=(.25,0,.5,.5),bullets=(.5,.25,.75,.5),soot=(.75,.25,1,.5),drift=(.5,0,1,.125),grass=(.5,.125,1,.25))
def decal(f,w,y,sw,sh,reg,c=(1,1,1),d=.012,flip=False,clip=None):
    """middle w,y; size sw x sh. clip=(w0,w1,y0,y1) cuts it"""
    a,b,e,g=w-sw/2,w+sw/2,y-sh/2,y+sh/2; x0,y0,x1,y1=REG[reg]; cl=clip or (f.w0,f.w1,-9,99); X=cuts(max(a,cl[0]),min(b,cl[1]),[],1.25); Y=cuts(max(e,cl[2]),min(g,cl[3]),[],1.25)
    if X[-1]-X[0]<.05 or Y[-1]-Y[0]<.05: return
    def uv(w_,y_): u=(w_-a)/sw; u=u if f.left>0 else 1-u; u=1-u if flip else u; return x0+(x1-x0)*(.004+.992*u),1-(y0+(y1-y0)*(.004+.992*(y_-e)/sh))
    P=[];U=[]
    for p,q in zip(X,X[1:]):
        for s,t in zip(Y,Y[1:]):
            z=[(p,s),(q,s),(q,t),(p,t)]; z=z if f.left>0 else [(q,s),(p,s),(p,t),(q,t)]; pp=[f.P(*k,d) for k in z]; uu=[uv(*k) for k in z]; P+=[[pp[0],pp[1],pp[2]],[pp[0],pp[2],pp[3]]]; U+=[[uu[0],uu[1],uu[2]],[uu[0],uu[2],uu[3]]]
    emit('decals',P,U,c,dirt=0.)
def gdecal(x,z,sx,sz,reg,y=.02,deg=0,c=(1,1,1),hf=None):
    x0,y0,x1,y1=REG[reg]; R=Rm((0,1,0),deg); n=max(1,int(max(sx,sz)/.7)); 
    def f(u,v): p=A(x,0,z)+R@A((u-.5)*sx,0,(.5-v)*sz); q=rot(p); p[1]=(hf(q[0],q[2]) if hf else 0)+y; return p
    grid(f,n,n,'decals',c,uv=lambda u,v:(x0+(x1-x0)*u,1-(y0+(y1-y0)*v)),dirt=0.)
def grass(x,z,s=.5,y=0.):
    for a in(G.r.uniform(0,180),G.r.uniform(0,180)):
        R=Rm((0,1,0),a); w=s*2*G.r.uniform(.8,1.1); h=s*G.r.uniform(.8,1.15); p=[A(x,y-.02,z)+R@A(u,v,0) for u,v in((-w/2,0),(w/2,0),(w/2,h),(-w/2,h))]; x0,y0,x1,y1=REG['grass']; quad('grass',p,[(x0,1-y0),(x1,1-y0),(x1,1-y1+.002),(x0,1-y1+.002)],(1,1,1),dirt=0.)
# ---- pieces on a face
WD=(.86,.80,.72); DK=(.10,.085,.07)
def shutter(f,w0,w1,y0,y1,d,c,mat='paint',open_=0.,hinge=0,th=.04):
    """one leaf with two cross boards and a brace. open_ in degrees, hinge 0 at w0, 1 at w1"""
    W=w1-w0; h=y1-y0; at=f.P(w0 if hinge==0 else w1,y0,d); sgn=(1 if hinge==0 else -1)*(1 if f.left>0 else -1); R=Rm((0,1,0),-open_*sgn) if open_ else None
    def b(a0,a1,b0,b1,e0,e1,**k): p,q=f.P(a0,b0,e0),f.P(a1,b1,e1); abox(np.minimum(p,q),np.maximum(p,q),mat,c,R=R,at=at,**k)
    n=max(2,round(W/.17)); 
    for i in range(n): b(w0+W*i/n+.003,w0+W*(i+1)/n-.003,y0+G.r.uniform(0,.012),y1-G.r.uniform(0,.015),d,d+th*.6,vary=.07,skip='' if open_ else ('z' if f.n=='Z' else 'Z' if f.n=='z' else 'x' if f.n=='X' else 'X'))
    for y in(y0+h*.16,y1-h*.16): b(w0+.03,w1-.03,y-.045,y+.045,d+th*.6,d+th*1.25,vary=.07)
def frame(f,w0,w1,y0,y1,c=WD,d0=-.10,d1=.035,b=.09,sill=True,lint=True,mat='wood'):
    """timber round an opening"""
    f.box(w0,w0+b,y0,y1,d0,d1,mat,c,bev=.008); f.box(w1-b,w1,y0,y1,d0,d1,mat,c,bev=.008); f.box(w0+b,w1-b,y1-b,y1,d0,d1-.008,mat,c,bev=.008)
    if lint: f.box(w0-.22,w1+.22,y1,y1+.17,d0*.4,d1+.03,mat,tuple(x*.82 for x in c),bev=.018)
    if sill: f.box(w0-.12,w1+.12,y0-.11,y0,-.06,.11,'stone',(1,1,1),bev=.02)
def niche(f,w0,w1,y0,y1,dep,c,mat='plaster',back=True,bc=DK):
    """reveals of a hole in a skin, dep deep; back closes it"""
    T=TILE[mat]; o=f.off
    for q,u in(((w0,w0),1),((w1,w1),-1)):
        w=q[0]; p=[f.P(w,y0,-dep),f.P(w,y0,0),f.P(w,y1,0),f.P(w,y1,-dep)]; m=float(np.cross(p[1]-p[0],p[2]-p[0])@(f.P(w+u,y0,0)-f.P(w,y0,0)))>0; p=p if m else p[::-1]; uu=[(0,y0),(dep,y0),(dep,y1),(0,y1)]; uu=uu if m else uu[::-1]; quad(mat,p,[(a/T+o[0],-b/T+o[1]) for a,b in uu],np.array(c)*.97)
    for y,u in((y0,1),(y1,-1)):
        p=[f.P(w0,y,0),f.P(w1,y,0),f.P(w1,y,-dep),f.P(w0,y,-dep)]; m=float(np.cross(p[1]-p[0],p[2]-p[0])[1]*u)>0; p=p if m else p[::-1]; uu=[(w0,0),(w1,0),(w1,dep),(w0,dep)]; uu=uu if m else uu[::-1]; quad(mat,p,[(a/T+o[0],-b/T+o[1]) for a,b in uu],np.array(c)*.97)
    if back: panel(f,y0,y1,(),'plaster',bc,d=-dep,w0=w0,w1=w1,cell=3)
def window(f,w,y,W,H,c,style,sc=(.62,.76,.74)):
    """fake window; the hole must be cut already"""
    a,b,e,g=w-W/2,w+W/2,y,y+H; r=G.r; niche(f,a,b,e,g,.20,c)
    if style=='lattice': return lattice(f,a,b,e,g)
    frame(f,a,b,e,g); a2,b2,m=a+.09,b-.09,(a+b)/2; g2=g-.09
    if style=='closed': shutter(f,a2,m-.004,e,g2,-.05,sc); shutter(f,m+.004,b2,e,g2,-.05,sc)
    elif style=='ajar': shutter(f,a2,m-.004,e,g2,-.05,sc,open_=r.uniform(70,160),hinge=0); shutter(f,m+.004,b2,e,g2,-.05,sc,open_=0 if r.uniform()<.6 else r.uniform(25,150),hinge=1)
    elif style=='half': shutter(f,a2,m-.004,e,g2,-.05,sc)
    elif style=='board':
        for i in range(3): yy=e+H*(.2+.28*i); beam(f.P(a-.10,yy+r.uniform(-.09,.09),.055),f.P(b+.10,yy+r.uniform(-.09,.09),.055),.15,.03,'wood',WD,up=f.P(0,0,1)-f.P(0,0,0))
    if style in('ajar','half','void','bars','board'):
        if style in('bars','void','half'):
            for i in range(1,5): ww=a+(b-a)*i/5; f.box(ww-.011,ww+.011,e,g2,-.12,-.098,'metal',(.75,.7,.66))
            for yy in(e+H*.33,e+H*.66): f.box(a+.05,b-.05,yy-.011,yy+.011,-.13,-.108,'metal',(.75,.7,.66))
def lattice(f,a,b,e,g,dep=.55):
    """closed wooden bay with a lattice front"""
    a,b,e,g=a-.22,b+.22,e-.28,g+.12; c=(.70,.58,.47); f.box(a,b,e-.12,e,0,dep+.05,'wood',c,bev=.02); f.box(a-.07,b+.07,g,g+.10,0,dep+.16,'wood',c,bev=.02); f.box(a+.05,b-.05,e,e+.55,0,dep-.04,'wood',c,board=0); f.box(a+.05,b-.05,e+.5,g,0,dep-.10,'plaster',(.16,.12,.09))
    for w in(a+.05,(a+b)/2,b-.05): f.box(w-.05,w+.05,e,g,dep-.09,dep,'wood',c,bev=.01)
    f.box(a,b,e+.55,e+.65,0,dep+.02,'wood',c,bev=.01); f.box(a,b,g-.10,g,0,dep+.01,'wood',c)
    n=int((b-a)/.115); m=int((g-e-.75)/.115)
    for i in range(1,n): w=a+(b-a)*i/n; f.box(w-.014,w+.014,e+.65,g-.1,dep-.055,dep-.03,'wood',c,skip='yY')
    for j in range(1,m): y=e+.65+(g-e-.75)*j/m; f.box(a+.05,b-.05,y-.014,y+.014,dep-.04,dep-.018,'wood',c,skip='xX' if f.ax==2 else 'zZ')
    for w,s in((a+.05,1),(b-.05,-1)):
        for i in range(1,4): d=dep*i/4; f.box(w-.012,w+.012,e+.65,g-.1,d-.014,d+.014,'wood',c)
        for j in range(1,m,2): y=e+.65+(g-e-.75)*j/m; f.box(w-.012,w+.012,y-.014,y+.014,.0,dep-.04,'wood',c)
    for w in(a+.18,b-.18): beam(f.P(w,e-.62,.02),f.P(w,e-.10,dep-.05),.09,.09,'wood',c,up=(0,1,0))
def door(f,w,W,H,c,dc=(.60,.74,.72),style='closed',y=0.):
    a,b=w-W/2,w+W/2; niche(f,a,b,y,y+H,.24,c); frame(f,a,b,y,y+H,sill=False,b=.11,d0=-.2,d1=.045); m=(a+b)/2; f.box(a-.10,b+.10,y,y+.07,-.2,.22,'stone',(1,1,1),bev=.02); y0,y1=y+.075,y+H-.115
    if style=='void': return
    shutter(f,a+.115,m-.004,y0,y1,-.12,dc,th=.055,open_=0); 
    if style!='half': shutter(f,m+.004,b-.115,y0,y1,-.12,dc,th=.055,open_=0)
    for i in(-1,1): f.box(m+i*.07-.016,m+i*.07+.016,y+H*.44,y+H*.52,-.055,-.03,'metal',(.6,.56,.52))
    if style=='board':
        for t,q in((.30,.07),(.60,-.10),(.78,.05)): beam(f.P(a-.14,y+H*t-q,.07),f.P(b+.14,y+H*t+q,.07),.17,.035,'wood',WD,up=f.P(0,0,1)-f.P(0,0,0))
def quoins(f,w,y0,y1,side,c=(1,1,1),d=.03,h=.36,miss=.10,ret=None):
    """corner stones on the face at its end w. side +1: the stones run towards +w"""
    y=y0;i=0
    while y+h*.6<y1:
        L=(.50 if i%2 else .30)*G.r.uniform(.92,1.08); hh=min(h,y1-y)
        if G.r.uniform()>miss: f.box(*sorted((w-side*d,w+side*L)),y+.006,y+hh-.006,-.05,d,'stone',c,bev=.022 if y<3.4 else 0,vary=.09)
        y+=h;i+=1
def base(f,h,holes=(),c=(1,1,1),d=.05,w0=None,w1=None):
    """stone foot along the wall"""
    w0=f.w0 if w0 is None else w0; w1=f.w1 if w1 is None else w1; X=[w0]+[v for a in sorted((a[0]-.02,a[1]+.02) for a in holes if a[2]<h) for v in a]+[w1]
    for a,b in zip(X[::2],X[1::2]):
        a,b=max(a,w0),min(b,w1)
        if b-a>.08:
            for p,q in zip(*(lambda z:(z,z[1:]))(cuts(a,b,[],1.6))): f.box(p,q,-.05,h,-.02,d,'stone',c,skip='y',bev=.018,vary=.03,off=f.off,board=0)
def vigas(f,y,c=(.72,.62,.52),step=1.0,L=.38,r=.075,w0=None,w1=None,miss=.12):
    w0=f.w0 if w0 is None else w0; w1=f.w1 if w1 is None else w1; n=int((w1-w0-.8)/step)
    for i in range(n+1):
        if G.r.uniform()<miss: continue
        w=w0+.4+(w1-w0-.8)*(i+.0)/max(1,n)+G.r.uniform(-.04,.04); tube([f.P(w,y,-.05),f.P(w,y+G.r.uniform(-.015,.01),L*G.r.uniform(.75,1.15))],r*G.r.uniform(.85,1.1),'wood',c,n=7)
def broken(w0,w1,y,lo=.10,hi=.55,n=.38,amt=.5):
    """height profile of a broken top"""
    N=max(2,int((w1-w0)/n)); X=np.linspace(w0,w1,N+1); r=G.r; z=np.zeros(N+1); k=0
    while k<=N:
        L=int(r.integers(2,6)); z[k:k+L]=0 if r.uniform()>amt else r.uniform(lo,hi); k+=L
    z+=r.uniform(0,.06,N+1)*(z>0); return lambda w:y-float(np.interp(w,X,z)),X
def parapet(f,y0,y1,th,c,amt=.4,lo=.12,hi=.5,cap=True,back=True,mat='plaster'):
    """low wall on a roof, its outer face flush with f; broken in places, then the mud bricks show"""
    fn,X=broken(f.w0,f.w1,y1,lo,hi,amt=amt); g=Face(f.n.swapcase(),f.P(0,0,-th)[f.ax],f.w0,f.w1); hb=[(a+b)/2 for a,b in zip(X,X[1:])]; H=[fn(w) for w in hb]
    for (a,b),h in zip(zip(X,X[1:]),H):
        full=h>y1-.05; panel(f,y0,h,(),mat,c,w0=a,w1=b,cell=2.,off=f.off)
        if back: panel(g,y0,h,(),mat,c,w0=a,w1=b,cell=2.,off=f.off)
        if full and cap: f.box(a,b,h,h+.055,-th-.035,.035,'stone' if mat=='plaster' else 'brick',(.98,.94,.86),vary=.05,skip='xX' if f.ax==2 else 'zZ',off=f.off,board=0)
        else: f.box(a+.004,b-.004,h-.16,h,-th+.01,.004-.012,'brick',(1,1,1),skip='yxX' if f.ax==2 else 'yzZ',off=f.off,vary=.04)
    for a,p,q in zip(X[1:-1],H,H[1:]): # steps between two heights
        if abs(p-q)>.02:
            l,h=min(p,q),max(p,q); m='brick'; T=TILE[m]; s=[f.P(a,l,-th),f.P(a,l,0),f.P(a,h,0),f.P(a,h,-th)]; s=s if (p<q)==(f.left>0) else s[::-1]; u=[(0,l),(th,l),(th,h),(0,h)]; u=u if (p<q)==(f.left>0) else u[::-1]; quad(m,s,[(z/T,-t/T) for z,t in u],(1,1,1))
def balcony(f,w0,w1,y,dep,c=WD,real=False,rail=.95,holes=()):
    n=max(2,int((w1-w0)/.9)); 
    for i in range(n+1): w=w0+.08+(w1-w0-.16)*i/n; f.box(w-.06,w+.06,y-.21,y-.05,-.1,dep+.06,'wood',c,bev=.012)
    k=max(1,int(dep/.17))
    for i in range(k): f.box(w0,w1,y-.05,y,dep*i/k+.004,dep*(i+1)/k-.004,'wood',c,vary=.13)
    for i in range(0,n+1,1 if n<4 else 2): w=w0+.08+(w1-w0-.16)*i/n; f.box(w-.045,w+.045,y,y+rail,dep-.09,dep,'wood',c,bev=.01)
    for w in(w0+.045,w1-.045): f.box(w-.04,w+.04,y,y+rail,0,.08,'wood',c)
    f.box(w0,w1,y+rail-.02,y+rail+.05,dep-.11,dep+.02,'wood',c,bev=.012); f.box(w0+.02,w1-.02,y+.12,y+.18,dep-.07,dep-.03,'wood',c)
    m=int((w1-w0)/.14)
    for i in range(1,m):
        if G.r.uniform()<.08: continue
        w=w0+(w1-w0)*i/m; f.box(w-.017,w+.017,y+.15,y+rail,dep-.065,dep-.035,'wood',c,skip='yY')
    for w in(w0+.045,w1-.045):
        a=f.P(w,y+rail+.015,0); b=f.P(w,y+rail+.015,dep); beam(a,b,.08,.06,'wood',c)
        for i in range(1,int(dep/.14)): d=.14*i; f.box(w-.017,w+.017,y+.0,y+rail,d-.017,d+.017,'wood',c,skip='yY')
    for w in(w0+.10,w1-.10): beam(f.P(w,y-.95,.02),f.P(w,y-.20,dep*.72),.10,.10,'wood',c)
def wallgeo(ax,a0,a1,b0,b1,y0,y1,holes=(),front=('plaster',(1,1,1)),back=None,ends=(True,True),surf='plaster',top=None,topface=False,colr=True,cell=1.25,name='',fakef=(),fakeb=()):
    """real wall with holes. ax 'x': runs along x from a0 to a1, z from b0 to b1; front looks to +z (or +x for ax 'z'). Holes: (w0,w1,y0,y1[,'arch']). Returns the two faces"""
    f=Face('Z' if ax=='x' else 'X',b1,a0,a1); g=Face('z' if ax=='x' else 'x',b0,a0,a1); back=back or front; th=b1-b0; H=[h[:4] for h in holes]
    panel(f,y0,y1,H+list(fakef),front[0],front[1],top=top,cell=cell); panel(g,y0,y1,H+list(fakeb),back[0],back[1],top=top,cell=cell)
    for h in holes:
        w0,w1,e,k=h[:4]; mt,c=front
        for w,u in((w0,1),(w1,-1)): # jambs
            T=TILE[mt]; k2=k-(ARCH if len(h)>4 else 0); p=[f.P(w,e,-th),f.P(w,e,0),f.P(w,k2,0),f.P(w,k2,-th)]; m=float(np.cross(p[1]-p[0],p[2]-p[0])@(f.P(w+u,e,0)-f.P(w,e,0)))>0; p=p if m else p[::-1]; uu=[(0,e),(th,e),(th,k2),(0,k2)]; uu=uu if m else uu[::-1]; quad(mt,p,[(q/T+f.off[0],-t/T) for q,t in uu],c)
        if e>y0+.01: a,b=f.P(w0,e,-th),f.P(w1,e,0); flat(min(a[0],b[0]),min(a[2],b[2]),max(a[0],b[0]),max(a[2],b[2]),e,'stone' if mt=='stone' else mt,c)
        if len(h)>4: arch(f,w0,w1,k,th,front,back)
        elif k<y1-.01: a,b=f.P(w0,k,-th),f.P(w1,k,0); flat(min(a[0],b[0]),min(a[2],b[2]),max(a[0],b[0]),max(a[2],b[2]),k,mt,c,up=False)
    for w,on,u in((a0,ends[0],-1),(a1,ends[1],1)):
        if on:
            e=Face(('X' if u>0 else 'x') if ax=='x' else ('Z' if u>0 else 'z'),w,b0,b1); panel(e,y0,y1 if top is None else top(w),(),front[0],front[1])
    if topface: a,b=f.P(a0,y1,-th),f.P(a1,y1,0); flat(min(a[0],b[0]),min(a[2],b[2]),max(a[0],b[0]),max(a[2],b[2]),y1,front[0],front[1])
    if colr:
        X=sorted({a0,a1}|{v for h in holes for v in h[:2]}); 
        def add(p,q,e,k):
            if q-p>.01 and k-e>.01: (col(p,e,b0,q,k,b1,surf,name=name) if ax=='x' else col(b0,e,p,b1,k,q,surf,name=name))
        run=None
        for p,q in zip(X,X[1:]):
            hh=sorted([h for h in holes if h[0]<(p+q)/2<h[1]],key=lambda h:h[2])
            if not hh: add(p,q,y0,y1); continue
            y=y0
            for h in hh:
                add(p,q,y,h[2]); y=h[3]
                if len(h)>4:
                    n=4; W=h[1]-h[0]
                    for i in range(n):
                        u0,u1=i/n,(i+1)/n; um=u0 if u0>=.5 else u1; t=1-(2*um-1)**2; add(h[0]+W*u0,h[0]+W*u1,h[3]-ARCH*(1-t**.5)*.999 if False else h[3]-ARCH*(1-math.sqrt(max(0,t))),h[3])
            add(p,q,y,y1)
    return f,g
ARCH=.75
def arch(f,w0,w1,top,th,front,back,n=12):
    """fills the corners of a rectangular hole to an elliptic arch; stone ring on both faces"""
    W=w1-w0; m=(w0+w1)/2; cv=lambda i:(m-W/2*math.cos(PI*i/n),top-ARCH+ARCH*math.sin(PI*i/n)); g=Face(f.n.swapcase(),f.P(0,0,-th)[f.ax],f.w0,f.w1); g.off=f.off
    for F,(mt,c) in((f,front),(g,back)):
        T=TILE[mt]; P=[];U=[]
        for i in range(n):
            a,b=cv(i),cv(i+1); q=[a,b,(b[0],top),(a[0],top)]; q=q if F.left>0 else [q[1],q[0],q[3],q[2]]
            for t in((0,1,2),(0,2,3)):
                p=[F.P(*q[k]) for k in t]
                if np.linalg.norm(np.cross(p[1]-p[0],p[2]-p[0]))>1e-7: P.append(p); U.append([(F.left*q[k][0]/T+F.off[0],-q[k][1]/T+F.off[1]) for k in t])
        emit(mt,P,U,c)
        for i in range(n+1): # ring of wedge stones
            t=PI*i/n; e=A(-math.cos(t)*W/2,math.sin(t)*ARCH); nn=A(-math.cos(t)/(W/2),math.sin(t)/ARCH); nn/=np.linalg.norm(nn); ct=(m+e[0]+nn[0]*.13,top-ARCH+e[1]+nn[1]*.13); L=.30 if i%2 else .26; wd=PI*(W/2+.13)/n*(.80 if W>2.5 else .92)*(.72+.35*abs(math.sin(t))); an=math.degrees(math.atan2(nn[1],nn[0])); cc=F.P(ct[0],ct[1],0); ax=F.P(1,0,0)-F.P(0,0,0); o=F.P(0,0,1)-F.P(0,0,0); X=ax*nn[0]+A(0,1,0)*nn[1]; Z=o; Y=np.cross(Z,X); abox(cc-A(L/2,wd/2,.05),cc+A(L/2,wd/2,.045),'stone',(1,1,1),bev=.014,R=np.stack([X,Y,Z],1),at=cc,vary=.09)
    mt,c=front; T=TILE['stone']; P=[];U=[]
    for i in range(n):
        a,b=cv(i),cv(i+1); q=[f.P(*a,-th),f.P(*a,0),f.P(*b,0),f.P(*b,-th)]; q=q[::-1] if f.left>0 else q; q=q[::-1]; s=i*.3; u=[(0,s),(th,s),(th,s+.3),(0,s+.3)]
        u=u if f.left>0 else u[::-1]; P+=[[q[0],q[1],q[2]],[q[0],q[2],q[3]]]; U+=[[(z[0]/T,z[1]/T) for z in(u[0],u[1],u[2])],[(z[0]/T,z[1]/T) for z in(u[0],u[2],u[3])]]
    # make sure it looks down
    P=np.array(P); mid=f.P(m,top-ARCH,-th/2); 
    for i in range(len(P)):
        nn=np.cross(P[i][1]-P[i][0],P[i][2]-P[i][0])
        if nn@(mid-P[i].mean(0))<0: P[i]=P[i][::-1]; U[i]=U[i][::-1]
    emit('stone',P,U,(1,1,1),ang=40)
# ---- cloth, rope, small things
def sag(a,b,s,n): a,b=np.asarray(a,float),np.asarray(b,float); return [a+(b-a)*t-A(0,4*s*t*(1-t),0) for t in np.linspace(0,1,n+1)]
def rope(a,b,s=.2,r=.012,n=8,c=(.80,.68,.50)): tube(sag(a,b,s,n),r,'cloth',c,n=4,caps=False,dirt=0.)
def cloth4(p00,p10,p11,p01,sg=.35,nu=8,nv=6,cols=((.86,.50,.36),(.95,.88,.74)),stripes=8,wav=.05,torn=.0,along=0):
    """cloth between four points, hanging through"""
    p=[np.asarray(x,float) for x in(p00,p10,p11,p01)]; r=G.r; ph=r.uniform(0,6,4); W=np.linalg.norm(p[1]-p[0]); Hh=np.linalg.norm(p[3]-p[0]); cut=r.uniform(0,1,(64,2))
    def f(u,v): q=(p[0]*(1-u)+p[1]*u)*(1-v)+(p[3]*(1-u)+p[2]*u)*v; return q-A(0,sg*4*u*(1-u)*(.35+.65*4*v*(1-v))+sg*.5*4*v*(1-v)*.8+wav*math.sin(u*9+ph[0]+v*3)*math.sin(v*7+ph[1]),0)
    nn=stripes if stripes else nu; nu=max(nu,stripes); nv=max(nv,int(Hh/.7))
    def cc(u,v): return cols[0]
    T=TILE['cloth']; V=[[f(i/nu,j/nv) for j in range(nv+1)] for i in range(nu+1)]
    for k,cl in enumerate(cols):
        P=[];U=[]
        for i in range(nu):
            for j in range(nv):
                s=(int(i/nu*nn) if along==0 else int(j/nv*nn))%len(cols)
                if s!=k: continue
                if torn and ((j==nv-1 and cut[i,0]<torn) or (j==nv-2 and cut[i,0]<torn*.45)): continue
                q=[(i,j),(i+1,j),(i+1,j+1),(i,j+1)]
                for t in((0,1,2),(0,2,3)): P.append([V[q[a][0]][q[a][1]] for a in t]); U.append([(q[a][0]/nu*W/T,q[a][1]/nv*Hh/T) for a in t])
        if P: emit('cloth',P,U,cl,ang=80,dirt=0.)
def pennants(a,b,s=.5,n=14,cols=((.80,.45,.34),(.90,.78,.52),(.55,.70,.68),(.92,.88,.78))):
    p=sag(a,b,s,n); tube(p,.008,'cloth',(.6,.5,.38),n=3,caps=False,dirt=0.); d=nrm(p[-1]-p[0]); r=G.r
    for i in range(n):
        if r.uniform()<.22: continue
        x=p[i]+(p[i+1]-p[i])*.5; w=.13; h=r.uniform(.2,.3); t=[x-d*w,x+d*w,x+A(0,-h,0)+np.cross(d,A(0,1,0))*r.uniform(-.12,.12)]; emit('cloth',[t],[[(0,0),(.13,0),(.06,.15)]],cols[r.integers(len(cols))],dirt=0.)
def awning(f,w0,w1,y,dep,drop=.45,cols=((.86,.50,.36),(.95,.88,.74)),poles=True,torn=.3,yg=0.):
    a,b,c_,d=f.P(w0,y,.03),f.P(w1,y,.03),f.P(w1,y-drop,dep),f.P(w0,y-drop,dep); cloth4(a,b,c_,d,sg=.10,nu=8,nv=5,cols=cols,stripes=int((w1-w0)/.28),wav=.025); v=lambda p:p-A(0,.24,0); q=f.P(0,0,1)-f.P(0,0,0)
    cloth4(d,c_,v(c_)+q*.03,v(d)+q*.03,sg=.0,nu=8,nv=2,cols=cols,stripes=int((w1-w0)/.28),wav=.02,torn=torn); f.box(w0-.05,w1+.05,y-.02,y+.04,0,.06,'wood',WD)
    for w,p in((w0,d),(w1,c_)):
        beam(f.P(w,y-.03,.03),f.P(w,y-drop-.02,dep),.045,.045,'wood',WD)
        if poles: beam(f.P(w,yg,dep-.03),f.P(w,y-drop,dep-.03),.06,.06,'wood',WD,up=q)
        else: beam(f.P(w,y-drop-.75,.03),f.P(w,y-drop-.03,dep*.9),.045,.045,'wood',WD)
def pot(x,z,h=.6,c=(.86,.56,.40),y=0.,kind=0,R=None):
    r=h*.36; pr=[(r*.45,0),(r*.80,h*.16),(r,h*.42),(r*.86,h*.68),(r*.45,h*.86),(r*.42,h*.93),(r*.56,h),(r*.44,h*.985),(r*.36,h*.86),(0,h*.80)] if kind==0 else [(r*.62,0),(r*.9,h*.5),(r*1.05,h*.92),(r*1.12,h),(r*.95,h),(r*.86,h*.8),(0,h*.75)]; lathe((x,y,z),pr,'plaster',c,n=12,R=R)
def rubble(x,z,rx,rz,h=.5,n=26,mat='brick',c=(1,1,1),y=0.,s=(.10,.34)):
    r=G.r; ph=r.uniform(0,6); f=lambda u,v:(lambda a,q:A(x+math.cos(a)*rx*q*(1+.14*math.sin(3*a+ph)),y-.03+h*(1-q)**1.15*(1+.12*math.sin(5*a+ph)),z+math.sin(a)*rz*q))(2*PI*u,1-v); grid(f,14,4,'sand',(.94,.86,.76),uv=lambda u,v:tuple(np.array(f(u,v))[[0,2]]/4),ang=80)
    for _ in range(n):
        a=r.uniform(0,2*PI); q=r.uniform(0,1.12)**.6; k=r.uniform(*s)*(1.2-.6*q); rock((x+math.cos(a)*rx*q,y+h*max(0,1-q)**1.15+k*.12,z+math.sin(a)*rz*q),k,mat if r.uniform()<.75 else 'stone',c,flat_=.55)
def plank_lean(f,w,L=2.4,ang=14,n=2):
    for i in range(n): a=w+i*.24+G.r.uniform(-.04,.04); b=a+G.r.uniform(-.25,.25); beam(f.P(a,0.01,L*math.sin(math.radians(ang))),f.P(b,L*math.cos(math.radians(ang)),.03),G.r.uniform(.14,.2),.03,'wood',WD,up=f.P(0,0,1)-f.P(0,0,0))
def prop(name,x,z,turn=0,y=0.,c=True): G.props.append(dict(name=name,p=[float(v) for v in rot((x,y,z))],turn=(turn+(180 if G.side else 0))%360)); (pcol(name,x,z,turn,y) if c else None)
PC={'stall':[(2.4,0,1.,.8),(2.8,2.4,2.55,2.)],'kiosk':[(4,0,2.6,4),(4.6,2.6,2.75,4.6)],'palm':[(.6,0,5.5,.6)],'counter-long':[(6,0,1,1)],'wagon':[(3,0,2.4,1.5)],'handcart':[(2.4,0,1.3,1.4)],'crates-tall':[(1.5,0,2.4,3)],'crates-plaza':[(2,0,2.2,2)],'crate':[(1.2,0,1.2,1.2)],'barrels':[(1.2,0,1.2,1.2)],'well':[(2,0,.9,2)],'watertank':[(2.4,0,1.8,2.4)],'sandbags':[(3,0,1.1,.6)]}
SF={'well':'stone','watertank':'metal','sandbags':'sand','kiosk':'plaster'}
def pcol(n,x,z,turn,y):
    for w,a,b,d in PC[n]: w,d=(d,w) if turn%180 else (w,d); col(x-w/2,y+a,z-d/2,x+w/2,y+b,z+d/2,'cloth' if (n=='stall' and a>1) else SF.get(n,'wood'),name='prop-'+n)
