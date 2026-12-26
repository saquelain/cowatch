from kit import *; import man; from man import V,F,G,h,DOM
def build(M):
    """left boot, high detail. M: material dict. returns list of objects"""
    v,f,ix=sub(V,F,G,lambda i:G[i]=='helper-tights'); keep=lambda q:all(v[i][0]>0 and v[i][2]<.34 for i in q); fv,ff,_=sub(v,f,None,lambda i:keep(f[i])); o=mesh('boot',fv,ff,M['suede']); mod(o,'SUBSURF',levels=2); apply(o)
    P=co(o); N=normals(o); y=P[:,1]; z=P[:,2]; toe=ss(-.12,-.20,y); P+=N*(.0085+.0035*ss(.12,.24,z)-.001*toe)[:,None]; P[:,2]+=.006*toe*ss(.03,.06,P[:,2]); setco(o,P); mod(o,'SOLIDIFY',thickness=.006,offset=-1); apply(o); remesh(o,.0024,14,.5)
    P=co(o); P[:,2]=np.maximum(P[:,2],.0215); setco(o,P); mod(o,'SUBSURF',levels=1); apply(o); P=co(o); N=normals(o); x,y,z=P.T
    # centre line of the foot and leg, for left/right of the tongue
    cx=np.interp(y,[-.25,-.166,-.05,.05],[h('LeftFoot')[0]+.002,.201,.203,.206]); cx=np.where(z>.12,np.interp(z,[.12,.34],[.203,.19]),cx); side=np.abs(x-cx); front=(N[:,1]<.1)
    s=np.where(z<.115,ss(-.165,-.10,y)*.5,.5+.5*ss(.115,.25,z)); tongue=(side<.019+.003*s)&(((y<-.06)&(y>-.158)&(z>.06))|((z>.10)&(N[:,1]<-.25)))
    d=np.zeros(len(P)); d-=.0022*(1-ss(0,.0022,np.abs(side-(.021+.003*s))-.0)*1)*(((y>-.158)&(z>.075)&(N[:,1]<.2))|((z>.1)&(N[:,1]<-.1)))*0
    cap=ss(-.168,-.1705,y+.12*(z-.05)); d+=.0016*cap; heel=ss(.012,.0145,y+.35*(z-.06))*ss(.112,.1095,z); d+=.0016*heel
    eye=(side>.021+.003*s)&(side<.040+.002*s)&(((y>-.160)&(y<-.045)&(z>.055)&(z<.135))|((z>=.115)&(N[:,1]<.35))); d+=.0015*eye; d-=.002*tongue
    collar=ss(.262,.268,z); 
    rnd=np.sin(x*310)*np.sin(y*290+1)*np.sin(z*270+2)*.00012; displace(o,d+rnd); mod(o,'SMOOTH',iterations=1,factor=.4); apply(o)
    # trim the top
    bm=bmesh.new(); bm.from_mesh(o.data); bmesh.ops.bisect_plane(bm,geom=bm.verts[:]+bm.edges[:]+bm.faces[:],plane_co=(0,0,.262),plane_no=(0,-.18,1),clear_outer=True); bm.to_mesh(o.data); bm.free()
    out=[o]; S=Surf(o)
    # padded collar
    ring=[]; c=np.array([.196,.0,.26])
    for a in np.linspace(0,2*np.pi,28,endpoint=False):
        q=np.array([math.cos(a),math.sin(a),0]); p,n=S.ray(c+q*.2+[0,0,-.007+q[1]*.009],-q); p is not None and ring.append(p)
    ring=resample(ring,72,True); cr=nrm((ring-ring.mean(0))*[1,1,0]); k=np.linspace(0,2*np.pi,12,endpoint=False); out.append(mesh('collar',*sweep(ring-cr*.0015,cr,np.stack([.0125*np.sin(k),.0052*np.cos(k)],1),True),M['nylon']))
    # sole: outline from the boot itself
    Q=co(o); low=Q[(Q[:,2]<.042)]; ctr=low.mean(0)[:2]; ang=np.arctan2(low[:,1]-ctr[1],low[:,0]-ctr[0]); R=np.linalg.norm(low[:,:2]-ctr,axis=1); K=96; prof=[]
    for a in np.linspace(-np.pi,np.pi,K,endpoint=False): m=np.abs((ang-a+np.pi)%(2*np.pi)-np.pi)<.05; prof.append(R[m].max())
    prof=np.array(prof)
    for _ in range(5): prof=(np.roll(prof,1)+2*prof+np.roll(prof,-1))/4
    A=np.linspace(-np.pi,np.pi,K,endpoint=False); out2=np.stack([ctr[0]+prof*np.cos(A),ctr[1]+prof*np.sin(A)],1); nn=np.stack([np.cos(A),np.sin(A)],1)
    lay=[(-.001,.0),(.0012,.0025),(.0012,.012),(-.0006,.0135),(-.0006,.0155),(.0022,.017),(.0032,.028),(.0026,.0315),(.0005,.0335),(-.008,.034)]
    Vv=[];Ff=[]; toeup=lambda y:.010*ss(-.17,-.235,y)
    for e,zz in lay:
        for q,m in zip(out2,nn): p=q+m*e; Vv.append((p[0],p[1],zz+toeup(p[1])*(1-zz/.06)))
    for j in range(len(lay)-1):
        for i in range(K): a=j*K+i; b=j*K+(i+1)%K; Ff.append((a,b,b+K,a+K))
    Ff.append(tuple(range(K))[::-1]); out.append(mesh('sole',Vv,Ff,M['rubber']))
    # side lugs
    for i in range(0,K,3):
        q=out2[i]; m=nn[i]
        if -.075<q[1]<-.02: continue
        g=poly(rrect(.0085,.0105,.0015,2),.0035,.0008,1,'lug',M['rubber']); put(g,frame((q[0]+m[0]*.0003,q[1]+m[1]*.0003,.0062+toeup(q[1])),(m[0],m[1],0))); out.append(g)
    # eyelets and laces
    pairs=[]; path=[(-.148,.0),(-.130,0),(-.112,0),(-.094,0)]; 
    def pt(sd,k):
        if k<4: y0=[-.146,-.128,-.110,-.092][k]; p,n=S.ray((.202+sd*.029,y0-.02,.30),(0,.10,-1))
        else: z0=[.150,.176,.202,.228][k-4]; xc=np.interp(z0,[.12,.34],[.203,.19]); p,n=S.ray((xc+sd*.030,-.35,z0),(0,1,0))
        return p,n
    for k in range(8): pairs.append([pt(-1,k),pt(1,k)])
    for k,pr in enumerate(pairs):
        for p,n in pr:
            t=bpy.ops.mesh.primitive_torus_add(major_radius=.0036,minor_radius=.0012,major_segments=16,minor_segments=8); g=bpy.context.object; g.data.materials.append(M['metal']); put(g,frame(p+n*.0006,n)@Matrix.Rotation(math.pi/2,4,'X')); g.data.polygons.foreach_set('use_smooth',[True]*len(g.data.polygons)); out.append(g)
    def over(a,b,na,nb,lift):
        L=[]; 
        for t in np.linspace(0,1,9): p=a*(1-t)+b*t; n=nrm(na*(1-t)+nb*t); q,m=S.near(p); L.append(q+nrm(n)*(.0016+lift*math.sin(math.pi*t)) if np.dot(p-q,n)<.0016 else p+n*lift*math.sin(math.pi*t))
        return L
    for k in range(7):
        (a,na),(b,nb)=pairs[k]; (c1,nc),(d1,nd)=pairs[k+1]; out.append(cable(over(a,d1,na,nd,.0025),.0016,22,7,M['cord'])); out.append(cable(over(b,c1,nb,nc,.0042),.0016,22,7,M['cord']))
    (a,na),(b,nb)=pairs[0]; out.append(cable(over(a,b,na,nb,.002),.0016,18,7,M['cord'])); (a,na),(b,nb)=pairs[7]; mid=(a+b)/2+(na+nb)/2*.006
    for sd in (-1,1): out.append(cable([mid,mid+[sd*.014,-.006,.004],mid+[sd*.024,-.004,-.010],mid+[sd*.012,-.005,-.006],mid],.0015,26,7,M['cord'])); out.append(cable([mid,mid+[sd*.006,-.007,-.012],mid+[sd*.012,-.003,-.034]],.0015,16,7,M['cord']))
    out.append(cable([mid+[-.004,-.002,0],mid+[.004,-.002,0]],.0035,6,8,M['cord']))
    return out
if __name__=='__main__':
    reset(); studio(20); M={k:principled(k,c,r,m) for k,c,r,m in (('suede',(.11,.085,.06),.9,0),('nylon',(.05,.05,.05),.8,0),('rubber',(.025,.025,.025),.65,0),('metal',(.3,.3,.3),.35,1),('cord',(.09,.07,.05),.9,0))}
    L=build(M); print(sum(len(o.data.vertices) for o in L)); d=np.load('out/pants.npz'); o=mesh('p',d['v'],d['f'],principled('pants',(.16,.17,.15),.85)); mod(o,'SUBSURF',levels=1,render_levels=1)
    c=(.2,-.07,.13)
    for i,(y,p) in enumerate(((-50,15),(35,35),(140,10))): shot(f'pic/b{i}.png',y,p,.95,c,size=(700,700))
    sheet('pic/s.png',[f'pic/b{i}.png' for i in range(3)],700)
