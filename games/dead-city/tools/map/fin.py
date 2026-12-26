"""fin.py: town.pkl -> welded meshes with normals, warp and dirt -> mesh.pkl {obj: {mat: dict(v,n,uv,c,i,dens)}} (props merged in)"""
import numpy as np,pickle,json,struct,sys
from kit import sr
from tex import vn
S='/tmp/deadcity/'; ss=lambda a,b,x:(lambda t:t*t*(3-2*t))(np.clip((x-a)/(b-a),0,1)); nz=lambda x,z,f,s:vn(np.asarray(x,float)*f+500,np.asarray(z,float)*f+500,4096,4096,s)
def warp(P): x,y,z=P[...,0],P[...,1],P[...,2]; k=.045*ss(0,.5,y); return P+np.stack([k*(nz(z+y*.6,x*.35+y,.21,41)-.5),0*x,k*(nz(x+y*.6,z*.35+y,.21,42)-.5)],-1)
def normals(P,ang):
    e=np.cross(P[:,1]-P[:,0],P[:,2]-P[:,0]); L=np.linalg.norm(e,axis=1,keepdims=True); fn=e/np.maximum(L,1e-12); N=np.repeat(fn,3,0); key=np.round(P.reshape(-1,3)*2000).astype(np.int64); _,inv=np.unique(key,axis=0,return_inverse=True); inv=inv.ravel(); o=np.argsort(inv,kind='stable'); s=np.r_[0,np.flatnonzero(np.diff(inv[o]))+1,len(o)]; ca=np.cos(np.radians(ang)); out=N.copy()
    for a,b in zip(s,s[1:]):
        if b-a<2: continue
        k=o[a:b]; t=k//3; F=fn[t]; M=(F@F.T)>ca[t][:,None]; n=(M[:,:,None]*(e[t])[None]).sum(1); out[k]=n/np.maximum(np.linalg.norm(n,axis=1,keepdims=True),1e-12)
    return out.reshape(-1,3,3)
def weld(P,N,U,C,D):
    v=np.c_[P.reshape(-1,3),N.reshape(-1,3),U.reshape(-1,2),C.reshape(-1,3)]; k=np.round(v*np.array([5e3]*3+[200]*3+[4e3]*2+[255]*3)).astype(np.int64); _,ix,inv=np.unique(k,axis=0,return_index=True,return_inverse=True); v=v[ix]; return dict(v=v[:,:3].astype('f4'),n=v[:,3:6].astype('f4'),uv=v[:,6:8].astype('f4'),c=v[:,8:11].astype('f4'),i=inv.reshape(-1,3).astype('u4'),d=D.astype('f4'))
def rd(p): b=open(p,'rb').read(); k=struct.unpack('<I',b[12:16])[0]; return json.loads(b[20:20+k]),b[28+k:]
def main():
    T=pickle.load(open('town.pkl','rb')); out={}
    for (o,m),(P,U,C,ang,D,dirt,wp) in T['m'].items():
        P=np.where((wp>0)[:,None,None],warp(P),P); ar=np.linalg.norm(np.cross(P[:,1]-P[:,0],P[:,2]-P[:,0]),axis=1); q=ar>2e-7; P,U,C,ang,D,dirt=[x[q] for x in(P,U,C,ang,D,dirt)]; N=normals(P,ang) if m not in('decals','grass') else normals(P,ang)
        if m=='grass': N=np.zeros_like(P)+[0,1,0]
        y=P[...,1]; x,z=P[...,0],P[...,2]; dk=dirt[:,None]
        if m in('plaster','brick','stone','wood','paint'):
            lo=nz(x+y*.5,z-y*.7,.42,51); md=nz(x-y*1.3,z+y*1.1,1.4,52); k=1+dk*(.16*(lo-.5)+.10*(md-.5)); foot=dk*np.exp(-np.maximum(y,0)/.55)*(.35+.5*lo)*(1 if m!='wood' else .4)*(.0+1.*(y<2.8)); C=C*k[...,None]; C=C*(1-foot[...,None])+C*foot[...,None]*np.array([.80,.67,.50])
        s=np.round(U.min(1,keepdims=True)-.5) if m not in('decals','grass') else 0; U=U-s  # keep uv numbers small
        out.setdefault(o,{})[m]=weld(P,N,U,sr(np.clip(C,0,1)),D)
    for p in T['props']:
        j,B=rd(S+f"dc/out/prop-{p['name']}.glb"); pr=j['meshes'][0]['primitives'][0]
        def acc(i): a=j['accessors'][i]; v=j['bufferViews'][a['bufferView']]; n={'SCALAR':1,'VEC2':2,'VEC3':3}[a['type']]; return np.frombuffer(B,{5126:'<f4',5123:'<u2'}[a['componentType']],a['count']*n,v.get('byteOffset',0)+a.get('byteOffset',0)).reshape(-1,n)
        v,n,u,i=acc(pr['attributes']['POSITION']),acc(pr['attributes']['NORMAL']),acc(pr['attributes']['TEXCOORD_0']),acc(pr['indices']).reshape(-1,3); t=np.radians(p['turn']); R=np.array([[np.cos(t),0,np.sin(t)],[0,1,0],[-np.sin(t),0,np.cos(t)]]); M=out['town'].setdefault('prop-'+p['name'],[]); far=abs(p['p'][2])>18.5
        M.append(dict(v=(v@R.T+p['p']).astype('f4'),n=(n@R.T).astype('f4'),uv=u.astype('f4'),c=np.ones((len(v),3),'f4'),i=i.astype('u4'),d=np.full(len(i),.3 if far else .75,'f4')))
    for k,L in out['town'].items():
        if isinstance(L,list): o=np.cumsum([0]+[len(x['v']) for x in L]); out['town'][k]={a:np.concatenate([x[a]+(o[q] if a=='i' else 0) for q,x in enumerate(L)]) for a in L[0]}
    pickle.dump(out,open('mesh.pkl','wb')); print('tris',{o:sum(len(m['i']) for m in M.values()) for o,M in out.items()},'verts',sum(len(m['v']) for M in out.values() for m in M.values()))
if __name__=='__main__': main()
