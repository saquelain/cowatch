"""harbor.py: the layout. x runs along the quay (west -45 .. east 45), z from the ship (-28) to the back alley (28). half() builds the west, in the mirror the east; middle() builds what stands on the axis"""
import pickle
from parts import *
import parts
kit.REG['grass']=kit.REG['weed']; T=.35; I1=np.eye(3)
BX=20. # the line of the gates
def closed_wall(f,H,mat,c,y0=0.,holes=(),cell=1.6): panel(f,y0,H,holes,mat,c,cell=cell)
# ------------------------------------------------------------------ containers of one half
def yard(s):
    r=G.r=np.random.default_rng(201+s*31); P=[RD,BL,GN,OR,GY,WT,YL,BR,TL,CR]; pk=(lambda *a:P[a[s]]) # colour west, colour east
    S=6.06; L=12.19; h=CH
    # the line at x=-20: two stacks along z, between them a container to walk through
    cont(-20,-10.98,90,S,c=pk(1,3)); cont(-20,-10.98,90,S,h,c=pk(0,8)); cont(-20,-2.4,90,S,c=pk(3,2)); cont(-20,-2.4,90,S,h,c=pk(6,1)); 
    cont(-20,-6.69,0,S,c=pk(2,0),ends=('open','open'),stripe=(1,1,1)); cont(-20,-6.69,0,S,h,c=pk(9,4)); cont(-20.2,-10.9,90,S,2*h,c=pk(5,2))
    # towards the middle
    cont(-14.2,-12.5,0,S,c=pk(4,1)); cont(-14.0,-12.5,0,S,h,c=pk(0,5)); 
    cont(-12.2,-6.6,90,S,c=pk(6,0),ends=('open','open'),cut=((( -.9,.9,1.0,2.35),),((-.9,.9,1.0,2.35),)))
    cont(-15.7,-.8,0,S,c=pk(8,3)); cont(-15.5,-.8,0,S,h,c=pk(2,9)); 
    # behind the line
    cont(-29.6,-12.5,0,L,c=pk(2,6)); cont(-29.6,-12.5,0,L,h,c=pk(3,0)); cont(-32.6,-12.5,0,S,2*h,c=pk(1,4)); 
    cont(-27.0,-5.9,90,S,c=pk(7,2)); cont(-27.0,-5.9,90,S,h,c=pk(8,3)); 
    cont(-32.7,-6.0,0,S,c=pk(5,7),ends=('open','open'),cut=(((-.9,.9,1.0,2.35),),((-.9,.9,1.0,2.35),)))
    cont(-31.6,-.7,0,L,c=pk(0,1)); cont(-28.6,-.7,0,S,h,c=pk(4,6)); cont(-34.8,-.7,0,S,h,c=pk(9,2)); 
    # on the quay
    cont(-30.6,-16.4,0,S,c=pk(3,8)); 
    for q in((-23.2,-1.2,0),(-23.4,-10.2,90)): load(*q,1.05,('tarp','boxes')[s])
    load(-9.4,-12.6,90,1.0,'sacks'); load(-23.3,-11.6,90,.95,'sacks'); drums(-17.6,-9.6,4,(pk(1,3),pk(3,1),GY)); drums(-35.4,-9.0,3,(GN,BL,OR)); drums(-9.3,-9.6,3,(OR,GY,BL)); pallet(-16.4,-3.4,0,12,n=6); pallet(-23.8,-3.6,0,84,n=4); prop('crates-tall',-37.7,-3.9,90); prop('crate',-9.5,-1.4,0); prop('crates-plaza',-23.6,-14.9,0)
    jersey(-8.3,-4.2,90); jersey(-8.3,-6.6,90); jersey(-6.2,-12.8,0); jersey(-3.9,-12.8,0); reel(-17.4,-9.9+6.2,90); prop('sandbags',-5.6,-1.8,0)
def quay(s):
    r=G.r=np.random.default_rng(301+s*31)
    # edge stones, fenders, bollards, rails of the crane
    for i in range(23): a=-45+i*2; b=min(0,a+2); abox((a+.01,-.5,-21.02),(b-.01,.035,-20.35),'concrete',(.96,.95,.92),bev=.03,vary=.06,board=0,skip='y')
    panel(Face('z',-20.98,-45,0),-2.2,.0,(),'concrete',(.62,.62,.58),cell=3.); 
    for x in(-43.5,-40.2): bollard(x,-20.0)
    for x in(-34.2,-27.6,-17.2,-11.2,-2.4): bollard(x,-20.0)
    for x in(-41.8,-36.2,-33,-29.4,-26,-21.6,-18.6,-14.4,-11,-4.4): 
        for yy in(-.55,): wheel((x,yy,-21.10),.42,.16,'z',c=(.09,.09,.09),hub=(.05,.05,.05),n=14)
    rail([(-45,-20.75),(-38.4,-20.75)],0,1.0,pk_(s,YL,OR)); clip(-51,0,-24,-38.3,14,-20.72,'water'); clip(-38.4,0,-24,-37.4,14,-21.08,'water')
    for z in(-17.,1.): # crane rails, let into the ground
        abox((-45 if z<0 else -40,-.05,z-.035),(0,.022,z+.035),'steel',(.62,.58,.54),vary=0,board=0,skip='yX'); flat(-45 if z<0 else -40,z-.16,0,z+.16,.007,'metal',(.55,.5,.46),cell=2.5)
    forklift(-30.6,-18.55,0,pk_(s,YL,OR)); load(-26.8,-15.2,0,1.05,'boxes')
    pipes(-13.2,-18.6,0,5.6,(4,3)); jersey(-9.6,-15.2,90); load(-17.0,-15.4,0,1.05,('tarp','sacks')[s]); reel(-36.6,-15.0,0); reel(-36.5,-16.2,0); drums(-4.6,-19.2,3,(OR,BL,OR)); prop('crates-plaza',-39.6,-13.4,0); jersey(-34.6,-19.0,90)
    # fence and gate posts at the line
    linewall(-20.65,-18.6); clip(-20.15,2.8,-20.7,-19.85,14,-14,'line')
    for z in(-18.55,-14.4): abox((-20.14,0,z-.14),(-19.86,2.75,z+.14),'steel',pk_(s,YL,OR),bev=.015); col(-20.14,0,z-.14,-19.86,2.75,z+.14,'metal',name='post')
    abox((-20.10,2.62,-18.55),(-19.90,2.80,-14.4),'steel',pk_(s,YL,OR)); col(-20.10,2.62,-18.55,-19.90,2.80,-14.4,'metal',name='post')
def linewall(z0,z1):
    """concrete wall on the line of the gates"""
    wallgeo('z',z0,z1,-20.12,-19.88,0,2.8,(),front=('concrete',(.95,.95,.91)),ends=(True,True),surf='stone',topface=True,name='wall',cell=1.2); Face('X',-19.88,z0,z1).box(z0-.03,z1+.03,2.8,2.9,-.30,.06,'concrete',(1,1,.97),bev=.015,board=0); [leaks(f,1,.3,2.7,('streak',)) for f in(Face('X',-19.88,z0,z1),Face('x',-20.12,z0,z1))]
