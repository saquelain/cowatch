"""modelling helpers: surfaces to project on, straps, soft boxes, curved plates"""
from bl import *
from mathutils.bvhtree import BVHTree
def ss(a,b,x): t=np.clip((np.asarray(x,float)-a)/(b-a),0,1); return t*t*(3-2*t)
def nrm(v): v=np.asarray(v,float); return v/np.maximum(np.linalg.norm(v,axis=-1,keepdims=True),1e-12)
class Surf:
    def __init__(s,o): 
        m=o.evaluated_get(bpy.context.evaluated_depsgraph_get()).data; s.b=BVHTree.FromPolygons([tuple(v.co) for v in m.vertices],[tuple(p.vertices) for p in m.polygons])
    def near(s,p): q=s.b.find_nearest(Vector(p)); return np.array(q[0]),np.array(q[1])
    def ray(s,o,d):
        q=s.b.ray_cast(Vector(o),Vector(nrm(d))); return (None,None) if q[0] is None else (np.array(q[0]),np.array(q[1]))
def grid(nu,nv,fn,closed=False):
    """fn(u,v)->point, u,v in 0..1"""
    V=[fn(i/(nu if closed else nu-1),j/(nv-1)) for j in range(nv) for i in range(nu)]; F=[]
    for j in range(nv-1):
        for i in range(nu if closed else nu-1): a=j*nu+i; b=j*nu+(i+1)%nu; F.append((a,b,b+nu,a+nu))
    return np.array(V),F
def resample(P,n,closed=False,smooth=True):
    P=np.array(P,float)
    if smooth and len(P)>2:
        Q=[]; m=len(P); g=(lambda i:P[i%m]) if closed else (lambda i:P[min(max(i,0),m-1)] if 0<=i<m else (2*P[0]-P[1] if i<0 else 2*P[-1]-P[-2]))
        for i in range(m if closed else m-1):
            a,b,c,d=g(i-1),g(i),g(i+1),g(i+2)
            for t in np.linspace(0,1,16,endpoint=False): Q.append(.5*((2*b)+(-a+c)*t+(2*a-5*b+4*c-d)*t*t+(-a+3*b-3*c+d)*t**3))
        if not closed: Q.append(P[-1])
        P=np.array(Q)
    if closed: P=np.vstack([P,P[:1]])
    L=np.r_[0,np.cumsum(np.linalg.norm(np.diff(P,axis=0),axis=1))]; s=np.linspace(0,L[-1],n+1 if closed else n); R=np.stack([np.interp(s,L,P[:,k]) for k in range(3)],1); return R[:-1] if closed else R
def section(w,t,seg=2,r=None):
    """rounded strip profile, width w along x, from y=0 to y=t"""
    r=min(t*.45,w*.3) if r is None else r; c=[(w/2-r,t-r,0),(-w/2+r,t-r,90),(-w/2+r,r,180),(w/2-r,r,270)]; return np.array([[x+r*math.cos(math.radians(a+90*k/seg)),y+r*math.sin(math.radians(a+90*k/seg))] for x,y,a in c for k in range(seg+1)])
def sweep(P,N,prof,closed=False,cap=True):
    """profile (x across, y out along N) along the path"""
    P=np.asarray(P,float); n=len(P); T=nrm(np.roll(P,-1,0)-np.roll(P,1,0)) if closed else nrm(np.gradient(P,axis=0)); N=np.asarray(N,float); N=nrm(N-(N*T).sum(1)[:,None]*T); B=np.cross(T,N); k=len(prof)
    V=(P[:,None]+prof[None,:,:1]*B[:,None]+prof[None,:,1:]*N[:,None]).reshape(-1,3); F=[]
    for i in range(n if closed else n-1):
        for j in range(k): a=i*k+j; b=i*k+(j+1)%k; c=((i+1)%n)*k; F.append((a,c+j,c+(j+1)%k,b))
    if cap and not closed: F.append(tuple(range(k))); F.append(tuple((n-1)*k+j for j in range(k))[::-1])
    return V,F
def smoothn(N,it=3,closed=False):
    N=np.array(N,float)
    for _ in range(it):
        a=np.roll(N,1,0); b=np.roll(N,-1,0)
        if not closed: a[0]=N[0]; b[-1]=N[-1]
        N=nrm(a+2*N+b)
    return N
