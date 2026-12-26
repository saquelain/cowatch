"""town.py: DEAD CITY layout. The west half is built once and once more turned by 180 degrees with other colours and details, so both teams get the same ground"""
import numpy as np,math,pickle,json,sys
from kit import *
import kit
from tex import vn
CR=dict(cream=(1,.955,.87),sand=(.97,.87,.72),white=(1,.99,.96),rose=(.93,.74,.62),ochre=(.95,.79,.55),clay=(.88,.68,.53),teal=(.76,.85,.80),grey=(.90,.87,.82)); TEAL=(.50,.68,.66); RED=(.72,.42,.32); OCH=(.82,.62,.36); BLUE=(.48,.60,.68); BARE=(.72,.62,.50); SH=(TEAL,RED,OCH,BLUE,BARE)
hit=lambda h,q,m=.1:any(h[0]-m<a[1] and h[1]+m>a[0] and h[2]-m<a[3] and h[3]+m>a[2] for a in q)
def plan(f,H,busy=(),door=.55,sh=3.25,first=0,bay=2.7,fill=.85,w0=None,w1=None):
    """places fake windows and doors: list of (w0,w1,y0,y1,kind)"""
    r=G.r; w0=f.w0 if w0 is None else w0; w1=f.w1 if w1 is None else w1; n=max(1,int((w1-w0-.8)/bay)); o=[]; ns=max(1,int((H+.3)/sh)); ww=r.uniform(.85,1.1); wh=r.uniform(1.25,1.5)
    for k in range(first,ns):
        for i in range(n):
            if r.uniform()>fill: continue
            w=w0+(w1-w0)*(i+.5)/n+r.uniform(-.12,.12)
            if k==0 and r.uniform()<door: W,HH=r.choice((1.05,1.25,1.5)),r.uniform(2.15,2.4); q=(w-W/2,w+W/2,0,HH,'door')
            else: y=k*sh+(1.15 if k==0 else 1.0); a=ww*(1 if r.uniform()<.8 else .7); q=(w-a/2,w+a/2,y,y+wh*(1 if k else .85),'win')
            if q[3]<H-.35 and q[0]>w0+.45 and q[1]<w1-.45 and not hit(q,busy,.35) and not hit(q,o,.3): o.append(q)
    return o
def dress(f,H,c,items,busy=(),lvl=2,sc=None,basec=(1,1,1),bh=.62,marks=1.):
    """pieces for the fake openings, stone foot, marks on the wall"""
    r=G.r; sc=sc or SH[r.integers(len(SH))]; al=list(items)+[tuple(b[:4])+('x',) for b in busy]
    for a,b,e,g,k in items:
        if k=='door': door(f,(a+b)/2,b-a,g,c,dc=sc,style=r.choice(('closed','board','closed','half')))
        else: window(f,(a+b)/2,e,b-a,g-e,c,r.choice(('closed','ajar','board','bars','half','lattice') if e>3 else ('closed','board','bars','closed'),p=((.22,.24,.14,.14,.12,.14) if e>3 else (.4,.25,.2,.15))),sc)
        if k!='door' and r.uniform()<.55*marks: decal(f,(a+b)/2+r.uniform(-.1,.1),e-.75,(b-a)*1.5,1.4,'streak',flip=r.uniform()<.5)
    if bh: base(f,bh,[x for x in al if x[2]<bh],basec)
    W=f.w1-f.w0
    for _ in range(int(W*H/22*marks)+1):
        for t in range(12):
            s=r.uniform(1.1,2.6); w=r.uniform(f.w0+.2,f.w1-.2); y=r.uniform(.5,H-.6); q=(w-s*.38,w+s*.38,y-s*.32,y+s*.32)
            if q[0]<f.w0 or q[1]>f.w1 or q[3]>H-.1 or hit(q,al,.12): continue
            al.append(q+('m',)); decal(f,w,y,s,s,r.choice(('brickA','brickB')),flip=r.uniform()<.5,d=.013,clip=(f.w0+.02,f.w1-.02,bh+.02,H-.02)); break
    for _ in range(int(W*H/30*marks)+1):
        w=r.uniform(f.w0+.5,f.w1-.5); y=r.uniform(1.2,H-1); k=r.choice(('crack','bullets','bullets','streak')); s=r.uniform(.8,1.5); q=(w-s*.4,w+s*.4,y-s*.5,y+s*.5)
        if not hit(q,al,.05): al.append(q+('m',)); decal(f,w,y if k!='streak' else H-.75,s*(1 if k!='crack' else .8),s*(1 if k=='bullets' else 1.5),k,flip=r.uniform()<.5,clip=(f.w0+.02,f.w1-.02,bh+.02,H-.02))
def block(x0,z0,x1,z1,H,c,faces,seed=None,sh=3.25,lvl=2,q=True,par=.75,sc=None,busy={},first=0,y0=0.):
    """closed house. faces: letters that are seen; each gets windows, foot, parapet"""
    r=G.r; F={'Z':Face('Z',z1,x0,x1),'z':Face('z',z0,x0,x1),'X':Face('X',x1,z0,z1),'x':Face('x',x0,z0,z1)}; sc=sc or SH[r.integers(len(SH))]; vg=r.uniform()<.6; cor=r.uniform()<.5
    for n in 'ZzXx':
        f=F[n]
        if n not in faces: 
            if lvl: panel(f,max(y0,H-1.2),H+par*.6,(),'plaster',c,cell=3)
            continue
        if y0>0: f.off=r.uniform(0,5,2)
        it=[] if lvl==0 else [(a,b,e+y0,g+y0,k) for a,b,e,g,k in plan(f,H-y0,busy=busy.get(n,()),first=first,sh=sh,door=.55 if y0==0 else 0)]; bz=list(busy.get(n,())); panel(f,y0,H,[h[:4] for h in it]+[h[:4] for h in bz if len(h)<5],'plaster',c,cell=1.25 if lvl>1 else 2.5)
        if lvl==0:
            for a,b,e,g,k in plan(f,H-y0,door=0,sh=sh): f.box(a,b,e+y0,g+y0,-.05,.02,'plaster',(.20,.16,.13),skip='xXyY' if f.ax==2 else 'yYzZ'); 
        else:
            dress(f,H,c,it,busy=bz,lvl=lvl,sc=sc,bh=.62 if y0==0 else 0); parapet(f,H,H+par,.28,c,amt=r.uniform(.2,.6)); 
            if cor:
                for k in range(1,int(H/sh)+1):
                    y=k*sh-.12
                    if y<H-.3 and not any(h[2]<y+.14 and h[3]>y-.02 and h[4]!='m' for h in it): f.box(f.w0,f.w1,y,y+.12,-.02,.06,'stone',(.97,.93,.86),bev=.02,vary=.02,board=0)
            if vg: vigas(f,H-.32)
            if q:
                quoins(f,f.w0,.62,H,1); quoins(f,f.w1,.62,H,-1)
    flat(x0,z0,x1,z1,H,'sand',(.93,.88,.80),cell=3.)
