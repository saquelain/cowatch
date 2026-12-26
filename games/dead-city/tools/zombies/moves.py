"""clips of one body: {name: (list of (G, hip), loop, speed)}"""
from rig import *
import math
FPS=30; ss=lambda a,b,x:(lambda t:t*t*(3-2*t))(min(1,max(0,(x-a)/(b-a))))
def loop(fr,n,b=14):
    f=[]
    for i in range(n+1):
        G,p=fr[b+i]
        if i>n-b: w=ss(0,1,(i-(n-b))/b); G2,p2=fr[b+i-n]; G={k:slerp(G[k],G2[k],w) for k in G}; p=p*(1-w)+p2*w
        f.append((G,p))
    return f
def close(fr):
    n=len(fr)-1; G0,p0=fr[0]; Ge,pe=fr[-1]; o=[]
    for i,(G,p) in enumerate(fr): w=ss(0,1,(i-n*.6)/(n*.4)); o.append(({k:slerp(np.eye(3),G0[k]@Ge[k].T,w)@G[k] for k in G},p+(p0-pe)*w))
    return o
src=lambda c:ground(clip(c))
def pace(f):
    vs=[]
    for s_ in('Left','Right'):
        for q,b in((SOLEP[s_][0],s_+'Foot'),(SOLEP[s_][1],s_+'ToeBase')): L=np.array([(lambda P:P[b]+G[b]@(BK[b].T@(q-POS[b])))(fk(G,p)) for G,p in f]); d=np.diff(L,axis=0)*30; vs+=[np.linalg.norm(x[:2]) for x,z in zip(d,L[1:,2]) if z<np.percentile(L[:,2],30)]
    return float(np.median(vs))
SUB={}
for n in ORD: q=PAR[n]; SUB[n]=[m for m in ORD if m==n or m in()]; 
def under(n): return [m for m in ORD if m==n or any(a==n for a in up(m))]
def up(m):
    r=[]
    while PAR[m]: m=PAR[m]; r.append(m)
    return r
UND={n:under(n) for n in ORD}
def bend(G,n,R):
    for m in UND[n]: G[m]=R@G[m]
def reachout(G,p,s,to,palm=(0,0,-1),fw=(0,-1,-.1),k=1.):
    """wrist to a point given from the chest: right(+left), forward, up"""
    P=fk(G,p); sg=1 if s=='Left' else -1; F=G['Spine2']@BK['Spine2'].T; f=F@np.array([0,-1,0]); f=nrm(f*[1,1,0]); l=np.array([-f[1],f[0],0]); l=l if l[0]>0 else -l
    W_=P[s+'Arm']+l*sg*to[0]+f*to[1]+np.array([0,0,to[2]]); Q=dict(G); fr=np.stack([l*sg*0+np.cross(f,[0,0,1])*0+np.array([l[0],l[1],0]),-f,[0,0,1]],1); ik(P,Q,s,W_,handrot(s,fr@np.array(fw,float),fr@np.array(palm,float)),l*sg*.7+np.array([0,0,-.9])-f*.1)
    for n in(s+'Arm',s+'ForeArm',s+'Hand'): Q[n]=slerp(G[n],Q[n],k)
    D=Q[s+'Hand']@G[s+'Hand'].T
    for m in UND[s+'Hand']: G[m]=D@G[m] if m!=s+'Hand' else Q[m]
    G[s+'Arm'],G[s+'ForeArm']=Q[s+'Arm'],Q[s+'ForeArm']
cp=lambda f:[(dict(G),p.copy()) for G,p in f]
def resample(f,n):
    o=[]
    for i in range(n+1): x=i*(len(f)-1)/n; a=int(min(x,len(f)-2)); t=x-a; o.append(({k:slerp(f[a][0][k],f[a+1][0][k],t) for k in f[a][0]},f[a][1]*(1-t)+f[a+1][1]*t))
    return o