def strap(surf,pts,w,t,n=40,closed=False,lift=.001,name='strap',mat=None,seg=2,smooth=True,ns=4):
    P=resample(pts,n,closed,smooth); Q=[];N=[]
    for p in P: q,m=surf.near(p); Q.append(q); N.append(m if np.dot(m,p-q)>=0 or np.linalg.norm(p-q)<.004 else m)
    N=smoothn(N,ns,closed); Q=np.array(Q)
    for _ in range(2):
        a=np.roll(Q,1,0); b=np.roll(Q,-1,0)
        if not closed: a[0]=Q[0]; b[-1]=Q[-1]
        S=(a+2*Q+b)/4; Q=np.where(((S-Q)*N).sum(1)[:,None]>0,S,Q)
    return mesh(name,*sweep(Q+N*lift,N,section(w,t,seg),closed),mat)
def cable(P,r,n=60,k=8,mat=None,closed=False,name='cable'):
    P=resample(P,n,closed); T=np.gradient(P,axis=0); up=np.tile([0,0,1.],(len(P),1)); up[np.abs(nrm(T)[:,2])>.9]=[0,1,0]; a=np.linspace(0,2*np.pi,k,endpoint=False); return mesh(name,*sweep(P,smoothn(np.cross(np.cross(T,up),T),2,closed),np.stack([r*np.cos(a),r*np.sin(a)],1),closed),mat)
def bm_obj(bm,name,mat=None,smooth=True):
    bmesh.ops.recalc_face_normals(bm,faces=bm.faces); m=bpy.data.meshes.new(name); bm.to_mesh(m); bm.free(); o=bpy.data.objects.new(name,m); bpy.context.scene.collection.objects.link(o)
    if mat: m.materials.append(mat)
    if smooth: m.polygons.foreach_set('use_smooth',[True]*len(m.polygons))
    return o
def poly(pts,depth,bevel=.002,seg=2,name='poly',mat=None,holes=()):
    """outline in xz, thickness along y from 0 to -depth (towards the viewer in front)"""
    bm=bmesh.new(); f=bm.faces.new([bm.verts.new((x,0,z)) for x,z in pts]); e=bmesh.ops.extrude_face_region(bm,geom=[f]); bmesh.ops.translate(bm,verts=[v for v in e['geom'] if isinstance(v,bmesh.types.BMVert)],vec=(0,-depth,0))
    if bevel: bmesh.ops.bevel(bm,geom=[x for x in bm.edges if len(x.link_faces)==2 and x.calc_face_angle(0)>.6],offset=bevel,segments=seg,profile=.6,affect='EDGES',clamp_overlap=True)
    return bm_obj(bm,name,mat)
def rrect(w,h,r,seg=4,cx=0,cz=0):
    r=min(r,w/2-1e-5,h/2-1e-5); return [(cx+sx*(w/2-r)+r*math.cos(math.radians(a+90*k/seg)),cz+sz*(h/2-r)+r*math.sin(math.radians(a+90*k/seg))) for sx,sz,a in ((1,1,0),(-1,1,90),(-1,-1,180),(1,-1,270)) for k in range(seg+1)]