# ------------------------------------------------------------------ one half
def steps(x0,dx,n,z0,z1,h=.2,c=(1,1,1)):
    for i in range(n):
        a,b=x0+dx*i,x0+dx*(i+1); lo,hi=min(a,b),max(a,b); y=h*(i+1); e=.02; abox((lo-(e if dx>0 else 0),y-h+.0,z0),(hi+(e if dx<0 else 0),y,z1),'stone',c,bev=.018,skip='y'+('X' if dx>0 else 'x'),vary=.06); col(lo,0,z0,hi,y,z1,'stone',kind='step')
    X0,X1=x0,x0+dx*n
    for n_,z in(('z',z0),('Z',z1)): # side walls under the steps
        f=Face(n_,z-(.004 if n_=='Z' else -.004),min(X0,X1),max(X0,X1)); 
        for i in range(n): a,b=sorted((x0+dx*i,x0+dx*(i+1))); panel(f,0,h*(i+1)-.001,(),'brick',(1,1,1),w0=a,w1=b,cell=1.4)
def half(s):
    G.side=s; G.r=r=np.random.default_rng(101+s*57); hc=CR['cream'] if s==0 else CR['rose']; kc=CR['ochre'] if s==0 else CR['white']; ic=(1,.96,.90); hs_=TEAL if s==0 else BARE; W=('plaster',hc); I=('plaster',ic); T=.35
    # ---- house, two floors
    hN=[(-20,-18.7,0,2.3),(-16.5,-15.2,3.4,5.6),(-12,-10.6,4.4,5.9)]; hS=[(-20.3,-19.0,0,2.3),(-12,-10.6,4.4,5.9),(-19.6,-18.2,4.4,5.9)]; hE=[(-8.2,-6.8,0,2.4),(-11.2,-9.8,1.0,2.3),(-9.2,-7.9,3.4,5.6),(-6.9,-5.8,4.4,5.9)]; hW=[(-8,-6.7,4.4,5.9)]; top=6.9
    fkS=[(-17.2,-16.2,4.4,5.8,'win'),(-15,-14,4.4,5.8,'win'),(-17.6,-16.6,1.15,2.3,'win'),(-14.1,-13.0,1.15,2.3,'win')]; fkN=[(-18.6,-17.6,4.4,5.8,'win')]; fkW=[(-6.2,-5.2,1.15,2.3,'win'),(-9.2,-8.2,1.15,2.3,'win'),(-11,-10,4.4,5.8,'win')]
    _,gN=wallgeo('x',-21,-9,-12,-12+T,0,top,hN,front=I,back=W,ends=(False,False),name='house',fakeb=[h[:4] for h in fkN]); fS,_=wallgeo('x',-21,-9,-4-T,-4,0,top,hS,front=W,back=I,ends=(False,False),name='house',fakef=[h[:4] for h in fkS])
    fE,_=wallgeo('z',-12,-4,-9-T,-9,0,top,hE,front=W,back=I,ends=(False,False),name='house',colr=False); _,gW=wallgeo('z',-12,-4,-21,-21+T,0,top,hW,front=I,back=W,ends=(False,False),name='house',colr=False,fakeb=[h[:4] for h in fkW])
    for x,H_ in((-9-T,hE),(-21,hW)): # colliders between the long walls
        X=sorted({-12+T,-4-T}|{v for h in H_ for v in h[:2]})
        for p,q in zip(X,X[1:]):
            y=0
            for h in sorted([h for h in H_ if h[0]<(p+q)/2<h[1]],key=lambda h:h[2]):
                if h[2]-y>.01: col(x,y,p,x+T,h[2],q,'plaster',name='house')
                y=h[3]
            col(x,y,p,x+T,top,q,'plaster',name='house')
    for f,rl,fk in((gN,hN,fkN),(fS,hS,fkS),(fE,hE,[]),(gW,hW,fkW)):
        for h in rl:
            dr=h[2] in(0,3.4); frame(f,*h[:4],sill=not dr,b=.075,d0=-.22 if dr else -.12); 
            if dr and h[2]==0: f.box(h[0]-.05,h[1]+.05,-.02,.045,-.33,.16,'stone',(1,1,1),bev=.02)
            if not dr and r.uniform()<.8: # shutters folded back
                m=(h[1]-h[0])/2; shutter(f,h[0]-m-.05,h[0]-.06,h[2],h[3]-.06,.045,hs_); 
                if r.uniform()<.7: shutter(f,h[1]+.06,h[1]+m+.05,h[2],h[3]-.06,.045,hs_)
        bz=[h[:4] for h in rl]+[(h[0]-.8,h[1]+.8,h[2],h[3]) for h in rl if h[2] in(1.0,4.4)]
        if f is fE: bz+=[(-11.6,-5.4,3.0,4.5)]
        if f is gN: bz+=[(-16.7,-9.9,0,3.6)]
        dress(f,top,hc,fk,busy=bz,sc=hs_); quoins(f,f.w0,.62,top,1); quoins(f,f.w1,.62,top,-1); parapet(f,top,top+.75,.28,hc,amt=.45)
        if f is not fE: vigas(f,top-.35)
    # doors that stand open
    shutter(fS,-20.95,-20.35,.03,2.2,.05,hs_,th=.05); shutter(gN,-18.62,-18.02,.03,2.2,.05,hs_,th=.05); shutter(fE,-6.72,-6.1,.03,2.3,.05,hs_,th=.05); shutter(fE,-8.9,-8.28,.03,2.3,.05,hs_,th=.05)
    # floors
    flat(-21,-12,-9,-4,.012,'tiles',(1,1,1),cell=1.6); hl=[(-17.3,-5.55,-12.2,-4.35)]; X0,Z0,X1,Z1=-21+T,-12+T,-9-T,-4-T
    flat(X0,Z0,X1,Z1,3.4,'wood',(.95,.90,.84),holes=hl,cell=1.6); flat(X0,Z0,X1,Z1,3.12,'wood',(.62,.57,.51),holes=hl,up=False,cell=1.6,turn=True)
    f=Face('z',-5.55,-17.3,-12.2); g=Face('X',-12.2-5.1,-5.55,-4.35); h_=Face('x',-12.2,-5.55,-4.35)
    f2=Face('Z',-5.55,-17.3,-12.2); f2.box(-17.3,-12.2,3.10,3.41,-.03,.02,'wood',(.8,.72,.62)); h_.box(-5.55,-4.35,3.10,3.41,-.03,.02,'wood',(.8,.72,.62))
    for a,b,c_,d in((X0,Z0,X1,-5.55),(X0,-5.55,-17.3,Z1),(-12.2,-5.55,X1,Z1)): col(a,3.1,b,c_,3.4,d,'wood',name='floor')
    for i in range(12): x=-20.3+i*.95; abox((x-.07,2.92,Z0),(x+.07,3.115,-5.55 if -17.4<x<-12.1 else Z1),'wood',(.66,.60,.53),bev=.012)
    rh=[(-12.8,-9.6,-10.6,-7.6)]; flat(-21,-12,-9,-4,6.89,'sand',(.93,.88,.80),holes=rh,cell=1.6); flat(X0,Z0,X1,Z1,6.62,'plaster',(.86,.80,.72),holes=rh,up=False,cell=1.6); a,b,c_,d=rh[0]
    for n_,c0,w0,w1 in(('X',a,b,d),('x',c_,b,d),('Z',b,a,c_),('z',d,a,c_)): panel(Face(n_,c0,w0,w1),6.62,6.89,(),'brick')
    for p in((X0,Z0,a,Z1),(c_,Z0,X1,Z1),(a,Z0,c_,b),(a,d,c_,Z1)): col(p[0],6.6,p[1],p[2],6.9,p[3],'plaster',name='roof')
    for i in range(12):
        x=-20.3+i*.95
        if a<x<c_: abox((x-.07,6.44,Z0),(x+.07,6.63,b+r.uniform(.1,.5)),'wood',(.66,.60,.53),bev=.012); beam((x,6.53,d-r.uniform(.05,.4)),(x,6.53,Z1),.14,.19,'wood',(.66,.60,.53)); 
        else: abox((x-.07,6.44,Z0),(x+.07,6.63,Z1),'wood',(.66,.60,.53),bev=.012)
    beam((-12.0,3.43,-7.4),(-11.6,6.5,-8.9),.14,.18,'wood',(.66,.60,.53)); rubble(-11.7,-8.7,1.0,.9,.30,22,y=3.4,s=(.08,.26))
    wallgeo('z',-11.65,-8.4,-15.2,-15.0,0,3.1,front=I,ends=(False,True),name='house'); wallgeo('z',-11.65,-5.62,-13.6,-13.4,3.4,6.6,[(-9.6,-8.3,3.4,5.6)],front=I,ends=(False,True),name='house')
    f=Face('X',-13.4,-11.65,-5.62); frame(f,-9.6,-8.3,3.4,5.6,sill=False,b=.07,d0=-.2,d1=.02)
    steps(-12.2,-.3,17,-5.55,-4.35); f=Face('z',-5.56,-17.3,-12.2) # rail at the stair hole
    for w in np.linspace(-17.25,-12.25,6): f.box(w-.045,w+.045,3.4,4.35,0,.09,'wood',WD,bev=.01)
    for y in(4.30,3.88): f.box(-17.3,-12.2,y,y+.08,.01,.08,'wood',WD)
    col(-17.3,3.4,-5.66,-12.2,4.38,-5.55,'wood',kind='rail',name='rail'); 
    for x,z in((-18.2,-8.2),(-11.9,-8.6)): abox((x-.11,0,z-.11),(x+.11,3.0,z+.11),'wood',(.72,.66,.59),bev=.02); abox((x-.45,2.78,z-.09),(x+.45,2.94,z+.09),'wood',(.70,.6,.5),bev=.02); col(x-.12,0,z-.12,x+.12,3.1,z+.12,'wood',name='post')
    # balcony over the square
    balcony(fE,-11.4,-5.6,3.4,1.6); col(-9,3.19,-11.4,-7.4,3.4,-5.6,'wood',name='balcony'); col(-7.51,3.4,-11.4,-7.4,4.4,-5.6,'wood',kind='rail',name='balcony'); col(-9,3.4,-11.4,-7.5,4.4,-11.31,'wood',kind='rail',name='balcony'); col(-9,3.4,-5.69,-7.5,4.4,-5.6,'wood',kind='rail',name='balcony')
    cs=((.52,.66,.64),(.93,.88,.76)) if s else ((.84,.48,.35),(.95,.88,.74)); awning(fE,-11.2,-5.8,6.15,1.75,drop=.5,cols=cs,poles=True,yg=3.4)
    # outer stairs in the lane
    steps(-10,-.3,17,-13.3,-12.0); abox((-16.65,0,-13.3),(-15.1,3.4,-12.0),'stone',(1,1,1),bev=.02,skip='yZ',board=0,off=A(.3,.2)); col(-16.65,0,-13.3,-15.1,3.4,-12.0,'stone',name='landing')
    # inside
    prop('counter-long',-12.6,-10.9,0); prop('barrels',-19.9,-10.3 if False else -9.9,90); prop('crate',-14.2,-10.9 if False else -7.6,90); shelf((-20.45,0,-6.9),1.5,90); rug(-18.0,-6.4,2.4,1.5,8); rug(-11.4,-6.2,1.9,1.2,-6,y=3.4); 
    for q in((-16.0,-11.2,.62),(-15.6,-10.7,.45),(-10.0,-4.9 if False else -8.9,.5)): pot(*q)
    prop('crate',-19.2,-10.6,0,3.4); prop('barrels',-10.3,-5.3,0,3.4); shelf((-16.9,3.4,-11.45),1.8,0); table(-18.4,-7.2,3.4)
    # ---- workshop
    K=('plaster',kc); T2=.35; kt=3.9; hN=[(-16.5,-13.5,1.1,2.3)]; hS=[(-12.5,-11.2,0,2.3)]; hW=[(8,10.6,0,3.0,'arch')]; hE=[(5,7.6,0,3.0,'arch')]; fkN=[(-11.9,-10.9,1.15,2.3,'win'),(-19.4,-18.4,1.15,2.3,'win')]; fkS=[(-19.2,-18.1,1.15,2.4,'win'),(-16.1,-15.0,1.15,2.4,'win')]
    _,gN=wallgeo('x',-21,-9,4,4+T,0,kt,hN,front=I,back=K,ends=(False,False),name='workshop',fakeb=[h[:4] for h in fkN]); fS,_=wallgeo('x',-21,-9,12-T,12,0,kt,hS,front=K,back=I,ends=(False,False),name='workshop',fakef=[h[:4] for h in fkS])
    fE,_=wallgeo('z',4,12,-9-T,-9,0,kt,hE,front=K,back=I,ends=(False,False),name='workshop'); _,gW=wallgeo('z',4,12,-21,-21+T,0,kt,hW,front=I,back=K,ends=(False,False),name='workshop'); ks=RED if s==0 else TEAL
    for f,rl,fk in((gN,hN,fkN),(fS,hS,fkS),(fE,hE,[]),(gW,hW,[])):
        for h in rl:
            if len(h)==4: frame(f,*h,sill=h[2]>0,b=.08,d0=-.2)
        up=(f in(fS,gW)); bz=[h[:4] for h in rl]; dress(f,kt,kc,fk,busy=[(h[0]-.35,h[1]+.35,h[2],h[3]+.4) for h in bz],sc=ks); quoins(f,f.w0,.62,kt,1); quoins(f,f.w1,.62,kt,-1)
        if not up: parapet(f,kt,kt+.75,.28,kc,amt=.5)
        elif f is fS: f.w0,f.w1=-15,-9; parapet(f,kt,kt+.75,.28,kc,amt=.5)
        else: f.w0,f.w1=4,6.5; parapet(f,kt,kt+.75,.28,kc,amt=.5)
    shutter(gN,-17.3,-16.6,1.1,2.25,.05,ks); shutter(gN,-13.4,-12.7,1.1,2.25,.05,ks); shutter(fS,-11.1,-10.5,.03,2.2,.05,ks,th=.05)
    flat(-21,4,-9,12,.012,'paving',(.96,.90,.82),cell=1.6,off=(.03,.06)); flat(X0,4+T,X1,12-T,3.62,'wood',(.60,.55,.49),up=False,cell=1.6,turn=True); flat(-21,4,-9,12,3.88,'sand',(.93,.88,.80),cell=1.6); col(-21,3.6,4,-9,3.9,12,'plaster',name='roof')
    for i in range(12): x=-20.3+i*.95; abox((x-.075,3.40,4.3),(x+.075,3.63,11.7),'wood',(.66,.60,.53),bev=.012)
    for x,z in((-17.0,7.6),(-13.0,8.6)): abox((x-.26,0,z-.26),(x+.26,3.28,z+.26),'stone',(1,1,1),bev=.03,board=0); abox((x-.36,0,z-.36),(x+.36,.28,z+.36),'stone',(.95,.9,.84),bev=.03); abox((x-.5,3.1,z-.16),(x+.5,3.42,z+.16),'wood',(.7,.6,.5),bev=.02); col(x-.26,0,z-.26,x+.26,3.6,z+.26,'stone',name='pillar')
    block(-21,6.5,-15,12,7.4,kc,'zXxZ' if False else 'zXxZ',y0=3.9,sc=ks,par=.7); 
    prop('crates-plaza',-10.6,10.5,0); prop('counter-long',-17.2,5.0 if False else 11.0,180); prop('barrels',-20.0,5.1,0); prop('crate',-12.2,5.1,0); shelf((-9.55,0,9.0) if False else (-19.0,0,4.55),1.8,0); table(-14.9,10.6,0)
    for q in((-20.1,6.6,.7),(-20.3,7.3,.5),(-10.0,8.6,.55)): pot(*q)
    # ---- arches between yard and streets
    st=('stone',(1,.97,.92)); 
    f,g=wallgeo('z',-4,4,-21,-20.5,0,4.6,[(.4,3.6,0,3.2,'arch')],front=st,ends=(False,False),surf='stone',top=lambda w:4.6-(.0 if w<2.4 else .35*(w-2.4)/1.6),name='arch'); f.w0,f.w1=-4,1.9; parapet(f,4.6,5.1,.5,(1,1,1),amt=.35,mat='stone')
    for a0,a1,h0,h1,ht in((-18,-12,-17.4,-14.2,4.3),(12,18,12.6,15.8,4.2)):
        f,g=wallgeo('z',a0,a1,-21,-20.5,0,ht,[(h0,h1,0,3.2,'arch')],front=('plaster',CR['sand']),ends=(False,False),surf='plaster',name='arch'); parapet(f,ht,ht+.5,.5,CR['sand'],amt=.5)
        for q in(f,g): base(q,.7,[(h0,h1,0,3)]); decal(q,(h1+a1)/2-.2 if a0<0 else (h1+a1)/2,2.2,1.5,1.7,'brickA',clip=(h1+.45,a1-.03,.72,4)); decal(q,(h0+h1)/2-1.5,3.75,1.3,.9,'crack')
    # wall across the lane at the middle
    f,g=wallgeo('z',-18,-12,-.25,.25,0,3.5,[(-15.5,-12.7,0,2.95,'arch')],front=('brick',(1,.98,.94)),ends=(False,True),surf='brick',top=lambda w:3.5,name='lane-wall'); f.w0,f.w1=-18,-12; parapet(f,3.5,4.2,.5,(1,1,1),amt=.75,lo=.2,hi=.65,mat='brick',cap=False)
    # ruined wall by the square
    hh=lambda w:2.25-.18*math.sin(w*7)-.1*math.sin(w*17) if w<-4.62 else 1.15+.05*math.sin(w*9); f=Face('Z',-9.35,-6.4,-2.4); g=Face('z',-9.7,-6.4,-2.4); X=[-6.4,-6.0,-5.6,-5.2,-4.9,-4.6,-4.2,-3.7,-3.2,-2.8,-2.4]; H=[hh((a+b)/2) for a,b in zip(X,X[1:])]
    for (a,b),h in zip(zip(X,X[1:]),H): panel(f,0,h,(),'plaster' if a>-4.7 or 1 else 'brick',hc,w0=a,w1=b); panel(g,0,h,(),'brick',(1,1,1),w0=a,w1=b); f.box(a,b,h-.15,h+.0,-.35+.004,-.006,'brick',(1,1,1),skip='yxX',off=f.off,board=0)
    for a,p,q in zip(X[1:-1],H,H[1:]): l,h=min(p,q),max(p,q); f.box(a-.01,a+.01,l-.02,h-.005,-.34,-.01,'brick',(1,1,1),off=f.off,skip='yYzZ',board=0)
    for w,n_ in((-6.4,'x'),(-2.4,'X')): panel(Face(n_,w,-9.7,-9.35),0,hh(w+.1 if n_=='x' else w-.1),(),'brick')
    base(f,.5); decal(f,-5.4,1.2,1.7,1.7,'brickB',clip=(-6.38,-4.62,.52,1.9)); col(-6.4,0,-9.7,-4.6,2.2,-9.35,'brick',name='ruin'); col(-4.6,0,-9.7,-2.4,1.15,-9.35,'brick',name='ruin'); rubble(-3.2,-8.75,1.1,.6,.26,30); rubble(-5.6,-10.3,1.0,.6,.24,18)
    # ---- props outside
    prop('stall',-12.9,-16.85,180); prop('stall',-6.9,-16.95,180); prop('crates-tall',-3.2,-16.9 if False else -17.1,90); prop('barrels',-17.6,-17.2 if False else -12.75,0) if False else None; prop('barrels',-9.1,-16.9,0); prop('sandbags',-6.4,-13.4,90) if False else prop('crate',-7.9,-12.9 if False else -13.0,0)
    prop('wagon',-14.3,16.7,180); prop('barrels',-18.6,17.2,90); prop('sandbags',-5.0,14.6,90); prop('crates-tall',-8.6,17.1,90); prop('crate',-9.6,12.8,0); prop('crate',-9.7,14.0 if False else 12.8,90,1.2) if False else None
    prop('handcart',-15.6,-2.9,0); prop('crate',-11.7,3.25,0); prop('crate',-12.95,3.3,90); prop('barrels',-18.0,-.2 if False else 3.2,0)
    prop('kiosk',-3.4,9.2,180 if s else 90); prop('sandbags',-5.6,-.9,90); prop('barrels',-8.2,2.2,0); prop('palm',-7.4,11.0,30 if False else 0); prop('crates-plaza',-1.6,-6.2 if False else -5.6,90)
    prop('well',-25.6,9.6,0); prop('palm',-27.6,5.2,90); prop('crates-tall',-28.1,-10.6,0); prop('handcart',-24.2,-6.6 if False else -8.6,90); prop('stall',-27.7,14.6,90); prop('barrels',-22.0,-11.2,0); prop('crate',-22.0,5.2,90); prop('sandbags',-23.6,2.0 if False else -1.4,90); prop('palm',-22.3,16.9 if False else 11.0,180)
    prop('watertank',-18.6,-9.6,0,6.9); prop('watertank',-11.2,9.6,90,3.9)
    # cloth and rope over the streets
    c1=((.84,.48,.35),(.95,.88,.74)); c2=((.50,.66,.64),(.94,.89,.78)); c3=((.88,.70,.42),)
    cloth4((-19.4,3.9,-12.02),(-17.2,4.1,-12.02),(-17.0,4.5,-17.9),(-19.6,4.2,-17.9),sg=.45,cols=c2 if s else c1,stripes=9,torn=0); cloth4((-8.7,4.6,-12.2),(-5.8,4.5,-12.2),(-5.5,4.4,-17.9),(-8.9,4.7,-17.9),sg=.5,cols=c3,stripes=0,torn=.4) if False else None
    cloth4((-14.2,4.9,-3.95),(-11.6,5.0,-3.95),(-11.8,4.45,3.98),(-14.0,4.5,3.98),sg=.55,cols=c3 if s else c2,stripes=0 if s else 8,torn=0); rope((-14.2,4.9,-3.95),(-14.2,5.2,-4.0)); cloth4((-17.5,4.3,12.02),(-15.0,4.2,12.02),(-14.8,4.9,17.9),(-17.8,4.7,17.9),sg=.5,cols=c1 if s else c3,stripes=9 if s else 0,torn=0)
    pennants((-9.0,6.2,-4.4),(-1.2 if False else 0,5.2,0) if False else (-9.0,4.6,4.4),.7,16); pennants((-9,4.6,11.6),(-4.6,5.6,17.9),.5,12); rope((-20.6,5.6,-12),(-20.9,5.2,-17.9),.35); pennants((-21.1,4.9,-1.0),(-28.9,5.3,1.5),.9,18)
    # small things
    for q in((-14.6,-17.6,.7),(-14.1,-17.35,.5),(-10.9,-17.5,.65),(-8.4,-17.65,.55),(-19.3,-17.4,.75),(-18.7,-17.55,.5),(-21.8,-16.9 if False else -13.2,.6),(-9.8,-4.45 if False else -3.6,.65),(-10.4,-3.65,.45),(-20.0,-3.5 if False else 3.55,.6),(-22.0,4.0,.55),(-8.5,8.2,.6),(-8.6,8.9,.45),(-12.9,12.5 if False else 12.45,.55),(-28.4,2.4,.8),(-28.5,1.6,.55)): pot(*q)
    for q in((-28.0,-15.9,1.3,1.0,.42),(-28.1,17.0,1.1,.8,.36),(-22.2,-4.9 if False else 7.0,.6,.5,.16),(-1.1,-17.3,.8,.6,.3),(-20.0,12.7,.9,.55,.26),(-9.6,-12.6 if False else 3.6,.55,.35,.14),(-7.8,-11.9,.8,.5,.2),(-28.3,-3.4,.7,1.1,.3)): rubble(*q[:5],n=int(q[2]*20))
    plank_lean(Face('Z',-18,-29,0),-16.2,n=3); plank_lean(Face('X',-29,-18,18),-6.9,n=2); plank_lean(Face('z',18,-29,0),-11.6,n=2); plank_lean(Face('Z',-4,-21,-9),-18.1,n=2)
    for _ in range(34):
        x,z=r.uniform(-28.6,0),r.uniform(-17.6,17.6)
        if not free(x,z,.25) or (-21.2<x<-8.8 and (-12.2<z<-3.8 or 3.8<z<12.2)): continue
        grass(x,z,r.uniform(.25,.5))
    # ---- streets around
    hs1=[(-29,-22.4,6.7,'rose'),(-22.4,-14.6,9.6,'cream'),(-14.6,-7.2,5.4,'white'),(-7.2,0,8.4,'sand')] if s==0 else [(-29,-23.6,9.2,'ochre'),(-23.6,-15.2,5.8,'cream'),(-15.2,-9.0,8.9,'clay'),(-9.0,0,6.3,'white')]
    hs2=[(-29,-21.4,8.6,'white'),(-21.4,-14.4,5.6,'clay'),(-14.4,-6.0,9.0,'sand'),(-6.0,0,6.6,'teal')] if s==0 else [(-29,-22.2,5.9,'grey'),(-22.2,-13.0,8.8,'sand'),(-13.0,-6.4,6.4,'rose'),(-6.4,0,9.4,'cream')]
    hs3=[(-18,-10.4,8.8,'clay'),(-10.4,-1.2,6.2,'cream'),(-1.2,7.2,9.6,'ochre'),(7.2,18,6.8,'rose')] if s==0 else [(-18,-8.8,6.4,'teal'),(-8.8,.4,9.3,'sand'),(.4,9.4,6.6,'white'),(9.4,18,8.6,'cream')]
    def side_faces(L,i,a,b): return (a if i and L[i-1][2]<L[i][2] else '')+(b if i<len(L)-1 and L[i+1][2]<L[i][2] else '')
    for i,(a,b,h,c) in enumerate(hs1): block(a,-24,b,-18,h,CR[c],'Z',par=.7); sidew(hs1,i,'x',-24,-18,CR)
    for i,(a,b,h,c) in enumerate(hs2): block(a,18,b,24,h,CR[c],'z',par=.7); sidew(hs2,i,'x',18,24,CR)
    for i,(a,b,h,c) in enumerate(hs3): block(-35,a,-29,b,h,CR[c],'X',par=.7); sidew(hs3,i,'z',-35,-29,CR)
    f=Face('Z',-18,-29,0); awning(f,-20.0 if s else -11.9,-17.4 if s else -9.3,2.95,1.5,cols=c2 if s else c1,poles=False); f=Face('z',18,-29,0); awning(f,-6.0,-3.0,3.0,1.5,cols=c1 if s else c3,poles=False)
    if s==0: balcony(Face('Z',-18,-29,0),-20.2,-16.8,3.6,1.0); balcony(Face('z',18,-29,0),-12.6,-9.6,3.7,1.0); balcony(Face('X',-29,-18,18),1.2,4.6,3.6,1.0)
    else: balcony(Face('Z',-18,-29,0),-13.6,-10.6,3.6,1.0); balcony(Face('z',18,-29,0),-19.6,-16.0,3.6,1.0); balcony(Face('X',-29,-18,18),-6.6,-3.2,3.6,1.0)
    prop('watertank',-18.4,-21,0,9.6 if s==0 else 5.8,c=False); prop('watertank',-9.6,21,90,9.0 if s==0 else 6.4,c=False)
    for a,b,h in((-29,0,14),): col(a,0,-24,b,h,-18,'plaster',name='edge'); col(a,0,18,b,h,24,'plaster',name='edge')
    col(-35,0,-24,-29,14,24,'plaster',name='edge')
