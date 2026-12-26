"""RifleMantle: up onto something as high as the hands reach: hop, left hand on the edge, boots on the wall, pull, right foot up, stand -> va/mantle.pkl. The game moves the body with the same rise() and along()."""
import sys; sys.argv=[sys.argv[0]]; exec(open('/tmp/claude-0/s/218940978444/scratchpad/sl/slide.py').read().split("def raw(t):")[0].split("GS,pS=")[0])
GS,pS=pose('RifleSprint',1); PS=fk(GS,pS); GE,pE=pose('RifleRun',0); PE=fk(GE,pE); gE=CL['RifleRun']['gun'][0]; GA,pA=pose('RifleIdle',0); PA=fk(GA,pA); gA=CL['RifleIdle']['gun'][0]; N=28; T_=1.
foot=lambda d,up:frm(np.array(d,float),np.array(up,float))@frm(np.array([0,-1.,0]),np.array([0,0,1.])).T
yw=lambda r:r
h=2.1; D=.84; NEAR=.06
rise=lambda u:.16*sm(0,.22,u)+.44*sm(.26,.60,u)+.40*sm(.50,.86,u); along=lambda u:NEAR*sm(0,.25,u)+(D-NEAR)*sm(.56,.96,u)
hip=crv({0:(0,0,pS[2]),.10:(.01,.0,.82),.25:(.02,.02,.98),.40:(.02,.02,.95),.58:(.0,-.02,.82),.72:(-.01,-.05,.57),.80:(-.02,-.05,.50),.90:(-.01,-.01,.68),1:(0,0,.82)})
pel=rcrv({0:dl(GS,'Hips'),.12:eul(16,6,-4),.26:eul(0,8,4),.42:eul(4,8,4),.58:eul(20,8,4),.72:eul(32,4,0),.84:eul(26,-2,-4),1:eul(11,0,-6)})
che=rcrv({0:dl(GS,'Spine2'),.12:eul(16,10,-14),.26:eul(-2,16,-16),.42:eul(4,16,-16),.58:eul(28,16,-16),.72:eul(46,14,-18),.84:eul(36,4,-20),1:eul(17,0,-22)})
hea=rcrv({0:dl(GS,'Head'),.14:eul(-12,2,-2),.30:eul(-24,4,-2),.46:eul(-14,4,-2),.64:eul(2,4,-2),.82:eul(6,2,0),1:eul(8,0,0)})
def world(K): f=crv(K); return lambda u:np.array([f(u)[0],-(f(u)[1]-along(u)),f(u)[2]-h*rise(u)]) # sideways, forward, up in the street -> beside the moving body
w0=lambda p:(p[0],-p[1],p[2])
RA=world({0:w0(PS['RightFoot']),.13:(-.11,.0,.14),.25:(-.12,.05,.55),.36:(-.13,.32,.98),.48:(-.13,.33,1.18),.60:(-.15,.36,1.80),.68:(-.16,.54,2.33),.76:(-.14,.70,2.212),.92:(-.13,.70,2.212),1:(-.13,.71,2.225)})
LA=world({0:w0(PS['LeftFoot']),.13:(.10,-.05,.13),.25:(.11,-.02,.42),.40:(.12,.10,.80),.50:(.12,.31,1.18),.62:(.12,.32,1.48),.72:(.13,.28,1.80),.80:(.14,.44,2.36),.90:(.13,.84,2.36),.97:(.12,.95,2.215),1:(.12,.95,2.205)})
RPo=crv({0:polevec(PS,'Right'),.20:(-.2,-1.,.2),.46:(-.35,-.9,.5),.68:(-.30,-.9,.6),.84:(-.20,-1.,.3),1:(-.12,-1.,.15)})
LPo=crv({0:polevec(PS,'Left'),.20:(.10,-1.,.0),.50:(.35,-.9,.4),.70:(.35,-1.,.1),.84:(.25,-1.,.45),1:(.10,-1.,.1)})
RF=rcrv({0:dl(GS,'RightFoot'),.13:eul(30,0,-8),.25:eul(30,0,-8),.37:eul(-52,0,-8),.50:eul(-44,0,-8),.62:eul(10,0,-8),.70:eul(-4,0,-8),.78:eul(0,0,-8),1:eul(8,0,-8)})
LF=rcrv({0:dl(GS,'LeftFoot'),.13:eul(30,0,6),.25:eul(40,0,6),.38:eul(10,0,6),.50:eul(-46,0,6),.62:eul(-34,0,6),.72:eul(40,0,6),.82:eul(36,0,6),.93:eul(2,0,6),1:eul(0,0,6)})
RT=rcrv({0:dl(GS,'RightToeBase'),.13:eul(8,0,-8),.25:eul(24,0,-8),.37:eul(-60,0,-8),.50:eul(-52,0,-8),.62:eul(6,0,-8),.78:eul(0,0,-8),1:eul(0,0,-8)})
LT=rcrv({0:dl(GS,'LeftToeBase'),.13:eul(8,0,6),.25:eul(30,0,6),.38:eul(6,0,6),.50:eul(-54,0,6),.62:eul(-42,0,6),.72:eul(30,0,6),.82:eul(28,0,6),.93:eul(-2,0,6),1:eul(0,0,6)})
off0=gA[0]-eyeof(GA,PA); off=crv({0:off0+[0,.02,-.02],.20:off0+[-.05,.06,.0],.45:off0+[-.06,.07,.0],.70:off0+[-.05,.04,.02],.88:off0+[0,0,-.02],1:off0}); gr=rcrv({0:gA[1],.22:eul(-36,22,-14),.45:eul(-34,24,-16),.70:eul(-16,20,-14),.88:eul(4,4,2),1:gA[1]})
def raw(t):
    G=dict(GE); H=pel(t); p=np.array(hip(t),float); G['Hips']=H@BK['Hips']; C=che(t); ho=sm(.05,.23,t)*(1-sm(.66,.84,t))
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
    pickle.dump(dict(rot=R,hip=H,gun=None,loop=False,speed=0,set='Rifle'),open('/tmp/claude-0/s/218940978444/scratchpad/va/mantle.pkl','wb')); print('arm length',np.linalg.norm(POS['LeftForeArm']-POS['LeftArm'])+np.linalg.norm(POS['LeftHand']-POS['LeftForeArm']))