def pk_(s,a,b): return b if s else a
# ------------------------------------------------------------------ the ship: deck at 1.4 m
DY=1.4; HULL=(.17,.20,.24); BOOT=(.42,.16,.13)
def ship(s):
    r=G.r=np.random.default_rng(401+s*31); X0=-30.; g=(.42,.36,.32)
    # hull to the quay, with bulwark
    f=Face('Z',-21.12,-37.5,0); X=[-37.5,-24.8,-23.2,-8.8,-7.2,0]
    f.box(-37.5,0,-1.6,.45,-.35,.0,'steel',BOOT,skip='yz',vary=0,off=A(.2,.3)); panel(f,.45,DY-.12,(),'steel',HULL,cell=1.6); f.box(-37.5,0,DY-.14,DY+.004,-.1,.05,'steel',mixc(HULL,1.3)) 
    for a,b in((-30,-24.8),(-23.2,-8.8),(-7.2,0)):
        panel(f,DY,DY+.97,(),'steel',HULL,w0=a,w1=b,cell=1.4); g_=Face('z',-21.17,a,b); panel(g_,DY,DY+.97,(),'steel',(.62,.60,.55),cell=1.4); f.box(a,b,DY+.95,DY+1.02,-.12,.06,'steel',(.62,.60,.55),bev=.012,skip='xX' if b==0 else ''); col(a,DY,-21.17,b,DY+1.0,-21.1,'metal',name='bulwark')
        for w in np.arange(a+.5,b-.1,1.3): f.box(w-.02,w+.02,DY,DY+.95,-.26,-.05,'steel',(.60,.58,.53),R=I1)
        for w in(a,b): 
            if w not in(-30,0): f.box(w-.05,w+.05,DY,DY+1.02,-.09,.03,'steel',(.62,.60,.55),R=I1)
    leaks(f,16,.1,DY+.9,('rust','rust','streak')); col(-37.5,0,-28.6,0,DY,-21.1,'metal',name='hull')
    flat(-31.4,-33.4,0,-21.12,DY,'plate',(.74,.60,.52),cell=1.3); 
    for q in((-13,-22.3,3,2),(-27,-22.4,2.4,1.6),(-3,-26.6,3,2.2)): floor_mark(q[0],q[1],q[2],q[3],'stainA',r.uniform(0,360),DY+.012)
    # gangways from the quay
    for x in(-24.,-8.): stairs(0,-19.0,0,-.3,7,x-.75,x+.75,h=DY/7,mat='plate',c=(.86,.84,.80),surf='metal',nose=YL); [abox((x+q-.03,0,-21.1),(x+q+.03,.02,-19),'steel',DK) for q in()]; 
    for x in(-24.,-8.):
        for q in(-.78,.78): 
            a,b=(x+q,.92,-19.0),(x+q,DY+.95,-21.0); tube([a,b],.022,'steel',YL,n=6); tube([(x+q,.46,-19.0),(x+q,DY+.48,-21.0)],.016,'steel',YL,n=5); [tube([(x+q,(DY*(k+.5)/7) if k<7 else DY,-19-.3*k),(x+q,.92+(DY+.03)*k*.3/2.0,-19-.3*k)],.02,'steel',YL,n=6) for k in(0,3,6)]
            col(x+q-.03,0,-21.1,x+q+.03,DY+.9,-20.2,'metal','rail','gangway'); col(x+q-.03,0,-20.2,x+q+.03,1.5,-19,'metal','rail','gangway')
    # far side: hatch coamings and lashed containers close the deck
    f=Face('Z',-28.05,-31,0); f.box(-30,0,DY,DY+1.15,-.4,0,'steel',(.60,.40,.32),off=A(.1,.4),board=0,vary=0,skip='yz'+('X')); f.box(-30,0,DY+1.13,DY+1.2,-.5,.07,'steel',(.66,.46,.36),skip='X'); [f.box(w-.03,w+.03,DY,DY+1.13,0,.16,'steel',(.56,.38,.30),R=I1) for w in np.arange(-29.4,-.3,1.8)]; col(-30,DY,-28.6,0,DY+1.2,-28.05,'metal',name='hatch'); clip(-31,DY+1.2,-30,0,14,-28.05,'ship side')
    P=[RD,BL,GN,OR,GY,WT,BR,TL]; o=r.permutation(8)
    for i in range(4):
        x=-26.6+i*6.2 if i<4 else 0
        cont(x,-29.9,0,6.06,DY+1.2,c=P[o[i]],lod=1,coll=False); 
        if i in((0,2,3) if s==0 else (1,2,3)): cont(x+.05,-29.9,0,6.06,DY+1.2+CH,c=P[o[i+4]],lod=1,coll=False)
    col(-29.8,DY+1.2,-31.2,-4.9,DY+1.2+CH,-28.7,'metal',name='container'); flat(-37.5,-34,0,-28.4,DY+1.2,'steel',(.5,.36,.30),cell=4)
    # deck house on the gate line: a small room with doors and a window to climb through
    H=DY+2.55; c=(.80,.78,.72); hw=(-28.05,-21.17); fr=('steel',c); 
    fa,ga=wallgeo('z',hw[0],hw[1],-21.6,-21.48,DY,H,[(-23.9,-22.6,DY,DY+2.05)],front=fr,ends=(False,False),surf='metal',name='deck house'); fb,gb=wallgeo('z',hw[0],hw[1],-18.42,-18.3,DY,H,[(-27.2,-25.9,DY,DY+2.05),(-24.4,-22.6,DY+1.0,DY+2.3)],front=fr,ends=(False,False),surf='metal',name='deck house')
    f=Face('Z',hw[1],-21.6,-18.3); panel(f,DY,H,(),'steel',c); g_=Face('z',hw[1]-.10,-21.48,-18.42); panel(g_,DY,H,(),'steel',mixc(c,.92)); col(-21.6,DY,hw[1]-.10,-18.3,H,hw[1],'metal',name='deck house'); g_=Face('Z',hw[0]+.01,-21.48,-18.42); panel(g_,DY,H,(),'steel',mixc(c,.92)); 
    abox((-21.75,H,hw[0]),(-18.15,H+.09,hw[1]+.12),'steel',mixc(c,.9),bev=.02); col(-21.6,H,hw[0],-18.3,H+.1,hw[1],'metal',name='deck house'); clip(-21.6,H+.1,hw[0],-18.3,14,hw[1],'deck house'); flat(-21.48,hw[0],-18.42,hw[1],H-.01,'steel',(.7,.68,.62),up=False)
    for q,(a,b),y0,y1 in((ga,(-23.9,-22.6),DY,DY+2.05),(fb,(-27.2,-25.9),DY,DY+2.05),(fb,(-24.4,-22.6),DY+1.0,DY+2.3)):
        for z in((a-.06,a,y0,y1+.06),(b,b+.06,y0,y1+.06),(a,b,y1,y1+.06))+(((a-.06,b+.06,y0-.05,y0),) if y0>DY else ()): q.box(*z,-.15,.03,'steel',YL if y0==DY else DK,R=I1)
    for q in(-26.8,-25.6): lathe((-21.6,DY+1.55,q),[(.17,0),(.21,.0),(.21,.035),(.16,.035),(.15,.015),(0,.015)],'steel',DK,n=14,R=Rm((0,0,1),90)); 
    number(ga,-25.0,DY+1.0,.34,('A 07','B 03')[s],(.2,.24,.3)); mark(fb,-25.2,DY+1.6,.4,.4,'warn'); leaks(ga,3,DY+.2,H-.05); leaks(fb,3,DY+.2,H-.05); leaks(f,3,DY+.2,H)
    abox((-20.9,DY,-27.9),(-19.0,DY+.45,-27.3),'steel',(.5,.52,.5),bev=.02); col(-20.9,DY,-28,-19.0,DY+.45,-27.3,'metal',name='bench'); tube([(-21.45,H-.25,-22.0),(-18.45,H-.25,-22.0)],.04,'steel',GY); tube([(-21.45,H-.25,-22.2),(-18.45,H-.25,-22.2)],.025,'steel',RD)
    # hatches, winch, gear on the deck
    for a,b,c_,d in((-28.9,-26.6,-25.9,-24.4),(-15.8,-26.7,-11.2,-24.5)):
        z0,z1=min(b,d),max(b,d); abox((a,DY,z0),(c_,DY+.92,z1),'steel',(.60,.40,.32),board=0,skip='y'); abox((a-.08,DY+.92,z0-.08),(c_+.08,DY+1.04,z1+.08),'steel',(.50,.50,.47),bev=.02,board=0); col(a-.05,DY,z0-.05,c_+.05,DY+1.04,z1+.05,'metal',name='hatch')
        for x in np.arange(a+.3,c_,.7): 
            for z in(z0-.02,z1+.02): abox((x-.03,DY+.7,z-.05),(x+.03,DY+1.06,z+.05),'steel',DK)
    for q in((-10.4,-23.4,.45,.9),(-29.4,-22.2,.3,.75),(-9.9,-27.3,.28,.8)): lathe((q[0],DY,q[1]),[(q[2]*.55,0),(q[2]*.55,q[3]*.8),(q[2],q[3]*.8),(q[2],q[3]*.93),(q[2]*.6,q[3]),(0,q[3])],'steel',(.70,.66,.58),n=12); col(q[0]-q[2]*.75,DY,q[1]-q[2]*.75,q[0]+q[2]*.75,DY+q[3],q[1]+q[2]*.75,'metal',name='vent')
    prop('crate',-5.6,-27.2,0,DY); 
    rope_=lambda a,b,s_:tube(sag(a,b,s_,8),.035,'cloth',(.70,.62,.46),n=5,caps=False,dirt=0.)
    rope_((-34.2,.42,-20.0),(-31.5,DY+1.0,-21.3),.35); rope_((-27.6,.42,-20),(-28.6,DY+1.02,-21.3),.25); rope_((-11.2,.42,-20),(-12.4,DY+1.02,-21.3),.25)
    # end of the deck: bridge house in the west, forecastle in the east (same wall for the players)
    f=Face('X',-30,-33,-21.12); 
    if s==0:
        w=(.84,.83,.78); abox((-37.5,0,-33.4),(-30,DY+7.6,-21.35),'steel',w,skip='yY',board=0,vary=0); 
        for yy in(DY+2.6,DY+5.1,DY+7.6): abox((-37.9,yy,-33.8),(-29.75 if yy<6 else -29.4,yy+.10,-21.0),'steel',(.62,.60,.56))
        for yy in(DY+2.7,DY+5.2): rail([(-29.85,-33.5),(-29.85,-21.1),(-37.6,-21.1)],yy,1.0,(.85,.84,.8),box=False)
        for k,yy in enumerate((DY+1.35,DY+3.7,DY+5.95)):
            for a in np.arange(-31.9,-21.9,1.55 if k<2 else 1.2):
                if k<2: lathe((-30,yy,a),[(.20,0),(.24,.0),(.24,.04),(.18,.04),(.17,.015),(0,.015)],'steel',DK,n=12,R=Rm((0,0,1),-90))
                else: q=Face('X',-29.99,-33,-21); grille(q,a-.5,a+.5,yy-.45,yy+.55,1,1,d=.02,back=.012)
            for a in np.arange(-36.6,-30.6,1.7): lathe((a,yy,-21.35),[(.20,0),(.24,.0),(.24,.04),(.18,.04),(.17,.015),(0,.015)],'steel',DK,n=12,R=Rm((1,0,0),90))
        abox((-36.6,DY+7.7,-30),(-33.8,DY+11.2,-26),'steel',(.62,.26,.2),bev=.1,board=0); abox((-36.65,DY+9.4,-30.05),(-33.75,DY+10.2,-25.95),'steel',WT,board=0,bev=.1); tube([(-32,DY+7.6,-27),(-32,DY+13.5,-27)],.09,'steel',WT); tube([(-32,DY+12,-29),(-32,DY+12,-25)],.05,'steel',WT)
        leaks(f,7,DY+.1,DY+7,s=(.6,1.4)); leaks(Face('Z',-21.35,-37.5,-30),6,DY+.1,DY+7,s=(.6,1.4)); q=Face('X',-29.99,-33,-21.12); q.box(-24.6,-23.6,DY+.12,DY+2.05,-.02,.05,'steel',(.42,.44,.44),bev=.03); [q.box(-24.55+k,-24.4+k,DY+a,DY+a+.08,.04,.09,'steel',DK) for k in(0,.75) for a in(.5,1.5)]; mark(q,-22.6,DY+1.6,.5,.5,'noentry')
    else:
        w=HULL; h=DY+2.4; P=[(-30,-21.12),(-33.5,-21.5),(-36.8,-23.2),(-39.6,-26.0),(-42.4,-30)]; P+=[(x,-60-z) for x,z in P[-2::-1]] # bow, leaning forward
        def ring(y,o=0.): k=np.clip((h+1-y)/(h+2.6),0,1); return [(x+(-30-x)*.16*k+(o if x<-42 else 0)*-1,y,z+(-30-z)*.10*k*min(1,(-30-x)/4)-(o if x>-42 and z>-30 else -o if x>-42 else 0)*-1) for x,z in P]
        for y0,y1,cc,o in((-1.6,.45,BOOT,0),(.45,h*.62,w,0),(h*.62,h+.86,w,0),(h+.86,h+1.0,WT,.04)):
            A_,B_=ring(y0,o),ring(y1,o); ln=0.
            for i in range(len(P)-1): d=float(np.hypot(P[i+1][0]-P[i][0],P[i+1][1]-P[i][1])); quad('steel',[A_[i],A_[i+1],B_[i+1],B_[i]][::-1],[(ln/2,-y0/2),((ln+d)/2,-y0/2),((ln+d)/2,-y1/2),(ln/2,-y1/2)][::-1],cc,ang=24); ln+=d
        T_=ring(h-.02); [emit('plate',[[T_[i],T_[i+1],(-30,h-.02,-30)]],[[(T_[i][0]/1.2,T_[i][2]/1.2),(T_[i+1][0]/1.2,T_[i+1][2]/1.2),(-25,-25)]],(.74,.6,.52)) for i in range(len(P)-1)]
        tube([(-39.2,h-.5,-24.9),(-38.9,.9,-24.6)],.05,'steel',DK,n=6); beam((-39.5,.75,-25.1),(-38.3,.75,-23.9),.12,.14,'steel',(.30,.24,.21)); beam((-38.9,.75,-24.5),(-38.95,1.9,-24.55),.12,.12,'steel',(.30,.24,.21)) # anchor
        panel(f,DY,h,(),'steel',(.80,.78,.72),d=0); rail([(-30.05,-33),(-30.05,-21.4)],h,1.0,(.85,.84,.8),box=False); tube([(-34,h,-26),(-34,h+7,-26)],.13,'steel',YL); tube([(-34,h+6.4,-28),(-34,h+6.4,-24)],.05,'steel',YL); drum(-32,-23.5,h,GY); leaks(f,5,DY+.1,h); q=f; q.box(-24.6,-23.6,DY+.12,DY+2.0,-.02,.05,'steel',(.42,.44,.44),bev=.03); mark(q,-22.6,DY+1.5,.5,.5,'noentry'); number(Face('Z',-21.3,-37,-30),-32.0,DY+1.7,.55,'B 03',(.9,.9,.86),d=.2)
    col(-37.5,DY,-33,-30,DY+8,-21.1,'metal',name='ship'); clip(-38.3,DY+2,-24,-30,14,-21.1,'ship')