def sidew(L,i,ax,b0,b1,CR):
    """side walls above a lower neighbour"""
    a,b,h,c=L[i]
    for j,w,n in((i-1,a,'x' if ax=='x' else 'z'),(i+1,b,'X' if ax=='x' else 'Z')):
        if 0<=j<len(L) and L[j][2]<h: f=Face(n,w,b0,b1); panel(f,L[j][2],h+.45,(),'plaster',CR[c],cell=2.4)
def shelf(p,L,turn=0,n=3):
    R=Rm((0,1,0),turn); p=A(*p); r=G.r; q=lambda x,y,z:p+R@A(x,y,z); 
    for i in range(n):
        y=.55+.55*i; beam(q(-L/2,y,0),q(L/2,y,0),.30,.035,'wood',WD)
        for k in range(int(r.integers(1,4))):
            t=q(r.uniform(-L/2+.15,L/2-.15),y+.02,0); pot(t[0],t[2],r.uniform(.18,.34),((.86,.56,.40),(.80,.72,.60),(.55,.62,.60))[r.integers(3)],t[1],kind=int(r.integers(2)))
    for x in(-L/2+.04,L/2-.04):
        for z in(-.13,.13): beam(q(x,0,z),q(x,.55*n+.3,z),.05,.05,'wood',WD,up=R@A(0,0,1))
