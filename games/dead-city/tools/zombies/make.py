"""make.py <kind>: textures, skin weights, skeleton, clips -> out/glb/<kind>.glb   (start with ZK=<kind>)"""
import sys,json,struct,io; from kit import *; KIND=sys.argv[1]; os.environ['ZK']=KIND; import rig,man; from man import V,F,G,W,BONE,h; from PIL import Image
bpy.ops.wm.open_mainfile(filepath=HERE+f'/out/low_{KIND}.blend'); lo=[o for o in bpy.data.objects if 'low' in o]; NB=len(BONE); BI={b:i for i,b in enumerate(BONE)}
T=[(f[0],f[1],f[2]) for f,g in zip(F,G) if g=='body']+[(f[0],f[2],f[3]) for f,g in zip(F,G) if g=='body' and len(f)==4]; bv=BVHTree.FromPolygons([tuple(v) for v in V],T)
def transfer(P):
    O=np.zeros((len(P),NB))
    for i,p in enumerate(P): q,_,k,_=bv.find_nearest(Vector(p)); a,b,c=T[k]; A=np.stack([V[b]-V[a],V[c]-V[a]],1); uv=np.clip(np.linalg.lstsq(A,np.array(q)-V[a],rcond=None)[0],0,1); O[i]=W[a]*max(0,1-uv.sum())+W[b]*uv[0]+W[c]*uv[1]
    return O/np.maximum(O.sum(1,keepdims=True),1e-9)
def smooth(o,O,it):
    E=np.array([e.vertices[:] for e in o.data.edges]); n=np.zeros(len(O)); np.add.at(n,E[:,0],1); np.add.at(n,E[:,1],1); n=np.maximum(n,1)[:,None]
    for _ in range(it): S=np.zeros_like(O); np.add.at(S,E[:,0],O[E[:,1]]); np.add.at(S,E[:,1],O[E[:,0]]); O=.4*O+.6*S/n
    return O
def rigid(P,**k): O=np.zeros((len(P),NB)); [O.__setitem__((slice(None),BI[b]),w) for b,w in k.items()]; return O
def weights(o):
    g=o['low']; P=co(o); x,y,z=P.T
    if g=='bits': return rigid(P,Head=1)
    if g=='boot': f=h('LeftFoot'); t=h('LeftToeBase'); k=ss(t[1]+.0,t[1]-.05,y)*ss(.10,.07,z); l=ss(.115,.20,z)*.9; return rigid(P,LeftFoot=1)*(1-k-l)[:,None]+rigid(P,LeftToeBase=1)*k[:,None]+rigid(P,LeftLeg=1)*l[:,None]
    O=transfer(P)
    if g=='head': O=smooth(o,O,2); k=ss(h('Head')[2]+.0,h('Head')[2]+.04,z)[:,None]; return O*(1-k)+rigid(P,Head=1)*k
    if g in('shirt','pants'): O=smooth(o,O,4)
    if g=='shirt': k=(ss(h('Hips')[2]+.03,h('Hips')[2]-.10,z)*.55)[:,None]; O=O*(1-k)+rigid(P,Hips=1)*k
    return O
# claws: the fingers are bent once and for all
G0={b:rig.BK[b].copy() for b in rig.ORD}
for s in('Left','Right'): rig.fingers(G0,s,dict(Index=(8,34,30),Middle=(16,38,34),Ring=(22,42,34),Pinky=(12,40,30)),(10,0,-6,-24),7)
P0=rig.fk(G0,rig.POS['Hips']); AF=np.stack([np.c_[G0[b]@rig.BK[b].T,P0[b]-G0[b]@rig.BK[b].T@rig.POS[b]] for b in BONE])
def homeof(b):
    while b and b not in JO: b=rig.PAR.get(b)
    return b or 'Hips'