# ------------------------------------------------------------------ customs house (harbour office in the east)
CX0,CX1,CZ0,CZ1=-32.,-20.,9.,21.; F2=3.4; CTOP=7.0
def customs(s):
    r=G.r=np.random.default_rng(501+s*31); W=('hbrick',pk_(s,(1,1,1),(1.04,1.0,.96))) if s==0 else ('concrete',(1.02,1.02,.98)); I=('plaster',(.96,.98,.96)); gr=pk_(s,(.46,.58,.50),(.44,.54,.62)); X0,X1,Z0,Z1=CX0+T,CX1-T,CZ0+T,CZ1-T; sl=1.0; gw=2.4; uw=F2+2.4
    hN=[(-27,-25.6,0,2.3),(-31,-29.4,sl,gw),(-24.6,-23,sl,gw),(-31,-29.4,F2+sl,uw),(-27.1,-25.5,F2+sl,uw),(-23.6,-22.0,F2+sl,uw)]; hS=[(-24.4,-23.0,0,2.3),(-30.6,-29.0,sl,gw),(-30.6,-29.0,F2+sl,uw),(-24.5,-22.9,F2+sl,uw)]
    hW=[(12.4,13.8,0,2.3),(16.8,18.4,sl,gw),(11.6,13.2,F2+sl,uw)]; hE=[(11.0,12.4,0,2.3),(19.05,20.45,F2,F2+2.25),(12.6,14.2,F2+sl,uw)]
    fN,gN=wallgeo('x',CX0,CX1,CZ0,CZ0+T,0,CTOP,hN,front=I,back=W,ends=(False,False),surf='brick',name='customs'); fS,gS=wallgeo('x',CX0,CX1,CZ1-T,CZ1,0,CTOP,hS,front=W,back=I,ends=(False,False),surf='brick',name='customs')
    def side(x,H_):
        X=sorted({Z0,Z1}|{v for h in H_ for v in h[:2]})
        for p,q in zip(X,X[1:]):
            y=0
            for h in sorted([h for h in H_ if h[0]<(p+q)/2<h[1]],key=lambda h:h[2]):
                if h[2]-y>.01: col(x,y,p,x+T,h[2],q,'brick',name='customs')
                y=h[3]
            col(x,y,p,x+T,CTOP,q,'brick',name='customs')
    fE,gE=wallgeo('z',CZ0,CZ1,CX1-T,CX1,0,CTOP,hE,front=W,back=I,ends=(False,False),colr=False); fW,gW=wallgeo('z',CZ0,CZ1,CX0,CX0+T,0,CTOP,hW,front=I,back=W,ends=(False,False),colr=False); side(CX1-T,hE); side(CX0,hW)
    for f,hh,inn in((gN,hN,fN),(fS,hS,gS),(fE,hE,gE),(gW,hW,fW)):
        for h in hh: 
            dr=h[2] in(0,F2); wframe(f,*h,c=pk_(s,(.20,.30,.27),(.86,.85,.80)),sill=not dr,lint='concrete')
            if dr: f.box(h[0],h[1],h[2]-.02,h[2]+.02,-T-.02,.05,'concrete',(.95,.94,.9),R=I1)
        f.box(f.w0,f.w1,F2-.16,F2+.06,-.02,.05,'concrete',(1,.99,.95),bev=.015,board=0,vary=.02); f.box(f.w0-.12,f.w1+.12,CTOP-.05,CTOP+.16,-.40,.14,'concrete',(1,.99,.95),bev=.02,board=0,vary=.02); f.box(f.w0+.02,f.w1-.02,CTOP+.16,CTOP+.62,-.30,.0,W[0],W[1],board=0,skip='y',vary=0); f.box(f.w0-.05,f.w1+.05,CTOP+.62,CTOP+.72,-.36,.06,'concrete',(1,.99,.95),bev=.015,board=0,vary=.02)
        bz=[h for h in hh]
        X=[f.w0]+[v for h in sorted(hh) if h[2]==0 for v in h[:2]]+[f.w1]
        for a,b in zip(X[::2],X[1::2]): f.box(a,b,-.05,.42,-.02,.045,'concrete',(.86,.85,.80),skip='y',bev=.012,board=0,vary=.03,off=f.off)
        # painted band inside, 1.3 m high, on both floors
        for y0 in(0,F2):
            HH=[h for h in hh if h[2]<y0+1.3 and h[3]>y0]; 
            for a,b in ((lambda X:zip(X[::2],X[1::2]))([Z0 if inn.ax==0 else X0]+[v for h in sorted(HH) for v in h[:2]]+[Z1 if inn.ax==0 else X1])):
                if b-a>.05: panel(inn,y0+.02,y0+1.28,(),'plaster',gr,d=.004,w0=a,w1=b,cell=1.3); inn.box(a,b,y0,y0+.12,0,.02,'wood',(.45,.36,.30),board=0) 
            for h in HH:
                if h[2]>y0+.5: panel(inn,y0+.02,y0+.98,(),'plaster',gr,d=.004,w0=h[0],w1=h[1],cell=1.3)
        # marks on the outer skin
        for _ in range(7):
            for t in range(9):
                w=r.uniform(f.w0+.8,f.w1-.8); y=r.uniform(.9,CTOP-.8); q=(w-.55,w+.55,y-.75,y+.75)
                if any(q[0]<h[1]+.15 and q[1]>h[0]-.15 and q[2]<h[3]+.25 and q[3]>h[2]-.15 for h in hh): continue
                k=r.choice(('crack','bullets','peel','streak')); decal(f,w,y,1.0,1.4 if k in('crack','streak') else 1.0,k,flip=r.uniform()<.5); break
        for h in hh:
            if h[2] not in(0,F2) and r.uniform()<.7: decal(f,(h[0]+h[1])/2+r.uniform(-.2,.2),h[2]-.62,1.5,1.05,'streak',flip=r.uniform()<.5)
    # drain pipes, sign, lamp, awning
    for f,w in((gN,-31.75),(gN,-20.25),(gW,20.6),(fS,-31.7)): tube([f.P(w,.15,.10),f.P(w,CTOP-.05,.10)],.05,'steel',GY,n=7,caps=False); [f.box(w-.07,w+.07,y,y+.05,0,.16,'steel',DK) for y in(.6,2.4,4.4,6.2)]
    gN.box(-28.6,-24.0,2.72,3.12,.0,.07,'steel',pk_(s,GN,BL),bev=.01); number(gN,-26.3,2.92,.30,pk_(s,'A 1','B 1'),(.95,.95,.9),d=.082); gN.box(-27.4,-25.2,2.50,2.58,.0,1.0,'steel',DK); [beam(gN.P(w,2.95,.05),gN.P(w,2.58,.95),.03,.03,'steel',DK) for w in(-27.35,-25.25)]
    for f,w in((gN,-21.2),(gW,10.4),(fS,-26.8)): f.box(w-.4,w+.4,4.5 if f is not gN else .9,5.0 if f is not gN else 1.45,.02,.34,'steel',(.74,.73,.68),bev=.02); f.box(w-.33,w+.33,4.56 if f is not gN else .96,4.94 if f is not gN else 1.39,.335,.35,'steel',DK)
    # floors, ceiling, roof, stairs
    hl=(-27.7,15.2,-22.6,16.5); gl=[hl]; flat(X0,Z0,X1,Z1,F2,'wood',(.80,.72,.64),holes=gl,cell=1.6); flat(X0,Z0,X1,Z1,F2-.22,'plaster',(.86,.86,.82),holes=gl,up=False,cell=1.6)
    for n_,c0,a,b in(('Z',hl[1],hl[0],hl[2]),('z',hl[3],hl[0],hl[2]),('X',hl[0],hl[1],hl[3]),('x',hl[2],hl[1],hl[3])): panel(Face(n_,c0,a,b),F2-.22,F2,(),'wood',(.6,.5,.42),cell=2)
    for a,b,c_,d in((X0,Z0,X1,hl[1]),(X0,hl[3],X1,Z1),(X0,hl[1],hl[0],hl[3]),(hl[2],hl[1],X1,hl[3])): col(a,F2-.25,b,c_,F2,d,'wood',name='floor')
    flat(X0,Z0,X1,Z1,6.9,'plaster',(.86,.86,.82),up=False,cell=1.6); flat(CX0+.3,CZ0+.3,CX1-.3,CZ1-.3,CTOP+.15,'asphalt',(1.1,1.1,1.1),cell=2.); col(CX0,6.9,CZ0,CX1,CTOP+.15,CZ1,'stone',name='roof'); clip(CX0,CTOP+.15,CZ0,CX1,14,CZ1,'roof')
    for f in(gN,fS,fE,gW): a,b=f.P(f.w0,CTOP+.1,-.35),f.P(f.w1,CTOP+.7,0); col(*np.minimum(a,b),*np.maximum(a,b),W[0].replace('hbrick','brick').replace('concrete','stone'),name='parapet')
    for q in((-29.5,12,1.2,.9),(-23.5,18.5,1.0,1.1)): abox((q[0]-q[2]/2,CTOP+.15,q[1]-.5),(q[0]+q[2]/2,CTOP+.15+q[3],q[1]+.5),'steel',GY,bev=.03,board=0)
    for q in(11.2,13.2,17.4,19.4): abox((X0,6.62,q-.07),(X1,6.91,q+.07),'plaster',(.84,.84,.80),board=0)
    stairs(-22.6,0,-.3,0,17,15.2,16.5,mat='concrete',c=(.92,.91,.87)); 
    rail([(-27.7,15.13),(-22.55,15.13),(-22.55,16.57),(-27.7,16.57)],F2,1.0,pk_(s,(.24,.34,.30),(.70,.70,.66)),mid=3,posts=1.25)
    # inner walls: downstairs a counter hall, upstairs one wall with two doors
    f,g=wallgeo('z',Z0,15.0,-28.45,-28.3,F2,6.9,[(10.0,11.4,F2,F2+2.2)],front=I,ends=(False,True),name='customs'); [panel(q,F2+.02,F2+1.28,(),'plaster',gr,d=.004,w0=a,w1=b) for q in(f,g) for a,b in((Z0,10.0),(11.4,15.0))]; [q.box(a,b,F2,F2+2.25,-.17 if q is f else 0,.02,'wood',(.5,.40,.33),R=I1) for q in(f,) for a,b in((9.94,10.0),(11.4,11.46))]; f.box(9.94,11.46,F2+2.2,F2+2.27,-.17,.02,'wood',(.5,.4,.33),R=I1)
    for k in range(3): a=-30.9+.0; 
    cc=pk_(s,(.52,.42,.34),(.60,.58,.52)); abox((-25.2,0,11.2),(-24.6,1.02,14.2),'wood',cc,board=0); abox((-25.3,1.02,11.1),(-24.45,1.08,14.3),'wood',mixc(cc,1.2),board=0,bev=.01); col(-25.25,0,11.15,-24.5,1.08,14.25,'wood',name='counter')
    desk=lambda x,z,y=0,t=0:desk_(x,z,y,t,cc)
    desk(-22.2,13.9,0,0); desk(-26.2,18.2,0,0); desk(-30.6,14.2,F2,90) ; desk(-25.6,12.0,F2,0); desk(-25.6,18.9,F2,0)
    cabinet(-20.75,17.7,0,-90,s,3); cabinet(-28.0,20.35,0,180,s,2); cabinet(-31.35,19.0,F2,90,s,3); cabinet(-27.95,14.0,F2,90,s,2)
    for _ in range(24):
        x,z,y=r.uniform(X0+.5,X1-.5),r.uniform(Z0+.5,Z1-.5),r.choice((0,F2)); 
        if y>0 and hl[0]-.4<x<hl[2]+.4 and hl[1]-.4<z<hl[3]+.4 or y==0 and 14.9<z<16.8 and x>-28: continue
        gdecal(x,z,.24,.33,'paper',y=y+.014+.0005*_,deg=r.uniform(0,360))
    for q in((-29.4,12.6,0),(-22.6,18.9,0),(-24.4,10.4,F2),(-30.0,17.2,F2)): gdecal(q[0],q[1],2.2,1.8,r.choice(('stainA','stainB')),y=q[2]+.010,deg=r.uniform(0,360))
    for x,z,y in((-26.3,12.6,0),(-24.0,18.6,0),(-25,12,F2),(-25,18.8,F2)): lampin(x,z,y+3.17 if y==0 else 6.88)
def lampin(x,z,y): abox((x-.62,y-.16,z-.09),(x+.62,y-.09,z+.09),'steel',(.86,.86,.82),bev=.01); [tube([(x+q,y-.10,z),(x+q,y,z)],.008,'steel',DK,n=4,caps=False) for q in(-.5,.5)]; tube([(x-.56,y-.185,z),(x+.56,y-.185,z)],.02,'steel',(.98,.98,.94),n=6)
def desk_(x,z,y=0,t=0,c=(.52,.42,.34)):
    r=G.r
    with at(x,z,t,y):
        abox((-.75,.72,-.38),(.75,.76,.38),'wood',mixc(c,1.15),board=0,bev=.008); abox((-.72,0,-.35),(-.28,.72,.35),'wood',c,board=0); abox((.68,0,-.35),(.72,.72,.35),'wood',c,board=0); abox((-.28,.30,-.33),(.68,.72,-.30),'wood',c,board=0)
        for k in range(3): abox((-.70,.05+.225*k,.35),(-.30,.25+.225*k,.365),'wood',mixc(c,1.1),board=0); abox((-.54,.15+.225*k,.365),(-.46,.17+.225*k,.385),'steel',GY)
        abox((.10,.76,-.24),(.52,1.06,.06),'steel',(.62,.60,.52),bev=.03); f=Face('Z',.06,.10,.52); f.box(.14,.48,.80,1.02,-.02,.004,'steel',(.12,.14,.14)); abox((-.56,.76,-.1),(-.30,.80,.22),'cloth',(.75,.71,.62)); gdecal(-.05,.14,.21,.29,'paper',y=.768,deg=r.uniform(-30,30))
        col(-.75,0,-.38,.75,.76,.38,'wood',name='desk')
def cabinet(x,z,y=0,t=0,s=0,n=2):
    c=(.52,.56,.52) if s==0 else (.60,.61,.60)
    with at(x,z,t,y):
        for i in range(n):
            q=(i-(n-1)/2)*.48; abox((q-.232,0,-.28),(q+.232,1.32,.26),'steel',c,bev=.008,vary=.05,board=0)
            for k in range(4): o=.18 if G.r.uniform()<.14 else 0; abox((q-.21,.05+.31*k,.24),(q+.21,.34+.31*k,.275+o),'steel',mixc(c,1.06),vary=.05,board=0); abox((q-.06,.24+.31*k,.275+o),(q+.06,.26+.31*k,.295+o),'steel',DK)
        col(-.24*n,0,-.28,.24*n,1.32,.28,'metal',name='cabinet')
