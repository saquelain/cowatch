"""low.py <kind>: light mesh with UVs -> out/low_<kind>.blend, then the bake -> out/b_<kind>_<pass>.npy"""
import sys,time; from kit import *; KIND=sys.argv[1]; t0=time.time(); SZ=1024
bpy.ops.wm.open_mainfile(filepath=HERE+f'/out/hi_{KIND}.blend'); hi=[o for o in bpy.data.objects if 'grp' in o]; by={}; [by.setdefault(o['grp'],[]).append(o) for o in hi]
for o in list(bpy.data.objects):
    if o.type=='MESH' and 'grp' not in o: bpy.data.objects.remove(o)
import zk; from base import joints; Vk,VT,F,FT,G,bi=zk.body(KIND); J=joints(Vk,F,G); h=lambda n:J['mixamorig:'+n]['head']
nm=lambda o:o.name.split('.')[0]; tris=lambda o:sum(len(p.vertices)-2 for p in o.data.polygons)
BM=bpy.data.materials.new('low'); lo=[]
def new(o,name): q=bpy.data.objects.new(name,o.data.copy()); bpy.context.scene.collection.objects.link(q); [q.data.attributes.remove(a) for a in list(q.data.attributes) if a.name in('wound','blood','hair','sock','lip','pt')]; return q
def dec(o,n):
    bm=bmesh.new(); bm.from_mesh(o.data); bmesh.ops.remove_doubles(bm,verts=bm.verts,dist=2e-5); bm.to_mesh(o.data); bm.free(); k=tris(o)
    if n<k: mod(o,'DECIMATE',ratio=n/k); apply(o)
    return o
def tag(o,g,src): o['low']=g; o['src']='|'.join(s.name for s in src); o.data.materials.clear(); o.data.materials.append(BM); o.data.polygons.foreach_set('use_smooth',[True]*len(o.data.polygons)); lo.append(o); return o
def keep(o,fn):
    P=co(o); k=fn(P); bm=bmesh.new(); bm.from_mesh(o.data); bm.verts.ensure_lookup_table(); bmesh.ops.delete(bm,geom=[bm.verts[i] for i in np.nonzero(~k)[0]],context='VERTS'); bm.to_mesh(o.data); bm.free(); return o
skin=next(o for o in by['skin'] if nm(o)=='skin'); shirt,pants=by['shirt'][0],by['pants'][0]
# skin that nobody can see goes: a coarse copy of the body tells which places are covered
def bvh(os_): V_,F_=[],[]; [ (lambda P,b:(V_.extend(map(tuple,P)),F_.extend(tuple(i+b for i in p.vertices) for p in o.data.polygons)))(co(o),len(V_)) for o in os_ ]; return BVHTree.FromPolygons(V_,F_)
B_=bvh([shirt,pants]+[o for o in by['bootL'] if nm(o)=='boot']+[mirror(o,'mm') for o in by['bootL'] if nm(o)=='boot'])
q=new(skin,'cov'); dec(q,9000); P=co(q); N=normals(q); rng=np.random.default_rng(2); cov=np.zeros(len(P)); K=14
for i,(p,n) in enumerate(zip(P,N)):
    for _ in range(K): d=nrm(n+.75*nrm(rng.normal(size=3))); cov[i]+=B_.ray_cast(Vector(p+n*.001),Vector(d),.16)[0] is not None
cov/=K; from mathutils.kdtree import KDTree
E=np.array([e.vertices[:] for e in q.data.edges]); vis=cov<.93
for _ in range(2): v2=vis.copy(); v2[E[:,0]]|=vis[E[:,1]]; v2[E[:,1]]|=vis[E[:,0]]; vis=v2
kd=KDTree(len(P)); [kd.insert(p,i) for i,p in enumerate(P)]; kd.balance(); bpy.data.objects.remove(q); SP=co(skin); sv=np.array([vis[kd.find(p)[1]] for p in SP]); NZ=h('Neck')[2]; wr=h('LeftHand'); ax=nrm(wr-h('LeftForeArm'))
A=lambda P:P*np.where(P[:,:1]<0,[-1,1,1],1); hand=(A(SP)-wr)@ax>-.012; hand&=np.abs(SP[:,0])>.3; head=SP[:,2]>NZ+.012
print('visible skin',round(sv.mean(),2),round(time.time()-t0))
def piece(m,name,n,g): q=new(skin,name); keep(q,lambda P:m); return tag(dec(q,n),g,[skin]+[o for o in by['skin'] if nm(o)!='skin'] if g=='head' else [skin])
def grow(m,k=2):
    e=np.empty(len(skin.data.edges)*2,np.int32); skin.data.edges.foreach_get('vertices',e); e=e.reshape(-1,2)
    for _ in range(k): a=m.copy(); a[e[:,0]]|=m[e[:,1]]; a[e[:,1]]|=m[e[:,0]]; m=a
    return m
