import bpy,bmesh,math,numpy as np,os,sys
from mathutils import Vector,Matrix
HERE=os.path.dirname(os.path.abspath(__file__)); sys.path.insert(0,HERE)
def reset(): bpy.ops.wm.read_factory_settings(use_empty=True)
def mesh(name,V,F,mat=None,smooth=True,col=None):
    m=bpy.data.meshes.new(name); m.from_pydata([tuple(v) for v in V],[],[list(f) for f in F]); m.update(); o=bpy.data.objects.new(name,m); (col or bpy.context.scene.collection).objects.link(o)
    if mat: m.materials.append(mat)
    if smooth: m.polygons.foreach_set('use_smooth',[True]*len(m.polygons))
    return o
def co(o,ev=False):
    m=o.evaluated_get(bpy.context.evaluated_depsgraph_get()).data if ev else o.data; a=np.empty(len(m.vertices)*3,np.float32); m.vertices.foreach_get('co',a); return a.reshape(-1,3).astype(float)
def setco(o,V): o.data.vertices.foreach_set('co',np.asarray(V,np.float32).ravel()); o.data.update()
def sub(V,F,G,keep):
    """part of a mesh: keep(face index) -> new V, F, old index"""
    K=[f for i,f in enumerate(F) if keep(i)]; u=sorted({i for f in K for i in f}); r={a:b for b,a in enumerate(u)}; return V[u],[[r[i] for i in f] for f in K],np.array(u)
def mod(o,kind,**k):
    m=o.modifiers.new(kind.lower(),kind)
    for a,b in k.items(): setattr(m,a,b)
    return m
def active(o):
    for x in bpy.context.view_layer.objects: x.select_set(False)
    bpy.context.view_layer.objects.active=o; o.select_set(True)
def apply(o):
    d=bpy.context.evaluated_depsgraph_get(); m=bpy.data.meshes.new_from_object(o.evaluated_get(d)); o.modifiers.clear(); o.data=m; return o
def principled(name,color=(.5,.5,.5),rough=.7,metal=0,**k):
    m=bpy.data.materials.new(name); m.use_nodes=True; p=next(n for n in m.node_tree.nodes if n.type=='BSDF_PRINCIPLED'); p.inputs['Base Color'].default_value=(*color,1); p.inputs['Roughness'].default_value=rough; p.inputs['Metallic'].default_value=metal
    for a,b in k.items(): p.inputs[a.replace('_',' ')].default_value=b
    return m
def studio(samples=24):
    s=bpy.context.scene; s.render.engine='CYCLES'; s.cycles.device='CPU'; s.cycles.samples=samples; s.cycles.use_denoising=True; s.render.threads_mode='FIXED'; s.render.threads=int(os.environ.get('T','4')); s.view_settings.view_transform='AgX'; s.cycles.max_bounces=4
    w=bpy.data.worlds.new('w'); s.world=w; w.use_nodes=True; b=next(n for n in w.node_tree.nodes if n.type=='BACKGROUND'); b.inputs[0].default_value=(.42,.45,.48,1); b.inputs[1].default_value=.55
    def area(loc,size,power,col=(1,1,1)):
        l=bpy.data.lights.new('l','AREA'); l.size=size; l.energy=power; l.color=col; o=bpy.data.objects.new('l',l); s.collection.objects.link(o); o.location=loc; o.rotation_euler=(Vector((0,0,.1))-Vector(loc)).to_track_quat('-Z','Y').to_euler()
    area((-2.2,-2.6,2.4),1.1,150,(1,.95,.88)); area((2.8,-1.2,1.2),1.6,45,(.85,.92,1)); area((1.2,2.8,2.2),1.0,130,(.9,.95,1))
def shot(path,yaw=0,pitch=0,dist=3.4,at=(0,0,.05),size=(700,1000),lens=70):
    """yaw 0 = from the front, positive turns the camera to the figure's left"""
    s=bpy.context.scene; c=bpy.data.objects.get('cam')
    if not c: c=bpy.data.objects.new('cam',bpy.data.cameras.new('cam')); s.collection.objects.link(c); s.camera=c
    c.data.lens=lens; y,p=math.radians(yaw),math.radians(pitch); a=Vector(at); c.location=a+Vector((math.sin(y)*math.cos(p),-math.cos(y)*math.cos(p),math.sin(p)))*dist; c.rotation_euler=(a-c.location).to_track_quat('-Z','Y').to_euler(); c.data.clip_start=.01
    s.render.resolution_x,s.render.resolution_y=size; s.render.resolution_percentage=100; s.render.filepath=os.path.join(HERE,path); s.render.image_settings.file_format='PNG'; bpy.ops.render.render(write_still=True)
def sheet(out,files,h=700):
    from PIL import Image
    I=[Image.open(os.path.join(HERE,f)).convert('RGB') for f in files]; I=[i.resize((int(i.width*h/i.height),h)) for i in I]; W=Image.new('RGB',(sum(i.width for i in I),h)); x=0
    for i in I: W.paste(i,(x,0)); x+=i.width
    W.save(os.path.join(HERE,out))
