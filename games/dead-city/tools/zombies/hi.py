"""hi.py <kind> [pic]: detailed zombie -> out/hi_<kind>.blend"""
import sys; from kit import *; import man,zk,mats,uniform,boots,time; from mathutils import noise as NZ
KIND=sys.argv[1]; t0=time.time(); reset(); studio(14); M=palette(1); Vk,VT,F,FT,G,bi=zk.body(KIND); V0=man.V
from base import joints; J=joints(Vk,F,G); h=lambda n:J['mixamorig:'+n]['head']
N3=lambda P,s,o=0,d=3:np.array([NZ.fractal(Vector((p[0]*s+o,p[1]*s+o*1.7,p[2]*s+o*.3)),1.,2.,d) for p in P])   # about -1..1
# ---- the clothes follow the difference between the two bodies
from mathutils.kdtree import KDTree
tb=[i for f,g in zip(F,G) if g=='body' for i in f]; tb=np.array(sorted(set(tb))); kd=KDTree(len(tb)); [kd.insert(V0[i],k) for k,i in enumerate(tb)]; kd.balance(); D=Vk-V0
def follow(o,n=24,sig=.03):
    P=co(o); Q=P.copy()
    for i,p in enumerate(P): q=kd.find_n(p,n); d=np.array([a[2] for a in q]); w=np.exp(-((d-d[0])/sig)**2); Q[i]=p+(D[tb[[a[1] for a in q]]]*w[:,None]).sum(0)/w.sum()
    setco(o,Q); return o
def cut(o,kill):
    bm=bmesh.new(); bm.from_mesh(o.data); bm.verts.ensure_lookup_table(); bmesh.ops.delete(bm,geom=[bm.verts[i] for i in np.nonzero(kill)[0]],context='VERTS')
    # no loose shreds
    left=set(bm.verts); comps=[]
    while left:
        st=[left.pop()]; c=[st[0]]
        while st:
            for e in st.pop().link_edges:
                for b in e.verts:
                    if b in left: left.remove(b); st.append(b); c.append(b)
        comps.append(c)
    big=max(len(c) for c in comps); bmesh.ops.delete(bm,geom=[v for c in comps if len(c)<big*.2 for v in c],context='VERTS'); bm.to_mesh(o.data); bm.free(); return o
L=[]
def tag(g,o): o['grp']=g; L.append(o); return o
blob=lambda P,c,r:1-np.linalg.norm((P-np.asarray(c))/np.asarray(r),axis=1)     # 1 in the middle, 0 at the edge
# ---- trousers and shirt, sewn on the first body, torn, then moved over
pants=uniform.pants(M,1,KIND=='brute'); P=co(pants); n1=N3(P,9,3); n2=N3(P,34,8,2)
if KIND=='walker': kill=(blob(P,(.155,-.10,.55),(.05,.09,.075))+.55*n1+.15*n2>.32)|(P[:,2]<.17+.05*n1+.02*n2)&(P[:,0]<0)
if KIND=='runner': kill=(blob(P,(-.155,-.10,.58),(.06,.09,.085))+.5*n1+.2*n2>.25)|(blob(P,(.150,-.11,.72),(.05,.08,.04))+.5*n1+.2*n2>.35)|(blob(P,(.155,-.10,.53),(.05,.08,.03))+.5*n1+.2*n2>.3)
if KIND=='brute': kill=(blob(P,(.155,-.10,.56),(.055,.09,.05))+.5*n1+.2*n2>.4)|(P[:,2]<.30+.06*n1+.03*n2)&(P[:,0]>0)
cut(pants,kill); tag('pants',follow(pants))
shirt=uniform.shirt(M,1,False)
def tails(o,pants,down,flare=.0):
    """the shirt hangs out over the trousers"""
    S=Surf(pants); bm=bmesh.new(); bm.from_mesh(o.data); e=[x for x in bm.edges if x.is_boundary and max(v.co.z for v in x.verts)<1.2 and abs(x.verts[0].co.x)<.26]; n=int(down/.012); c=np.array([0,-.02])
    top={v:np.array(v.co) for x in e for v in x.verts}; src={v:v for v in top}
    for k in range(1,n+1):
        g=bmesh.ops.extrude_edge_only(bm,edges=e); nv=[q for q in g['geom'] if isinstance(q,bmesh.types.BMVert)]; e=[q for q in g['geom'] if isinstance(q,bmesh.types.BMEdge)]; bm.verts.ensure_lookup_table(); ns={}
        for v in nv:
            u=min((w for w in src),key=lambda w:(w.co-v.co).length_squared); p0=top[src[u]]; a=p0[:2]-c; a/=np.linalg.norm(a); z=p0[2]-k*.012; q,_=S.ray([c[0]+a[0]*.5,c[1]+a[1]*.5,z],[-a[0],-a[1],0]); r=np.linalg.norm(q[:2]-c) if q is not None else 0; r0=np.linalg.norm(np.array(u.co)[:2]-c); ang=math.atan2(a[1],a[0]); r=max(r+.007,r0*.985+.0+flare*.012)+.0022*math.sin(ang*17+p0[2])*min(1,k/4); ns[v]=(np.array([c[0]+a[0]*r,c[1]+a[1]*r,z]),src[u])
        for v,(q,s0) in ns.items(): v.co=q
        src={v:s0 for v,(q,s0) in ns.items()}
    bm.normal_update(); bm.to_mesh(o.data); bm.free(); o.data.polygons.foreach_set('use_smooth',[True]*len(o.data.polygons)); mod(o,'SMOOTH',iterations=3,factor=.5); mod(o,'SUBSURF',levels=1); return apply(o)