# ------------------------------------------------------------------ warehouse, west half
WX,WZ0,WZ1=-15.,9.,23.; EV=7.6; RD_=10.0; MZ=17.; TW=.30
SHC=(.62,.68,.68)
def warehouse(s):
    r=G.r=np.random.default_rng(601+s*31); br=('hbrick',(1.0,.98,.95)); ins=('concrete',(.98,.97,.93)); BH=2.6; sc=pk_(s,SHC,(.66,.66,.60)); si=mixc(sc,.88)
    hN=[(-11.6,-7.6,0,3.9),(-5.0,-3.0,1.0,2.5)]; hW=[(11.4,12.8,0,2.3),(14.9,16.7,1.0,2.5),(19.05,20.45,F2,F2+2.25)]; hS=[(-12.2,-10.6,0,2.4),(-7.4,-5.6,1.0,2.5)]
    lo=lambda H,y0,y1:[(a,b,max(e,y0),min(g,y1)) for a,b,e,g in H if g>y0 and e<y1]
    def skin(f,H,out):
        panel(f,0,BH,lo(H,0,BH),*(br if out else ins),cell=1.3); panel(f,BH,EV,lo(H,BH,EV)+[h for h in(HI if f.ax==2 else [])],'sheet',sc if out else si,cell=1.6,off=(0,.13)); f.box(f.w0,f.w1,BH-.03,BH+.07,-.02,.05,'steel',mixc(sc,.7),R=None) if not any(e<BH<g for _,_,e,g in H) else [f.box(a,b,BH-.03,BH+.07,-.02,.05,'steel',mixc(sc,.7)) for a,b in (lambda X:zip(X[::2],X[1::2]))([f.w0]+[v for h in sorted(H) if h[2]<BH<h[3] for v in h[:2]]+[f.w1])]
    HI=[(a,a+2.6,5.0,6.6) for a in(-13.6,-9.2,-4.4)]
    def cols(ax,c0,c1,a0,a1,H):
        X=sorted({a0,a1}|{v for h in H for v in h[:2]})
        for p,q in zip(X,X[1:]):
            y=0
            for h in sorted([h for h in H if h[0]<(p+q)/2<h[1]],key=lambda h:h[2])+[(0,0,EV+.2,0)]:
                for e,g,m in((y,min(h[2],BH),'brick'),(max(y,BH),h[2],'metal')):
                    if g-e>.01: (col(p,e,c0,q,g,c1,m,name='warehouse') if ax=='x' else col(c0,e,p,c1,g,q,m,name='warehouse'))
                y=h[3]
    fs={}
    for key,out,H,o in(('N',Face('z',WZ0,WX,0),hN,Face('Z',WZ0+TW,WX,0)),('S',Face('Z',WZ1,WX,0),hS,Face('z',WZ1-TW,WX,0)),('W',Face('x',WX,WZ0,WZ1),hW,Face('X',WX+TW,WZ0,WZ1))): fs[key]=(out,o,H); skin(out,H,1); skin(o,H,0)
    cols('x',WZ0,WZ0+TW,WX,0,hN); cols('x',WZ1-TW,WZ1,WX,0,hS); cols('z',WX,WX+TW,WZ0+TW,WZ1-TW,hW)
    for f,_,H in fs.values(): # reveals and frames
        for h in H: niche(f,*h,TW,(.92,.91,.87),mat='concrete',back=False); wframe(f,*h,c=pk_(s,(.24,.34,.38),(.40,.24,.20)),sill=h[2] not in(0,F2),th=TW,lint='concrete' if h[3]<3 else None)
        if f.ax==2:
            for h in HI: niche(f,*h,TW,DK,mat='steel',back=False); grille(f,*h,5,3,d=-.10,back=-.14,glass=None); hi_glass(f,h,r)
        for w in np.arange(f.w0+.0,f.w1+.1,5.0): f.box(max(f.w0,w-.14),min(f.w1,w+.14) if f.ax==2 else w+.14,BH+.05,EV,-.02,.07,'steel',mixc(sc,.78)) if not any(h[0]<w+.2 and h[1]>w-.2 and h[3]>BH for h in list(H)+(HI if f.ax==2 else [])) else None
        leaks(f,9,BH+.1,EV,('rust','streak')); 
        for _ in range(8):
            w=r.uniform(f.w0+.6,f.w1-.6); k=r.choice(('stainB','peel','bullets','crack'))
            if not any(h[0]<w+.6 and h[1]>w-.6 for h in H): decal(f,w,r.uniform(.7,1.9),1.1,1.1,k,flip=r.uniform()<.5)
        for a,b in (lambda X:zip(X[::2],X[1::2]))([f.w0]+[v for h in sorted(H) if h[2]==0 for v in h[:2]]+[f.w1]): f.box(a,b,-.05,.35,-.02,.05,'concrete',(.80,.79,.75),skip='y',bev=.012,board=0,vary=.03)
    N,Ni,_=fs['N']; S,Si,_=fs['S']; Wf,Wi,_=fs['W']
    # sliding door leaves pushed aside, tracks, big number, bay stripes
    for f,a,b,h,x in((N,-7.5,-5.35,3.85,1),): pass
    f=N; f.box(-14.2,-5.2,4.05,4.20,.02,.16,'steel',DK); dl(f,-14.55,-11.65,0,4.0,pk_(s,(.30,.46,.52),(.60,.30,.24)),r); number(f,-13.1,2.5,1.3,pk_(s,'1','2'),(.92,.92,.88),d=.165); f.box(-11.85,-11.6,0,3.95,.0,.10,'steel',YL); f.box(-7.6,-7.35,0,3.95,.0,.10,'steel',YL); mark(f,-11.72,1.0,.24,2.0,'hazard',d=.105); mark(f,-7.48,1.0,.24,2.0,'hazard',d=.105)
    S.box(-12.4,-10.4,2.72,2.80,.0,1.0,'steel',DK)
    # ---- roof: ridge along x at z=16, strips left open for the light
    ZC=(WZ0+WZ1)/2; sk=[(-13.2,-11.8),(-8.2,-6.8),(-3.2,-1.8)]; X=sorted({WX-.35,0.}|{v for q in sk for v in q}); 
    for sg in(-1,1):
        z0,z1=ZC+sg*7.45,ZC; y=lambda z:RD_-(abs(z-ZC)/7.)*(RD_-EV); 
        for a,b in zip(X,X[1:]):
            hole=any(q[0]<=a and b<=q[1] for q in sk)
            for u,v in((0,.2),(.2,.42),(.42,.66),(.66,.86),(.86,1.)):
                if hole and .2<(u+v)/2<.86: continue
                za,zb=z0+(z1-z0)*u,z0+(z1-z0)*v; n=max(1,int((b-a)/1.6)); 
                for i in range(n):
                    p,q=a+(b-a)*i/n,a+(b-a)*(i+1)/n; Q=[(p,y(za),za),(q,y(za),za),(q,y(zb),zb),(p,y(zb),zb)]; U=[(p/3,-za*1.05/3),(q/3,-za*1.05/3),(q/3,-zb*1.05/3),(p/3,-zb*1.05/3)]; 
                    for d,m,cc in((.05,1,mixc(sc,.86)),(0,-1,mixc(sc,.70))):
                        t=[(k[0],k[1]+d,k[2]) for k in Q]; o=(sg>0)==(m>0); t,uu=(t,U) if o else (t[::-1],U[::-1]); quad('sheet',t,uu,cc)
        f=S if sg>0 else N; f.box(WX-.4,0,EV-.30,EV-.10,.05,.50,'steel',mixc(sc,.7),skip='X')
        for q in sk: # purlins and a rim show in the open strips
            for u in(.2,.43,.66,.86): z=z0+(z1-z0)*u; abox((q[0]-.1,y(z)-.10,z-.05),(q[1]+.1,y(z)+.03,z+.05),'steel',mixc(sc,.6),R=None)
    abox((WX-.35,RD_-.02,ZC-.28),(0,RD_+.10,ZC+.28),'steel',mixc(sc,.72),skip='X',board=0); col(WX-.3,EV+.2,WZ0-.4,0,EV+.3,WZ1+.4,'metal','clip','roof'); 
    for a,b,e,g in((WZ0-.1,11.4,7.7,8.6),(11.4,13.7,8.5,9.4),(13.7,18.3,9.3,10.05),(18.3,20.6,8.5,9.4),(20.6,WZ1+.1,7.7,8.6)):
        X_=sorted({WX,0.}|{v for q in sk for v in q})
        for p,q in zip(X_,X_[1:]):
            if not(any(k[0]<=p and q<=k[1] for k in sk) and not(a>13 and b<19)): col(p,e,a,q,g,b,'metal',name='roof')
    # gable
    for f,o in((Wf,1),(Wi,-1)):
        P=[];U=[]
        for k in range(8):
            a,b=WZ0+14*k/8,WZ0+14*(k+1)/8; y=lambda z:RD_-(abs(z-ZC)/7.)*(RD_-EV); q=[f.P(a,EV),f.P(b,EV),f.P(b,y(b)),f.P(a,y(a))]; u=[(a/3,-EV/3),(b/3,-EV/3),(b/3,-y(b)/3),(a/3,-y(a)/3)]; w=f.left>0; q,u=(q,u) if w else (q[::-1],u[::-1]); P+=[[q[0],q[1],q[2]],[q[0],q[2],q[3]]]; U+=[[u[0],u[1],u[2]],[u[0],u[2],u[3]]]
        emit('sheet',P,U,sc if o>0 else si)
    col(WX,EV+.2,10.6,WX+TW,8.8,21.4,'metal',name='gable'); col(WX,8.8,13.2,WX+TW,9.6,18.8,'metal',name='gable')
    number(Wf,16.0,6.5,1.5,pk_(s,'A1','B1'),(.92,.92,.88))
    # ---- frames
    st=pk_(s,(.40,.46,.44),(.46,.42,.38))
    for x in(-10.,-5.,0.):
        for z in(WZ0+TW+.14,WZ1-TW-.14): 
            if x==-10. and z<12: continue
            ibeam((x,0,z),(x,EV,z),.22,.28,st,up=(0,0,1)); col(x-.11,0,z-.14,x+.11,EV,z+.14,'metal',name='column')
        a,b=(x,EV-.35,WZ0+TW),(x,EV-.35,WZ1-TW); ibeam(a,b,.16,.20,st); ibeam((x,EV-.1,WZ0+TW),(x,RD_-.22,ZC),.16,.20,st); ibeam((x,EV-.1,WZ1-TW),(x,RD_-.22,ZC),.16,.20,st)
        for sg in(-1,1):
            for k in(0,1,2): zz=ZC+sg*(5.1-k*1.7); zb=ZC+sg*max(0,(5.1-k*1.7-1.7)); yy=lambda z:RD_-.3-(abs(z-ZC)/7.)*(RD_-EV); beam((x,EV-.3,zz),(x,yy(zz),zz),.07,.07,'steel',st); beam((x,EV-.3,zz),(x,yy(zb),zb),.06,.06,'steel',st)
        if x==0.: beam((x,EV-.3,ZC),(x,RD_-.3,ZC),.07,.07,'steel',st)
    # ---- mezzanine
    y=F2; mx0=WX+TW; mz1=WZ1-TW; e=-4.5; mc=(.86,.84,.80); flat(mx0,MZ,0,mz1,y,'plate',(.92,.90,.86),cell=1.5); flat(mx0,MZ,0,mz1,y-.20,'steel',mixc(st,.9),up=False,cell=1.8); f=Face('z',MZ,mx0,0); f.box(mx0,0,y-.30,y+.005,-.05,.02,'steel',YL,board=0,vary=0,skip='X'); mark(f,-10,y-.14,8,.24,'hazard',d=.024); mark(f,-2.8,y-.14,5.4,.24,'hazard',d=.024); col(mx0,y-.25,MZ,0,y,mz1,'metal',name='mezzanine')
    for x in(-12.4,-8.3,-3.6): abox((x-.12,0,MZ+.10),(x+.12,y-.25,MZ+.34),'steel',st,bev=.01,board=0); abox((x-.2,0,MZ+.02),(x+.2,.03,MZ+.42),'steel',DK); col(x-.12,0,MZ+.10,x+.12,y-.25,MZ+.34,'metal',name='column')
    for x in np.arange(-13.8,0,2.0): abox((x-.05,y-.34,MZ),(x+.05,y-.18,mz1),'steel',st,board=0)
    rail([(mx0,MZ+.02),(-6.9,MZ+.02)],y,1.0,YL); rail([(-5.5,MZ+.02),(0,MZ+.02)],y,1.0,YL)
    stairs(0,11.9,0,.3,17,-6.9,-5.5,mat='concrete',c=(.90,.89,.85),nose=YL); 
    for x in(-6.87,-5.53): 
        tube([(x,.95+.2,12.0),(x,y+.98,MZ)],.022,'steel',YL,n=6); [tube([(x,.2*k+.2,11.9+.3*k+.15),(x,.2*k+1.2,11.9+.3*k+.15)],.02,'steel',YL,n=6) for k in(0,4,8,12,16)]
        for k in range(17): 
            if k%4==0: a=11.9+.3*k; b=min(17,a+1.2); col(x-.03,.2*k,a,x+.03,.2*k+1.35,b,'metal','rail','stair rail')
    # office over the floor
    ow=('plaster',(.92,.93,.88)); oh=2.6; oz=18.5; 
    f,g=wallgeo('x',e,0,oz,oz+.12,y,y+oh,[(-3.6,-1.8,y+1.0,y+2.35)],front=ow,ends=(False,False),surf='wood',name='office'); w1,w2=wallgeo('z',oz+.12,mz1,e,e+.12,y,y+oh,[(19.4,20.8,y,y+2.15)],front=ow,ends=(False,False),surf='wood',name='office'); g.box(e-.0,e+.01,y,y+oh,-.12,0,'plaster',ow[1],R=I1)
    for q in(g,w2): 
        for a,b in (((-4.5,0),) if q is g else ((18.62,19.4),(20.8,mz1))): panel(q,y+.02,y+.98,(),'plaster',(.42,.52,.50),d=.004,w0=a,w1=b)
    for z in((-3.66,-3.6,y+.94,y+2.41),(-1.8,-1.74,y+.94,y+2.41),(-3.6,-1.8,y+.94,y+1.0),(-3.6,-1.8,y+2.35,y+2.41)): g.box(*z,-.14,.02,'wood',(.40,.34,.29),R=I1)
    for z in((19.34,19.4,y,y+2.2),(20.8,20.86,y,y+2.2),(19.4,20.8,y+2.15,y+2.21)): w2.box(*z,-.14,.02,'wood',(.40,.34,.29),R=I1)
    abox((e-.1,y+oh,oz-.1),(0,y+oh+.10,mz1),'wood',(.52,.47,.42),board=0,skip='X'); col(e,y+oh,oz,0,y+oh+.1,mz1,'wood',name='office'); clip(e,y+oh+.1,oz,0,14,mz1,'office'); desk_(-2.6,21.9,y,0); cabinet(-4.05,21.9,y,90,s,2); mark(w2,18.95,y+1.6,.4,.4,'noentry'); lampin(-2.2,20.4,y+oh-.0)
    for _ in range(9): gdecal(r.uniform(-4,-.4),r.uniform(18.9,22),.22,.3,'paper',y=y+.014+.0006*_,deg=r.uniform(0,360))
    # store room below it
    f,g=wallgeo('x',e,0,19.6,19.8,0,y-.25,(),front=('hbrick',(1,1,1)),ends=(False,False),surf='brick',name='store'); w1,w2=wallgeo('z',19.8,mz1,e,e+.2,0,y-.25,(),front=('hbrick',(1,1,1)),ends=(False,False),surf='brick',name='store'); g.box(e,e+.2,0,3.15,-.2,0,'hbrick',(1,1,1),R=I1)
    for i in range(24): g.box(-3.2,0,.03+.105*i,.03+.105*(i+1)-.006,.01,.035,'steel',pk_(s,(.48,.52,.52),(.52,.46,.40)),vary=.03,skip='X',board=0)
    g.box(-3.32,-3.2,0,2.7,0,.09,'steel',DK); g.box(-3.32,0,2.55,2.85,0,.22,'steel',mixc(st,.9),skip='X',bev=.02); 
    # ---- stock in the hall
    rack(-9.6,21.6,0,s)
    load(-14.15,10.25,90,1.05,'boxes'); load(-11.0,16.0,0,1.05,'sacks'); prop('crates-plaza',-3.4,13.0,0); prop('crate',-9.6,14.4,0)
    drums(-14.0,18.9,4,(OR,GY,BL)); load(-6.4,20.4,90,1.05,'tarp')
    load(-13.4,18.2,0,.95,'sacks',y=y); prop('crate',-9.0,21.5,0,y); drums(-11.2,22.0,3,(GY,OR,BL),y=y); load(-6.4,21.4,90,1.05,'boxes',y=y)
    for q in((-10,11.2,3.4,2.6,'oil'),(-3.2,16.0,2.4,2.0,'stainA'),(-12.8,20.6,2.6,2.2,'stainA'),(-8.6,16.2,2.6,2.2,'stainB')): gdecal(*q[:4],q[4],y=.012,deg=r.uniform(0,360))
    gdecal(-9.6,12.0,7.0,1.7,'tyre',y=.013,deg=88)
    for k,q in enumerate(((-12.5,12.5),(-7.5,14.8),(-2.4,11.6))): puddle(q[0],q[1],2.6,1.8,'ABC'[k],r.uniform(0,360))
    for x in(-11.2,-2.0): # hanging lamps
        z=13.2; tube([(x,EV-.3,z),(x,6.1,z)],.012,'steel',DK,n=4,caps=False); lathe((x,5.75,z),[(.27,0),(.24,.07),(.10,.22),(.06,.36),(0,.37)],'steel',(.30,.40,.36),n=14,ang=60); lathe((x,5.75,z),[(0,.12),(.09,.08),(.0,-.02)],'glass',(.9,.9,.85),n=8)
