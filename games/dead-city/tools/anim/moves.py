"""the vault and climb clips (vault.py, climb.py, mantle.py) on a bare skeleton -> assets/soldiers/moves.glb"""
import sys,pickle; sys.path.insert(0,'/tmp/claude-0/s/218940978444/scratchpad/sl'); from glb import *
S='/tmp/claude-0/s/218940978444/scratchpad/'; M=pickle.load(open(S+'sl/out/rig.pkl','rb')); ORD,PAR=list(M['ORD']),dict(M['PAR']); 
j,_=rd(S+'ch/zip/spectre/spectre-light.glb'); keep=[]; old=j['nodes']; names={n['name']:i for i,n in enumerate(old)}
ix={b:i for i,b in enumerate(ORD)}; nodes=[]
for b in ORD:
    n={k:v for k,v in old[names['mixamorig:'+b]].items() if k in('name','translation','rotation','scale')}; c=[ix[x] for x in ORD if PAR[x]==b]
    if c: n['children']=c
    nodes.append(n)
o=dict(asset=dict(version='2.0',generator='cowatch'),scene=0,scenes=[dict(nodes=[ix[b] for b in ORD if not PAR[b]])],nodes=nodes,buffers=[dict(byteLength=0)],bufferViews=[],accessors=[],animations=[]); B=bytearray()
for name,f in(('RifleVault','vault'),('RifleClimb','climb'),('RifleMantle','mantle')):
    V=pickle.load(open(S+f'va/{f}.pkl','rb')); R=V['rot']; tr=[]
    for i,b in enumerate(ORD): L=np.einsum('tji,tjk->tik',R[:,ix[PAR[b]]],R[:,i]) if PAR[b] else Y@R[:,i]; tr.append((i,'rotation',quat(L)))
    tr.append((ix['Hips'],'translation',V['hip']@Y.T)); add(o,B,name,tr,np.arange(len(R))/(len(R)-1),dict(loop=False))
wr(S+'va/moves.glb',o,B); print(len(B))
