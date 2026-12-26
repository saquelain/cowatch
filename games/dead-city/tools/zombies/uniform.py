"""trousers and shirt with sewn details, from the simulated cloth"""
from kit import *; import man; from man import h
def groove(d,w=.0011,depth=.0011): return -depth*np.exp(-(d/w)**2)+depth*.55*np.exp(-((np.abs(d)-w*2.6)/(w*1.3))**2)
def rbox(x,y,cx,cy,w,hh,r): qx=np.abs(x-cx)-(w/2-r); qy=np.abs(y-cy)-(hh/2-r); return np.hypot(np.maximum(qx,0),np.maximum(qy,0))+np.minimum(np.maximum(qx,qy),0)-r
def pants(M,levels=2,detail=True):
    d_=np.load(os.path.join(HERE,'out/pants.npz')); o=mesh('pants',d_['v'],d_['f'],M['pants']); bm=bmesh.new(); bm.from_mesh(o.data); bmesh.ops.delete(bm,geom=[v for v in bm.verts if v.co.z>1.137],context='VERTS'); bm.to_mesh(o.data); bm.free(); mod(o,'SMOOTH',iterations=2,factor=.4); mod(o,'SUBSURF',levels=levels); apply(o)
    if not detail: return o
    P=co(o); x,y,z=P.T; sd=np.where(x>0,1,-1); cx=np.interp(z,[.10,.56,.80,1.0,1.14],[.204,.158,.130,.100,.03]); cy=np.interp(z,[.10,.56,1.0],[-.01,-.03,-.01]); X=sd*x-cx; Y=-(y-cy); a=np.degrees(np.arctan2(X,Y)); r=np.hypot(X,Y); d=np.zeros(len(P))
    leg=z<.92; d+=groove(np.radians(a-88)*r)*(z>.25)*(z<1.09); d+=groove(np.radians(((a+92+180)%360)-180)*r)*leg*(z>.25)
    # cargo pocket on the outside of the thigh
    u=np.radians(a-93)*r; e=rbox(u,z,0,.742,.150,.175,.014); d+=.0065*ss(.002,-.010,e)+.0014*ss(.0005,-.0008,e); d+=groove(e+.005,.0007,.0006)*(e<0); 
    f=rbox(u,z,0,.822,.158,.062,.008); d+=.0030*ss(.0006,-.0008,f)*ss(.004,-.004,f); d+=groove(f+.0045,.0007,.0006)*(f<0); d+=.0035*np.exp(-(np.abs(u)/.006)**4)*(e<-.012)*(z<.79)*0
    # knee panel, hem, front pockets, seat pockets, fly
    kp=rbox(np.radians(a)*r,z,0,.56,.175,.27,.03); d+=.0009*ss(.0005,-.0005,kp)+groove(kp+.004,.0008,.0006)*(kp<0)
    d+=groove(z-.262,.0010,.0010); s_=(sd*x-.075)-(1.10-z)*.55; d+=groove(s_,.0012,.0014)*(z>1.005)*(z<1.10)*(Y>0)*(sd*x<.17)
    q=rbox(sd*x,z,.082,.985,.115,.125,.012); d+=(.0014*ss(.0005,-.0008,q)+groove(q+.0045,.0007,.0006)*(q<0))*(y>.02); q2=rbox(sd*x,z,.082,1.035,.121,.034,.005); d+=.0016*ss(.0005,-.0008,q2)*(y>.02)
    d+=groove(x-.012,.0009,.0010)*(y<-.05)*(z>.93); d+=groove(np.abs(x),.0009,.0010)*(y>.02)*(z>.9)
    H=np.stack([X*sd,-Y,0*X],1)/np.maximum(r,1e-6)[:,None]; setco(o,co(o)+H*(.0085*ss(.315,.268,z))[:,None]); displace(o,d); return o
