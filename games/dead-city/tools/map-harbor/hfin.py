"""hfin.py: town.pkl -> welded meshes with normals and dirt -> mesh.pkl {obj: {mat: dict(v,n,uv,c,i,d)}} (shared props merged in)"""
import sys,os; sys.path.insert(0,os.environ.get('MAPKIT',os.path.join(os.path.dirname(os.path.abspath(__file__)),'../map')))
import numpy as np,pickle
from fin import normals,weld,rd,ss,nz,sr
PROPS=os.environ.get('PROPS','/tmp/claude-0/s/218940978444/scratchpad/dc/out/')
def warp(P): x,y,z=P[...,0],P[...,1],P[...,2]; k=.012*ss(0,.5,y); return P+np.stack([k*(nz(z+y*.6,x*.35+y,.21,41)-.5),0*x,k*(nz(x+y*.6,z*.35+y,.21,42)-.5)],-1)
AMT=dict(concrete=(.30,.40),hbrick=(.24,.42),plaster=(.16,.20),sheet=(.22,.38),corr=(.20,.34),steel=(.20,.20),wood=(.20,.20),plate=(.24,0),cloth=(.14,.22),metal=(.2,0)) # soft spots, dirt at the foot
def main():
    T=pickle.load(open('town.pkl','rb')); out={}
    for (o,m),(P,U,C,ang,D,dirt,wp) in T['m'].items():
        ar=np.linalg.norm(np.cross(P[:,1]-P[:,0],P[:,2]-P[:,0]),axis=1); q=ar>2e-8; P,U,C,ang,D,dirt=[x[q] for x in(P,U,C,ang,D,dirt)]; N=normals(P,ang)
        if m=='grass': N=np.zeros_like(P)+[0,1,0]
        if m in AMT:
            x,y,z=P[...,0],P[...,1],P[...,2]; dk=dirt[:,None]; a,b=AMT[m]; base=np.where((z<-21.05)&(y>1.3),1.4,np.where((y>3.38)&(abs(x)<32)&(z>9),3.4,0.)); lo=nz(x+y*.5,z-y*.7,.42,51); md=nz(x-y*1.3,z+y*1.1,1.4,52); k=1+dk*(a*(lo-.5)+a*.6*(md-.5)); foot=dk*np.exp(-np.maximum(y-base,0)/.50)*b*(.35+.9*md); C=C*k[...,None]; C=C*(1-foot[...,None])+C*foot[...,None]*np.array([.50,.47,.41])
        s=np.round(U.min(1,keepdims=True)-.5) if m not in('decals','grass','puddle') else 0; U=U-s
        out.setdefault(o,{})[m]=weld(P,N,U,sr(np.clip(C,0,1)),D)
    for p in T['props']:
        j,B=rd(PROPS+f"prop-{p['name']}.glb"); pr=j['meshes'][0]['primitives'][0]
        def acc(i): a=j['accessors'][i]; v=j['bufferViews'][a['bufferView']]; n={'SCALAR':1,'VEC2':2,'VEC3':3}[a['type']]; return np.frombuffer(B,{5126:'<f4',5123:'<u2'}[a['componentType']],a['count']*n,v.get('byteOffset',0)+a.get('byteOffset',0)).reshape(-1,n)
        v,n,u,i=acc(pr['attributes']['POSITION']),acc(pr['attributes']['NORMAL']),acc(pr['attributes']['TEXCOORD_0']),acc(pr['indices']).reshape(-1,3); t=np.radians(p['turn']); R=np.array([[np.cos(t),0,np.sin(t)],[0,1,0],[-np.sin(t),0,np.cos(t)]]); x=p['p'][0]; o='west' if x<-15 else 'east' if x>15 else 'mid'; M=out[o].setdefault('prop-'+p['name'],[])
        M.append(dict(v=(v@R.T+p['p']).astype('f4'),n=(n@R.T).astype('f4'),uv=u.astype('f4'),c=np.ones((len(v),3),'f4'),i=i.astype('u4'),d=np.full(len(i),.75,'f4')))
    for o in out:
        for k,L in out[o].items():
            if isinstance(L,list): c=np.cumsum([0]+[len(x['v']) for x in L]); out[o][k]={a:np.concatenate([x[a]+(c[q] if a=='i' else 0) for q,x in enumerate(L)]) for a in L[0]}
    pickle.dump(out,open('mesh.pkl','wb')); print('tris',{o:sum(len(m['i']) for m in M.values()) for o,M in out.items() if o[:4]!='gate'},'all',sum(len(m['i']) for M in out.values() for m in M.values()),'verts',sum(len(m['v']) for M in out.values() for m in M.values())); ar={}
    for o,M in out.items():
        for m,g in M.items(): t=g['v'][g['i']]; ar[m]=ar.get(m,0)+float((np.linalg.norm(np.cross(t[:,1]-t[:,0],t[:,2]-t[:,0]),axis=1)/2*g['d']**2).sum())
    print('light area m2',{k:round(v) for k,v in sorted(ar.items(),key=lambda t:-t[1])},round(sum(ar.values())))
if __name__=='__main__': main()
