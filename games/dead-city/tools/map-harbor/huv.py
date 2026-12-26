"""huv.py [texels per metre]: second uv set for the baked light, everything in one picture -> uv1.pkl {(obj,mat):(vertex map, indices, uv1)}"""
import numpy as np,pickle,xatlas,time,sys
M=pickle.load(open('mesh.pkl','rb')); SZ=int(sys.argv[2]) if len(sys.argv)>2 else 3072; t=time.time(); at=xatlas.Atlas(); keys=[]; parts=[]; K=dict(wood=.8,metal=.7,cloth=.75,grass=.5,decals=.55,puddle=.5,glass=.4,steel=.8,slab=1.15,asphalt=1.15,concrete=1.05,plaster=1.05,hbrick=1.05,corr=.95,water=.5)
for o,mm in M.items():
    for m,g in mm.items():
        if m=='fence': continue
        for d in np.unique(np.round(g['d'],2)):
            q=np.flatnonzero(np.round(g['d'],2)==d); i=g['i'][q]; u,inv=np.unique(i,return_inverse=True); at.add_mesh((g['v'][u]*float(d)*K.get(m,1)).astype('f4'),inv.reshape(-1,3).astype('u4'),g['n'][u]); keys.append((o,m)); parts.append((q,u))
co=xatlas.ChartOptions(); co.max_iterations=1; co.normal_deviation_weight=2.; co.max_cost=4.; po=xatlas.PackOptions(); po.padding=2; po.resolution=SZ; po.bilinear=True; po.blockAlign=False; po.bruteForce=False; po.create_image=False; po.texels_per_unit=float(sys.argv[1]) if len(sys.argv)>1 else 0
at.generate(co,po); assert at.atlas_count==1,('does not fit in one picture',at.atlas_count,at.width); print('atlas',at.width,at.height,'pages',at.atlas_count,'charts',at.chart_count,'texel/m',round(at.texels_per_unit,1),'fill',at.utilization,round(time.time()-t),'s'); out={}
for n,(k,(q,u)) in enumerate(zip(keys,parts)):
    r,ix,uv=at[n]; out.setdefault(k,[]).append((u[r],ix,np.asarray(uv,float)))
F={}
for k,L in out.items(): c=np.cumsum([0]+[len(x[0]) for x in L]); F[k]=(np.concatenate([x[0] for x in L]),np.concatenate([x[1]+c[i] for i,x in enumerate(L)]),np.concatenate([x[2] for x in L]))
print('verts',sum(len(f[0]) for f in F.values())); pickle.dump(F,open('uv1.pkl','wb')); pickle.dump((at.width,at.height),open('uvsize.pkl','wb'))
