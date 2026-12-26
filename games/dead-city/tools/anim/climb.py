"""RifleClimb: up onto a crate or wagon: left hand on the edge, right foot up, push, left foot follows -> va/climb.pkl. The game moves the body with the same rise() and along(); height 0 = under the feet, that is ground first, top of the crate at the end."""
import sys; sys.argv=[sys.argv[0]]; exec(open('/tmp/claude-0/s/218940978444/scratchpad/sl/slide.py').read().split("def raw(t):")[0].split("GS,pS=")[0])
GS,pS=pose('RifleSprint',1); PS=fk(GS,pS); GE,pE=pose('RifleRun',0); PE=fk(GE,pE); gE=CL['RifleRun']['gun'][0]; GA,pA=pose('RifleIdle',0); PA=fk(GA,pA); gA=CL['RifleIdle']['gun'][0]; N=20; T_=1.
foot=lambda d,up:frm(np.array(d,float),np.array(up,float))@frm(np.array([0,-1.,0]),np.array([0,0,1.])).T
yw=lambda r:r
h=1.15; D=.84; NEAR=.06
rise=lambda u:sm(.06,.60,u); along=lambda u:NEAR*sm(0,.34,u)+(D-NEAR)*sm(.34,.95,u)
hip=crv({0:(0,0,pS[2]),.12:(.01,-.02,.78),.30:(.02,-.05,.60),.45:(.0,-.06,.50),.60:(-.02,-.05,.48),.80:(-.01,-.01,.70),1:(0,0,.82)})
pel=rcrv({0:dl(GS,'Hips'),.14:eul(22,8,-4),.30:eul(26,16,6),.46:eul(34,10,4),.62:eul(30,0,-4),.80:eul(18,-4,-6),1:eul(11,0,-6)})
che=rcrv({0:dl(GS,'Spine2'),.14:eul(28,14,-14),.30:eul(38,26,-16),.46:eul(48,24,-16),.62:eul(44,10,-18),.80:eul(28,2,-22),1:eul(17,0,-22)})
hea=rcrv({0:dl(GS,'Head'),.16:eul(6,2,-2),.34:eul(0,8,-2),.60:eul(4,6,-2),.80:eul(8,2,0),1:eul(8,0,0)})
def world(K): f=crv(K); return lambda u:np.array([f(u)[0],-(f(u)[1]-along(u)),f(u)[2]-h*rise(u)]) # sideways, forward, up in the street -> beside the moving body
w0=lambda p:(p[0],-p[1],p[2])
RA=world({0:w0(PS['RightFoot']),.12:(-.13,.02,.42),.26:(-.15,.30,1.02),.36:(-.15,.55,1.36),.45:(-.14,.70,1.262),.90:(-.13,.70,1.262),1:(-.13,.71,1.275)})
LA=world({0:w0(PS['LeftFoot']),.12:(.10,-.10,.13),.24:(.11,-.10,.22),.40:(.12,-.06,.56),.54:(.13,.04,1.02),.66:(.14,.30,1.42),.80:(.13,.72,1.42),.92:(.12,.94,1.275),1:(.12,.95,1.255)})
RPo=crv({0:polevec(PS,'Right'),.18:(-.25,-1.,.5),.42:(-.30,-.9,.6),.70:(-.20,-1.,.3),1:(-.12,-1.,.15)})
LPo=crv({0:polevec(PS,'Left'),.20:(.10,-1.,.0),.50:(.25,-1.,.1),.70:(.25,-1.,.45),1:(.10,-1.,.1)})
RF=rcrv({0:dl(GS,'RightFoot'),.18:eul(24,0,-8),.34:eul(-6,0,-8),.46:eul(0,0,-8),.85:eul(0,0,-8),1:eul(8,0,-8)})
LF=rcrv({0:dl(GS,'LeftFoot'),.14:eul(20,0,6),.28:eul(48,0,6),.50:eul(56,0,6),.68:eul(34,0,6),.84:eul(2,0,6),1:eul(0,0,6)})
RT=rcrv({0:dl(GS,'RightToeBase'),.18:eul(18,0,-8),.34:eul(-8,0,-8),.46:eul(0,0,-8),1:eul(0,0,-8)})
LT=rcrv({0:dl(GS,'LeftToeBase'),.14:eul(2,0,6),.28:eul(22,0,6),.50:eul(46,0,6),.68:eul(28,0,6),.84:eul(-4,0,6),1:eul(0,0,6)})
off0=gA[0]-eyeof(GA,PA); off=crv({0:off0+[0,.02,-.02],.20:off0+[-.03,.03,-.02],.45:off0+[-.05,.04,.02],.65:off0+[-.04,.04,.0],.85:off0+[0,0,-.02],1:off0}); gr=rcrv({0:gA[1],.22:eul(-10,14,-8),.45:eul(-18,22,-14),.65:eul(-14,16,-12),.85:eul(4,4,2),1:gA[1]})
def raw(t):
    G=dict(GE); H=pel(t); p=np.array(hip(t),float); G['Hips']=H@BK['Hips']; C=che(t); ho=sm(.02,.20,t)*(1-sm(.48,.70,t))
    for b,k in(('Spine',.3),('Spine1',.65),('Spine2',1.)): G[b]=slerp(H,C,k)@BK[b]
    look(G,C,hea(t)); clav(G,'Right',C,4,16); clav(G,'Left',C,2-6*ho,20); P=fk(G,p)
    rl=leg(G,P,'Left',LA(t),LPo(t),LF(t),LT(t)); rr=leg(G,P,'Right',RA(t),RPo(t),RF(t),RT(t)); P=fk(G,p); Rg=gr(t); gp=eyeof(G,P)+off(t); inf=hands(G,P,gp,Rg,g,left=False)
    wg,Rw=wrist('Left',Rg,gp,LH,G2B@np.array(g['lh'],float)); top=h*(1-rise(t))
    on=np.array([.29,-(.50-along(t)),top+.075]); w=wg*(1-ho)+on*ho+np.array([.10,-.10,.0])*4*ho*(1-ho); R1=handrot('Left',nrm(np.array([.10,-.95,.25])),np.array([-1.,-.1,0])); R2=handrot('Left',nrm(np.array([.25,-.95,-.05])),np.array([0,0,-1.])); Rh=slerp(Rw,R1,min(1,ho*2)) if ho<.5 else slerp(R1,R2,ho*2-1)
    inf.append(ik(P,G,'Left',w,Rh,C@np.array([.9,.25+.5*(1-ho),-.35-.6*(1-ho)]),twist=.6)); c={k:np.array(CURL['fore'][k],float)*(1-ho)+np.array(CURL['rest'][k],float)*ho*.6 for k in CURL['fore']}; fingers(G,'Left',{k:tuple(v) for k,v in c.items()},(10,0,0,-8)); return G,p,(gp,Rg),(rl,rr,inf,np.linalg.norm(w-P['LeftArm']))