piece(grow(head),'head',1500,'head'); piece(grow(hand),'hands',760,'hand'); piece(sv&~head&~hand,'body',dict(walker=520,runner=700,brute=800)[KIND],'body')
for n_,k in(('eye',44),('teeth',46),('tongue',26)):
    for o in [o for o in by['skin'] if nm(o)==n_]: tag(dec(new(o,n_+'~'),k),'bits',[o])
for o,n in((shirt,950),(pants,900)): q=new(o,o.name+'~'); mod(q,'SMOOTH',iterations=2,factor=.4); apply(q); tag(dec(q,n),o['grp'],[o])
b=join([new(o,'b~') for o in by['bootL'] if nm(o) in('boot','sole','collar')],'boot~'); remesh(b,.006,3); dec(b,270); tag(b,'boot',by['bootL'])
print('low',{o.name:tris(o) for o in lo},sum(tris(o)*(2 if o['low']=='boot' else 1) for o in lo),round(time.time()-t0))
def label(o):
    g=o['low']; L=[]; A_,B,W=h('LeftArm'),h('LeftForeArm'),wr
    for p in o.data.polygons:
        c=np.array(p.center); s=1 if c[0]>0 else -1; a=np.array([abs(c[0]),c[1],c[2]])
        if g=='pants': cy=np.interp(c[2],[.10,.56,1.0],[-.01,-.03,-.01]); L.append((s,bool(c[1]<cy)))
        elif g in('shirt','body','hand'):
            t=(a-A_)@nrm(B-A_)
            if t>.03 and a[0]>.18:
                q=A_ if (a-B)@nrm(W-B)<0 else B; d=nrm((B-A_) if q is A_ else (W-B)); r=(a-q)-d*((a-q)@d); L.append((s,'arm',bool(r[1]<0 if g!='hand' else p.normal[0]*s+p.normal[2]>0)))
            else: L.append((0,bool(c[1]<-.02),int(g=='body')*int(c[2]<.9)*s))
        elif g=='head': L.append(bool(c[1]<h('Head')[1]-.02))
        elif g=='boot': L.append('s' if p.normal[2]<-.7 and c[2]<.04 else bool(c[0]>np.interp(c[1],[-.25,-.1,.08],[.206,.2045,.204])*h('LeftFoot')[0]/.2))
    ids={x:i for i,x in enumerate(dict.fromkeys(L))}; L=[ids[x] for x in L]; bm=bmesh.new(); bm.from_mesh(o.data); bm.faces.ensure_lookup_table()
    for _ in range(5):
        M_=list(L)
        for f_ in bm.faces:
            nb=[L[e.link_faces[0].index if e.link_faces[1] is f_ else e.link_faces[1].index] for e in f_.edges if len(e.link_faces)==2]
            for l_ in set(nb):
                if nb.count(l_)>=2 and l_!=L[f_.index]: M_[f_.index]=l_
        L=M_
    for e in bm.edges: e.seam=bool(len(e.link_faces)==2 and L[e.link_faces[0].index]!=L[e.link_faces[1].index])
    bm.to_mesh(o.data); bm.free()
def edit(o,fn): active(o); bpy.ops.object.mode_set(mode='EDIT'); bpy.ops.mesh.select_all(action='SELECT'); fn(); bpy.ops.object.mode_set(mode='OBJECT')
for o in lo:
    [o.data.uv_layers.remove(u) for u in list(o.data.uv_layers)]; o.data.uv_layers.new(name='UVMap')
    if o['low']=='bits': edit(o,lambda:bpy.ops.uv.smart_project(angle_limit=1.4,island_margin=.002))
    else: label(o); edit(o,lambda:bpy.ops.uv.unwrap(method='ANGLE_BASED',margin=.002))