ORD=[b for b in rig.ORD if not any(k in b for k in('Thumb','Index','Middle','Ring','Pinky','Eye','Jaw'))]; KI=np.array([BI[b] for b in ORD if b in BI]); JO=[b for b in ORD if b in BI]; par={b:rig.PAR[b] for b in ORD}
home=[homeof(b) for b in BONE]; HM=np.array([JO.index(q) for q in home])
def reduce(w): O=np.zeros((len(w),len(JO))); np.add.at(O.T,HM,w.T); return O
flip=lambda b:b.replace('Left','Right') if 'Left' in b else b.replace('Right','Left'); FL=np.array([JO.index(flip(b)) for b in JO]); parts=[]
for o in lo:
    w=weights(o); setco(o,np.einsum('vb,bij,vj->vi',w,AF,np.c_[co(o),np.ones(len(w))])); m=o.data; m.calc_loop_triangles(); m.calc_tangents(uvmap='UVMap'); nl=len(m.loops); g=lambda a,n,c=m.loops:(lambda x:(c.foreach_get(a,x),x)[1])(np.empty(nl*n,np.float32)).reshape(-1,n) if n>1 else (lambda x:(c.foreach_get(a,x),x)[1])(np.empty(nl,np.float32))
    lv=np.empty(nl,np.int32); m.loops.foreach_get('vertex_index',lv); uv=np.empty(nl*2,np.float32); m.uv_layers['UVMap'].data.foreach_get('uv',uv); t=np.empty(len(m.loop_triangles)*3,np.int32); m.loop_triangles.foreach_get('loops',t); L=[co(o)[lv],g('normal',3),g('tangent',3),g('bitangent_sign',1),uv.reshape(-1,2),reduce(w)[lv],t.reshape(-1,3)]; parts.append(L)
    if o['low']=='boot': f=np.array([-1,1,1]); W2=np.zeros_like(L[5]); W2[:,FL]=L[5]; parts.append([L[0]*f,L[1]*f,L[2]*f,-L[3],L[4],W2,L[6][:,::-1]])
n=0; I=[]; A=[[] for _ in range(6)]
for p in parts: [A[i].append(p[i]) for i in range(6)]; I.append(p[6]+n); n+=len(p[0])
A=[np.concatenate(a) for a in A]; I=np.concatenate(I); key=np.concatenate([np.round(A[0]*1e5),np.round(A[1]*200),np.round(A[4]*2e4),np.round(A[3])[:,None],np.round(A[2]*8)],1).astype(np.int64); _,ix,inv=np.unique(key,axis=0,return_index=True,return_inverse=True); A=[a[ix] for a in A]; I=inv.ravel()[I]
# ---- clips, nothing under the floor
import moves; C=moves.make(KIND); BV_=A[0][::5]; BW=A[5][::5]
def lowest(Gs,hip): P=rig.fk(Gs,hip); M=np.stack([np.r_[Gs[b][2]@rig.BK[b].T,P[b][2]-Gs[b][2]@rig.BK[b].T@rig.POS[b]] for b in JO]); return np.einsum('vb,bj,vj->v',BW,M,np.c_[BV_,np.ones(len(BV_))]).min()
for k,(f,lp,v) in list(C.items()):
    L=np.array([lowest(g,p) for g,p in f]); raw=L.copy()
    if k in('Back','Front','Rise'): L=np.convolve(np.pad(L,2,mode='edge'),[.1,.2,.4,.2,.1],'valid')
    elif lp or k in('Attack','Slam','Hit'): L=np.full(len(L),np.percentile(L,20))
    else: L=np.minimum(L,0)
    C[k]=([(g,p-np.array([0,0,l])) for (g,p),l in zip(f,L)],lp,v); hd=[rig.fk(g,p)['Head'] for g,p in C[k][0]]; print(k,len(f),'speed',round(v,2),'floor',np.round([raw.min(),raw.max()],2),'head z',round(float(np.mean([q[2] for q in hd])),2),'fwd',round(float(-np.mean([q[1] for q in hd])),2))
# ---- numbers for the rules: where head, neck, hips, feet and hands are, every third frame, in cm: left, up, forward
SH={}
for k,(f,lp,v) in C.items():
    fr=[]
    for i in list(range(0,len(f)-(1 if lp else 0),3)):
        g,p=f[i]; P=rig.fk(g,p); hd=P['Head']+g['Head']@rig.BK['Head'].T@np.array([0,-.025,.10]); ft=(P['LeftFoot']+P['RightFoot'])/2; fr+=[int(round(100*x)) for q in(hd,P['Neck'],P['Hips'],ft,P['LeftHand'],P['RightHand']) for x in(q[0],q[2],-q[1])]
    SH[k]=dict(n=len(f)-1,loop=int(lp),speed=round(v,2),p=fr)