def make(kind):
    C={}; sg=1 if kind!='runner' else -1; xz=np.array([1,1,0]); osc=lambda i,n,k=1,ph=0:math.sin(2*math.pi*(k*i/n)+ph)
    lean=dict(walker=9,runner=12,brute=8)[kind]; tilt=dict(walker=14,runner=-8,brute=5)[kind]
    def slump(G,i,n,l=lean,t=tilt,sw=3):
        bend(G,'Spine',rot([1,0,0],l*.6)); bend(G,'Spine2',rot([1,0,0],l*.6)@rot([0,1,0],sw*osc(i,n))); bend(G,'Neck',rot([1,0,0],-l*.5)@rot([0,1,0],t)); bend(G,'Head',rot([1,0,0],-l*.35)@rot([0,1,0],t*.5+3*osc(i,n,1,1)))
    # standing, swaying
    f=src('Dizzy'); f=[(G,p-f[0][1]*xz) for G,p in f]; f=resample(loop(f,100),60); n=len(f)-1
    for i,(G,p) in enumerate(f): slump(G,i,n,lean*1.4,tilt,5); reachout(G,p,'Left' if sg>0 else 'Right',(.02,.30+.02*osc(i,n),-.36+.02*osc(i,n,1,1)),(0,.3,-1),(0,-1,-.7),.75)
    C['Idle']=(f,True,0)
    # the limp
    f,_=inplace(src('Injured')); f=close(f); n=len(f)-1; v=pace(f)
    for i,(G,p) in enumerate(f): slump(G,i,n,lean*.4,tilt,0); reachout(G,p,'Left' if sg>0 else 'Right',(-.02,.42,-.10+.05*osc(i,n)),(0,0,-1),(0,-1,-.25),.80)
    C['Limp']=(f,True,v)
    # both arms out, slow and stiff
    f,_=inplace(src('Walk')); f=close(f); v=pace(f); n=len(f)-1
    for i,(G,p) in enumerate(f):
        slump(G,i,n,lean,tilt,6); bend(G,'Hips',rot([0,1,0],2.5*osc(i,n,1,.5))); b=kind=='brute'
        reachout(G,p,'Left',(.10 if b else -.03,(.34 if b else .50)+.02*osc(i,n,2),(-.30 if b else -.02)+.05*osc(i,n,1,.4)),(0,0,-1),(0,-1,-.7 if b else .05)); reachout(G,p,'Right',(.10 if b else -.02,(.34 if b else .46)+.02*osc(i,n,2,1),(-.30 if b else -.13)+.05*osc(i,n,1,2.4)),(0,0,-1),(0,-1,-.7 if b else -.15))
    C['Walk']=(f,True,v)
    # running at you
    f,_=inplace(src('Run' if kind!='runner' else 'Fast')); f=close(f); v=pace(f); n=len(f)-1
    for i,(G,p) in enumerate(f):
        slump(G,i,n,lean*.8,tilt,4); b=kind=='brute'; reachout(G,p,'Left',(.0,.44+.05*osc(i,n),.02+.09*osc(i,n,1,.6)),(0,0,-1),(0,-1,.1),.45 if b else .82); reachout(G,p,'Right',(.0,.40-.05*osc(i,n),-.10+.09*osc(i,n,1,3.4)),(0,0,-1),(0,-1,-.1),.45 if b else .72)
    C['Run']=(f,True,v)
    # a blow: 0.5 s until it lands
    f=src('Melee'); f=[(G,p-f[4][1]*xz) for G,p in f][4:48]; f=resample(f,30 if kind!='brute' else 38); n=len(f)-1
    for i,(G,p) in enumerate(f): w=ss(0,.12,i/n)*(1-ss(.86,1,i/n)); reachout(G,p,'Left',(-.02,.38,-.12),(0,0,-1),(0,-1,0),.8*w); bend(G,'Neck',rot([0,1,0],tilt)); p-=np.array([0,.10*math.sin(math.pi*min(1,i/n*1.6)),0])*1
    C['Attack']=(f,False,0)
    f=src('Melee'); f=[(G,p-f[4][1]*xz) for G,p in f][4:48]; f=resample(f,30 if kind!='brute' else 38); n=len(f)-1
    for i,(G,p) in enumerate(f): # both arms at once
        u=i/n; up_=ss(.0,.36,u)*(1-ss(.42,.58,u)); dn=ss(.42,.58,u)*(1-ss(.74,1,u)); o=1-up_-dn; T=np.array([.02,.40,-.12])*o+np.array([.06,.12,.50])*up_+np.array([-.08,.52,-.28])*dn
        for s in('Left','Right'): reachout(G,p,s,T,(0,-.4 if up_>.5 else 0,-1),(0,-1,1.6*up_-.4*dn),1)
        bend(G,'Neck',rot([0,1,0],tilt))
    C['Slam']=(f,False,0)
    # hit in the chest: a short jerk
    G0,p0=C['Idle'][0][0]; f=[]
    for i in range(13): e=ss(0,.18,i/12)*(1-ss(.25,1,i/12)); G=dict(G0); bend(G,'Spine',rot([1,0,0],-13*e)@rot([0,0,1],14*e)); bend(G,'Spine2',rot([1,0,0],-13*e)@rot([0,0,1],12*e)); bend(G,'Neck',rot([1,0,0],20*e)); f.append((G,p0+np.array([0,.05*e,0])))
    C['Hit']=(f,False,0)
    # falls backwards / forwards
    f=clip('KO'); f=[(G,p-f[30][1]*xz) for G,p in f][34:92]; C['Back']=(resample(f,40),False,0)
    G0,p0=C['Limp'][0][8]; f=[]; N_=34
    for i in range(N_+1):
        u=i/N_; a=88*ss(.0,1.,min(1,(u/.72)**1.7)); kn=ss(0,.3,u); G=dict(G0)
        for s in('Left','Right'): bend(G,s+'UpLeg',rot([1,0,0],-18*kn*(1-ss(.5,.72,u)))); bend(G,s+'Leg',rot([1,0,0],38*kn*(1-ss(.45,.72,u)*.75)))
        R=rot([0,0,1],10*u)@rot([1,0,0],a); 
        for m in ORD: G[m]=R@G[m]
        bend(G,'Head',rot([0,0,1],38*ss(.5,.8,u))@rot([1,0,0],-10*u)); w=ss(.05,.5,u)
        for s,sx in(('Left',1),('Right',-1)): bend(G,s+'Arm',slerp(np.eye(3),rot([1,0,0],-(58 if s=='Left' else 30))@rot([0,1,0],sx*18),w))
        b=1+.0*u; f.append((G,np.array([0,-.95*math.sin(math.radians(a))*.95,p0[2]])))
    C['Front']=(f,False,0)
    # out of the ground
    f=clip('Up'); f=[(G,p-f[215][1]*xz) for G,p in f][98:206]; f=resample(f,50); n=len(f)-1
    for i,(G,p) in enumerate(f): w=ss(.72,1,i/n); slump(G,0,1,lean*1.4*w,tilt*w,0)
    C['Rise']=(f,False,0)
    # up something: hands over the edge, then push
    f=[]; Fa=inplace(src('Run'))[0]
    for i in range(25):
        u=i/24; G,p=Fa[min(len(Fa)-1,3+int(u*11))]; G=dict(G); b=30*ss(.1,.5,u)*(1-ss(.75,1,u)); bend(G,'Spine',rot([1,0,0],b)); 
        up_=1-ss(.30,.62,u); T=np.array([.02,.30,.46])*up_+np.array([.05,.24,-.42])*(1-up_)
        for s in('Left','Right'): reachout(G,p,s,T,(0,-1,0) if up_>.5 else (0,0,-1),(0,-.2,1) if up_>.5 else (0,-1,-.2),1-ss(.85,1,u)*.5)
        f.append((G,p))
    C['Climb']=(f,False,0)
    return C
