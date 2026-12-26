"""RifleVault: over a sill or rail with the left hand on it, legs swung through on the right -> va/vault.pkl. The game moves the body; height 0 = ground at both ends, top of the ledge in the middle."""
import sys; sys.argv=[sys.argv[0]]; exec(open('/tmp/claude-0/s/218940978444/scratchpad/sl/slide.py').read().split("def raw(t):")[0].split("GS,pS=")[0])
GS,pS=pose('RifleSprint',1); PS=fk(GS,pS); GE,pE=pose('RifleRun',0); PE=fk(GE,pE); gE=CL['RifleRun']['gun'][0]; GA,pA=pose('RifleIdle',0); PA=fk(GA,pA); gA=CL['RifleIdle']['gun'][0]; N=20; T_=1.
foot=lambda d,up:frm(np.array(d,float),np.array(up,float))@frm(np.array([0,-1.,0]),np.array([0,0,1.])).T
yw=lambda r:r
hip=crv({0:(0,0,pS[2]),.15:(0,-.02,.87),.30:(.0,-.02,.60),.42:(-.02,0,.39),.56:(-.02,.02,.375),.70:(.0,.03,.49),.85:(.01,.02,.72),.94:(0,0,.80),1:(0,0,.81)})
pel=rcrv({0:dl(GS,'Hips'),.16:eul(14,8,-8),.32:eul(20,28,-14),.45:eul(6,38,-20),.58:eul(-2,34,-18),.76:eul(2,10,-12),.90:eul(12,0,-8),1:eul(13,0,-6)})
che=rcrv({0:dl(GS,'Spine2'),.16:eul(22,14,-16),.30:eul(38,34,-20),.43:eul(36,50,-22),.56:eul(30,46,-22),.74:eul(24,14,-22),.90:eul(21,2,-22),1:eul(18,0,-22)})
hea=rcrv({0:dl(GS,'Head'),.18:eul(10,2,-2),.40:eul(12,14,-2),.60:eul(9,12,-2),.80:eul(12,2,0),1:eul(8,0,0)})
RA=crv({0:PS['RightFoot'],.15:(-.13,.10,.24),.30:(-.30,-.16,.22),.42:(-.42,-.38,.25),.56:(-.38,-.55,.22),.70:(-.20,-.50,.12),.85:(-.12,-.34,.08),.94:(-.115,-.27,.105),1:(-.115,-.25,.105)})
LA=crv({0:PS['LeftFoot'],.15:(.08,.38,.20),.30:(-.03,.36,.24),.42:(-.17,.10,.21),.56:(-.24,-.16,.18),.70:(-.06,-.16,.13),.85:(.08,.10,.14),.94:(.105,.22,.165),1:(.11,.26,.175)})
RPo=crv({0:polevec(PS,'Right'),.18:(-.45,-.9,.3),.42:(-.35,-.75,.75),.60:(-.30,-.65,.85),.80:(-.20,-1.,.35),1:(-.12,-1.,.15)})
LPo=crv({0:polevec(PS,'Left'),.18:(.05,-1.,.1),.42:(-.10,-.95,.55),.60:(-.05,-.85,.75),.80:(.10,-1.,.2),1:(.10,-1.,.0)})
RF=rcrv({0:dl(GS,'RightFoot'),.16:eul(30,0,-10),.42:eul(8,20,-14),.60:eul(4,15,-10),.80:eul(14,3,-8),.93:eul(2,0,-8),1:eul(0,0,-8)})
LF=rcrv({0:dl(GS,'LeftFoot'),.16:eul(52,0,4),.42:eul(38,24,-6),.60:eul(22,18,-4),.80:eul(24,2,4),.93:eul(30,0,6),1:eul(34,0,6)})
RT=rcrv({0:dl(GS,'RightToeBase'),.16:eul(30,0,-10),.42:eul(8,20,-14),.60:eul(4,15,-10),.80:eul(10,3,-8),.93:eul(0,0,-8),1:eul(0,0,-8)})
LT=rcrv({0:dl(GS,'LeftToeBase'),.16:eul(48,0,4),.42:eul(34,24,-6),.60:eul(20,18,-4),.80:eul(18,2,4),.93:eul(4,0,6),1:eul(2,0,6)})
off0=gA[0]-eyeof(GA,PA); off=crv({0:off0+[0,.02,-.02],.20:off0+[-.03,.05,-.02],.45:off0+[-.05,.06,.0],.62:off0+[-.04,.05,.0],.85:off0+[0,0,-.03],1:off0}); gr=rcrv({0:gA[1],.22:eul(-14,14,-8),.45:eul(-26,22,-14),.62:eul(-22,18,-12),.85:eul(6,4,4),1:gA[1]})
h=1.; a_=lambda u:sm(0,.38,u); b_=lambda u:sm(.68,1,u); s_=lambda u:u*.7+.3*sm(0,1,u)
def raw(t):
    G=dict(GE); H=pel(t); p=np.array(hip(t),float); G['Hips']=H@BK['Hips']; C=che(t); ho=sm(.02,.22,t)*(1-sm(.50,.78,t))
    for b,k in(('Spine',.3),('Spine1',.65),('Spine2',1.)): G[b]=slerp(H,C,k)@BK[b]
    look(G,C,hea(t)); clav(G,'Right',C,4,16); clav(G,'Left',C,2-6*ho,20); P=fk(G,p)
    rl=leg(G,P,'Left',LA(t),LPo(t),LF(t),LT(t)); rr=leg(G,P,'Right',RA(t),RPo(t),RF(t),RT(t)); P=fk(G,p); Rg=gr(t); gp=eyeof(G,P)+off(t); inf=hands(G,P,gp,Rg,g,left=False)
    wg,Rw=wrist('Left',Rg,gp,LH,G2B@np.array(g['lh'],float)); top=h*(1-a_(t)) if t<.5 else h*0+0.
    on=np.array([.30,-(.68-1.6*s_(t)),top+.045]); on=on+[.0,.04,.03]; w=wg*(1-ho)+on*ho+np.array([.10,-.10,.0])*4*ho*(1-ho); R1=handrot('Left',nrm(np.array([.10,-.95,.25])),np.array([-1.,-.1,0])); R2=handrot('Left',nrm(np.array([.25,-.95,-.05])),np.array([0,0,-1.])); Rh=slerp(Rw,R1,min(1,ho*2)) if ho<.5 else slerp(R1,R2,ho*2-1)
    inf.append(ik(P,G,'Left',w,Rh,C@np.array([.9,.25+.5*(1-ho),-.35-.6*(1-ho)]),twist=.6)); c={k:np.array(CURL['fore'][k],float)*(1-ho)+np.array(CURL['rest'][k],float)*ho*.6 for k in CURL['fore']}; fingers(G,'Left',{k:tuple(v) for k,v in c.items()},(10,0,0,-8)); return G,p,(gp,Rg),(rl,rr,inf,np.linalg.norm(w-P['LeftArm']))
