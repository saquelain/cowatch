"""hexp.py <out.glb> [light.jpg]: mesh.pkl (+ uv1.pkl) -> glb. The game looks at the material name 'decals' (flat things on other surfaces) and at object names that start with 'far' (no shadows)"""
import sys,os; sys.path.insert(0,os.environ.get('MAPKIT',os.path.join(os.path.dirname(os.path.abspath(__file__)),'../map')))
import numpy as np,pickle,json,struct
from hfin import rd,PROPS
def main(out,light=None):
    M=pickle.load(open('mesh.pkl','rb')); L=pickle.load(open('uv1.pkl','rb')) if light else None; B=bytearray(); bv=[];ac=[];im=[];tx=[];mt=[];ms=[];nd=[];mi={}; rdf=lambda p:open(p,'rb').read()
    def add(b,t=None,st=0): b=bytes(b); bv.append(dict(buffer=0,byteOffset=len(B),byteLength=len(b),**({'target':t} if t else {}),**({'byteStride':st} if st else {}))); B.extend(b+b'\0'*(-len(b)%4)); return len(bv)-1
    def img(b,mime,name,s=0): im.append(dict(name=name,bufferView=add(b),mimeType=mime)); tx.append(dict(source=len(im)-1,sampler=s)); return len(tx)-1
    if light: lt=img(rdf(light),'image/jpeg','light',1)
    def dec():
        if 'dc' not in mi: mi['dc']=(img(rdf('tex/decals_c.png'),'image/png','decals-color',1),img(rdf('tex/decals_n.jpg'),'image/jpeg','decals-normal',1))
        return mi['dc']
    def mat(m):
        if m in mi: return mi[m]
        T=lambda i:dict(index=i)
        if m.startswith('prop-'):
            j,b=rd(PROPS+f'{m}.glb'); g=lambda i:(lambda v:b[v.get('byteOffset',0):v.get('byteOffset',0)+v['byteLength']])(j['bufferViews'][j['images'][i]['bufferView']]); c,o,n=[img(g(i),'image/jpeg',f'{m}-{k}',1) for i,k in enumerate(('color','orm','normal'))]; d=dict(name=m,pbrMetallicRoughness=dict(baseColorTexture=T(c),metallicRoughnessTexture=T(o)),normalTexture=T(n))
        elif m=='decals': c,n=dec(); d=dict(name=m,pbrMetallicRoughness=dict(baseColorTexture=T(c),metallicFactor=0,roughnessFactor=.86),normalTexture=T(n),alphaMode='BLEND')
        elif m=='puddle': c,n=dec(); d=dict(name='decals',pbrMetallicRoughness=dict(baseColorTexture=T(c),baseColorFactor=[.80,.86,.92,.62],metallicFactor=1,roughnessFactor=.05),alphaMode='BLEND')
        elif m=='grass': c,n=dec(); d=dict(name=m,pbrMetallicRoughness=dict(baseColorTexture=T(c),metallicFactor=0,roughnessFactor=.95),alphaMode='MASK',alphaCutoff=.4,doubleSided=True)
        elif m=='fence': d=dict(name=m,pbrMetallicRoughness=dict(baseColorTexture=T(img(rdf('tex/fence_c.png'),'image/png','fence-color')),metallicFactor=0,roughnessFactor=.6),alphaMode='BLEND',doubleSided=True)
        elif m=='glass': d=dict(name=m,pbrMetallicRoughness=dict(metallicFactor=0,roughnessFactor=.14))
        else:
            c,n,o=[img(rdf(f'tex/{m}_{k}.jpg'),'image/jpeg',f'{m}-{q}') for k,q in(('c','color'),('n','normal'),('o','orm'))]; d=dict(name=m,pbrMetallicRoughness=dict(baseColorTexture=T(c),metallicRoughnessTexture=T(o)),normalTexture=T(n)); d.update(doubleSided=True) if m=='cloth' else None
        if light and m!='fence': d['occlusionTexture']=dict(index=lt,texCoord=1)
        mt.append(d); mi[m]=len(mt)-1; return mi[m]
    def A(x,t,tp,ty,mm=False): ac.append(dict(bufferView=add(x.tobytes(),t),componentType=tp,count=len(x) if ty!='SCALAR' else x.size,type=ty,**(dict(min=x.min(0).tolist(),max=x.max(0).tolist()) if mm else {}))); return len(ac)-1
    def cb(c): q=np.zeros((len(c),4),'u1'); q[:,:3]=np.clip(c*255+.5,0,255); q[:,3]=255; return q
    def Q(x,tp,ty): ac.append(dict(bufferView=add(x.tobytes(),34962,4),componentType=tp,normalized=True,count=len(x),type=ty)); return len(ac)-1
    def nb(n): q=np.zeros((len(n),4),'i1'); q[:,:3]=np.round(n/np.maximum(np.linalg.norm(n,axis=1,keepdims=True),1e-9)*127); return q
    for o,mm in M.items():
        for m,g in mm.items():
            v,n,u,c,i=g['v'],g['n'],g['uv'],g['c'],g['i']; x=None
            if L and (o,m) in L: r,ix,x=L[o,m]; v,n,u,c,i=v[r],n[r],u[r],c[r],ix
            at=dict(POSITION=A(v,34962,5126,'VEC3',True),NORMAL=Q(nb(n),5120,'VEC3'))
            if m!='glass': at['TEXCOORD_0']=A(u,34962,5126,'VEC2')
            if x is not None: at['TEXCOORD_1']=Q(np.clip(x*65535+.5,0,65535).astype('u2'),5123,'VEC2')
            if not m.startswith('prop') and m not in('grass','puddle','fence'): at['COLOR_0']=Q(cb(c),5121,'VEC4')
            big=len(v)>65535; ii=i.astype('u4' if big else 'u2').ravel(); k=A(ii,34963,5125 if big else 5123,'SCALAR'); nm=o+'-'+m; ms.append(dict(name=nm,primitives=[dict(attributes=at,indices=k,material=mat(m))])); nd.append(dict(name=nm,mesh=len(ms)-1,_o=o))
    top=[]; N=[]
    for o in M: k=[n for n in nd if n['_o']==o]; s=len(N); N+=[{a:b for a,b in n.items() if a!='_o'} for n in k]; N.append(dict(name=o,children=list(range(s,s+len(k))))); top.append(len(N)-1)
    J=json.dumps(dict(asset=dict(version='2.0',generator='Dead City harbour'),scene=0,extensionsUsed=['KHR_mesh_quantization'],extensionsRequired=['KHR_mesh_quantization'],scenes=[dict(name='harbor',nodes=top)],nodes=N,meshes=ms,materials=mt,textures=tx,images=im,samplers=[dict(magFilter=9729,minFilter=9987,wrapS=10497,wrapT=10497),dict(magFilter=9729,minFilter=9987,wrapS=33071,wrapT=33071)],accessors=ac,bufferViews=bv,buffers=[dict(byteLength=len(B))]),separators=(',',':')).encode(); J+=b' '*(-len(J)%4)
    open(out,'wb').write(struct.pack('<III',0x46546c67,2,28+len(J)+len(B))+struct.pack('<II',len(J),0x4e4f534a)+J+struct.pack('<II',len(B),0x4e4942)+bytes(B)); print(out,round((28+len(J)+len(B))/1e6,2),'MB','meshes',len(ms),'materials',len(mt),'tris',sum(len(g['i']) for mm in M.values() for g in mm.values()))
if __name__=='__main__': main(sys.argv[1],*(sys.argv[2:3]))
