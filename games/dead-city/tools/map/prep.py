import pickle,numpy as np
from fix import keep
M=pickle.load(open('mesh.pkl','rb'))
for m,g in M['town'].items():
    i=keep(g['v'],g['i'],m)
    if len(i)<len(g['i']):
        print('dropped',m,len(g['i'])-len(i)); s=set(map(tuple,i.tolist())); r=np.array([tuple(t) in s for t in g['i'].tolist()]); g['d']=g['d'][r]; i=g['i'][r]; q,j=np.unique(i,return_inverse=True); g['i']=j.reshape(-1,3).astype(g['i'].dtype)
        for a in('v','n','uv','c'): g[a]=g[a][q]
pickle.dump(M,open('mesh.pkl','wb')); print('tris',{o:sum(len(g['i']) for g in mm.values()) for o,mm in M.items() if o in('town','far')})
T=M['town']
for z0 in(.4,3.6,-17.4,-14.2,12.6,15.8):
    a=0
    for m,g in T.items():
        if m.startswith('prop'): continue
        c=g['v'][g['i']]; k=(abs(c[...,2]-z0)<.06).all(1)&(c[...,0]>-21.1).all(1)&(c[...,0]<-20.4).all(1); q=c[k]; a+=np.cross(q[:,1]-q[:,0],q[:,2]-q[:,0])[:,2].sum()/2
    print(z0,'faces',round(float(a),2))
