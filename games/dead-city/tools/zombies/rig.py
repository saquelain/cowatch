"""Mixamo-compatible skeleton on our figure, clips, hands on the gun. Blender axes; rotations as 3x3 world matrices."""
import numpy as np,os,cfg
from man import *
HERE=os.path.dirname(os.path.abspath(__file__))+'/'
nrm=lambda v:np.asarray(v,float)/max(np.linalg.norm(v),1e-12)
def rodr(ax,a): return np.eye(3) if np.linalg.norm(ax)<1e-7 else rot(ax,np.degrees(float(a)))
def between(a,b):
    a,b=nrm(a),nrm(b); c=np.cross(a,b); s=np.linalg.norm(c); return np.eye(3) if s<1e-9 else rodr(c/s,np.arctan2(s,a@b))
def frm(d,n): # columns: direction, normal made square to it, third
    d=nrm(d); n=np.array(n,float); n=nrm(n-d*(n@d)); return np.stack([d,n,np.cross(d,n)],1)
def slerp(A,B,t):
    R=B@A.T; a=np.arccos(np.clip((np.trace(R)-1)/2,-1,1))
    if a<1e-4: return A.copy()
    if a>3.1: w,v=np.linalg.eigh((R+R.T)/2); return rodr(v[:,-1],a*t)@A
    ax=np.array([R[2,1]-R[1,2],R[0,2]-R[2,0],R[1,0]-R[0,1]])/(2*np.sin(a)); return rodr(ax,a*t)@A
def orth(R): u,_,v=np.linalg.svd(R); return u@v
def eul(x=0,y=0,z=0): return rot([0,0,1],z)@rot([1,0,0],x)@rot([0,1,0],y)
_d=np.load(HERE+'clips/Walk.npz'); SN=[str(n)[10:] for n in _d['names']]; SR={n:orth(m[:3,:3]) for n,m in zip(SN,_d['rest'])}; SP={n:m[:3,3] for n,m in zip(SN,_d['rest'])}
ORD=[n[10:] for n in order(J)]; PAR={n:(J[S+n]['parent'] or '')[10:] for n in ORD}; POS={n:h(n) for n in ORD}
CH={'LeftArm':'LeftForeArm','LeftForeArm':'LeftHand','LeftUpLeg':'LeftLeg','LeftLeg':'LeftFoot','LeftFoot':'LeftToeBase','LeftShoulder':'LeftArm'}; CH.update({k.replace('Left','Right'):v.replace('Left','Right') for k,v in list(CH.items())})
A={n:np.eye(3) for n in ORD}
for s,sg in (('Left',1),('Right',-1)):
    U,F_,H_=[POS[s+k] for k in('Arm','ForeArm','Hand')]; hb=np.cross(F_-U,H_-F_)*sg # hinge, bind
    A[s+'Shoulder']=np.eye(3); A[s+'Arm']=frm(F_-U,hb)@frm(SP[s+'ForeArm']-SP[s+'Arm'],[0,0,-1.]).T
    hm=frm(POS[s+'HandMiddle1']-H_,POS[s+'HandIndex1']-POS[s+'HandPinky1']); hs=frm(SP[s+'HandMiddle1']-SP[s+'Hand'],SP[s+'HandIndex1']-SP[s+'HandPinky1']); A[s+'Hand']=hm@hs.T
    f0=frm(H_-F_,hb)@frm(SP[s+'Hand']-SP[s+'ForeArm'],[0,0,-1.]).T; Hf=between(A[s+'Hand']@(SP[s+'Hand']-SP[s+'ForeArm']),H_-F_)@A[s+'Hand']; A[s+'ForeArm']=slerp(f0,Hf,.5); A[s+'ForeArm']=between(A[s+'ForeArm']@(SP[s+'Hand']-SP[s+'ForeArm']),H_-F_)@A[s+'ForeArm']
    for f in('Thumb','Index','Middle','Ring','Pinky'):
        a=A[s+'Hand']
        for k in(1,2,3):
            n=f'{s}Hand{f}{k}'; to=(POS[f'{s}Hand{f}{k+1}'] if k<3 else man_t(n) if False else t(n))-POS[n]; a=between(a@(SP[f'{s}Hand{f}{k+1}']-SP[n]),to)@a; A[n]=a
    for k,c in((s+'UpLeg',s+'Leg'),(s+'Leg',s+'Foot'),(s+'Foot',s+'ToeBase')): A[k]=between(SP[c]-SP[k],POS[c]-POS[k])
    A[s+'Foot']=np.eye(3); td=t(s+'ToeBase')-POS[s+'Foot']; A[s+'Foot']=rot([0,0,1],np.degrees(np.arctan2(td[0],-td[1]))); A[s+'ToeBase']=A[s+'Foot'].copy()
XB=[b[0] for b in cfg.BONES]; BK={n:A[n]@SR[n] for n in ORD if n not in XB}
for n in XB: BK[n]=BK[PAR[n]]
BK={n:BK[n] for n in ORD} # bone frames in the bind pose
OFF={n:(BK[PAR[n]].T@(POS[n]-POS[PAR[n]]) if PAR[n] else POS[n]) for n in ORD}
LEG=(np.linalg.norm(POS['LeftLeg']-POS['LeftUpLeg'])+np.linalg.norm(POS['LeftFoot']-POS['LeftLeg']))/(np.linalg.norm(SP['LeftLeg']-SP['LeftUpLeg'])+np.linalg.norm(SP['LeftFoot']-SP['LeftLeg']))
def fk(G,hip):
    P={}
    for n in ORD: P[n]=np.array(hip,float) if not PAR[n] else P[PAR[n]]+G[PAR[n]]@OFF[n]
    return P