tails(shirt,uniform.pants(M,1,False),dict(walker=.15,runner=.10,brute=.12)[KIND],.03); bpy.data.objects.remove(bpy.data.objects.get('pants.001') or bpy.data.objects['pants']) if bpy.data.objects.get('pants.001') else None
P=co(shirt); low=np.interp(np.degrees(np.arctan2(P[:,1]+.02,P[:,0])),[-180,-90,0,90,180],[0,.0,.0,.0,0]); n1=N3(P,8,5); n2=N3(P,30,2,2); A,B,W_=man.h('LeftArm'),man.h('LeftForeArm'),man.h('LeftHand'); ax=nrm(B-A); ax2=nrm(W_-B); Q=P*np.where(P[:,:1]<0,[-1,1,1],1); t1=(Q-A)@ax/np.linalg.norm(B-A); t2=(Q-B)@ax2/np.linalg.norm(W_-B); left=P[:,0]>0; rn=np.hypot(P[:,0],P[:,1]+.03); hem=1.145
if KIND=='walker': # an office shirt: one sleeve gone from the elbow, open at the neck, torn at the belly
    kill=left&(t1>.70+.25*n1+.08*n2)&(Q[:,0]>.2)|(~left)&(t2>.80+.12*n1)&(t1>.8)|(blob(P,(-.07,-.13,1.27),(.075,.09,.085))+.5*n1+.2*n2>.28)|(blob(P,(.17,-.05,1.50),(.06,.09,.05))+.5*n1+.2*n2>.35)|(np.abs(P[:,0]-.004)<.004+(P[:,2]-1.40)*.30)&(P[:,1]<-.02)&(P[:,2]>1.40)|(P[:,2]<1.02+.045*n1+.012*n2)
if KIND=='runner': # a T-shirt, the shoulder torn
    kill=(t1>.55+.10*n1+.05*n2)&(Q[:,0]>.2)|(rn<.098+.004*n1)&(P[:,2]>1.44)|(P[:,2]>1.60)|(P[:,2]<1.06+.04*n1+.012*n2)|(blob(P,(-.12,-.13,1.36),(.05,.09,.10))+.5*n1+.2*n2>.3)|(blob(P,(.06,-.13,1.22),(.06,.09,.05))+.5*n1+.2*n2>.35)
if KIND=='brute': # an undershirt
    kill=(Q[:,0]>np.interp(P[:,2],[1.24,1.32,1.40,1.55],[.26,.170,.140,.128])+.006*n1)|(Q[:,0]>.215)|(Q[:,0]<np.interp(P[:,2],[1.38,1.43,1.50,1.56],[0,.055,.078,.085]))&(P[:,1]<.0)&(P[:,2]>1.38)|(Q[:,0]<np.interp(P[:,2],[1.48,1.52,1.56],[0,.055,.085]))&(P[:,1]>=.0)&(P[:,2]>1.48)|(P[:,2]<1.04+.03*n1+.012*n2)|(blob(P,(.08,-.13,1.24),(.05,.09,.06))+.5*n1+.2*n2>.3)
cut(shirt,kill); tag('shirt',follow(shirt))
if KIND=='brute': [setco(o,co(o)+normals(o)*.004) for o in(shirt,)]
for o in boots.build(M):
    k=sum(len(p.vertices)-2 for p in o.data.polygons)
    if k>60000: mod(o,'DECIMATE',ratio=60000/k); apply(o)
    tag('bootL',follow(o,6))
