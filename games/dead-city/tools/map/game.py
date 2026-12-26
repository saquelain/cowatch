"""game.py: checks the layout with the colliders only and writes nav, cover, spawns, zones -> game.json"""
import numpy as np,pickle,json,heapq,sys
T=pickle.load(open('town.pkl','rb')); from fix import boxes; C,CLIP2=boxes(T); MN=np.array([c['min'] for c in C]); MX=np.array([c['max'] for c in C]); NAME=[c['name'] for c in C]
clip=[dict(min=[a,b,c],max=[d,14,e],name=n) for s in(1,-1) for (a,b,c,d,e,n) in [(*(lambda x0,z0,x1,z1:(min(s*x0,s*x1),y,min(s*z0,s*z1),max(s*x0,s*x1),max(s*z0,s*z1)))(*q),nm) for q,y,nm in(((-21,-12,-9,-4),6.9,'house roof'),((-21,4,-9,12),3.9,'workshop roof'),((-21,-4,-20.5,4),4.6,'arch'),((-21,-18,-20.5,-12),4.3,'arch'),((-21,12,-20.5,18),4.2,'arch'),((-.25,-18,.25,-12),3.5,'lane wall'))]]
clip+=CLIP2
R=.32; H=1.8; ST=.36; g=.5; NX,NZ=117,73; X0,Z0=-29.,-18.
A0=MN; A1=MX; CM=np.array([c['min'] for c in clip]); CX=np.array([c['max'] for c in clip])
def blocked(x,y,z,h=H,r=R,mn=MN,mx=MX): return ((mn[:,0]<x+r)&(mx[:,0]>x-r)&(mn[:,2]<z+r)&(mx[:,2]>z-r)&(mn[:,1]<y+h)&(mx[:,1]>y+ST)).any()
def floors(x,z):
    q=(MN[:,0]<x+.12)&(MX[:,0]>x-.12)&(MN[:,2]<z+.12)&(MX[:,2]>z-.12); return sorted({0.}|{float(v) for v in MX[q,1] if v<6.95})
nodes=[];idx={}
for i in range(NX):
    for k in range(NZ):
        x,z=X0+i*g,Z0+k*g
        for y in floors(x,z):
            if not blocked(x,y,z): idx[i,k,round(y,2)]=len(nodes); nodes.append((x,y,z,i,k))
by={}
for n,(x,y,z,i,k) in enumerate(nodes): by.setdefault((i,k),[]).append(n)
E=[[] for _ in nodes]; drop=[[] for _ in nodes]
for n,(x,y,z,i,k) in enumerate(nodes):
    for di in(-1,0,1):
        for dk in(-1,0,1):
            if not(di or dk): continue
            if di and dk and not(any(abs(nodes[m][1]-y)<=.42 for m in by.get((i+di,k),[])) and any(abs(nodes[m][1]-y)<=.42 for m in by.get((i,k+dk),[]))): continue
            L=[m for m in by.get((i+di,k+dk),[]) ]
            for m in L:
                d=nodes[m][1]-y; w=g*(di*di+dk*dk)**.5
                if (abs(d)<=.36 or (abs(d)<=.42 and any(abs(f-y)<=.23 and abs(f-nodes[m][1])<=.23 for f in floors((x+nodes[m][0])/2,(z+nodes[m][2])/2)))) and not blocked((x+nodes[m][0])/2,max(y,nodes[m][1]),(z+nodes[m][2])/2): E[n].append((m,w))
                elif -5<d<-.42 and not any(blocked(x+(nodes[m][0]-x)*t,y,z+(nodes[m][2]-z)*t) for t in(.25,.5,.75,1)) and not blocked(nodes[m][0],nodes[m][1],nodes[m][2],h=H-d): drop[n].append((m,w))
EE=[{m for m,_ in e} for e in E]; E=[[(m,w) for m,w in e if n in EE[m]] for n,e in enumerate(E)]
def near(x,z,y=0): return min(range(len(nodes)),key=lambda n:(nodes[n][0]-x)**2+(nodes[n][2]-z)**2+4*(nodes[n][1]-y)**2)
def dij(s,dr=False):
    D=np.full(len(nodes),np.inf); D[s]=0; h=[(0,s)]
    while h:
        d,n=heapq.heappop(h)
        if d>D[n]: continue
        for m,w in E[n]+(drop[n] if dr else []):
            if d+w<D[m]-1e-9: D[m]=d+w; heapq.heappush(h,(d+w,m))
    return D
