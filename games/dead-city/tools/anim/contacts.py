import sys,numpy as np; sys.path.insert(0,'/tmp/claude-0/s/218940978444/scratchpad/sl'); from glb import *
j,B=rd('/tmp/claude-0/s/218940978444/scratchpad/ch/zip/spectre/spectre-light.glb'); N=j['nodes']; par={c:i for i,n in enumerate(N) for c in n.get('children',[])}; ID={n.get('name'):i for i,n in enumerate(N)}
def heights(clip,n=120):
    a=[x for x in j['animations'] if x['name']==clip][0]; tr={}
    for c in a['channels']: s=a['samplers'][c['sampler']]; tr[(c['target']['node'],c['target']['path'])]=(acc(j,B,s['input'])[:,0],acc(j,B,s['output']))
    D=max(v[0][-1] for v in tr.values()); out=np.zeros((n,4))
    for m,t in enumerate(np.linspace(0,D,n,endpoint=False)):
        W={}
        def w(i):
            if i in W: return W[i]
            q=np.array(N[i].get('rotation',[0,0,0,1]),float); p=np.array(N[i].get('translation',[0,0,0]),float)
            if (i,'translation') in tr: T,V=tr[(i,'translation')]; p=np.array([np.interp(t,T,V[:,d]) for d in range(3)])
            if (i,'rotation') in tr:
                T,V=tr[(i,'rotation')]; k=min(max(np.searchsorted(T,t)-1,0),len(T)-2); u=(t-T[k])/(T[k+1]-T[k]); b=V[k+1]*(1 if V[k]@V[k+1]>=0 else -1); q=V[k]*(1-u)+b*u
            R=qmat(q)
            if i in par: PR,PP=w(par[i]); R,p=PR@R,PR@p+PP
            W[i]=(R,p); return W[i]
        for c,s in enumerate(('Left','Right')):
            R,p=w(ID['mixamorig:'+s+'Foot']); out[m,c*2]=w(ID['mixamorig:'+s+'ToeBase'])[1][1]
            if m==0 and c==0: pass
            # heel: fixed point behind and under the ankle, taken from the standing pose
            out[m,c*2+1]=(R@HEEL[c]+p)[1]
    return D,out
HEEL=[np.zeros(3)]*2
# heel point in the foot bone: from the rest pose (ankle 0.10 above the floor)
def rest():
    r=[]
    for s in('Left','Right'):
        i=ID['mixamorig:'+s+'Foot']; R=np.eye(3); p=np.zeros(3); C=[]
        while i is not None: C.append(i); i=par.get(i)
        for i in reversed(C): p=R@np.array(N[i].get('translation',[0,0,0]),float)+p; R=R@qmat(np.array(N[i].get('rotation',[0,0,0,1]),float))
        r.append(R.T@(np.array([p[0],0.0,p[2]-.05])-p))
    return r
HEEL=rest()
for c in('Walk','WalkBack','WalkLeft','WalkRight','Run','Sprint','CrouchWalk','CrouchRight'):
    D,h=heights('Rifle'+c); res=[]
    for f in(0,1):
        y=np.minimum(h[:,f*2]-h[:,f*2].min(), h[:,f*2+1]-h[:,f*2+1].min()); on=y<.018; n=len(y)
        # longest stretch on the ground
        best=(0,0); 
        for s in range(n):
            if on[s] and not on[s-1]:
                k=0; miss=0
                while k<n and (on[(s+k)%n] or on[(s+k+1)%n] or on[(s+k+2)%n] or on[(s+k+3)%n]): k+=1
                if k>best[1]: best=(s,k)
        res+=[round(best[0]/n,3),round(((best[0]+best[1])%n)/n,3)]
    print(f"  {c}: {res},   // {D:.3f}s")