json.dump(SH,open(HERE+f'/out/shape_{KIND}.json','w'),separators=(',',':'))
# ---- textures
from importlib import util; sp=open(HERE+'/../ch/zero/tex.py').read(); ns={'np':np}; exec(sp[sp.index('def fill('):sp.index("for a in('body'")],ns); fill=ns['fill']; ld=lambda p:np.load(HERE+f'/out/b_{KIND}_{p}.npy').astype(np.float32); c,no,ao,ro=ld('color'),ld('normal'),ld('ao'),ld('rough'); m=c[...,3]>.5
ok=m&(no[...,3]>.5)&(np.abs(np.linalg.norm(no[...,:3]*2-1,axis=-1)-1)<.15)&(no[...,2]>.5); print('covered',round(m.mean(),3),'repaired',round(float((m&~ok).sum()/m.sum()),4)); X=fill(ao[...,:1],ok)[...,0]; col=fill(c[...,:3],m&(c[...,:3].sum(-1)>.002)); R=fill(ro[...,:1],m)[...,0]; N_=fill(no[...,:3],ok)*2-1; N_/=np.linalg.norm(N_,axis=-1,keepdims=True); col=col*(1-.30*(1-np.clip(X,0,1)))[...,None]
def jpg(x,q): b=io.BytesIO(); Image.fromarray((np.clip(x,0,1)*255+.5).astype(np.uint8)).save(b,'JPEG',quality=q,subsampling=0); return b.getvalue()
from PIL import ImageDraw
mk=Image.new('L',(1024,1024)); dr=ImageDraw.Draw(mk)
for o in lo:
    if o['low'] in('shirt','pants'):
        u=np.empty(len(o.data.loops)*2,np.float32); o.data.uv_layers['UVMap'].data.foreach_get('uv',u); u=u.reshape(-1,2)*[1024,-1024]+[0,1024]
        for p in o.data.polygons: q=u[list(p.loop_indices)]; c_=q.mean(0); dr.polygon([tuple(c_+(x-c_)*1.03+np.sign(x-c_)*1.5) for x in q],fill=255 if o['low']=='shirt' else 128)
cloth=np.asarray(mk)/255.
IM=dict(color=jpg(col,94),orm=jpg(np.stack([X,np.clip(R,.05,1),cloth],-1),90),normal=jpg(N_*.5+.5,93)); open(HERE+f'/out/tex/{KIND}.jpg','wb').write(IM['color'])
# ---- glTF
Y=np.array([[1,0,0],[0,0,1],[0,-1,0]],float); bin_=bytearray(); views=[]; accs=[]
def view(b,target=None):
    while len(bin_)%4: bin_.append(0)
    v=dict(buffer=0,byteOffset=len(bin_),byteLength=len(b)); target and v.update(target=target); bin_.extend(b); views.append(v); return len(views)-1
def acc(a,ct,ty,target=None,mm=False,norm=False):
    a=np.ascontiguousarray(a); d=dict(bufferView=view(a.tobytes(),target),componentType=ct,count=len(a),type=ty)
    if mm: d['min']=[float(x) for x in np.atleast_1d(a.min(0))]; d['max']=[float(x) for x in np.atleast_1d(a.max(0))]
    if norm: d['normalized']=True
    accs.append(d); return len(accs)-1
def quat(R):
    q=np.empty((len(R),4))
    for i,m in enumerate(R): K=np.array([[m[0,0]-m[1,1]-m[2,2],0,0,0],[m[0,1]+m[1,0],m[1,1]-m[0,0]-m[2,2],0,0],[m[0,2]+m[2,0],m[1,2]+m[2,1],m[2,2]-m[0,0]-m[1,1],0],[m[2,1]-m[1,2],m[0,2]-m[2,0],m[1,0]-m[0,1],m[0,0]+m[1,1]+m[2,2]]])/3; w,v=np.linalg.eigh(K); a=v[:,-1]; q[i]=a if a[3]>=0 else -a
    for i in range(1,len(q)):
        if q[i]@q[i-1]<0: q[i]=-q[i]
    return q
id_={b:i+1 for i,b in enumerate(ORD)}; BK=rig.BK; loc=lambda G,b:G[par[b]].T@G[b] if par[b] else Y@G[b]; nodes=[dict(name=KIND,children=[1,len(ORD)+1])]
for b in ORD:
    n_=dict(name=b,translation=[float(x) for x in (rig.OFF[b] if par[b] else Y@rig.POS[b])],rotation=[float(x) for x in quat([loc(BK,b)])[0]]); ch=[id_[c] for c in ORD if par[c]==b]; ch and n_.update(children=ch); nodes.append(n_)
