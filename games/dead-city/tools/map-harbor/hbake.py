"""hbake.py sky|sun|ao <size> <samples> [threads]: light on every surface -> b_<kind>.npy"""
import sys,os; sys.path.insert(0,os.environ.get('MAPKIT',os.path.join(os.path.dirname(os.path.abspath(__file__)),'../map')))
import bpy,numpy as np,pickle,time
from hsky import SUN,SUNC,SUNI
from hfin import PROPS,rd
K,SZ,SPP=sys.argv[1],int(sys.argv[2]),int(sys.argv[3]); TH=int(sys.argv[4]) if len(sys.argv)>4 else 2; t0=time.time(); bpy.ops.wm.read_factory_settings(use_empty=True); sc=bpy.context.scene; sc.render.engine='CYCLES'; cy=sc.cycles; cy.device='CPU'; cy.samples=SPP; cy.use_adaptive_sampling=False; cy.max_bounces=5; cy.diffuse_bounces=5; cy.sample_clamp_indirect=6; cy.seed=11; sc.render.threads_mode='FIXED'; sc.render.threads=TH; cy.use_denoising=False
M=pickle.load(open('mesh.pkl','rb')); L=pickle.load(open('uv1.pkl','rb')); img=bpy.data.images.new('L',SZ,SZ,alpha=False,float_buffer=True); img.colorspace_settings.name='Non-Color'; MT={}
def tex(m):
    if m.startswith('prop-'):
        p=os.path.abspath(f'tex/{m}_c.jpg')
        if not os.path.exists(p): j,b=rd(PROPS+f'{m}.glb'); v=j['bufferViews'][j['images'][0]['bufferView']]; open(p,'wb').write(b[v.get('byteOffset',0):v.get('byteOffset',0)+v['byteLength']])
        return p
    return os.path.abspath('tex/decals_c.png' if m in('decals','grass','puddle') else f'tex/{m}_c.jpg')
def mat(m):
    if m in MT: return MT[m]
    a=bpy.data.materials.new(m); a.use_nodes=True; N=a.node_tree.nodes; K_=a.node_tree.links; N.clear(); o=N.new('ShaderNodeOutputMaterial'); d=N.new('ShaderNodeBsdfDiffuse'); c=N.new('ShaderNodeVertexColor'); c.layer_name='c'
    if m!='glass':
        t=N.new('ShaderNodeTexImage'); t.image=bpy.data.images.load(tex(m),check_existing=True); u=N.new('ShaderNodeUVMap'); u.uv_map='a'; K_.new(u.outputs[0],t.inputs[0]); x=N.new('ShaderNodeMix'); x.data_type='RGBA'; x.blend_type='MULTIPLY'; x.inputs[0].default_value=1; K_.new(t.outputs[0],x.inputs[6]); K_.new(c.outputs[0],x.inputs[7]); K_.new(x.outputs[2],d.inputs[0])
    else: K_.new(c.outputs[0],d.inputs[0])
    K_.new(d.outputs[0],o.inputs[0]); b=N.new('ShaderNodeTexImage'); b.image=img; b.name='bake'; N.active=b; b.select=True; MT[m]=a; return a
obs=[]
for (o,m),(r,ix,uv) in L.items():
    g=M[o][m]; v=g['v'][r]; me=bpy.data.meshes.new(o+m); n=len(ix); me.vertices.add(len(v)); me.vertices.foreach_set('co',np.stack([v[:,0],-v[:,2],v[:,1]],1).ravel()); me.loops.add(n*3); me.loops.foreach_set('vertex_index',ix.astype('i4').ravel()); me.polygons.add(n); me.polygons.foreach_set('loop_start',np.arange(0,n*3,3,dtype='i4')); f=ix.ravel()
    a=me.uv_layers.new(name='a'); q=g['uv'][r][f].copy(); q[:,1]=1-q[:,1]; a.data.foreach_set('uv',q.astype('f4').ravel()); b=me.uv_layers.new(name='b'); q=uv[f].copy(); q[:,1]=1-q[:,1]; b.data.foreach_set('uv',q.astype('f4').ravel()); c=me.color_attributes.new('c','FLOAT_COLOR','POINT'); c.data.foreach_set('color',np.c_[g['c'][r],np.ones(len(r))].astype('f4').ravel()); me.update(); me.validate(); me.polygons.foreach_set('use_smooth',np.ones(len(me.polygons),bool)); nn=g['n'][r]; me.normals_split_custom_set_from_vertices(np.stack([nn[:,0],-nn[:,2],nn[:,1]],1).tolist()); me.materials.append(mat(m)); ob=bpy.data.objects.new(o+'-'+m,me); sc.collection.objects.link(ob); me.uv_layers.active=me.uv_layers['b']; obs.append(ob)
    if m in('decals','grass','puddle') or o.startswith('gate'): ob.visible_diffuse=ob.visible_shadow=ob.visible_glossy=ob.visible_transmission=False
w=bpy.data.worlds.new('w'); sc.world=w; w.use_nodes=True; bg=w.node_tree.nodes['Background'] if 'Background' in w.node_tree.nodes else w.node_tree.nodes.new('ShaderNodeBackground')
if K=='sky':
    e=w.node_tree.nodes.new('ShaderNodeTexEnvironment'); s=np.load('sky.npy')[::-1]; im=bpy.data.images.new('sky',s.shape[1],s.shape[0],float_buffer=True); im.colorspace_settings.name='Non-Color'; im.pixels.foreach_set(np.dstack([s,np.ones(s.shape[:2])]).astype('f4').ravel()); e.image=im; w.node_tree.links.new(e.outputs[0],bg.inputs[0]); bg.inputs[1].default_value=1.
else:
    bg.inputs[1].default_value=0.; l=bpy.data.lights.new('s','SUN'); l.energy=SUNI; l.color=SUNC; l.angle=.02; lo=bpy.data.objects.new('s',l); from mathutils import Vector; lo.rotation_euler=Vector((SUN[0],-SUN[2],SUN[1])).to_track_quat('Z','Y').to_euler(); sc.collection.objects.link(lo)
for o in obs: o.select_set(True)
bpy.context.view_layer.objects.active=obs[0]; b=sc.render.bake; b.use_pass_color=False; b.use_pass_direct=K=='sky'; b.use_pass_indirect=True; b.margin=4; b.margin_type='EXTEND'; b.use_clear=True; b.target='IMAGE_TEXTURES'; print('ready',round(time.time()-t0),'s',flush=True); w.light_settings.distance=1.6
if K=='ao': bpy.ops.object.bake(type='AO',use_clear=True,margin=4)
else: bpy.ops.object.bake(type='DIFFUSE',pass_filter={'DIRECT','INDIRECT'} if K=='sky' else {'INDIRECT'},use_clear=True,margin=4)
p=np.empty(SZ*SZ*4,'f4'); img.pixels.foreach_get(p); p=p.reshape(SZ,SZ,4)[::-1,:,:3]; np.save(f'b_{K}.npy',p); print(K,SZ,SPP,'done',round(time.time()-t0),'s mean',p.mean((0,1)),'p99',np.percentile(p,99),flush=True)
