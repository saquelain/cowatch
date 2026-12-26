"""exp.py <out.glb> : mesh.pkl (+ uv1.pkl, light.jpg if there) -> glb"""
import numpy as np,pickle,json,struct,sys,os
from fin import rd,S
from fix import keep
def main(out,light=None):
    M=pickle.load(open('mesh.pkl','rb')); L=pickle.load(open('uv1.pkl','rb')) if light else None; B=bytearray(); bv=[];ac=[];im=[];tx=[];mt=[];ms=[];nd=[];mi={}
    def add(b,t=None,st=0): b=bytes(b); bv.append(dict(buffer=0,byteOffset=len(B),byteLength=len(b),**({'target':t} if t else {}),**({'byteStride':st} if st else {}))); B.extend(b+b'\0'*(-len(b)%4)); return len(bv)-1
    def img(b,mime,name,s=0): im.append(dict(name=name,bufferView=add(b),mimeType=mime)); tx.append(dict(source=len(im)-1,sampler=s)); return len(tx)-1
    if light: lt=img(open(light,'rb').read(),'image/jpeg','light',1)
    def mat(m):
        if m in mi: return mi[m]
        if m.startswith('prop-'):
            j,b=rd(S+f'dc/out/{m}.glb'); g=lambda i:(lambda v:b[v.get('byteOffset',0):v.get('byteOffset',0)+v['byteLength']])(j['bufferViews'][j['images'][i]['bufferView']]); c,o,n=[img(g(i),'image/jpeg',f'{m}-{k}',1) for i,k in enumerate(('color','orm','normal'))]; d=dict(name=m,pbrMetallicRoughness=dict(baseColorTexture=dict(index=c),metallicRoughnessTexture=dict(index=o),metallicFactor=1,roughnessFactor=1),normalTexture=dict(index=n)); d.update(doubleSided=True) if m=='prop-palm' else None
        elif m in('decals','grass'):
            if 'dc' not in mi: mi['dc']=(img(open('tex/decals_c.png','rb').read(),'image/png','decals-color',1),img(open('tex/decals_n.jpg','rb').read(),'image/jpeg','decals-normal',1))
            c,n=mi['dc']; d=dict(name=m,pbrMetallicRoughness=dict(baseColorTexture=dict(index=c),metallicFactor=0,roughnessFactor=.95),**(dict(normalTexture=dict(index=n),alphaMode='BLEND') if m=='decals' else dict(alphaMode='MASK',alphaCutoff=.4,doubleSided=True)))
        else:
            c,n,o=[img(open(f'tex/{m}_{k}.jpg','rb').read(),'image/jpeg',f'{m}-{q}') for k,q in(('c','color'),('n','normal'),('o','orm'))]; d=dict(name=m,pbrMetallicRoughness=dict(baseColorTexture=dict(index=c),metallicRoughnessTexture=dict(index=o),metallicFactor=1,roughnessFactor=1),normalTexture=dict(index=n)); d.update(doubleSided=True) if m=='cloth' else None
        if light: d['occlusionTexture']=dict(index=lt,texCoord=1)
        mt.append(d); mi[m]=len(mt)-1; return mi[m]
    def A(x,t,tp,ty,mm=False): ac.append(dict(bufferView=add(x.tobytes(),t),componentType=tp,count=len(x) if ty!='SCALAR' else x.size,type=ty,**(dict(min=x.min(0).tolist(),max=x.max(0).tolist()) if mm else {}))); return len(ac)-1
    def cb(c): q=np.zeros((len(c),4),'u1'); q[:,:3]=np.clip(c*255+.5,0,255); q[:,3]=255; return q
    def Q(x,tp,ty): ac.append(dict(bufferView=add(x.tobytes(),34962,4),componentType=tp,normalized=True,count=len(x),type=ty)); return len(ac)-1
    def nb(n): q=np.zeros((len(n),4),'i1'); q[:,:3]=np.round(n/np.maximum(np.linalg.norm(n,axis=1,keepdims=True),1e-9)*127); return q
    for o,mm in M.items():
        for m,g in mm.items():
            v,n,u,c,i=g['v'],g['n'],g['uv'],g['c'],g['i']; x=None
            if L: r,ix,x=L[o,m]; v,n,u,c,i=v[r],n[r],u[r],c[r],ix
            if o=='town':
                k=len(i); i=keep(v,i,m); print('dropped',m,k-len(i)) if len(i)<k else None
                if len(i)<k: q,j=np.unique(i,return_inverse=True); i=j.reshape(-1,3); v,n,u,c=v[q],n[q],u[q],c[q]; x=x[q] if x is not None else None
            at=dict(POSITION=A(v,34962,5126,'VEC3',True),NORMAL=Q(nb(n),5120,'VEC3'),TEXCOORD_0=A(u,34962,5126,'VEC2'))
            if x is not None: at['TEXCOORD_1']=Q(np.clip(x*65535+.5,0,65535).astype('u2'),5123,'VEC2')
            if not m.startswith('prop') and m not in('grass',): at['COLOR_0']=Q(cb(c),5121,'VEC4')
            ii=i.astype('u4' if len(v)>65535 else 'u2').ravel(); at_i=A(ii,34963,5125 if len(v)>65535 else 5123,'SCALAR'); nm=(o+'-'+m) if not o.startswith('gate') else o+'-'+m; ms.append(dict(name=nm,primitives=[dict(attributes=at,indices=at_i,material=mat(m))])); nd.append(dict(name=nm,mesh=len(ms)-1,_o=o))
    top=[]; N=[]
    for o in M:
        k=[n for n in nd if n['_o']==o]; s=len(N); N+=[{a:b for a,b in n.items() if a!='_o'} for n in k]; N.append(dict(name=o,children=list(range(s,s+len(k))))); top.append(len(N)-1)
    J=json.dumps(dict(asset=dict(version='2.0',generator='Dead City map'),scene=0,extensionsUsed=['KHR_mesh_quantization'],extensionsRequired=['KHR_mesh_quantization'],scenes=[dict(name='dead-city',nodes=top)],nodes=N,meshes=ms,materials=mt,textures=tx,images=im,samplers=[dict(magFilter=9729,minFilter=9987,wrapS=10497,wrapT=10497),dict(magFilter=9729,minFilter=9987,wrapS=33071,wrapT=33071)],accessors=ac,bufferViews=bv,buffers=[dict(byteLength=len(B))]),separators=(',',':')).encode(); J+=b' '*(-len(J)%4)
    open(out,'wb').write(struct.pack('<III',0x46546c67,2,28+len(J)+len(B))+struct.pack('<II',len(J),0x4e4f534a)+J+struct.pack('<II',len(B),0x4e4942)+bytes(B)); print(out,round((28+len(J)+len(B))/1e6,2),'MB','meshes',len(ms),'materials',len(mt))
if __name__=='__main__': main(sys.argv[1],*(sys.argv[2:3]))
