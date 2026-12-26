"""rays.py: shoots the same rays at the visible mesh and at the boxes"""
import numpy as np,pickle,json,collections

import bpy
from mathutils.bvhtree import BVHTree
M=pickle.load(open('mesh.pkl','rb')); J=json.load(open('pack/dead-city.json')); V=[];I=[];K=[];n=0
for o,mm in M.items():
    if o!='town': continue
    for m,g in mm.items():
        if m in('decals','grass'): continue
        gi=__import__('fix').keep(g['v'],g['i'],m); V.append(g['v']); I.append(gi+n); K+=[m]*len(gi); n+=len(g['v'])
V=np.concatenate(V);I=np.concatenate(I); T=BVHTree.FromPolygons(V.tolist(),I.tolist()); C=[c for c in J['colliders'] if c['kind']!='clip']; MN=np.array([c['min'] for c in C]);MX=np.array([c['max'] for c in C]); N=np.array(J['nav']['nodes']).reshape(-1,3); r=np.random.default_rng(5); cnt=collections.Counter(); ex=collections.defaultdict(list); NR=40000
for _ in range(NR):
    o=N[r.integers(len(N))]+[0,r.choice([.6,1.1,1.6]),0]; a=r.uniform(0,2*np.pi); e=r.uniform(-.15,.25); d=np.array([np.cos(a)*np.cos(e),np.sin(e),np.sin(a)*np.cos(e)]); h=T.ray_cast(o.tolist(),d.tolist(),45); tv=h[3] if h[0] is not None else 45.; mat=K[h[2]] if h[0] is not None else 'sky'
    with np.errstate(divide='ignore',invalid='ignore'): t0=(MN-o)/d; t1=(MX-o)/d
    lo=np.minimum(t0,t1).max(1);hi=np.maximum(t0,t1).min(1); q=(lo<hi)&(hi>0)&(lo>-1e-6); i=np.where(q,lo,99).argmin(); tb=lo[i] if q.any() else 45.
    if d[1]<0: tb=min(tb,-o[1]/d[1])
    tb=min(tb,45)
    if abs(tv-tb)<.3: cnt['same']+=1
    elif tv<tb: cnt['bullet passes what you see: '+mat]+=1; ex[mat].append((tb-tv,(o+d*tv).round(1).tolist()))
    else: k='bullet stopped by nothing visible: '+(C[i]['name'] or C[i]['surface']); cnt[k]+=1; ex[k].append((tv-tb,(o+d*tb).round(1).tolist()))
for k,v in cnt.most_common(): print(f'{v/NR*100:6.2f}% {k}')
for k in ex:
    if len(ex[k])>60: print(k,ex[k][:7])
print('---- clusters'); H=collections.Counter()
def fold(p): return p if p[0]<0 or (p[0]==0 and p[2]<0) else [-p[0],p[1],-p[2]]
for k,L in ex.items():
    for dd,p in L:
        if p[1]<3.2+3.4*(abs(p[0])>7) and dd>.8 and p[1]<5.4: q=fold(p); H[(k.replace('bullet stopped by nothing visible: ','GHOST ') if k[:4]=='bull' else 'THROUGH '+k, round(q[0]*1)/1,round(q[1]),round(q[2]*1)/1)]+=1
for k,v in H.most_common(60): print(v,k)