def hi_glass(f,h,r):
    """panes of the high windows: many are broken out"""
    a,b,e,g=h
    for i in range(5):
        for j in range(3):
            if r.uniform()<.42: continue
            w0,w1=a+(b-a)*i/5,a+(b-a)*(i+1)/5; y0,y1=e+(g-e)*j/3,e+(g-e)*(j+1)/3; c=mixc((.30,.36,.37),r.uniform(.7,1.4))
            for d,n in((-.135,f),(-.139,Face(f.n.swapcase(),f.P(0,0,-.139)[f.ax],f.w0,f.w1))): panel(n,y0,y1,(),'glass',c,d=d if n is f else 0,w0=w0,w1=w1,cell=9,dirt=0.)
def dl(f,a,b,y0,y1,c,r):
    """big sliding door leaf in front of the wall"""
    f.box(a,b,y0+.05,y1,.06,.14,'sheet',c,vary=0,off=A(.1,.2)); 
    for w in(a,b-.10): f.box(w,w+.10,y0+.05,y1,.05,.16,'steel',mixc(c,.75))
    for y in(y0+.05,(y0+y1)/2,y1-.1): f.box(a,b,y,y+.10,.05,.158,'steel',mixc(c,.75))
    leaks(Face(f.n,f.c+f.sg*.145,a,b),3,.3,y1-.1)
def rack(x,z,t,s):
    """heavy shelf with goods; 3 bays"""
    r=G.r
    with at(x,z,t):
        L=4.2; D=.9; H=2.9
        for q in(-L/2,0,L/2):
            for d in(-D/2,D/2): abox((q-.04,0,d-.04),(q+.04,H,d+.04),'steel',BL,board=0)
            for yy in(.3,1.3,2.3): beam((q,yy,-D/2),(q,yy+.6,D/2),.03,.03,'steel',BL)
        for yy in(1.2,2.45):
            for d in(-D/2,D/2): abox((-L/2,yy-.10,d-.025),(L/2,yy,d+.025),'steel',OR,board=0)
            for k in range(6): abox((-L/2+.05+k*.69,yy,-D/2),(-L/2+.70+k*.69,yy+.03,D/2),'wood',W_,board=0)
        for yy in(0.,1.23):
            for q in(-1.45,-.65,.65,1.45):
                if r.uniform()<.2: continue
                k=r.choice(('boxes','sacks')); h=1.0 if yy==0 else .85
                if abs(q)<1: continue
                load(q*.72,0,0,h,k,y=yy)
        col(-L/2,0,-D/2,L/2,H,D/2,'none',kind='clip',name='rack')
# ------------------------------------------------------------------ street, bridge, alleys, west yard
def wagon(x,z,s):
    with at(x,z,0):
        L=11.0; c=pk_(s,(.40,.30,.26),(.32,.36,.38))
        for q in(-3.9,3.9):
            for a in(-.85,.85): 
                for b in(-.72,.72): wheel((q+a,.44,b),.44,.13,c=(.40,.34,.31),hub=(.36,.30,.28),n=16)
                tube([(q+a,.44,-.7),(q+a,.44,.7)],.06,'steel',DK,n=6,caps=False)
            for b in(-.88,.88): abox((q-1.25,.36,b-.05),(q+1.25,.60,b+.05),'steel',mixc(c,.8),bev=.02,board=0); [abox((q+k-.12,.30,b-.07),(q+k+.12,.66,b+.07),'steel',mixc(c,.7),bev=.02) for k in(-.85,.85)]
        for b in(-1.28,-.4,.4,1.28): abox((-L/2,.84,b-.06),(L/2,1.10,b+.06),'steel',c,board=0,vary=.03)
        for q in(-L/2,L/2-.12): abox((q,.80,-1.34),(q+.12,1.12,1.34),'steel',c,board=0)
        for i in range(44): q=-L/2+.25*i; abox((q+.005,1.10,-1.36),(q+.245,1.155,1.36),'wood',(.80,.74,.67),vary=.16,skip='y')
        for sx in(-1,1):
            for b in(-.85,.85): R=Rm((0,0,1),-90*sx); lathe((sx*(L/2),.98,b),[(.07,0),(.07,.36),(.20,.36),(.21,.40),(.17,.44),(0,.45)],'steel',DK,n=12,R=R)
        for q in(-4.4,-1.6,1.6,4.4):
            for b in(-1.38,1.38): abox((q-.04,.86,b-.04),(q+.04,1.62,b+.04),'steel',mixc(c,.85))
        for b in(-1.37,1.37): f=Face('Z' if b>0 else 'z',b*1.0,-L/2,L/2); number(Face(f.n,f.sg*1.342,f.w0,f.w1),1.0,.98,.18,'4 0%d'%(3+s*4),(.9,.9,.85)); leaks(Face(f.n,f.sg*1.345,f.w0,f.w1),0,.8,1.1)
        col(-L/2-.4,.80,-1.38,L/2+.4,1.155,1.38,'wood',name='wagon'); [col(q-1.3,0,-.92,q+1.3,.80,.92,'metal',name='wagon') for q in(-3.9,3.9)]
        # load: pipes on one end, a crate on the other
        pipes(-2.6,0,0,4.6,(5,4),.17,y=1.155); load(2.4,-.55,0,1.1,'tarp',y=1.155); load(3.9,.35,90,.9,'boxes',y=1.155); 
def street(s):
    r=G.r=np.random.default_rng(701+s*31); y=pk_(s,YL,OR)
    # track: sleepers and rails let into the ground
    for i in range(int(45/.65)): x=-44.8+i*.65; abox((x-.12,-.05,4.05),(x+.12,.012+r.uniform(-.003,.004),6.35),'wood',(.55,.48,.42),board=0,vary=.2,skip='y')
    for z in(4.45,5.95): abox((-45,-.04,z-.035),(0,.045,z+.035),'steel',(.66,.60,.55),board=0,vary=0,skip='yX'); abox((-45,-.04,z-.07),(0,.012,z+.07),'metal',(.7,.6,.55),board=0,vary=0,skip='yX')
    wagon(-11.2,5.2,s); jersey(-2.2,7.6,0); 
    # gate frame across the street
    linewall(.45,2.7); linewall(7.3,9.0); clip(-20.15,2.9,.45,-19.85,3.35,2.75,'line'); clip(-20.15,2.9,7.25,-19.85,3.35,9,'line'); clip(-20.15,3.35,.45,-19.85,14,9,'line')
    for z in(2.75,7.25): abox((-20.16,0,z-.16),(-19.84,3.6,z+.16),'steel',y,bev=.015); col(-20.16,0,z-.16,-19.84,3.6,z+.16,'metal',name='post')
    abox((-20.12,3.35,2.75),(-19.88,3.62,7.25),'steel',y); col(-20.12,3.35,2.75,-19.88,3.62,7.25,'metal',name='post'); mark(Face('X',-19.88,2.75,7.25),5.0,3.48,4.0,.22,'hazard',d=.01); mark(Face('x',-20.12,2.75,7.25),5.0,3.48,4.0,.22,'hazard',d=.01)
    # things along the street
    jersey(-21.7,7.4,90); jersey(-27.0,3.0,0); prop('sandbags',-28.4,6.9,90); drums(-36.2,2.6,4,(BL,OR,GN)); load(-18.4,8.3,0,1.05,'boxes'); lamp(-33.2,8.4,7.5,0); load(-16.0,8.35,0,1.0,'tarp')
    # ---- bridge over the alley at 3.4 m
    a,b=18.9,20.6; flat(-20,a,-15,b,F2,'plate',(.90,.88,.84),cell=1.3); flat(-20,a,-15,b,F2-.14,'steel',(.5,.5,.48),up=False); 
    for z in(a,b): abox((-20,F2-.24,z-.05),(-15,F2+.02,z+.05),'steel',y,board=0)
    for x in np.arange(-19.4,-15.2,1.0): abox((x-.04,F2-.22,a),(x+.04,F2-.12,b),'steel',GY)
    col(-20,F2-.25,a,-15,F2,b,'metal',name='bridge'); rail([(-20,a+.03),(-15,a+.03)],F2,1.0,y); rail([(-20,b-.03),(-15,b-.03)],F2,1.0,y); [beam((-15.05,F2-1.3,z),(-16.3,F2-.2,z),.07,.07,'steel',GY) for z in(a,b)]; [beam((-19.95,F2-1.3,z),(-18.7,F2-.2,z),.07,.07,'steel',GY) for z in(a,b)]
    # alley between customs and warehouse
    skip_bin(-19.0,16.9,90,pk_(s,GN,BL)); pallet(-15.7,13.8,0,90,n=7); drums(-15.8,21.9,3,(GY,GN,BL)); prop('crate',-19.2,14.2,0)
    for f,z in((Face('X',-20,9,21),15.6),(Face('x',-15,9,23),17.8)): f.box(z-.35,z+.35,1.3,2.2,0,.24,'steel',(.66,.67,.62),bev=.015); mark(f,z,1.8,.34,.34,'warn',d=.245); tube([f.P(z,2.2,.10),f.P(z,6.8,.10)],.03,'steel',GY,n=6)
    # ---- wall and gate towards the back alley
    f,g=wallgeo('z',21,28,-20.3,-20,0,3.3,[(23.3,26.3,0,2.9)],front=('concrete',(.96,.95,.91)),ends=(True,False),surf='stone',topface=True,name='wall')
    for q in(f,g): leaks(q,3,.4,3.2,('streak',)); q.box(23.0,23.3,0,3.1,-.32,.05,'steel',y,R=I1) if q is f else None; q.box(26.3,26.6,0,3.1,-.32,.05,'steel',y,R=I1) if q is f else None
    f.box(23.0,26.6,2.9,3.12,-.34,.06,'steel',y,R=I1); clip(-20.3,3.3,21,-20,14,28,'wall')
    # back alley
    skip_bin(-29.4,26.9,180,pk_(s,BL,GN)); load(-26.4,27.2,0,1.05,'boxes'); drums(-13.6,27.2,4,(OR,BL,GN)); prop('crates-plaza',-34.4,26.8,0); load(-6.6,23.8,0,1.05,'tarp'); pallet(-16.8,27.2,0,3,n=6); prop('sandbags',-9.0,24.6,90); reel(-22.2,27.0,0); load(-26.6,21.75,0,.95,'sacks')