def table(x,z,y=0.,w=1.3,d=.75,h=.78):
    for i in range(4): abox((x-w/2,y+h-.04,z-d/2+d*i/4+.004),(x+w/2,y+h,z-d/2+d*(i+1)/4-.004),'wood',WD)
    for a in(-1,1):
        for b in(-1,1): abox((x+a*(w/2-.08)-.035,y,z+b*(d/2-.08)-.035),(x+a*(w/2-.08)+.035,y+h-.04,z+b*(d/2-.08)+.035),'wood',WD)
        abox((x+a*(w/2-.08)-.02,y+h-.14,z-d/2+.08),(x+a*(w/2-.08)+.02,y+h-.05,z+d/2-.08),'wood',WD)
    pot(x-.35,z+.1,.24,y=y+h,kind=1); pot(x+.3,z-.12,.3,(.55,.62,.60),y=y+h); col(x-w/2,y,z-d/2,x+w/2,y+h,z+d/2,'wood',name='table')
def rug(x,z,w,d,deg=0,y=0.,cols=((.62,.30,.24),(.80,.66,.46),(.32,.42,.44))):
    R=Rm((0,1,0),deg); 
    for i,(k,c) in enumerate(((1,cols[0]),(.86,cols[1]),(.78,cols[2]),(.60,cols[0]),(.34,cols[1]))): grid(lambda u,v:A(x,y+.022+i*.0035,z)+R@A((u-.5)*w*(k if i else 1),.004*math.sin(u*9+v*4),(.5-v)*(d-w*(1-k)*1. if d-w*(1-k)>.1 else .1)),6,4,'cloth',c,dirt=0.)