def clip(name):
    """our skeleton following a Mixamo clip: list of (G, hip)"""
    d=np.load(HERE+f'clips/{name}.npz'); N=[str(n)[10:] for n in d['names']]; an=d['anim']; out=[]; ix={n:N.index(n) for n in ORD}; sr=d['rest'][ix['Hips']][2,3]
    for f in an: out.append(({n:orth(f[ix[n]][:3,:3]) for n in ORD},f[ix['Hips']][:3,3]*np.array([LEG,LEG,LEG])))
    return out
SOLEP={s:[POS[s+'Foot']*[1,1,0]+[0,.075,0],POS[s+'ToeBase']*[1,1,0],(t(s+'ToeBase')+[0,-.03,0])*[1,1,0]] for s in('Left','Right')}
def low(G,P):
    m=9
    for s in('Left','Right'):
        for i,q in enumerate(SOLEP[s]): b=s+('Foot' if i==0 else 'ToeBase'); m=min(m,(P[b]+G[b]@(BK[b].T@(q-POS[b])))[2])
    return m
def ground(fr,mode='clip',q=10):
    """feet on the floor: one shift for the clip, or frame by frame"""
    L=np.array([low(G,fk(G,p)) for G,p in fr]); k=np.percentile(L,q) if mode=='clip' else None
    if mode!='clip': L=np.convolve(np.pad(L,3,mode='edge'),np.ones(7)/7,'valid')
    return [(G,p-np.array([0,0,k if mode=='clip' else L[i]])) for i,(G,p) in enumerate(fr)]
def inplace(fr):
    a,b=fr[0][1],fr[-1][1]; n=len(fr)-1; v=(b-a)*[1,1,0]; xy=np.mean([p-(a+v*i/n) for i,(G,p) in enumerate(fr)],0)*[1,1,0]; return [(G,(p-a*[1,1,0]-v*i/n)-xy) for i,(G,p) in enumerate(fr)],v/n*30
def ik(P,G,s,W_,Hrot,pole,twist=.5):
    """arm from shoulder joint to wrist target W_, Hrot = rotation applied to the hand from bind"""
    sg=1 if s=='Left' else -1; U0,F0,H0=[POS[s+k] for k in('Arm','ForeArm','Hand')]; l1,l2=np.linalg.norm(F0-U0),np.linalg.norm(H0-F0); a=P[s+'Arm']; d=W_-a; L=np.linalg.norm(d); Lm=(l1+l2)*.985
    if L>Lm: W_=a+d*Lm/L; d=W_-a; L=Lm
    c=np.clip((l1*l1+L*L-l2*l2)/(2*l1*L),-1,1); u=nrm(d); v=np.array(pole,float); v=nrm(v-u*(v@u)); e=a+u*l1*c+v*l1*np.sqrt(1-c*c); hb=np.cross(F0-U0,H0-F0); hn=np.cross(e-a,W_-e)
    D1=frm(e-a,hn)@frm(F0-U0,hb).T; D2=frm(W_-e,hn)@frm(H0-F0,hb).T; tw=between(Hrot@(H0-F0),W_-e)@Hrot; R=tw@D2.T; an=np.arctan2(np.array([R[2,1]-R[1,2],R[0,2]-R[2,0],R[1,0]-R[0,1]])@nrm(W_-e)/2,(np.trace(R)-1)/2); D2=rodr(nrm(W_-e),an*twist)@D2
    G[s+'Arm']=D1@BK[s+'Arm']; G[s+'ForeArm']=D2@BK[s+'ForeArm']; G[s+'Hand']=Hrot@BK[s+'Hand']; return np.degrees(an),L/(l1+l2)
HB={}
for s in('Left','Right'):
    f=nrm(POS[s+'HandMiddle1']-POS[s+'Hand']); l=POS[s+'HandIndex1']-POS[s+'HandPinky1']; l=nrm(l-f*(l@f)); n=np.cross(f,l); n=n if n@nrm(POS[s+'HandMiddle1']-t(s+'HandMiddle3')+0)<0 else -n; HB[s]=(f,l,n)
def handrot(s,fw,pn):
    f,l,n=HB[s]; B=np.stack([f,l,n],1); fw=nrm(fw); pn=np.array(pn,float); pn=nrm(pn-fw*(pn@fw)); lt=np.cross(pn,fw); 
    if np.linalg.det(B)<0: lt=-lt
    # keep the handedness
    T=np.stack([fw,lt,pn],1); 
    if np.linalg.det(T)*np.linalg.det(B)<0: T[:,1]*=-1
    return T@B.T
def fingers(G,s,curl,thumb,spread=0):
    """curl: {finger:(a1,a2,a3)} degrees towards the palm, measured from the relaxed bind pose; thumb: (axis bend, across, tip)"""
    D=G[s+'Hand']@BK[s+'Hand'].T; f,l,n=HB[s]; ax=np.cross(f,n)
    for k,(a1,a2,a3) in curl.items():
        d=D@rodr(n,np.radians(spread*{'Index':1,'Middle':.2,'Ring':-.5,'Pinky':-1.1}[k]*(1 if (np.cross(n,f)@l)>0 else -1))); 
        for i,a in enumerate((a1,a2,a3)): d=d@rot(ax,a); G[f'{s}Hand{k}{i+1}']=d@BK[f'{s}Hand{k}{i+1}']
    d=D@rot(f,thumb[0]*(1 if s=='Left' else -1))@rot(l,thumb[1]*(1 if s=='Left' else -1))@rot(n,thumb[2]*(1 if s=='Left' else -1)); G[s+'HandThumb1']=d@BK[s+'HandThumb1']; tl=np.cross(n,f); 
    for i in(2,3): d=d@rot(n,thumb[3]*(1 if s=='Left' else -1)); G[f'{s}HandThumb{i}']=d@BK[f'{s}HandThumb{i}']