def see(P,Q,mn=MN,mx=MX):
    """P (n,3) Q (n,3): True where nothing is between"""
    o=np.ones(len(P),bool); d=Q-P; d=np.where(abs(d)<1e-9,1e-9,d)
    for a in range(0,len(mn),64):
        t0=(mn[a:a+64][None]-P[:,None])/d[:,None]; t1=(mx[a:a+64][None]-P[:,None])/d[:,None]; lo=np.minimum(t0,t1).max(2); hi=np.maximum(t0,t1).min(2); o&=~((lo<hi)&(hi>0)&(lo<1)).any(1)
    return o
SA=[(-26.4,0,-5.6),(-26.6,0,-3.2),(-26.4,0,-1.4)]; S1=(-18.9,0,.9); DM=[(-26.4,0,-5.6),(-26.4,0,-.9),(-25,0,-15.5),(-25,0,14.6),(-17.4,0,-6.6),(-19,0,6.2),(-12.4,0,-15),(-12.4,0,15.0),(-18.2,3.4,-8.6)]
if __name__=='__main__':
    ok=lambda p:not blocked(p[0],p[1],p[2])
    for p in SA+[S1]+DM: print('spawn',p,'free' if ok(p) else 'BLOCKED '+str([NAME[i] for i in range(len(C)) if MN[i][0]<p[0]+R and MX[i][0]>p[0]-R and MN[i][2]<p[2]+R and MX[i][2]>p[2]-R and MX[i][1]>p[1]+ST and MN[i][1]<p[1]+H]))
    s=near(*SA[1][::2]); D=dij(s); Dd=dij(s,True); live=np.isfinite(D); print('nodes',len(nodes),'reachable on foot',int(live.sum()),'upper',sum(1 for n in range(len(nodes)) if live[n] and nodes[n][1]>3.3)); P=np.array([n[:3] for n in nodes])
    for nm,q in(('enemy spawn',(26.6,-.2,0)),('fountain',(-3.2,0,0)),('own house up',(-11,-9,3.4)),('own balcony',(-8.2,-8.5,3.4)),('own workshop',(-14.5,9.4,0)),('left lane middle',(-1,-14.2,0)),('right lane middle',(-1,14.2,0)),('enemy house up',(11,9,3.4))): print(f'  run to {nm}: {D[near(*q)]/5.8:.1f} s')
    from itertools import product
    # two ways up? remove the inner stairs
    out=[n for n in range(len(nodes)) if live[n]]; low=[n for n in out if nodes[n][1]<.1]; bad=[tuple(np.round(nodes[n][:3],1)) for n in range(len(nodes)) if not live[n] and nodes[n][1]<.1]; print('ground nodes cut off',len(bad),bad[:12]); hi=[n for n in out if nodes[n][1]>.5 and nodes[n][1]<3.3]; print('heights reached on foot',sorted({round(nodes[n][1],1) for n in out}))
    eye=np.array([0,1.6,0]); rng=np.random.default_rng(1)
    a=np.array(SA)+eye; b=a*[-1,1,-1]; pr=np.array(list(product(range(3),range(3)))); print('spawn sees spawn:',see(a[pr[:,0]],b[pr[:,1]]).tolist()); a1=np.array([S1])+eye; print('1v1 spawn sees spawn:',see(a1,a1*[-1,1,-1]).tolist())
    U=P[live]+eye; q=rng.integers(0,len(U),(60000,2)); L=np.linalg.norm(U[q[:,0]]-U[q[:,1]],axis=1); v=see(U[q[:,0]],U[q[:,1]]); l=L[v]; print(f'sight: {v.mean()*100:.0f}% of pairs see each other, median {np.median(l):.0f} m, 95% {np.percentile(l,95):.0f} m, longest {l.max():.0f} m'); k=np.flatnonzero(v&(L>38)); print('  over 38 m:',len(k),[ (U[q[i,0]].round(1).tolist(),U[q[i,1]].round(1).tolist()) for i in k[:6]])
    f1=lambda M:(M*[-1,1,-1]); a=sorted(map(tuple,np.round(np.c_[MN,MX],3).tolist())); bb=sorted(map(tuple,np.round(np.c_[-MX[:,0],MN[:,1],-MX[:,2],-MN[:,0],MX[:,1],-MN[:,2]],3).tolist())); print('same ground for both teams:',len(a)==len(bb) and np.allclose(np.array(a),np.array(bb),atol=2e-3))
    # where a spawn yard can be seen from, over the map
    y=np.array(SA)+eye; far=U[(U[:,0]>-20.5)]; cnt=[see(np.repeat(p[None],len(far),0),far) for p in y]; print('places outside the yard that see a spawn: ',[int(c.sum()) for c in cnt],'of',len(far),' beyond the middle:',[int((c&(far[:,0]>0)).sum()) for c in cnt])