nodes.append(dict(name='Body',mesh=0,skin=0)); ib=np.zeros((len(JO),16),np.float32)
for i,b in enumerate(JO): M=np.eye(4); M[:3,:3]=Y@BK[b]; M[:3,3]=Y@rig.POS[b]; ib[i]=np.linalg.inv(M).T.ravel()
P,N,Tn,s,uv,W_=A; ix=np.argsort(-W_,1)[:,:4]; w=np.take_along_axis(W_,ix,1); w[w<.012]=0; w/=w.sum(1,keepdims=True); w=np.round(w*255); w[:,0]+=255-w.sum(1); ix=np.where(w>0,ix,0); N=N/np.maximum(np.linalg.norm(N,axis=1,keepdims=True),1e-9); Tn=Tn/np.maximum(np.linalg.norm(Tn,axis=1,keepdims=True),1e-9); bad=np.linalg.norm(Tn,axis=1)<.5; Tn[bad]=np.cross(N[bad],[0,0,1.])+1e-6; Tn/=np.linalg.norm(Tn,axis=1,keepdims=True); I=I[(I[:,0]!=I[:,1])&(I[:,1]!=I[:,2])&(I[:,0]!=I[:,2])]
at=dict(POSITION=acc((P@Y.T).astype(np.float32),5126,'VEC3',34962,True),NORMAL=acc((N@Y.T).astype(np.float32),5126,'VEC3',34962),TANGENT=acc(np.c_[Tn@Y.T,np.where(s<0,-1,1)].astype(np.float32),5126,'VEC4',34962),TEXCOORD_0=acc(np.c_[uv[:,0],1-uv[:,1]].astype(np.float32),5126,'VEC2',34962),JOINTS_0=acc(ix.astype(np.uint8),5121,'VEC4',34962),WEIGHTS_0=acc(w.astype(np.uint8),5121,'VEC4',34962,norm=True)); an=[]
for k,(f,lp,v) in C.items():
    ti=acc((np.arange(len(f))/30).astype(np.float32),5126,'SCALAR',mm=True); ch=[]; sa=[]
    for b in ORD: sa.append(dict(input=ti,output=acc(quat([loc(g,b) for g,p in f]).astype(np.float32),5126,'VEC4'),interpolation='LINEAR')); ch.append(dict(sampler=len(sa)-1,target=dict(node=id_[b],path='rotation')))
    sa.append(dict(input=ti,output=acc(np.array([Y@p for g,p in f]).astype(np.float32),5126,'VEC3'),interpolation='LINEAR')); ch.append(dict(sampler=len(sa)-1,target=dict(node=1,path='translation'))); an.append(dict(name=k,channels=ch,samplers=sa,extras=dict(loop=lp,speed=round(v,3))))
im=[dict(name=f'{KIND}-{k}',bufferView=view(IM[k]),mimeType='image/jpeg') for k in('color','orm','normal')]; g=dict(asset=dict(version='2.0',generator='character build'),scene=0,scenes=[dict(nodes=[0])],nodes=nodes,meshes=[dict(name='Body',primitives=[dict(attributes=at,indices=acc(I.ravel().astype(np.uint32),5125,'SCALAR',34963),material=0)])],skins=[dict(joints=[id_[b] for b in JO],skeleton=1,inverseBindMatrices=acc(ib,5126,'MAT4'))],animations=an,materials=[dict(name='zed',doubleSided=True,pbrMetallicRoughness=dict(metallicFactor=0,roughnessFactor=1,baseColorTexture=dict(index=0),metallicRoughnessTexture=dict(index=1)),occlusionTexture=dict(index=1),normalTexture=dict(index=2))],images=im,textures=[dict(source=i,sampler=0) for i in range(3)],samplers=[dict(magFilter=9729,minFilter=9987,wrapS=33071,wrapT=33071)],accessors=accs,bufferViews=views)
while len(bin_)%4: bin_.append(0)
g['buffers']=[dict(byteLength=len(bin_))]; js=json.dumps(g,separators=(',',':')).encode(); js+=b' '*(-len(js)%4); open(HERE+f'/out/glb/{KIND}.glb','wb').write(struct.pack('<III',0x46546C67,2,28+len(js)+len(bin_))+struct.pack('<II',len(js),0x4E4F534A)+js+struct.pack('<II',len(bin_),0x004E4942)+bin_); print(KIND,'triangles',len(I),'verts',len(P),'bones',len(JO),'MB',round(len(bin_)/1e6,1),'kind height',round(P[:,2].max(),2))