bpy.ops.object.select_all(action='DESELECT'); [o.select_set(True) for o in lo]; bpy.context.view_layer.objects.active=lo[0]; bpy.ops.object.mode_set(mode='EDIT'); bpy.ops.mesh.select_all(action='SELECT'); bpy.ops.uv.select_all(action='SELECT'); bpy.ops.uv.average_islands_scale(); bpy.ops.object.mode_set(mode='OBJECT')
for o in lo: k=dict(head=2.0,hand=1.15,bits=1.4,boot=.9).get(o['low'],1); u=o.data.uv_layers[0].data; a=np.empty(len(u)*2,np.float32); u.foreach_get('uv',a); u.foreach_set('uv',a*k)
bpy.ops.object.mode_set(mode='EDIT'); bpy.ops.uv.select_all(action='SELECT'); bpy.ops.uv.pack_islands(rotate=True,scale=True,margin_method='FRACTION',margin=.003,shape_method='CONCAVE'); bpy.ops.object.mode_set(mode='OBJECT')
bpy.ops.wm.save_as_mainfile(filepath=HERE+f'/out/low_{KIND}.blend',compress=False); print('uv',round(time.time()-t0),flush=True)
# ---- bake
sc=bpy.context.scene; sc.render.engine='CYCLES'; sc.cycles.device='CPU'; sc.render.threads_mode='FIXED'; sc.render.threads=int(os.environ.get('T','1')); sc.cycles.use_denoising=False; BM.use_nodes=True; q=BM.node_tree.nodes.new('ShaderNodeTexImage'); BM.node_tree.nodes.active=q
if not sc.world: sc.world=bpy.data.worlds.new('w')
sc.world.light_settings.distance=.12
for o in bpy.data.objects:
    if o.type=='MESH': o.hide_render=o not in hi
def emit(ps):
    for M in bpy.data.materials:
        if M is BM or not M.use_nodes: continue
        t=M.node_tree; p=next((n for n in t.nodes if n.type=='BSDF_PRINCIPLED'),None)
        if not p: continue
        o=next(n for n in t.nodes if n.type=='OUTPUT_MATERIAL'); e=t.nodes.new('ShaderNodeEmission'); s=p.inputs['Base Color' if ps=='color' else 'Roughness']
        if s.is_linked: t.links.new(s.links[0].from_socket,e.inputs[0])
        else: v=s.default_value; e.inputs[0].default_value=tuple(v) if hasattr(v,'__len__') else (v,v,v,1)
        M.cycles.emission_sampling='NONE'; t.links.new(e.outputs[0],o.inputs[0])
for ps in('normal','ao','color','rough'):
    img=bpy.data.images.new(ps,SZ,SZ,alpha=True,float_buffer=ps=='normal'); img.colorspace_settings.name='sRGB' if ps=='color' else 'Non-Color'; img.generated_color=(0,0,0,0); q.image=img; sc.cycles.samples=dict(ao=24,normal=5,color=5,rough=2)[ps]
    if ps in('color','rough'): emit(ps)
    for o in lo:
        S_=o['src'].split('|'); o.hide_render=False; bpy.ops.object.select_all(action='DESELECT')
        for x in hi: x.hide_render=x.name not in S_ and ps!='ao'; x.select_set(x.name in S_)
        o.select_set(True); bpy.context.view_layer.objects.active=o; ex=dict(head=.006,hand=.004,bits=.003,body=.008,boot=.010).get(o['low'],.012)
        bpy.ops.object.bake(type=dict(normal='NORMAL',ao='AO').get(ps,'EMIT'),normal_space='TANGENT',use_selected_to_active=True,cage_extrusion=ex,max_ray_distance=ex*2.4,use_cage=True,margin=0,use_clear=False,target='IMAGE_TEXTURES'); o.hide_render=True
    a=np.empty(SZ*SZ*4,np.float32); img.pixels.foreach_get(a); a=a.reshape(SZ,SZ,4)[::-1]; np.save(HERE+f'/out/b_{KIND}_{ps}.npy',a.astype(np.float16)); print(ps,round(float((a[...,3]>.5).mean()),3),round(time.time()-t0),flush=True)
print('ALLDONE')
