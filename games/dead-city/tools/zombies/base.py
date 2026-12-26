"""Human base from the CC0 MPFB2 data: body shape, Mixamo-named joints, skin weights, A-pose. Units m, Blender axes (x left, -y front, z up)."""
import json,gzip,numpy as np,os
D=os.path.dirname(os.path.abspath(__file__))+'/anny/anny/data/mpfb2/'
def load():
    V=[];VT=[];F=[];FT=[];G=[];g=''
    for l in open(D+'3dobjs/base.obj'):
        p=l.split()
        if not p: continue
        if p[0]=='v': V.append([float(x) for x in p[1:4]])
        elif p[0]=='vt': VT.append([float(x) for x in p[1:3]])
        elif p[0]=='g': g=p[1]
        elif p[0]=='f':
            q=[x.split('/') for x in p[1:]]; F.append([int(x[0])-1 for x in q]); FT.append([int(x[1])-1 for x in q]); G.append(g)
    return np.array(V),np.array(VT),F,FT,G
def target(V,path,w):
    with gzip.open(D+'targets/'+path+'.target.gz','rt') as f:
        for l in f:
            if l[0]=='#': continue
            a=l.split()
            if len(a)==4: V[int(a[0])]+=w*np.array([float(x) for x in a[1:]])
def shape(muscle=.72,height=.62,weight=0.,old=0.,extra=(),expr=()):
    """muscle 0..1, weight -1 (thin) .. 1 (heavy), old 0..1"""
    V,VT,F,FT,G=load()
    ages=[('young',1-old),('old',old)]; mus=[('minmuscle',max(0,1-2*muscle)),('averagemuscle',1-abs(2*muscle-1)),('maxmuscle',max(0,2*muscle-1))]; wei=[('minweight',max(0,-weight)),('averageweight',1-abs(weight)),('maxweight',max(0,weight))]
    for ag,wa in ages:
        if wa<=0: continue
        for r,w in (('caucasian',.6),('african',.2),('asian',.2)): target(V,f'macrodetails/{r}-male-{ag}',w*wa)
        for mu,wm in mus:
            for we,ww in wei:
                k=wa*wm*ww
                if k<=0: continue
                target(V,f'macrodetails/universal-male-{ag}-{mu}-{we}',k)
                for d,n,x in (('height','maxheight',(height-.5)*2),('proportions','idealproportions',.6)):
                    p=f'macrodetails/{d}/male-{ag}-{mu}-{we}-{n}'
                    if os.path.exists(D+'targets/'+p+'.target.gz'): target(V,p,k*x)
    for p,w in extra: target(V,p,w)
    V=V*.1; V=np.stack([V[:,0],-V[:,2],V[:,1]],1); return V,VT,F,FT,G
def joints(V,F,G):
    r=json.load(open(D+'rigs/standard/rig.mixamo.json'))['bones']; by={}
    for f,g in zip(F,G): by.setdefault(g,set()).update(f)
    def pt(e):
        s=e['strategy']
        if s=='CUBE': return V[list(by[e['cube_name']])].mean(0)
        if s=='MEAN': return V[e['vertex_indices']].mean(0)
        if s=='VERTEX': return V[e['vertex_index']]
        raise Exception(s)
    return {n:dict(parent=b['parent'],head=pt(b['head']),tail=pt(b['tail'])) for n,b in r.items()}
def weights(n):
    w=json.load(open(D+'rigs/standard/weights.mixamo.json'))['weights']; names=list(w); W=np.zeros((n,len(names)))
    for j,k in enumerate(names):
        for i,x in w[k]: W[i,j]=x
    s=W.sum(1); W[s>0]/=s[s>0][:,None]; return names,W
def rot(axis,deg):
    a=np.array(axis,float); a/=np.linalg.norm(a); t=np.radians(deg); K=np.array([[0,-a[2],a[1]],[a[2],0,-a[0]],[-a[1],a[0],0]]); return np.eye(3)+np.sin(t)*K+(1-np.cos(t))*K@K
def order(J):
    o=[]; 
    def go(n):
        o.append(n)
        for c in J:
            if J[c]['parent']==n: go(c)
    for n in J:
        if not J[n]['parent']: go(n)
    return o
def pose(J,R):
    """R: name -> world-space rotation applied around the joint, children follow. Gives 4x4 per joint (rest -> posed) and new joints."""
    M={}; 
    for n in order(J):
        p=J[n]['parent']; A=M[p] if p else np.eye(4); T=np.eye(4)
        if n in R: h=J[n]['head']; T[:3,:3]=R[n]; T[:3,3]=h-R[n]@h
        M[n]=A@T
    N={n:dict(parent=J[n]['parent'],head=(M[n]@np.r_[J[n]['head'],1])[:3],tail=(M[n]@np.r_[J[n]['tail'],1])[:3]) for n in J}
    return M,N
def skin(V,names,W,M):
    A=np.stack([M[n] for n in names]); B=np.einsum('vj,jab->vab',W,A); s=W.sum(1); B[s==0]=np.eye(4); return np.einsum('vab,vb->va',B[:,:3],np.c_[V,np.ones(len(V))])