# ------------------------------------------------------------------ middle, ground, far
def fountain():
    G.side=0; G.r=r=np.random.default_rng(7); R=2.4; t=.45; h=.62
    for a in range(4):
        G_=Rm((0,1,0),90*a)
        for i in range(5):
            x0=-R+(2*R-t)*i/5; x1=-R+(2*R-t)*(i+1)/5; abox((x0+.004,0,R-t),(x1-.004,h-.12,R),'stone',(1,.98,.94),bev=.02,R=G_,at=(0,0,0),board=0,vary=.07); abox((x0-.0,h-.12,R-t-.06),(x1-.006,h+(r.uniform(-.03,.0)),R+.07),'stone',(1,1,1),bev=.03,R=G_,at=(0,0,0),vary=.08) if r.uniform()>.08 else None
    for a,b,c,d in((-R,R-t,R,R),(-R,-R,R,-R+t),(-R,-R+t,-R+t,R-t),(R-t,-R+t,R,R-t)): col(a,0,b,c,h,d,'stone',name='fountain')
    def b(w,y0,y1,c=(1,1,1),bv=.035): abox((-w/2,y0,-w/2),(w/2,y1,w/2),'stone',c,bev=bv,board=0,vary=.04)
    b(2.0,0,.75); b(1.72,.75,.95); b(1.4,.95,2.55); b(1.62,2.55,2.72); b(1.84,2.72,2.92); b(1.5,2.92,3.05); lathe((0,3.05,0),[(.62,0),(.62,.10),(.52,.18),(.50,.95),(.47,1.45),(.36,1.52),(.30,1.40),(0,1.46)],'stone',n=14); rock((.2,3.12,.55),.3); col(-1,0,-1,1,.75,1,'stone',name='fountain'); col(-.86,.75,-.86,.86,3.05,.86,'stone',name='fountain'); col(-.5,3.05,-.5,.5,4.5,.5,'stone',name='fountain')
    for n_ in 'ZzXx':
        f=Face(n_,.7 if n_ in 'ZX' else -.7,-.7,.7); f.box(-.5,.5,1.15,2.35,-.02,.035,'stone',(.94,.9,.84),bev=.02,board=0); lathe(f.P(0,1.55,.02),[(.17,0),(.17,.07),(.10,.09),(.09,.03),(0,.03)],'stone',n=10,R=Rm((1,0,0),90 if n_=='Z' else -90) if n_ in 'Zz' else Rm((0,0,1),-90 if n_=='X' else 90)); decal(f,0,1.0,.5,1.1,'streak',clip=(-.5,.5,.96,1.5),d=.05)
    flat(-R+t,-R+t,R-t,R-t,.16,'sand',(.92,.86,.78),cell=.8); rubble(1.35,-1.2,.45,.45,.18,14,'stone',y=.14); rubble(-1.4,1.3,.4,.4,.16,10,'stone',y=.14); grass(1.4,1.4,.5,.15); grass(-1.5,-1.35,.45,.15)
