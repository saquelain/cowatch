from kit import *; import man; from man import V,F,G,h,t,DOM
FING=('Index','Middle','Ring','Pinky')
def build(M):
    """left glove"""
    b=[i for i,g in enumerate(G) if g=='body']; keep=lambda q:all(V[i][0]>.3 and DOM[i].startswith('Left') and ('Hand' in DOM[i] or 'ForeArm' in DOM[i]) for i in q); v,f,ix=sub(V,F,G,lambda i:G[i]=='body' and keep(F[i])); W_=h('LeftHand'); ax=nrm(h('LeftForeArm')-W_)
    # cut 5.5 cm above the wrist
    v2,f2,_=sub(v,f,None,lambda i:all((v[j]-W_)@ax<.058 for j in f[i])); o=mesh('glove',v2,f2,M['glove']); mod(o,'SUBSURF',levels=2); apply(o)
    mod(o,'SMOOTH',iterations=10,factor=.5); apply(o); s=(co(o)-W_)@ax; displace(o,.0021+.0022*ss(-.005,.03,s)); mod(o,'SOLIDIFY',thickness=.0016,offset=-1); apply(o); remesh(o,.0013,7,.5)
    P=co(o); N=normals(o); d=np.zeros(len(P)); mid=h('LeftHandMiddle1'); ind=h('LeftHandIndex1'); pin=h('LeftHandPinky1'); fwd=nrm(mid-W_); lat=nrm(ind-pin); back=nrm(np.cross(lat,fwd)); 
    if back@N[np.argmax((P-mid)@np.array([0,0,1.]))]<0 and back[2]<0: back=-back
    back=back if back[0]+back[2]>0 else -back
    X=(P-W_)@fwd; Y=(P-(ind+pin)/2)@lat; Z=N@back
    # finger creases and pads from the joint positions
    for fn in FING:
        a,b_,c,e=h(f'LeftHand{fn}1'),h(f'LeftHand{fn}2'),h(f'LeftHand{fn}3'),t(f'LeftHand{fn}3')
        for p,q,wd in ((b_,nrm(c-a),.0016),(c,nrm(e-b_),.0014)):
            r=np.linalg.norm(P-p,axis=1); u=(P-p)@q; near=r<.016
            for k in (-.0032,0,.0032): d-=near*.0007*np.exp(-((u-k)/.0009)**2)*ss(-.1,.5,Z)
        r=(P-a)@nrm(b_-a); L=np.linalg.norm(b_-a); rad=np.linalg.norm(P-a-r[:,None]*nrm(b_-a),axis=1); seg=(r>.010)&(r<L-.005)&(rad<.014); d+=.0014*seg*ss(.35,.5,Z)
        r=(P-b_)@nrm(c-b_); L=np.linalg.norm(c-b_); rad=np.linalg.norm(P-b_-r[:,None]*nrm(c-b_),axis=1); seg=(r>.0055)&(r<L-.005)&(rad<.0125); d+=.001*seg*ss(.35,.5,Z)
    # palm patch and back panel seams
    palm=ss(.2,.35,-Z)*ss(.012,.0135,X)*ss(.092,.0905,X); d+=.0009*palm
    s=(P-W_)@ax; d+=.0008*ss(.0,.0012,s)
    tex=.00010*np.sin(P@fwd*2600)*np.sin(P@lat*2600)*(1-palm)*(X>0); displace(o,d+tex)
    bm=bmesh.new(); bm.from_mesh(o.data); bmesh.ops.bisect_plane(bm,geom=bm.verts[:]+bm.edges[:]+bm.faces[:],plane_co=tuple(W_+ax*.045),plane_no=tuple(ax),clear_outer=True); bm.to_mesh(o.data); bm.free(); out=[o]; S=Surf(o)
    # moulded knuckle guard over the four knuckles
    K=[h(f'LeftHand{x}1') for x in FING]; 
    def dorsal(p): q,n=S.ray(p+back*.05,-back); return (p+back*.012,back) if q is None else (q,n)
    line=resample([K[0]+lat*.005]+K+[K[3]-lat*.004],33); rows=[]; offs=np.linspace(-.017,.011,13); Q=np.array([[dorsal(p+fwd*o_)[0] for p in line] for o_ in offs]); H=(Q@back); H=np.where(H<np.median(H,0,keepdims=True)-.006,np.median(H,0,keepdims=True),H)
    for _ in range(10): E=np.pad(H,1,mode='edge'); H=(E[:-2,1:-1]+E[2:,1:-1]+E[1:-1,:-2]+E[1:-1,2:]+2*H)/6
    Q=Q-(Q@back)[...,None]*back+H[...,None]*back+back*.0008
    for j,off in enumerate(offs):
        for i,p in enumerate(line):
            q=Q[j,i]; u=i/32; w=off; bump=.0026*max(0,math.cos((u*4-.5-math.floor(u*4-.0001+0))*math.pi)) if True else 0; edge=min(1,min(j,12-j)/2.)*min(1,min(i,32-i)/2.); rows.append(q+back*(-.001+edge*(.0042+bump*math.exp(-((off+.002)/.007)**2))))
    F_=[(j*33+i,j*33+i+1,(j+1)*33+i+1,(j+1)*33+i) for j in range(12) for i in range(32)]; g=mesh('knuckle',rows,F_,M['shell']); mod(g,'SUBSURF',levels=1); apply(g); 
    if np.mean(normals(g)@back)<0: g.data.flip_normals()
    out.append(g)
    # wrist strap with pull tab
    ring=[]; cx=W_+ax*.022; u1=nrm(np.cross(ax,[0,0,1.])); u2=np.cross(ax,u1)
    for a in np.linspace(0,2*np.pi,24,endpoint=False): q=u1*math.cos(a)+u2*math.sin(a); p,n=S.ray(cx+q*.08,-q); ring.append(p if p is not None else cx+q*.03)
    out.append(strap(S,ring,.024,.0022,60,True,.0003,'wriststrap',M['nylon'],ns=6)); S2=Surf(join([o]+[out[-1]]) if False else out[-1])
    tab=[]
    for a in np.linspace(-.9,.55,9): q=back*math.cos(a)+np.cross(ax,back)*math.sin(a); p,n=S2.ray(cx+q*.08,-q); tab.append(p if p is not None else cx+q*.034)
    out.append(strap(S2,tab,.019,.0018,20,False,.0002,'tab',M['patch'])); return out
if __name__=='__main__':
    reset(); studio(20); M={k:principled(k,c,r,m) for k,c,r,m in (('glove',(.075,.07,.06),.85,0),('shell',(.02,.02,.022),.45,0),('nylon',(.03,.03,.03),.8,0),('patch',(.09,.085,.07),.95,0))}
    L=build(M); print(sum(len(o.data.vertices) for o in L)); c=(.565,-.27,1.09)
    for i,(y,p) in enumerate(((40,45),(110,20),(-40,-10))): shot(f'pic/h{i}.png',y,p,.75,c,size=(700,700),lens=85)
    sheet('pic/s.png',[f'pic/h{i}.png' for i in range(3)],700)