def westyard(s):
    r=G.r=np.random.default_rng(801+s*31); y=pk_(s,YL,OR)
    # harbour wall with wire on top
    f=Face('X',-45,-21,28); panel(f,0,3.0,(),'concrete',(.92,.92,.88),cell=1.6); f.box(-21,28,3.0,3.1,-.36,.05,'concrete',(1,1,.96),bev=.02,board=0)
    for z in np.arange(-19,28,3.5): f.box(z-.16,z+.16,0,3.0,0,.10,'concrete',(.96,.95,.91),bev=.015,board=0)
    fence([(-45.15,-21),(-45.15,28)],1.2,3.1,box=False,posts=3.5); col(-45.5,0,-24,-45,3.1,28,'stone',name='wall'); clip(-51,3.1,-24,-45,14,28,'edge')
    leaks(f,14,.3,2.95,('streak','streak','rust')); [decal(f,r.uniform(-19,27),r.uniform(.8,2.2),1.3,1.3,k) for k in('crack','crack','peel','bullets','stainB','moss','moss')]
    number(f,-9.0,1.8,1.1,pk_(s,'A 5','B 5'),(.9,.9,.86)); 
    # road gate, shut, behind the starting place
    a,b=-3.6,2.2; f.box(a,b,.06,2.7,.04,.12,'sheet',pk_(s,(.40,.50,.46),(.42,.48,.54)),vary=0); [f.box(w,w+.12,.04,2.75,.03,.16,'steel',y) for w in(a,(a+b)/2-.06,b-.12)]; f.box(a,b,2.65,2.78,.03,.16,'steel',y); mark(f,-2.1,1.5,.6,.6,'noentry',d=.13); mark(f,.8,1.5,.6,.6,'warn',d=.13)
    # guard hut
    x0,x1,z0,z1=-44.2,-41.0,6.7,9.7; hc=pk_(s,('hbrick',(1,1,1)),('plaster',(.88,.90,.88))); t=.2; hh=2.7
    wallgeo('x',x0,x1,z0,z0+t,0,hh,[(-43.4,-41.8,1.0,2.3)],front=('plaster',(.9,.92,.88)),back=hc,ends=(False,False),surf='brick',name='hut'); wallgeo('x',x0,x1,z1-t,z1,0,hh,[(-43.4,-41.8,1.0,2.3)],front=hc,back=('plaster',(.9,.92,.88)),ends=(False,False),surf='brick',name='hut')
    wallgeo('z',z0,z1,x1-t,x1,0,hh,[(7.5,8.9,0,2.15)],front=hc,back=('plaster',(.9,.92,.88)),ends=(False,False),surf='brick',name='hut',colr=False); [col(x1-t,p,a,x1,q,b,'brick',name='hut') for a,b,p,q in((z0+t,7.5,0,hh),(8.9,z1-t,0,hh),(7.5,8.9,2.15,hh))]; wallgeo('z',z0,z1,x0,x0+t,0,hh,(),front=('plaster',(.9,.92,.88)),back=hc,ends=(False,False),surf='brick',name='hut')
    for f,w in((Face('z',z0,x0,x1),0),(Face('Z',z1,x0,x1),0)): wframe(f,-43.4,-41.8,1.0,2.3,c=DK,th=t)
    f=Face('X',x1,z0,z1); wframe(f,7.5,8.9,0,2.15,sill=False,th=t,c=DK); abox((x0-.25,hh,z0-.25),(x1+.45,hh+.14,z1+.25),'concrete',(.95,.95,.92),bev=.02,board=0); col(x0-.2,hh,z0-.2,x1+.4,hh+.14,z1+.2,'stone',name='hut'); desk_(-43.4,8.2,0,90)
    # fuel shed: roof on posts, back wall, two tanks behind a low wall
    x0,x1,z0,z1=-44.4,-38.4,15.0,20.6; c=pk_(s,(.66,.30,.24),(.30,.42,.50))
    for x in(x0+.2,x1-.2):
        for z in(z0+.2,z1-.2): abox((x-.09,0,z-.09),(x+.09,3.2,z+.09),'steel',GY,board=0); col(x-.1,0,z-.1,x+.1,3.2,z+.1,'metal',name='post')
    abox((x0-.3,3.2,z0-.3),(x1+.3,3.62,z1+.3),'steel',c,bev=.02,board=0,vary=0); abox((x0-.31,3.32,z0-.31),(x1+.31,3.46,z1+.31),'steel',WT,board=0,vary=0,skip='yY'); flat(x0-.29,z0-.29,x1+.29,z1+.29,3.195,'sheet',(.7,.72,.7),up=False); col(x0-.3,3.2,z0-.3,x1+.3,3.62,z1+.3,'metal',name='shed roof'); clip(x0-.3,3.62,z0-.3,x1+.3,14,z1+.3,'shed')
    for z in(16.4,18.9): R=Rm((0,0,1),-90); lathe((-43.9,1.25,z),[(0,0),(.55,.03),(.80,.12),(.80,3.08),(.55,3.17),(0,3.2)],'steel',WT,n=18,R=R,ang=40); [abox((x-.12,0,z-.62),(x+.12,.62,z+.62),'concrete',(1,1,1),board=0) for x in(-43.2,-41.4)]; col(-43.9,0,z-.75,-40.7,2.05,z+.75,'metal',name='tank'); tube([(-41.0,2.05,z),(-41.0,2.4,z),(-40.3,2.4,z),(-40.3,.3,z)],.045,'steel',RD,n=7)
    f,g=wallgeo('z',15.2,20.4,-39.9,-39.65,0,1.0,(),front=('concrete',(.95,.94,.9)),ends=(True,True),surf='stone',topface=True,name='low wall'); mark(f,17.8,.80,4.6,.26,'hazard'); mark(f,16.6,.42,.45,.45,'warn') 
    for z in(16.6,19.0): abox((-38.98,0,z-.24),(-38.56,1.45,z+.24),'steel',c,bev=.03); abox((-38.57,.95,z-.16),(-38.54,1.3,z+.16),'steel',DK); abox((-38.95,1.45,z-.2),(-38.6,1.62,z+.2),'steel',WT,bev=.02); tube([(-38.77,1.1,z+.24),(-38.77,.35,z+.42),(-38.77,.55,z+.30)],.02,'cloth',(.1,.1,.1),n=5); col(-39.0,0,z-.25,-38.55,1.6,z+.25,'metal',name='pump')
    # trailer with a container: hides the street from the starting place
    c=GY
    prop('crates-tall',-37.0,12.0,90); prop('sandbags',-39.2,-8.4,90); prop('sandbags',-38.8,3.6,90); jersey(-41.0,-12.2,0) ; load(-43.9,-14.6,90,1.05,'tarp'); drums(-44.1,11.6,3,(OR,OR,GY)); pallet(-43.8,-12.9,0,88,n=8); skip_bin(-43.6,23.4,90,pk_(s,GN,BL)); prop('crate',-39.6,26.8,0); load(-37.6,23.2,90,1.05,'boxes'); lamp(-44.5,-16.6,7.5,0); lamp(-36.6,27.4,7.0,90)
    prop('crates-tall',-34.2,4.2,0); prop('crates-tall',-37.6,-18.3,90) # end the longest lines
    # a lorry trailer parked across the yard
    trailer(-38.2,8.0,90,s) 
def trailer(x,z,t,s):
    c=pk_(s,TL,BR)
    with at(x,z,t):
        for b in(-.42,.42): abox((-3.3,.78,b-.07),(3.2,1.02,b+.07),'steel',(.30,.31,.32),board=0)
        for q in(-3.2,-1.2,1.0,3.0): abox((q-.06,.86,-1.18),(q+.06,1.03,1.18),'steel',(.30,.31,.32))
        for q in(-2.5,-1.45):
            for b in(-1.0,1.0): wheel((q,.50,b),.50,.36,n=18,hub=(.62,.60,.55))
            abox((q-.05,.45,-.9),(q+.05,.55,.9),'steel',DK)
        for b in(-.75,.75): abox((2.2,0,b-.07),(2.34,.8,b+.07),'steel',(.35,.36,.37)); abox((2.08,0,b-.15),(2.46,.03,b+.15),'steel',DK)
        abox((-3.15,.62,-1.15),(-3.08,.78,1.15),'steel',RD); f=Face('x',-3.16,-1.15,1.15); mark(f,0,.70,2.2,.14,'hazard',d=.004)
        for b in(-1.12,1.12): abox((-.7,.45,b-.03),(1.9,.92,b+.03),'steel',(.55,.56,.55),board=0)
        col(-3.2,.76,-1.2,3.1,1.05,1.2,'metal',name='trailer'); col(-3.05,0,-1.18,-.92,.80,1.18,'metal',name='trailer'); col(-.7,.45,-1.15,1.9,.80,1.15,'metal',name='trailer')
    cont(x,z,t,6.06,1.04,c=c,under=True)
# ------------------------------------------------------------------ on the axis
def middle():
    G.side=0; r=G.r=np.random.default_rng(901)
    cont(0,-6.8,0,6.06,0,c=(.76,.34,.22),ends=('open','open'),cut=(((-1.0,1.0,1.0,2.35),),((-1.0,1.0,1.0,2.35),)),num='70',stripe=None)
    # tall things on the axis that end the long lines
    prop('crates-tall',0,-16.6,0); prop('crates-tall',0,2.9,90); kiosk(0,7.75)
    # wall across the back alley, passage in the middle
    f,g=wallgeo('z',23,28,-.18,.18,0,3.2,[(25.5,27.6,0,2.6)],front=('hbrick',(1,1,1)),ends=(False,False),surf='brick',topface=True,name='wall'); clip(-.18,3.2,23,.18,14,28,'wall')
    for q in(f,g): q.box(25.5,27.6,2.6,2.82,-.02,.04,'concrete',(1,1,1),bev=.01,board=0); decal(q,24.5,1.4,1.4,1.5,'peel'); decal(q,23.7,1.9,.9,1.3,'crack')
    # hall: stack that cuts the line between the big doors
    prop('crates-tall',0,12.6,90)
    crane()
def kiosk(x,z):
    """switch cabinet of the crane"""
    c=(.56,.60,.55); abox((x-1.2,0,z-.5),(x+1.2,.12,z+.5),'concrete',(.95,.95,.9),board=0,bev=.02); abox((x-1.15,.12,z-.45),(x+1.15,2.15,z+.45),'steel',c,board=0,bev=.02); abox((x-1.25,2.15,z-.55),(x+1.25,2.25,z+.55),'steel',mixc(c,.8),board=0,bev=.02); col(x-1.2,0,z-.5,x+1.2,2.25,z+.5,'metal',name='switch cabinet')
    for n_,q in(('z',z-.45),('Z',z+.45)):
        f=Face(n_,q,x-1.15,x+1.15)
        for i in range(3): a=x-1.1+.74*i; f.box(a,a+.70,.2,2.08,0,.02,'steel',mixc(c,1.05),bev=.006,vary=.03,board=0); f.box(a+.60,a+.64,1.0,1.18,.02,.045,'steel',DK); [f.box(a+.12,a+.5,1.6+.06*k,1.63+.06*k,.02,.03,'steel',mixc(c,.6)) for k in range(5)]; mark(f,a+.32,1.32,.22,.22,'warn',d=.026) if i!=1 else None
        leaks(f,2,.3,2.0)
