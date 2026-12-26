"""hrays.py [rays]: the same rays at the visible mesh and at the boxes: what bullets hit against what one sees"""
import sys,os; sys.path.insert(0,os.environ.get('MAPKIT',os.path.join(os.path.dirname(os.path.abspath(__file__)),'../map')))
import numpy as np,pickle,json,collections,bpy
from mathutils.bvhtree import BVHTree
M=pickle.load(open('mesh.pkl','rb')); J=json.load(open('pack/town.json')); V=[];I=[];K=[];n=0
for o,mm in M.items():
    if o[:4]=='gate': continue
    for m,g in mm.items():
        if m in('decals','grass','puddle','water','fence'): continue
        V.append(g['v']); I.append(g['i']+n); K+=[(o,m)]*len(g['i']); n+=len(g['v'])
T=BVHTree.FromPolygons(np.concatenate(V).tolist(),np.concatenate(I).tolist()); C=[c for c in J['colliders'] if c['kind']=='solid']; MN=np.array([c['min'] for c in C]);MX=np.array([c['max'] for c in C]); N=np.array(J['nav']['nodes']).reshape(-1,3); r=np.random.default_rng(5); cnt=collections.Counter(); ex=collections.defaultdict(list); NR=int(sys.argv[1]) if len(sys.argv)>1 else 30000; H=collections.Counter(); HE={}
for _ in range(NR):
    o=N[r.integers(len(N))]+[0,r.choice([.6,1.1,1.6]),0]; a=r.uniform(0,2*np.pi); e=r.uniform(-.2,.25); d=np.array([np.cos(a)*np.cos(e),np.sin(e),np.sin(a)*np.cos(e)]); h=T.ray_cast(o.tolist(),d.tolist(),60); tv=h[3] if h[0] is not None else 60.; mat=K[h[2]] if h[0] is not None else ('','sky')
    with np.errstate(divide='ignore',invalid='ignore'): t0=(MN-o)/d; t1=(MX-o)/d
    lo=np.minimum(t0,t1).max(1);hi=np.maximum(t0,t1).min(1); q=(lo<hi)&(hi>0)&(lo>-1e-6); i=np.where(q,lo,99).argmin(); tb=lo[i] if q.any() else 60.
    if d[1]<0: tb=min(tb,-o[1]/d[1])
    tb=min(tb,60); pv,pb=o+d*tv,o+d*tb
    out=lambda p:abs(p[0])>45.6 or p[2]<-28.6 or p[2]>28.4
    if abs(tv-tb)<.35: cnt['same']+=1; continue
    if out(pv) and out(pb): cnt['both outside the map']+=1; continue
    if pb[2]<-20.9 and pb[1]<.01 or pv[2]<-20.9 and pv[1]<1.3: cnt['over the sea edge']+=1; continue
    if tv<tb: k='THROUGH '+mat[1]; p=pv; dd=tb-tv
    else: k='GHOST '+(C[i]['name'] or C[i]['surface'])+'/'+C[i]['kind']; p=pb; dd=tv-tb
    cnt[k]+=1; w=(k,round(abs(p[0])),round(p[1]),round(p[2])); H[w]+=1; HE[w]=(p.round(2).tolist(),round(dd,2))
for k,v in cnt.most_common(28): print(f'{v/NR*100:6.2f}% {k}')
print('---- clusters')
for k,v in H.most_common(45): print(v,k,HE[k])