def free(x,z,m=0.):
    p=rot((x,0,z)); return not any(c['min'][0]-m<p[0]<c['max'][0]+m and c['min'][2]-m<p[2]<c['max'][2]+m and c['min'][1]<.5 for c in G.col)
nz=lambda x,z,f,s:vn(np.asarray(x,float)*f+500,np.asarray(z,float)*f+500,4096,4096,s)
def ground():
    G.side=0; G.r=r=np.random.default_rng(3); W=[c for c in G.col if c['min'][1]<=0 and c['max'][1]>.55 and not c['name'].startswith('prop') and c['name'] not in('edge',)]; B=np.array([[c['min'][0],c['min'][2],c['max'][0],c['max'][2]] for c in W]+[[-40,-24,40,-18],[-40,18,40,24],[-40,-24,-29,24],[29,-24,40,24]])
    def dist(x,z): x,z=np.asarray(x,float)[...,None],np.asarray(z,float)[...,None]; dx=np.maximum(np.maximum(B[:,0]-x,x-B[:,2]),0); dz=np.maximum(np.maximum(B[:,1]-z,z-B[:,3]),0); return np.hypot(dx,dz).min(-1)
    def hf(x,z): return .05*(nz(x,z,.35,1)-.5)+.02*(nz(x,z,1.3,2)-.5)+.11*np.clip(1-dist(x,z)/.85,0,1)**2*np.clip(nz(x,z,.45,3)*2.2-.75,0,1)-.012
    ins=lambda x,z:(-21<x<-9 and (-12<z<-4 or 4<z<12)) or (9<x<21 and (-12<z<-4 or 4<z<12)) or (abs(x)<1.9 and abs(z)<1.9); st=.6; X=np.arange(-29.4,29.41,st); Z=np.arange(-18.6,18.61,st); XX,ZZ=np.meshgrid(X,Z,indexing='ij'); Y=hf(XX,ZZ); P=[];U=[];C=[]; ed=lambda x,z:mixc(x,z)
    cc=.90+.16*nz(XX,ZZ,.22,5)+.08*(nz(XX,ZZ,.9,6)-.5); wr=np.clip(1-np.abs(ZZ+.0)/3.2,0,1)*.0; col3=np.stack([cc*.99,cc*(.965-.03*nz(XX,ZZ,.3,8)),cc*(.92-.08*nz(XX,ZZ,.3,8))],-1)
    for i in range(len(X)-1):
        for j in range(len(Z)-1):
            if ins(X[i]+st/2,Z[j]+st/2) : continue
            q=[(i,j+1),(i+1,j+1),(i+1,j),(i,j)]
            for t in((0,1,2),(0,2,3)): P.append([(X[q[a][0]],Y[q[a]],Z[q[a][1]]) for a in t]); U.append([(X[q[a][0]]/4,Z[q[a][1]]/4) for a in t]); C.append([col3[q[a]] for a in t])
    G.warp=False; emit('sand',P,U,np.array(C),ang=80,dirt=0.)
    # stones of the street, one by one
    def pav(x,z):
        ax,az=abs(x),abs(z); e=nz(x,z,.55,11)*1.5+nz(x,z,1.6,12)*.8-1.0
        a=max(min(9.2-ax,12.2-az),min(23.4-ax,3.3-az),min(27.-ax,2.05-abs(az-15.))-.15); return a>e*1.6+.15
    P=[];U=[];C=[];n=0; g=.5
    for i in range(-58,58):
        for j in range(-36,36):
            x,z=(i+.5)*g,(j+.5)*g
            if not pav(x,z) or ins(x,z) or r.uniform()<.035 or dist(x,z)<.16: continue
            q=[(i*g,(j+1)*g),((i+1)*g,(j+1)*g),((i+1)*g,j*g),(i*g,j*g)]; y0=float(hf(x,z))+.022+r.uniform(-.007,.007); tx,tz=r.uniform(-.018,.018,2); y=[y0+(a-x)*tx+(b-z)*tz for a,b in q]; k=.93+.12*r.uniform()+.12*(nz(x,z,.25,14)-.5)
            for t in((0,1,2),(0,2,3)): P.append([(q[a][0],y[a],q[a][1]) for a in t]); U.append([(q[a][0]/4,q[a][1]/4) for a in t]); C.append([(k,k*.98,k*.95)]*3)
            n+=1
            for a,b in((0,1),(1,2),(2,3),(3,0)): # edge towards a missing neighbour
                mx,mz=(q[a][0]+q[b][0])/2*2-x,(q[a][1]+q[b][1])/2*2-z
                if not pav(mx,mz): v=[(q[a][0],y[a]-.05,q[a][1]),(q[b][0],y[b]-.05,q[b][1]),(q[b][0],y[b],q[b][1]),(q[a][0],y[a],q[a][1])]; P+=[[v[0],v[1],v[2]],[v[0],v[2],v[3]]]; U+=[[(0,0),(.12,0),(.12,-.012)],[(0,0),(.12,-.012),(0,-.012)]]; C+=[[(.8,.72,.6)]*3]*2
    emit('paving',P,U,np.array(C),ang=30,dirt=0.); print('slabs',n)
    # sand blown over the edges and against the walls
    for _ in range(230):
        x,z=r.uniform(-28,28),r.uniform(-17.3,17.3)
        if ins(x,z): continue
        d=float(dist(x,z)); on=pav(x,z)!=pav(x+.8,z) or pav(x,z)!=pav(x,z+.8)
        if on or r.uniform()<.12: gdecal(x,z,r.uniform(1.6,3.4),r.uniform(.8,1.5),'drift',y=.05,deg=r.uniform(0,360),hf=hf)
    for _ in range(16):
        x,z=r.uniform(-27,27),r.uniform(-17,17)
        if not ins(x,z) and dist(x,z)>.8: gdecal(x,z,1.6,1.6,'soot',y=.045,deg=r.uniform(0,360),hf=hf,c=(1,1,1))
    for _ in range(210): # loose stones
        x,z=r.uniform(-28.6,28.6),r.uniform(-17.6,17.6)
        if not ins(x,z) and r.uniform()<(1.2 if dist(x,z)<1.2 else .35): k=r.uniform(.05,.16); rock((x,float(hf(x,z))+k*.12,z),k,'stone' if r.uniform()<.6 else 'brick',(1,.97,.92))
    G.warp=True