def crane():
    c=(.80,.60,.24); d=mixc(c,.86); X=6.5; Z=(-17.,1.); H=11.4
    for s in(-1,1):
        for z in Z:
            abox((s*X-1.7,.50,z-.30),(s*X+1.7,1.0,z+.30),'steel',c,bev=.03,board=0); 
            for q in(-1.15,1.15):
                abox((s*X+q-.62,.12,z-.24),(s*X+q+.62,.56,z+.24),'steel',(.36,.36,.36),bev=.04,board=0); [wheel((s*X+q+k,.23,z),.23,.16,c=(.42,.40,.38),hub=(.3,.3,.3),n=14) for k in(-.33,.33)]
            lathe((s*X+s*1.7,.75,z),[(.12,0),(.12,.12),(.15,.14),(.13,.26),(0,.28)],'cloth',(.12,.12,.12),n=10,R=Rm((0,0,1),-90*s)); col(s*X-1.95,0,z-.34,s*X+1.95,1.0,z+.34,'metal',name='crane foot')
            abox((s*X-.42,1.0,z-.30),(s*X+.42,1.35,z+.30),'steel',d,bev=.03,board=0); tilt=lambda y:s*(X-(y-1.3)/(H-1.3)*1.9); P=[(tilt(y),y,z) for y in(1.3,3.6,6.2,8.8,H)]
            for a,b in zip(P,P[1:]): beam(a,b,.60,.56,'steel',c,up=(1,0,0),bev=.02,vary=.03)
            for k,(a,b) in enumerate(((1.0,2.6),(2.6,4.6),(4.6,6.8),(6.8,9.0),(9.0,11.4))): m=tilt((a+b)/2); col(m-.42,a,z-.34,m+.42,b,z+.34,'metal',name='crane leg')
            f=Face('X' if s>0 else 'x',s*(X+.0),z-.3,z+.3)
        # sill beams between the feet high up, along z
        for y in(9.3,): beam((s*4.95,y,Z[0]),(s*4.95,y,Z[1]),.36,.5,'steel',d,bev=.02); 
        for a,b in(((s*5.4,6.8,Z[0]),(s*4.95,9.2,-12.5)),((s*5.4,6.8,Z[1]),(s*4.95,9.2,-3.5))): beam(a,b,.24,.24,'steel',d)
    for z in Z: 
        abox((-5.2,H-.4,z-.40),(5.2,H+.55,z+.40),'steel',c,bev=.03,board=0); 
        f=Face('z' if z<0 else 'Z',z+(-.40 if z<0 else .40),-5,5); number(f,0,H+.05,.62,'0 7',(.18,.18,.2)); mark(f,-3.6,H-.2,2.4,.24,'hazard'); mark(f,3.6,H-.2,2.4,.24,'hazard')
    # girders over the ship, rails and trolley
    for s in(-1,1):
        abox((s*2.2-.30,H+.55,-34),(s*2.2+.30,H+1.85,6.5),'steel',c,bev=.03,board=0,vary=0); 
        f=Face('X' if s>0 else 'x',s*2.5,-34,6.5); leaks(f,9,H+.6,H+1.8); [f.box(q-.03,q+.03,H+.6,H+1.8,0,.05,'steel',d) for q in np.arange(-33,6.4,2.4)]
        abox((s*2.2-.04,H+1.85,-34),(s*2.2+.04,H+1.95,6.5),'steel',(.4,.38,.36),board=0); rail([(s*3.2,-33.8),(s*3.2,6.3)],H+1.0,1.0,YL,posts=3.0,mid=1,box=False,toe=False); abox((s*2.5 if s>0 else -3.25,H+.94,-34),(3.25 if s>0 else -2.5,H+1.0,6.5),'steel',GY,board=0)
    for z in(-33.8,6.2): abox((-2.4,H+.6,z-.25),(2.4,H+1.8,z+.25),'steel',c,bev=.03,board=0)
    for s in(-1,1): beam((s*2.2,H+1.8,-9),(s*.9,H+6.0,-13),.26,.26,'steel',c); beam((s*2.2,H+1.8,-17),(s*.9,H+6.0,-13),.26,.26,'steel',c); tube([(s*.9,H+6.0,-13),(s*2.2,H+1.9,-31)],.05,'steel',GY,n=6); tube([(s*.9,H+6.0,-13),(s*2.2,H+1.9,5)],.05,'steel',GY,n=6)
    abox((-1.2,H+5.8,-13.25),(1.2,H+6.2,-12.75),'steel',c,bev=.03)
    z=-6.8; abox((-2.7,H+2.0,z-1.7),(2.7,H+2.35,z+1.7),'steel',(.48,.48,.46),board=0); abox((-1.5,H+2.35,z-1.2),(1.4,H+3.5,z+1.1),'steel',WT,bev=.05,board=0); lathe((-.9,H+1.75,z),[(.34,0),(.34,1.8)],'steel',DK,n=14,R=Rm((0,0,1),-90))
    # driver's cab
    x0,x1,a,b=2.9,4.7,z-2.9,z-.7; y0,y1=H-1.9,H+.45; abox((x0,y0,a),(x1,y0+.18,b),'steel',DK); abox((x0,y1-.14,a),(x1,y1,b),'steel',WT,bev=.03); 
    for f in(Face('X',x1,a,b),Face('x',x0,a,b),Face('Z',b,x0,x1),Face('z',a,x0,x1)): f.box(f.w0,f.w1,y0+.18,y0+.75,-.05,0,'steel',WT,board=0,vary=0); grille(f,f.w0,f.w1,y0+.75,y1-.14,2,1,d=-.02,back=-.05,c=(.7,.69,.65),t=.04)
    # hanging container, spreader, ropes, drum of the ladder
    y=7.6; cont(0,z,0,6.06,y,c=(.24,.40,.50),num='7 1',under=True,stripe=(1,1,1),coll=False); col(-3.03,y,z-1.22,3.03,y+CH,z+1.22,'metal',name='container'); yy=y+CH
    abox((-3.05,yy+.06,z-.20),(3.05,yy+.30,z+.20),'steel',YL,bev=.03,board=0); [abox((s*3.0-.14,yy+.02,z-1.22),(s*3.0+.14,yy+.26,z+1.22),'steel',YL,bev=.02,board=0) for s in(-1,1)]; abox((-.9,yy+.3,z-.45),(.9,yy+.62,z+.45),'steel',YL,bev=.04,board=0); 
    for s in(-1,1):
        for q in(-1,1): tube([(s*.75,yy+.6,z+q*.35),(s*1.1,H+2.05,z+q*.7)],.022,'steel',DK,n=5,caps=False)
    mark(Face('Z',z+.2,-3,3),0,yy+.18,5.4,.2,'hazard',d=.004); mark(Face('z',z-.2,-3,3),0,yy+.18,5.4,.2,'hazard',d=.004)
    for s in(1,): # ladder with cage on the east leg by the street
        for q in(-.22,.22): None
        L=lambda t,q:A(6.62-(1.9*t),1.3+(H-1.0)*t,1.36+0)+A(0,0,0)+A(0,0,.0)+np.array([0,0,q])*0
        for q in(-.20,.20): beam(A(6.5+q,1.35,1.44),A(4.6+q,H+.5,1.44),.03,.05,'steel',GY)
        for i in range(34): t=(i+.5)/34; tube([(6.5-1.9*t-.20,1.35+(H-.85)*t,1.44),(6.5-1.9*t+.20,1.35+(H-.85)*t,1.44)],.012,'steel',GY,n=4,caps=False)
# ------------------------------------------------------------------ ground
def ground():
    """flat ground in fields; the colour changes softly from place to place"""
    G.side=0; r=G.r=np.random.default_rng(31); 
    def field(x0,z0,x1,z1,mat,c=(1,1,1),y=0.,cell=1.25,sh=0.): 
        X=cuts(x0,x1,[0],cell); Z=cuts(z0,z1,[],cell); T_=TILE[mat]; XX,ZZ=np.meshgrid(X,Z,indexing='ij'); k=.84+.26*nz(XX,ZZ,.16,5)+.14*(nz(XX,ZZ,.7,6)-.5); w=nz(XX,ZZ,.23,8); C=np.stack([k*c[0]*(1.01-.03*w),k*c[1],k*c[2]*(.96+.06*w)],-1); P=[];U=[];K=[]
        for i in range(len(X)-1):
            for j in range(len(Z)-1):
                q=[(i,j+1),(i+1,j+1),(i+1,j),(i,j)]
                for t in((0,1,2),(0,2,3)): P.append([(X[q[a][0]],y,Z[q[a][1]]) for a in t]); U.append([(X[q[a][0]]/T_+sh,Z[q[a][1]]/T_+sh) for a in t]); K.append([C[q[a]] for a in t])
        G.warp=False; emit(mat,P,U,np.array(K),ang=80,dirt=0.); G.warp=True
    field(-45,-20.4,45,-14,'slab',(1.02,1.02,1.0)); field(-45,-14,45,2.0,'slab',(.92,.92,.92),sh=.37); field(-45,2,45,4.0,'asphalt',(1.16,1.15,1.13)); field(-45,4,45,6.4,'gravel',(.86,.84,.80),y=-.012); field(-45,6.4,45,9.,'asphalt',(1.16,1.15,1.13)); 
    for s in(-1,1): 
        a,b=sorted((s*32,s*45)); field(a,9,b,28,'asphalt',(1.12,1.12,1.10)); a,b=sorted((s*20,s*32)); field(a,9,b,21,'slab',(.86,.84,.78),sh=.2); field(a,21,b,28,'asphalt',(1.12,1.12,1.10)); a,b=sorted((s*15,s*20)); field(a,9,b,28,'asphalt',(1.12,1.12,1.10),sh=.3)
    field(-15,9,15,23,'slab',(.90,.89,.86),sh=.11); field(-15,23,15,28,'asphalt',(1.12,1.12,1.10),sh=.6)
    inh=lambda x,z:(20<abs(x)<32 and 9<z<21) or (abs(x)<15 and 9<z<23)
    solid=lambda x,z,m:any(c['min'][0]-m<x<c['max'][0]+m and c['min'][2]-m<z<c['max'][2]+m and c['min'][1]<.4 and c['max'][1]>.2 for c in G.col)
    n=0
    for _ in range(1500): # puddles where rain would stay
        if n>=46: break
        x,z=r.uniform(-44,44),r.uniform(-20,27.4); a=r.uniform(1.4,3.6); b=a*r.uniform(.5,.8)
        if inh(x,z) or 3.4<z<7.0 or solid(x,z,min(a,b)*.42): continue
        if nz(x,z,.13,77)<.46: continue
        t=r.uniform(0,360); floor_mark(x,z,a*1.7,b*1.8,'stainA',t,.0045+.0004*(n%5)); puddle(x,z,a,b,r.choice(list('ABC')),t,y=.009+.0006*(n%9)); n+=1
    for k,m,a0,a1 in(('stainA',46,1.4,3.4),('stainB',34,1.6,3.6),('oil',16,.8,2.0),('crack',30,1.4,2.6),('moss',34,.8,1.8)):
        for _ in range(m):
            for t in range(12):
                x,z=r.uniform(-44,44),r.uniform(-20,27.4)
                if inh(x,z) or 3.6<z<6.8 or solid(x,z,.2): continue
                if k=='moss' and not solid(x,z,.9): continue
                a=r.uniform(a0,a1); gdecal(x,z,a,a*r.uniform(.7,1.),k,y=.004+.0005*(_%9),deg=r.uniform(0,360)); break
    for s in(-1,1): # painted lines, tyre marks, field numbers
        for x in np.arange(-44,0,2.6): floor_mark(s*(x+1.2),-19.9+.0,2.4,.13,'line',0,.0085)
        for x in np.arange(-38,-10,2.6): floor_mark(s*(x+1.2),-14.35,2.4,.12,'line',0,.0085)
        for q in((-29,-18.1,7,1.8,2),(-15.6,-16.2,7,1.8,-3),(-33,3.0,7,1.5,1),(-17.4,11,7,1.8,86),(-37.4,-8,7,1.8,95),(-10,7.6,6,1.6,4),(-28,24.4,7,1.8,-2),(-8,25.4,7,1.8,2),(-9.6,8.2,5,1.7,90)): floor_mark(s*q[0],q[1],q[2],q[3],'tyre',s*q[4],.0095)
        for q in((-37.0,-17.6,'arrow',90),(-23.0,-16.8,'arrow',90),(-39.4,3.0,'arrow',-90)): floor_mark(s*q[0],q[1],1.0,2.0,q[2],s*-q[3],.010)
        with at(s*-23.0,-8.3,0): [floor_mark(-.35+.7*i,0,.62,1.2,'n'+ch,0,.010) for i,ch in enumerate('A2' if s<0 else 'B2')]
    for s in(-1,1): floor_mark(0,-10.6,9,.35,'hazard',0,.0105); floor_mark(0,-2.9,9,.35,'hazard',0,.0105)
    for _ in range(420): # weeds in joints and at walls, small stones
        x,z=r.uniform(-44.8,44.8),r.uniform(-20.2,27.9)
        if inh(x,z) or solid(x,z,.05): continue
        if solid(x,z,.45) and r.uniform()<.55: grass(x,z,r.uniform(.14,.34))
        elif r.uniform()<.5: rock((x,.02,z),r.uniform(.04,.10),'concrete',(.8,.79,.75))
# ------------------------------------------------------------------ surroundings
def south_row(s):
    """backs of the sheds along the back alley"""
    r=G.r=np.random.default_rng(1001+s*31)
    L=[(-45,-34,7.4,'sheet',(.60,.66,.62)),(-34,-20.6,6.2,'hbrick',(1,1,1)),(-20.6,-9,8.6,'sheet',(.72,.60,.50)),(-9,0,6.6,'concrete',(.95,.95,.92))] if s==0 else [(-45,-31,6.4,'hbrick',(1,.98,.95)),(-31,-18,8.2,'sheet',(.54,.62,.68)),(-18,-8,6.0,'concrete',(.96,.95,.9)),(-8,0,7.2,'hbrick',(.95,.95,.95))]
    for i,(a,b,h,m,c) in enumerate(L):
        f=Face('z',28,a,b); W=[]; n=int((b-a)/3.1)
        for k in range(n):
            w=a+(b-a)*(k+.5)/n
            if r.uniform()<.75: W.append((w-.85,w+.85,3.6,4.9))
        d=a+(b-a)*(.3 if i%2 else .68); D=(d-1.3,d+1.3,0,2.7) if i!=1 else (d-.6,d+.6,0,2.2); W=[w for w in W if w[3]<h-.4]; panel(f,0,h,W+[D],m,c,cell=1.6); 
        for w in W: niche(f,*w,.18,mixc(c,.8),mat='concrete' if m!='sheet' else 'steel',back=False); grille(f,*w,4,3,d=-.10,back=-.15); f.box(w[0]-.1,w[1]+.1,w[2]-.1,w[2],-.05,.07,'concrete',(1,1,1),board=0) if m!='sheet' else None; decal(f,(w[0]+w[1])/2,w[2]-.75,1.7,1.3,'streak' if m!='sheet' else 'rust')
        niche(f,*D,.2,(.7,.7,.68),mat='concrete',back=False); q=Face('z',28.2,D[0],D[1])
        if i!=1: [q.box(D[0],D[1],.02+.12*k,.02+.12*(k+1)-.007,-.02,.02,'steel',mixc((.56,.60,.60),1),vary=.03,board=0) for k in range(int(D[3]/.12)+1)]
        else: q.box(D[0],D[1],0,D[3],-.05,.02,'steel',(.36,.42,.40),board=0); mark(q,(D[0]+D[1])/2,1.5,.4,.4,'noentry',d=.025)
        f.box(D[0]-.12,D[1]+.12,D[3],D[3]+.2,-.05,.05,'concrete' if m!='sheet' else 'steel',(.95,.95,.92),board=0); f.box(a,b,h-.02,h+.16,-.5,.12,'steel',mixc((.5,.52,.5),.9),board=0,vary=0); 
        for X in((a,D[0]),(D[1],b)): f.box(*X,-.05,.38,-.02,.05,'concrete',(.80,.79,.75),skip='y',board=0,bev=.012)
        leaks(f,int((b-a)/2),.5,h-.1,('streak','rust') if m=='sheet' else ('streak',)); [decal(f,w,y,1.2,1.2,k) for k,w,y in((r.choice(('peel','crack','bullets','stainB')),r.uniform(a+.8,b-.8),r.uniform(.9,3.0)) for _ in range(4)) if not(D[0]-.7<w<D[1]+.7) and (m!='sheet')]
        tube([f.P(b-.3,0,.1),f.P(b-.3,h,.1)],.055,'steel',GY,n=7,caps=False); 
        for j,w,n_ in((i-1,a,'x'),(i+1,b,'X')):
            lo=0 if not 0<=j<len(L) else L[j][2]
            if lo<h and 0<=j<len(L): panel(Face(n_,w,28,36),lo,h,(),m,c,cell=3)
        flat(a,28.4,b,36,h+.1,'asphalt',(1,1,1),cell=5)
        col(a,0,28,b,h+.1,34,{'sheet':'metal','hbrick':'brick','concrete':'stone'}[m],name='shed')
    clip(-51,3,28,0,14,34,'edge')
    if s==0: number(Face('z',28,-34,-20.6),-31.6,2.2,1.0,'1 4',(.9,.9,.86))