def soft(w,d,h,r=.008,puff=.004,n=(10,5,12),name='soft',mat=None,taper=0):
    """stuffed fabric box: width x, depth y (towards -y), height z, origin back centre"""
    bm=bmesh.new(); bmesh.ops.create_cube(bm,size=1); bmesh.ops.subdivide_edges(bm,edges=bm.edges[:],cuts=max(n)//1 if False else 9,use_grid_fill=True)
    for v in bm.verts:
        p=np.array(v.co)*2; e=6; q=np.abs(p); m=(q**e).sum()**(1/e); s=1 if m==0 else q.max()/m; p=p*(1-(1-s)*1.0); bx=(1-p[0]**2); bz=(1-p[2]**2); by=(1-p[1]**2)
        v.co=(p[0]*(w/2)*(1-taper*(p[2]*.5+.5))+np.sign(p[0])*puff*by*bz*.6,-(p[1]*.5+.5)*d-(puff*bx*bz*1.6 if p[1]>0 else 0),p[2]*h/2+np.sign(p[2])*puff*.3*bx*by)
    return bm_obj(bm,name,mat)
def cyl(r,h,axis='z',n=24,bevel=.001,name='cyl',mat=None,r2=None):
    bm=bmesh.new(); bmesh.ops.create_cone(bm,cap_ends=True,segments=n,radius1=r,radius2=r if r2 is None else r2,depth=h)
    if bevel: bmesh.ops.bevel(bm,geom=[e for e in bm.edges if len(e.link_faces)==2 and e.calc_face_angle(0)>.8],offset=bevel,segments=2,profile=.6,affect='EDGES')
    R={'z':Matrix.Identity(4),'x':Matrix.Rotation(math.pi/2,4,'Y'),'y':Matrix.Rotation(math.pi/2,4,'X')}[axis]; bm.transform(R); return bm_obj(bm,name,mat)
def frame(p,n,up=(0,0,1)):
    """matrix putting local -y on n, local z near up, origin at p"""
    n=nrm(n); y=-n; z=nrm(np.array(up,float)-np.dot(up,n)*n); x=np.cross(y,z); M=np.eye(4); M[:3,0]=x; M[:3,1]=y; M[:3,2]=z; M[:3,3]=p; return Matrix(M)
def put(o,M): o.data.transform(M if isinstance(M,Matrix) else Matrix(M)); o.data.update(); return o
def tr(x=0,y=0,z=0): return Matrix.Translation((x,y,z))
def join(os_,name=None):
    os_=[o for o in os_ if o]
    for o in os_:
        if o.modifiers: apply(o)
    active(os_[0]); [o.select_set(True) for o in os_]; bpy.ops.object.join(); o=os_[0]
    if name: o.name=name
    return o
def mirror(o,name): 
    m=o.data.copy(); q=bpy.data.objects.new(name,m); bpy.context.scene.collection.objects.link(q); m.transform(Matrix.Scale(-1,4,(1,0,0))); m.flip_normals(); return q
def remesh(o,vox,smooth=6,fac=.5):
    mod(o,'REMESH',mode='VOXEL',voxel_size=vox,use_smooth_shade=True); 
    if smooth: mod(o,'SMOOTH',iterations=smooth,factor=fac)
    return apply(o)
def normals(o): a=np.empty(len(o.data.vertices)*3,np.float32); o.data.vertex_normals.foreach_get('vector',a); return a.reshape(-1,3).astype(float)
def displace(o,d): setco(o,co(o)+normals(o)*np.asarray(d)[:,None]); return o

def palette(team):
    pal=dict(skin=((.42,.27,.2),.5,0),eye=((.8,.8,.8),.1,0),knit=((.028,.030,.034),.95,0),paint=((.075,.085,.09),.6,0),rubber=((.02,.02,.02),.7,0),foam=((.02,.02,.02),1,0),loop=((.055,.062,.066),1,0),plastic=((.025,.026,.028),.45,0),hole=((.004,.004,.004),1,0),metal=((.25,.25,.25),.35,1),nylon=((.060,.068,.070),.85,0),web=((.05,.056,.058),.8,0),thread=((.10,.11,.11),.8,0),zip=((.02,.02,.02),.6,0),patch=((.35,.34,.30),.9,0),team=((.03,.10,.18),.9,0),ink=((.02,.02,.02),.9,0),glow=((.10,.30,.10),.3,0),brass=((.6,.42,.18),.3,1),cord=((.03,.03,.03),.8,0),lens=((.02,.05,.04),.05,.3),smoke=((.012,.013,.015),.04,0))
    pal['suede']=((.075,.068,.060),.9,0); pal['glove']=((.05,.052,.054),.85,0); pal['shell']=((.02,.02,.022),.45,0); pal['shirt']=((.075,.09,.105),.88,0); pal['pants']=((.10,.115,.125),.88,0); pal['red']=((.35,.03,.02),.8,0); pal['gun']=((.05,.052,.056),.4,.6); pal['pad']=((.045,.048,.05),.55,0)
    pal['hair']=((.022,.014,.009),.9,0); pal['cap']=((.11,.085,.05),.9,0); pal['frame']=((.02,.02,.02),.35,0); pal['scarf']=((.20,.15,.095),.95,0); pal['pack']=((.115,.10,.066),.88,0); pal['bottle']=((.10,.11,.07),.4,0); pal['leather']=((.075,.04,.02),.6,0)
    if team==2: pal.update(shirt=((.105,.105,.062),.9,0),pants=((.235,.18,.115),.9,0),nylon=((.085,.082,.050),.88,0),web=((.075,.070,.043),.85,0),thread=((.16,.14,.09),.8,0),loop=((.09,.085,.055),1,0),glove=((.10,.065,.036),.85,0),shell=((.045,.032,.022),.5,0),suede=((.19,.125,.07),.92,0),team=((.42,.10,.02),.9,0),pad=((.07,.065,.045),.6,0),paint=((.11,.10,.06),.7,0),knit=((.05,.045,.035),.95,0),cord=((.09,.08,.05),.8,0))
    return {k:principled(k,*v) for k,v in pal.items()}