def mixc(x,z): return 1
def far():
    G.dens=.22; G.side=0; G.r=r=np.random.default_rng(21); G.obj='far'
    # sand to the horizon, with dunes
    n=26; R=lambda q:27+q**2.2*230
    def f(u,v): a=2*PI*u; q=R(v); return A(math.cos(a)*q*1.1,-.12+max(0,(q-75)/160)*(7+9*float(nz(math.cos(a)*q,math.sin(a)*q,.012,31))+3*math.sin(a*3)) if q>75 else -.12,-math.sin(a)*q)
    G.warp=False; grid(f,48,12,'sand',(.98,.94,.88),uv=lambda u,v:tuple(np.array(f(u,v))[[0,2]]/9),dirt=0.); G.warp=True
    names=list(CR)
    for x,z,w,d,h in((-24,-31,9,8,10.5),(-9,-30,8,8,12.4),(6,-32,10,9,9.8),(23,-30,8,8,12),(-22,31,9,8,12.2),(-4,31,9,8,10.6),(12,32,9,9,12.8),(26,31,8,8,10),(-42,-12,8,10,11.2),(-43,8,8,10,12.6),(42,-6,8,10,12.2),(43,13,8,9,10.4),(-38,-32,9,9,8.6),(38,33,9,9,9),(37,-34,8,8,10.4),(-40,33,8,8,9.4)):
        block(x-w/2,z-d/2,x+w/2,z+d/2,h,CR[names[r.integers(len(names))]],('Z' if z<-20 else 'z' if z>20 else '')+('X' if x<-20 else 'x' if x>20 else ''),lvl=0); 
        for f in (Face('Z',z+d/2,x-w/2,x+w/2),Face('z',z-d/2,x-w/2,x+w/2),Face('X',x+w/2,z-d/2,z+d/2),Face('x',x-w/2,z-d/2,z+d/2)): panel(f,h,h+.7,(),'plaster',(.95,.86,.74),cell=9)
    # watch tower in the north west, domed hall in the south east
    G.dens=.35; x,z=-15.5,-33; ow=2.6
    for y0,y1,w,c in((0,15.5,2.6,CR['sand']),(15.5,16.0,3.0,(1,1,1)),(16,19.2,2.3,CR['cream']),(19.2,19.6,2.8,(1,1,1))): abox((x-w,y0,z-w),(x+w,y1,z+w),'stone' if w in(3.0,2.8) else 'plaster',c,board=0,bev=.08 if w in(3.0,2.8) else 0)
    for n_ in 'ZzXx':
        f=Face(n_,(z if n_ in 'Zz' else x)+(2.3 if n_ in 'ZX' else -2.3),*((x-2.3,x+2.3) if n_ in 'Zz' else (z-2.3,z+2.3))); m=(f.w0+f.w1)/2
        for q in(-.95,.95): f.box(m+q-.55,m+q+.55,16.5,18.7,-.05,.03,'plaster',(.13,.10,.08)); 
        g=Face(n_,(z if n_ in 'Zz' else x)+(2.6 if n_ in 'ZX' else -2.6),f.w0-.3,f.w1+.3); [g.box(m-.3,m+.3,y,y+1.3,-.05,.03,'plaster',(.13,.10,.08)) for y in(8.4,12.2)]; parapet(Face(n_,(z if n_ in 'Zz' else x)+(2.8 if n_ in 'ZX' else -2.8),f.w0-.5,f.w1+.5),19.6,20.6,.4,CR['sand'],amt=.6,lo=.3,hi=.8); decal(g,m+.8,11,3,3.2,'brickA')
    x,z=17,33.5; abox((x-6,0,z-6),(x+6,11.4,z+6),'plaster',CR['white'],board=0); abox((x-6.2,11.4,z-6.2),(x+6.2,11.8,z+6.2),'stone',board=0,bev=.1); lathe((x,11.8,z),[(4.9,0),(4.9,1.5)],'plaster',CR['cream'],n=24,ang=30); lathe((x,13.3,z),[(5.1,0),(5.1,.3),(4.8,.3)]+[(4.8*math.cos(t),.3+4.3*math.sin(t)) for t in np.linspace(0,PI/2*.985,9)]+[(.22,4.75),(.10,5.5),(0,5.9)],'plaster',(.62,.76,.74),n=28,ang=50)
    for i in range(10): t=2*PI*i/10; abox((x+4.86*math.cos(t)-.3,12.1,z+4.86*math.sin(t)-.3),(x+4.86*math.cos(t)+.3,13.0,z+4.86*math.sin(t)+.3),'plaster',(.14,.11,.09),R=Rm((0,1,0),-math.degrees(t)),skip='yY')
    G.obj='town'; G.dens=1.