def far():
    G.obj='far'; G.dens=.16; G.side=0; r=G.r=np.random.default_rng(77); G.warp=False
    # water and the other shore
    X=np.linspace(-260,260,27); Z=np.concatenate([[-21.02],-21-np.linspace(0,1,14)[1:]**1.7*250]); P=[];U=[]
    for i in range(26):
        for j in range(len(Z)-1): q=[(X[i],-1.35,Z[j]),(X[i+1],-1.35,Z[j]),(X[i+1],-1.35,Z[j+1]),(X[i],-1.35,Z[j+1])]; u=[(a[0]/8,a[2]/8) for a in q]; P+=[[q[0],q[1],q[2]],[q[0],q[2],q[3]]]; U+=[[u[0],u[1],u[2]],[u[0],u[2],u[3]]]
    emit('water',P,U,(1,1,1),dirt=0.)
    n=40; hh=[2+9*float(nz(i*6.,3,.05,3))+4*float(nz(i*6.,9,.2,4)) for i in range(n+1)]
    for i in range(n): a,b=-260+520*i/n,-260+520*(i+1)/n; q=[(a,-1.5,-215),(b,-1.5,-215),(b,hh[i+1],-240),(a,hh[i],-240)]; quad('gravel',q,[(k[0]/20,-k[1]/20) for k in q],(.42,.46,.42),ang=80,dirt=0.)
    land=(.62,.62,.60)
    for x0,z0,x1,z1 in((-240,-21,-45.4,200),(45.4,-21,240,200),(-45.4,34,45.4,200)): flat(x0,z0,x1,z1,-.06,'asphalt',(1.1,1.1,1.08),cell=40)
    for s in(-1,1): panel(Face('z',-21,*sorted((s*45,s*240))),-2.2,-.05,(),'concrete',(.62,.62,.58),cell=20)
    # sheds and silos round about
    def shed(x,z,w,d,h,m,c):
        for f in(Face('Z',z+d/2,x-w/2,x+w/2),Face('z',z-d/2,x-w/2,x+w/2),Face('X',x+w/2,z-d/2,z+d/2),Face('x',x-w/2,z-d/2,z+d/2)):
            panel(f,-.1,h,(),m,c,cell=6)
            for w_ in np.arange(f.w0+2,f.w1-1.4,3.4): f.box(w_-.8,w_+.8,h*.55,h*.55+1.5,-.05,.03,'glass',(.20,.24,.26),skip='xXyY' if f.ax==2 else 'yYzZ')
        quad(m if m=='sheet' else 'asphalt',[(x-w/2-.4,h,z+d/2+.4),(x+w/2+.4,h,z+d/2+.4),(x+w/2+.4,h+d*.18,z),(x-w/2-.4,h+d*.18,z)],[(0,0),(w/3,0),(w/3,-d/6),(0,-d/6)],mixc(c,.8)); quad(m if m=='sheet' else 'asphalt',[(x-w/2-.4,h,z-d/2-.4),(x+w/2+.4,h,z-d/2-.4),(x+w/2+.4,h+d*.18,z),(x-w/2-.4,h+d*.18,z)][::-1],[(0,0),(w/3,0),(w/3,-d/6),(0,-d/6)][::-1],mixc(c,.8))
        for q in(-1,1): t=[(x+q*w/2,h,z+d/2),(x+q*w/2,h,z-d/2),(x+q*w/2,h+d*.18,z)]; t=t if q>0 else t[::-1]; emit(m,[t],[[(k[2]/3,-k[1]/3) for k in t]],c)
    for q in((-58,-6,14,22,8.5,'sheet',(.58,.64,.66)),(-60,20,16,18,7.0,'hbrick',(1,1,1)),(-80,2,18,30,12,'sheet',(.66,.60,.52)),(59,-2,15,20,7.6,'hbrick',(1,.98,.95)),(60,22,16,20,9.6,'sheet',(.62,.66,.60)),(82,-8,18,26,13,'sheet',(.56,.60,.66)),(-30,50,26,18,11,'sheet',(.60,.60,.58)),(8,52,24,18,13,'hbrick',(1,1,1)),(40,50,22,16,10,'sheet',(.60,.52,.46)),(-70,52,24,18,10,'sheet',(.6,.62,.6)),(74,54,24,18,12,'hbrick',(1,1,1))): shed(*q)
    G.dens=.25
    for i in range(4): lathe((-33+i*7.4,0,66),[(3.6,0),(3.6,21),(3.2,22),(0,23.4)],'concrete',(.98,.97,.93),n=16,ang=40)
    abox((-37,21.6,64.6),(-6,24.4,67.4),'concrete',(.95,.94,.9),board=0)
    lathe((52,0,44),[(1.9,0),(1.5,17),(1.25,34),(1.45,34.2),(1.45,35.2),(1.1,35.2),(1.1,34),(0,34)],'hbrick',(1,1,1),n=14,ang=40); [lathe((52,y,44),[(r_,0),(r_-.02,1.4)],'concrete',(1.1,1.1,1.05),n=14,ang=40) for y,r_ in((28,1.36),(31,1.33))]
    def bigcrane(x,z,c,k=1.,arm=-1):
        L=lambda a,b,w:beam(a,b,w,w,'steel',c)
        for sx in(-7,7):
            for zz in(0,16): L((x+sx,0,z+zz),(x+sx,26*k,z+zz),1.1)
            L((x+sx,9,z),(x+sx,9,z+16),.9); L((x+sx,26*k,z),(x+sx,26*k,z+16),.9); L((x+sx,9,z),(x+sx,26*k,z+16),.6)
        for zz in(0,16): L((x-7,26*k,z+zz),(x+7,26*k,z+zz),.9); L((x-7,14,z+zz),(x+7,14,z+zz),.7)
        for sx in(-2.6,2.6): L((x+sx,27*k,z+22),(x+sx,27*k,z-1),1.1); L((x+sx,27*k,z-1),(x+sx,27*k+(30 if arm>0 else 3),z-38+(16 if arm>0 else 0)),1.0); L((x+sx*.7,27*k,z+2),(x,45*k,z+4),.7); L((x,45*k,z+4),(x+sx,27*k+(15 if arm>0 else 2),z-20+(6 if arm>0 else 0)),.25); L((x,45*k,z+4),(x+sx,27*k,z+21),.25)
        abox((x-4,27.5*k,z+12),(x+4,31.5*k,z+20),'steel',c,board=0)
    bigcrane(-88,-20,(.52,.30,.26),1.,1); bigcrane(-116,-20,(.52,.30,.26),1.,1); bigcrane(96,-20,(.34,.44,.52),1.,-1); bigcrane(-60,-232,(.45,.48,.50),1.1,1); bigcrane(-20,-234,(.45,.48,.50),1.1,-1); bigcrane(70,-232,(.50,.46,.44),1.1,1)
    P=[RD,BL,GN,OR,GY,WT,BR,TL]
    for a,b,n1,h in((58,-21.,3,4),(70,-18.,4,5),(-104,-18.,3,4),(-120,-222,5,4),(20,-226,6,4),(110,-225,4,3)):
        for i in range(n1):
            for k in range(h):
                if r.uniform()<.85: q=(a+12.4*i,b); abox((q[0],k*2.6,q[1]-6 if b<-100 else q[1]+2),(q[0]+12.2,k*2.6+2.58,q[1]-3.5 if b<-100 else q[1]+4.45),'corr',P[r.integers(8)],board=0,skip='y')
    # mole with a light at its end
    abox((-150,-1.6,-122),(-40,1.0,-116),'concrete',(.72,.72,.68),board=0); lathe((-43,1.,-119),[(1.6,0),(1.2,8),(1.7,8.1),(1.7,8.5),(1.0,8.5),(1.0,10.4),(1.3,10.5),(0,11.9)],'steel',(.80,.78,.72),n=14,ang=40); lathe((-43,3.4,-119),[(1.52,0),(1.38,2.4)],'steel',(.66,.24,.2),n=14)
    G.obj='town'; G.dens=1.; G.warp=True
# ------------------------------------------------------------------ gates for the small games
GATES=[('deck',-21.54,-23.9,-22.6,DY,DY+2.05),('quay',-20.,-18.4,-14.55,0,2.6),('box',-17.05,-7.77,-5.61,.12,2.42),('street',-20.,2.92,7.08,0,2.6),('office',-20.18,11.0,12.4,0,2.3),('bridge',-20.18,19.05,20.45,F2,F2+2.25),('alley',-20.15,23.3,26.3,0,2.88)]
def gates():
    G.gates=[]; 
    for s in(0,1):
        G.side=s
        for nm,X,a,b,y0,y1 in GATES:
            G.r=np.random.default_rng(77); G.obj=f'gate-{"AB"[s]}-{nm}'; c=pk_(s,(.44,.50,.48),(.46,.48,.52)); f=Face('X',X,a,b); m=(a+b)/2; big=b-a>1.8
            if nm=='box': 
                for q in(-1,1): leaf(f,m+q*(b-a)/2,m+q*.006,(.30,.42,.36) if s==0 else (.58,.27,.22),both=True); f.box(m-.0+q*.55-.55,m+q*.55+.55,.14,2.4,-.032,-.03,'steel',DK,R=I1)
            else:
                for w0,w1 in(((a+.01,m-.01),(m+.01,b-.01)) if big else ((a+.01,b-.01),)):
                    f.box(w0,w1,y0+.03,y1-.02,-.025,.025,'sheet' if big else 'steel',c,vary=0,off=A(.1,.2),board=0,R=I1); 
                    for q in((w0,w0+.09),(w1-.09,w1)): f.box(*q,y0+.02,y1-.01,-.05,.05,'steel',mixc(c,.75),R=I1)
                    for y in(y0+.02,(y0+y1)/2-.05,y1-.11): f.box(w0+.09,w1-.09,y,y+.10,-.05,.05,'steel',mixc(c,.75),R=I1)
                f.box(m-.10 if big else b-.30,m+.10 if big else b-.12,y0+1.0,y0+1.12,-.07,.07,'steel',DK,R=I1)
            p,q=rot((X-.12,y0,a)),rot((X+.12,y1,b)); G.gates.append(dict(name=G.obj,min=[float(v) for v in np.minimum(p,q)],max=[float(v) for v in np.maximum(p,q)]))
    G.side=0; G.obj='town'
def main():
    for s in(0,1): 
        G.side=s; ship(s); quay(s); yard(s); customs(s); warehouse(s); street(s); westyard(s); south_row(s)
    G.side=0; middle(); ground(); far(); gates(); out={}; G.col+=[dict(min=[round(v,3) for v in a],max=[round(v,3) for v in b],surface='none',kind='clip',name='stack') for _,a,b in G.top.values() if a[1]>3]  # people may stand on single containers, not on stacked ones
    # everything that stands is split in three parts along x, so that the parts behind the player are not drawn
    for (o,m),L in G.m.items():
        a=[np.concatenate([l[i] for l in L]) for i in range(7)]
        if o!='town': out[o,m]=a; continue
        x=a[0][...,0].mean(1); 
        for n,k in(('west',x<-15),('mid',(x>=-15)&(x<=15)),('east',x>15)):
            if k.any(): out[n,m]=[v[k] for v in a]
    pickle.dump(dict(m=out,col=G.col,props=G.props,gates=G.gates),open('town.pkl','wb')); t={}
    for (o,m),v in out.items(): k=o.split('-')[0]; t.setdefault(k,{}); t[k][m]=t[k].get(m,0)+len(v[0])
    print({k:(sum(v.values()),v) for k,v in t.items()}); print('all',sum(len(v[0]) for v in out.values()),'colliders',len(G.col),'props',len(G.props))
if __name__=='__main__': main()