print('clothes',round(time.time()-t0))
# ---- the body
v,f,ix=sub(Vk,F,G,lambda i:G[i]=='body'); o=mesh('skin',v,f,M['skin']); mod(o,'SUBSURF',levels=2); apply(o); P=co(o); H=h('Head'); top=P[:,2].max(); eyes=[Vk[[i for f_,g in zip(F,G) if g==f'helper-{s}-eye' for i in f_]].mean(0) for s in 'lr']; ey=np.mean(eyes,0); mouth=np.array([0,Vk[[i for f_,g in zip(F,G) if g=='helper-upper-teeth' for i in f_]][:,1].min(),Vk[[i for f_,g in zip(F,G) if g=='helper-lower-teeth' for i in f_]][:,2].mean()])
print('eyes',np.round(eyes,3).tolist(),'mouth',np.round(mouth,3),'top',round(top,3))
Nn=normals(o); d=np.zeros(len(P)); hd=P[:,2]>H[2]-.02
a=N3(P[hd],55,1,3); d[hd]+=.0011*a                                                    # uneven skin
for e in eyes: r=np.linalg.norm((P-e)*[1,.6,1],axis=1); d-=.0035*np.exp(-((r-.021)/.009)**2)*hd                    # sunken around the eyes
SC=dict(walker=(.0045,.55),runner=(.013,.0),brute=(0,1))[KIND]; hair=np.zeros(len(P)); back=(P[:,1]-ey[1]); line=np.where(back<.045,ey[2]+.075,np.where(back<.09,ey[2]+.02,ey[2]-.045)); ear=np.exp(-((np.abs(P[:,0])-.078)/.012)**2)*(np.abs(back-.105)<.03)*(np.abs(P[:,2]-ey[2]+.01)<.045)
q=ss(-.012,.012,P[:,2]-line+.012*N3(P,30,4,2))*(P[:,2]>ey[2]-.09)*(1-np.clip(ear*2,0,1))
if SC[0]:
    st=N3(P*[1,.22,.5],110,7,2); thin=ss(SC[1]-.45,SC[1]-.15,N3(P,11,9,2)+.45) if SC[1] else 1; hair=q*thin; d+=hair*SC[0]*(.65+.75*st)
displace(o,d)
# wounds: value 0..1 per corner point; blood is painted by the material
P=co(o); sd=1 if KIND=='walker' else -1
wd=np.maximum.reduce([blob(P,ey+np.array([sd*.048,.012,-.048]),(.030,.04,.034))*1.3+.55*N3(P,60,3,3), blob(P,h('LeftForeArm')*[sd,1,1]+(h('LeftHand')-h('LeftForeArm'))*[.45*sd,.45,.45],(.055,.055,.05))*1.1+.6*N3(P,40,6,3), blob(P,[h('Neck')[0]-sd*.045,h('Neck')[1]-.02,h('Neck')[2]+.03],(.04,.06,.04))+.6*N3(P,50,9,3)]+([blob(P,[.07,ey[1]+.05,ey[2]+.10],(.05,.06,.04))*1.2+.6*N3(P,45,2,3)] if KIND=='brute' else []))
wound=ss(.42,.62,wd); displace(o,-.0035*ss(.42,.75,wd)+.0012*np.exp(-((wd-.42)/.06)**2)*(wd>.2))
bl=np.maximum.reduce([1.25*blob(P,mouth+np.array([0,.0,-.018]),(.050,.075,.052))+.45*N3(P*[1,1,.45],70,2,3), .9*blob(P,mouth+np.array([.0,.03,-.10]),(.05,.08,.10))+.7*N3(P*[1,1,.25],60,5,3), ss(.20,.45,wd)*.9, .0+.9*np.maximum(0,ss(.55,1.02,(P*np.where(P[:,:1]<0,[-1,1,1],1)@nrm(h('LeftHand')-h('LeftForeArm'))-h('LeftForeArm')@nrm(h('LeftHand')-h('LeftForeArm')))/.33))*(np.abs(P[:,0])>.3)*(.55+.9*N3(P,22,1,3))])
def attr(o,n,x): t=o.data.attributes.new(n,'FLOAT','POINT'); t.data.foreach_set('value',np.asarray(x,np.float32))
attr(o,'wound',wound); attr(o,'blood',ss(.30,.55,bl)); attr(o,'hair',np.clip(hair,0,1)); eyed=np.min([np.linalg.norm((P-e)*[1,.7,1],axis=1) for e in eyes],0); attr(o,'sock',1-ss(.016,.036,eyed)); attr(o,'lip',1-ss(.004,.012,np.linalg.norm((P-mouth-np.array([0,-.004,0]))*[.55,.4,.9],axis=1)-.012)); skin=tag('skin',o)
for g,m in(('helper-l-eye','eye'),('helper-r-eye','eye'),('helper-upper-teeth','teeth'),('helper-lower-teeth','teeth'),('helper-tongue','tongue')):
    if m not in M: M[m]=principled(m,dict(teeth=(.42,.33,.19),tongue=(.10,.022,.020))[m],.35)
    v,f,_=sub(Vk,F,G,lambda i:G[i]==g); q_=mesh(m,v,f,M[m]); mod(q_,'SUBSURF',levels=1); apply(q_); tag('skin',q_)