def shirt(M,levels=2,detail=True):
    d_=np.load(os.path.join(HERE,'out/shirt.npz')); o=mesh('shirt',d_['v'],d_['f'],M['shirt']); bm=bmesh.new(); bm.from_mesh(o.data); bmesh.ops.delete(bm,geom=[v for v in bm.verts if v.co.z<1.112 and abs(v.co.x)<.25],context='VERTS'); bm.to_mesh(o.data); bm.free(); mod(o,'SMOOTH',iterations=2,factor=.4); mod(o,'SUBSURF',levels=levels); apply(o)
    if not detail: return o
    P=co(o); x,y,z=P.T; sd=np.where(x>0,1,-1); d=np.zeros(len(P)); Q=P*np.stack([sd,0*sd+1,0*sd+1],1); A,B,C=h('LeftArm'),h('LeftForeArm'),h('LeftHand'); t1=((Q-A)@(B-A))/((B-A)@(B-A)); t2=((Q-B)@(C-B))/((C-B)@(C-B)); arm=(sd*x>.155); L1=np.linalg.norm(B-A); L2=np.linalg.norm(C-B)
    d+=groove((t1-.02)*L1)*(sd*x>.13)*(t1<.3); up=arm&(t2<.0)&(t1>.1)
    ax=nrm(B-A); c=A+np.clip(t1,0,1)[:,None]*(B-A); R=Q-c; out_=nrm(np.array([1,0,0])-ax*ax[0]); fr_=np.cross(ax,out_); fr_=fr_ if fr_[1]<0 else -fr_; ang=np.degrees(np.arctan2(R@fr_,R@out_)); r=np.linalg.norm(R,axis=1); u=np.radians(ang-8)*r; v=(t1-.42)*L1; e=rbox(u,v,0,0,.095,.115,.010); g=up*(np.abs(ang-8)<90); d+=g*(.0024*ss(.0005,-.0008,e)+groove(e+.0045,.0007,.0006)*(e<0)); e=rbox(u,v,0,-.048,.099,.026,.004); d+=g*.0016*ss(.0005,-.0008,e)
    d+=groove(np.radians(((ang+155+180)%360)-180)*r)*arm*(t1<.95)*(t1>.05)
    ax2=nrm(C-B); c=B+np.clip(t2,0,1)[:,None]*(C-B); R=Q-c; b1=nrm(out_-ax2*(out_@ax2)); b2=np.cross(ax2,b1); b2=b2 if b2[1]<0 else -b2; ang2=np.degrees(np.arctan2(R@b2,R@b1)); r2=np.linalg.norm(R,axis=1); el=rbox(np.radians(((ang2+60+180)%360)-180)*r2,(t2-.05)*L2,0,0,.105,.150,.022); fore=arm&(t1>.72); d+=fore*(.0010*ss(.0005,-.0005,el)+groove(el+.004,.0008,.0006)*(el<0)); d+=arm*(t2>.5)*(groove((t2-.86)*L2,.001,.001)+.0010*ss(.86,.865,t2))
    d+=groove(np.abs(x),.0011,.0012)*(y<0)*(z>1.42); d+=groove(z-(1.557+.10*(-y)*0+.02*np.cos(np.arctan2(x,-y))*-1),.001,.0010)*(np.hypot(x,y)<.10)
    displace(o,d)
    # zip pull and shoulder patches
    return o
def patches(M,sh):
    out=[]; S=Surf(sh); A,B=h('LeftArm'),h('LeftForeArm'); ax=nrm(B-A)
    from vest import text
    for sd in (-1,1):
        F=np.array([sd,1,1.]); m=(A+(B-A)*.40)*F; o_=nrm(np.array([sd,-.12,.62])); a2=ax*F; o_=nrm(o_-a2*(o_@a2)); p,n=S.ray(m+o_*.2,-o_); fr_=frame(p,o_,-a2)
        def bent(w,hh,off,mat,nm,nu=14,nv=8):
            vs=[]
            for j in range(nv):
                for i in range(nu):
                    q=np.array(fr_@Vector((w*(i/(nu-1)-.5),-.06,hh*(j/(nv-1)-.5)))); p_,n_=S.ray(q,-o_); p_=q-o_*.075 if p_ is None else p_; vs.append(p_)
            V=np.array(vs).reshape(nv,nu,3); H=V@o_
            for _ in range(12): E=np.pad(H,1,mode='edge'); H=.35*np.maximum(H,(E[:-2,1:-1]+E[2:,1:-1]+E[1:-1,:-2]+E[1:-1,2:])/4)+.65*(E[:-2,1:-1]+E[2:,1:-1]+E[1:-1,:-2]+E[1:-1,2:])/4
            V=V-(V@o_)[...,None]*o_+(H+off)[...,None]*o_; g=mesh(nm,V.reshape(-1,3),[(j*nu+i,j*nu+i+1,(j+1)*nu+i+1,(j+1)*nu+i) for j in range(nv-1) for i in range(nu-1)],M[mat])
            if np.mean(normals(g)@o_)<0: g.data.flip_normals()
            mod(g,'SOLIDIFY',thickness=.0014,offset=1); return apply(g),V
        g,_=bent(.082,.062,.0020,'loop','loop'); out.append(g); g,V=bent(.050,.044,.0034,'team','patch'); out.append(g); c=V[4,7]
        for k in range(3): g=poly([(-.015,-.005),(0,.005),(.015,-.005),(.015,-.0105),(0,-.0005),(-.015,-.0105)],.0006,0,1,'mark',M['patch']); out.append(put(g,Matrix.Translation(tuple(c+o_*.0017))@Matrix(np.vstack([np.c_[np.array(fr_)[:3,:3],[0,0,0]],[0,0,0,1]]))@tr(0,0,.0095-.009*k)))
    return out