if __name__=='__main__':
    F=[raw(i/N) for i in range(N+1)]; LEGS=[s+b for s in('Left','Right') for b in('UpLeg','Leg','Foot','ToeBase')]; A={b:F[0][0][b].T@GS[b] for b in LEGS}; out=[]
    for i,(G,p,gu,inf) in enumerate(F):
        a=1-sm(0,.2,i/N); G=dict(G)
        for b in A: G[b]=G[b]@slerp(np.eye(3),A[b],a)
        P=fk(G,p); out.append((G,p,P,inf))
    R=np.array([[f[0][b] for b in ORD] for f in out]); H=np.array([f[1] for f in out]); ang=np.degrees(np.arccos(np.clip((np.einsum('tbij,tbij->tb',R[1:],R[:-1])-1)/2,-1,1)))
    for i,(G,p,P,inf) in enumerate(out): print(f"{i/N:.2f} hip {p[2]:.2f} head {P['Head'][2]:.2f} legs {inf[0]:.2f} {inf[1]:.2f} left arm needs {inf[3]:.2f} foot L {P['LeftFoot'].round(2)} toe {P['LeftToeBase'][2]:.2f} R {P['RightFoot'].round(2)} toe {P['RightToeBase'][2]:.2f} step {ang[min(i,N-1)].max():.0f} {ORD[ang[min(i,N-1)].argmax()]}")
    pickle.dump(dict(rot=R,hip=H,gun=None,loop=False,speed=0,set='Rifle'),open('/tmp/claude-0/s/218940978444/scratchpad/va/vault.pkl','wb')); print('arm length',np.linalg.norm(POS['LeftForeArm']-POS['LeftArm'])+np.linalg.norm(POS['LeftHand']-POS['LeftForeArm']))