if __name__=='__main__':
    F=[raw(i/N) for i in range(N+1)]; LEGS=[s+b for s in('Left','Right') for b in('UpLeg','Leg','Foot','ToeBase')]; A={b:F[0][0][b].T@GS[b] for b in LEGS}; out=[]
    for i,(G,p,gu,inf) in enumerate(F):
        a=1-sm(0,.2,i/N); G=dict(G)
        for b in A: G[b]=G[b]@slerp(np.eye(3),A[b],a)
        P=fk(G,p); out.append((G,p,P,inf))
    R=np.array([[f[0][b] for b in ORD] for f in out]); H=np.array([f[1] for f in out]); ang=np.degrees(np.arccos(np.clip((np.einsum('tbij,tbij->tb',R[1:],R[:-1])-1)/2,-1,1)))
    for i,(G,p,P,inf) in enumerate(out): print(f"{i/N:.2f} hip {p[2]:.2f} head {P['Head'][2]:.2f} legs {inf[0]:.2f} {inf[1]:.2f} left arm needs {inf[3]:.2f} foot L {P['LeftFoot'].round(2)} toe {P['LeftToeBase'][2]:.2f} R {P['RightFoot'].round(2)} toe {P['RightToeBase'][2]:.2f} step {ang[min(i,N-1)].max():.0f} {ORD[ang[min(i,N-1)].argmax()]}")
    pickle.dump(dict(rot=R,hip=H,gun=None,loop=False,speed=0,set='Rifle'),open('/tmp/claude-0/s/218940978444/scratchpad/va/climb.pkl','wb')); print('arm length',np.linalg.norm(POS['LeftForeArm']-POS['LeftArm'])+np.linalg.norm(POS['LeftHand']-POS['LeftForeArm']))