def gates():
    """six wooden gates that close the arches for small games: separate objects"""
    for s in(0,1):
        G.side=s; G.r=np.random.default_rng(77)
        for nm,a,b,X_,TP in(('mid',.4,3.6,-20.75,3.2),('left',-17.4,-14.2,-20.75,3.2),('right',12.6,15.8,-20.75,3.2),('workshop',8.0,10.6,-20.83,3.0)):
            G.obj=f'gate-{"AB"[s]}-{nm}'; f=Face('X',X_,a,b); m=(a+b)/2
            for w0,w1 in((a+.02,m-.01),(m+.01,b-.02)):
                n=9
                for i in range(n):
                    p,q=w0+(w1-w0)*i/n,w0+(w1-w0)*(i+1)/n; c=(p+q)/2; t=1-((c-m)/((b-a)/2))**2; h=TP-ARCH+ARCH*math.sqrt(max(0,t))-.05; f.box(p+.004,q-.004,.03,h,-.03,.03,'paint',RED if s==0 else TEAL,vary=.08)
                for y in(.45,1.35,2.2): f.box(w0+.02,w1-.02,y-.08,y+.08,.03,.075,'wood',WD); f.box(w0+.02,w1-.02,y-.08,y+.08,-.075,-.03,'wood',WD)
                for d0,d1 in((.03,.07),(-.07,-.03)): o=(d0+d1)/2; beam(f.P(w0+.08,.55,o),f.P(w1-.08,2.12,o),.14,.04,'wood',WD,up=f.P(0,0,1)-f.P(0,0,0))
            G.gates=getattr(G,'gates',[]); G.gates.append(dict(name=G.obj,min=[float(v) for v in np.minimum(rot((X_-.12,0,a)),rot((X_+.12,TP,b)))],max=[float(v) for v in np.maximum(rot((X_-.12,0,a)),rot((X_+.12,TP,b)))])); f.box(a+.1,b-.1,1.02,1.18,.075,.17,'wood',(.7,.6,.5),bev=.015)
            for w in(a+.5,m,b-.5): f.box(w-.05,w+.05,.92,1.28,.05,.20,'metal',(.6,.56,.52))
    G.side=0; G.obj='town'
def main():
    half(0); half(1); fountain(); ground(); far(); gates(); out={}
    for (o,m),L in G.m.items(): out[o,m]=[np.concatenate([l[i] for l in L]) for i in range(7)]
    pickle.dump(dict(m=out,col=G.col,props=G.props,gates=G.gates),open('town.pkl','wb')); t={}
    for (o,m),v in out.items(): k=o.split('-')[0]; t.setdefault(k,{}); t[k][m]=t[k].get(m,0)+len(v[0])
    print({k:(sum(v.values()),v) for k,v in t.items()}); print('colliders',len(G.col),'props',len(G.props))
if __name__=='__main__': main()