# ---- colours
def at(s,n): a=s.n.new('ShaderNodeAttribute'); a.attribute_name=n; return a.outputs['Fac']
TONE=dict(walker=((.235,.235,.175),(.150,.165,.125),(.30,.27,.22)),runner=((.30,.235,.185),(.185,.155,.125),(.36,.30,.25)),brute=((.215,.200,.165),(.135,.145,.125),(.27,.235,.20)))[KIND]
s=mats.N(M['skin']); c=s.mix(s.rng(s.noise(7,4,.6,1),.36,.66),TONE[0],TONE[1]); c=s.mix(s.rng(s.noise(19,4,.62,5),.52,.74,0,.65),c,TONE[2]); c=s.mix(s.rng(s.noise(150,3,.6),.56,.72,0,.45),c,(.10,.075,.055))
vein=s.mth('ABSOLUTE',s.mth('SUBTRACT',s.noise(13,2.5,.5,12,None,.9),.5),0); c=s.mix(s.rng(vein,.0,.010,.30,0),c,(.075,.085,.115)); c=s.mix(s.rng(s.noise(5,3,.6,21),.56,.70,0,.5),c,(.17,.085,.085))
c=s.mix(s.mth('MULTIPLY',at(s,'sock'),.82),c,(.055,.030,.030)); c=s.mix(at(s,'lip'),c,(.10,.035,.032))
HC=dict(walker=(.052,.046,.038),runner=(.020,.014,.010),brute=(.02,.02,.02))[KIND]; c=s.mix(at(s,'hair'),c,s.mix(s.noise(320,2,.6,3,s.scalepos((1,.22,.5))),tuple(x*.35 for x in HC),tuple(x*1.3 for x in HC)))
b=at(s,'blood'); bn=s.mth('MULTIPLY',b,s.rng(s.noise(60,5,.68,2),.30,.56,.15,1)); c=s.mix(bn,c,s.mix(s.noise(30,3),(.020,.0045,.0035),(.062,.0095,.0065))); w=at(s,'wound'); c=s.mix(w,c,s.mix(s.rng(s.noise(120,4,.65,8),.35,.65),(.016,.004,.0035),(.105,.018,.012)))
dz=s.rng(s.noise(9,5,.7,30),.50,.76,0,.40); c=s.mix(dz,c,(.115,.095,.070)); s.col(c); s.rough(s.mix(s.mth('MAXIMUM',w,s.mth('MULTIPLY',bn,.8)),s.rng(s.noise(70,3),.3,.7,.52,.74),(.30,.30,.30))); s.bump(s.mth('ADD',s.mth('MULTIPLY',s.noise(260,3,.6),.7),s.mth('MULTIPLY',s.noise(900,2),.35)),.0007,.6)
s=mats.N(M['eye']); e=np.abs(np.array(eyes[0])); zz=s.z(); x=s.mth('ABSOLUTE',zz[0],0); dx=s.mth('SUBTRACT',x,float(e[0])); dy=s.mth('SUBTRACT',zz[2],float(e[2])); r=s.mth('SQRT',s.mth('ADD',s.mth('MULTIPLY',dx,dx),s.mth('MULTIPLY',dy,dy)),0); c=s.mix(s.rng(s.noise(260,4,.6),.5,.62,0,.6),(.40,.35,.24),(.22,.055,.035)); c=s.mix(s.rng(r,.0052,.0064,1,0),c,(.155,.185,.150)); c=s.mix(s.rng(r,.0019,.0028,1,0),c,(.012,.012,.011)); s.col(c); s.p.inputs['Roughness'].default_value=.12
s=mats.N(M['teeth']); c=s.mix(s.rng(s.noise(160,4,.6),.45,.62,0,.9),(.40,.32,.18),(.13,.05,.025)); s.col(c)
FABC=dict(walker=((.235,.240,.225),(.048,.049,.054)),runner=((.080,.032,.028),(.040,.056,.084)),brute=((.250,.228,.178),(.105,.090,.055)))[KIND]
ctr=dict(walker=(-.03,-.12,1.36),runner=(-.06,-.12,1.36),brute=(.04,-.16,1.38))[KIND]; o=shirt; P=co(o); zf=(Vk[:,2].max())/(V0[:,2].max())
b=np.maximum.reduce([blob(P,(ctr[0],P[:,1].min()+.03,ctr[2]*zf),(.13,.20,.20))*1.2+.9*N3(P*[1,1,.45],13,3,4),blob(P,(-.08,P[:,1].min()+.04,1.24*zf),(.12,.2,.10))+.8*N3(P,20,6,4),blob(P,(.17,.0,1.49*zf),(.09,.2,.08))+.8*N3(P,24,2,4)]); attr(o,'blood',ss(.22,.50,b)); P=co(pants); attr(pants,'blood',ss(.42,.70,np.maximum(blob(P,(sd*.15,-.1,.70),(.13,.2,.18))+.9*N3(P,15,4,4),blob(P,(-sd*.15,-.1,.5),(.1,.2,.1))+.9*N3(P,18,9,4))))
import mats as MM; MM.wear([shirt,pants]+[o for o in L if o['grp']=='bootL'])
for k,i in(('shirt',0),('pants',1)):
    s=mats.N(M[k]); base=FABC[i]; mul=lambda c,x:tuple(y*x for y in c); c=s.mix(s.rng(s.noise(6,4,.6,3),.35,.68),mul(base,.72),mul(base,1.15)); pt=at(s,'pt')
    if k=='pants' and KIND=='runner': c=s.mix(s.rng(s.noise(420,2,.7,1,s.scalepos((1,1,.25))),.35,.65),mul(base,.75),mul(base,1.35)); c=s.mix(s.rng(s.noise(5,3,.5,9),.45,.7,0,.6),c,(.13,.165,.21))
    c=s.mix(s.rng(pt,.508,.545,0,.45),c,tuple(x*.7+.07 for x in base)); c=s.mix(s.rng(pt,.492,.455,0,.55),c,mul(base,.35))
    c=s.mix(s.rng(s.noise(4.2,7,.70,31),.40,.70,0,.82),c,(.085,.068,.046)); c=s.mix(s.rng(s.noise(11,6,.7,41),.55,.75,0,.5),c,(.05,.042,.032))
    if k=='pants': c=s.mix(s.mth('MULTIPLY',s.rng(zz[2] if False else s.z()[2],.05,.50,.85,0),s.rng(s.noise(12,5,.68,9),.34,.62)),c,(.125,.10,.068))
    bn=s.mth('MULTIPLY',at(s,'blood'),s.rng(s.noise(38,5,.68,2),.30,.56,.10,.96)); c=s.mix(bn,c,s.mix(s.rng(s.noise(16,3),.35,.65),(.022,.0085,.006),(.050,.013,.009))); c=s.mix(.45,c,s.mix(s.noise(700,2,.8,1),(.35,.35,.35),(.65,.65,.65)),'OVERLAY'); s.col(c); s.rough(s.rng(s.noise(45,5,.7,17),.3,.7,.82,.96)); s.bump(s.noise(1200,1.5,.6),.0004,.6)
for k in('suede','rubber','cord','nylon','plastic','web','metal','leather','thread','hole'): # shoes
    if k in M and k in('suede',): s=mats.N(M[k]); c=s.mix(s.rng(s.noise(20,4),.35,.65),(.030,.022,.017),(.055,.040,.030)); c=s.mix(s.rng(s.noise(10,6,.7,5),.42,.68,0,.75),c,(.12,.095,.065)); s.col(c)
bpy.ops.wm.save_as_mainfile(filepath=HERE+f'/out/hi_{KIND}.blend',compress=False); print('saved',round(time.time()-t0),{o.name:len(o.data.polygons) for o in L})
if len(sys.argv)>2:
    for o in L:
        if o['grp']=='bootL': mirror(o,'mm')
    z=Vk[:,2].max(); [shot(f'pic/h_{KIND}{i}.png',y,p,5.4,(0,0,z*.51),size=(420,760),lens=88) for i,(y,p) in enumerate(((25,4),(195,5)))]; shot(f'pic/h_{KIND}2.png',28,3,1.15,(0,-.05,z-.17),size=(760,760),lens=85); sheet(f'pic/h_{KIND}.png',[f'pic/h_{KIND}{i}.png' for i in range(3)],760)
