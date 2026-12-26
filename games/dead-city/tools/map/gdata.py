"""gdata.py -> pack/dead-city.json + pack/dead-city-collision.glb"""
import game as g,numpy as np,json,struct,math
from sky import SUN
r3=lambda v:[round(float(a),3)+0. for a in v]; mir=lambda p:[-p[0],p[1],-p[2]]
def boxm(b): return dict(b,min=[round(-b['max'][0],3)+0.,b['min'][1],round(-b['max'][2],3)+0.],max=[round(-b['min'][0],3)+0.,b['max'][1],round(-b['min'][2],3)+0.])
yaw=lambda p,q:round(math.atan2(-(q[0]-p[0]),-(q[2]-p[2])),3)
def sp(p,q,**k): return dict(x=p[0],y=p[1],z=p[2],yaw=yaw(p,q),**k)
def both(L): return dict(A=L,B=[dict(s,x=-s['x']+0.,z=-s['z']+0.,yaw=round(s['yaw']-math.pi if s['yaw']>0 else s['yaw']+math.pi,3)) for s in L])
A3=both([sp(p,(-20.7,0,2.0)) for p in(g.SA[1],g.SA[0],g.SA[2])]); A1=both([sp(g.S1,(-9,0,.2))]); GN=[q['name'] for q in g.T['gates']]
mode=lambda a,b,s,c,sm=False:dict(teamA=a,teamB=b,spawns=s,gatesClosed=c,small=sm)
modes={'1v1':mode(1,1,A1,GN,True)}; modes.update({f'{a}v{b}':mode(a,b,A3,[]) for a,b in((2,2),(3,3),(2,3),(3,2),(1,2),(2,1))})
re=[]
for p in g.DM: 
    e=(0,0,0) if p[0]>-21 else (-20.7,0,2.0); s=sp(p,e,small=p[0]>-20.6); re+= [s,both([s])['B'][0]]
re+= [dict(s,small=True) for s in(A1['A'][0],A1['B'][0])]
Z=[]
def zn(n,mn,mx,**k): Z.append(dict(name=n,min=mn,max=mx,**k))
def zz(n,mn,mx,n2=None,**k): b=boxm(dict(min=mn,max=mx)); zn(n,mn,mx,**k); zn(n2 or n,b['min'],b['max'],**k)
zz('House A - balcony',[-9,3.3,-12],[-7.2,7,-4],'House B - balcony'); zz('House A - upstairs',[-21,3.3,-12],[-9,7,-4],'House B - upstairs',indoor=True,ambient=.45); zz('House A',[-21,0,-12],[-9,3.3,-4],'House B',indoor=True,ambient=.35); zz('Workshop A',[-21,0,4],[-9,3.6,12],'Workshop B',indoor=True,ambient=.35); zz('Yard A',[-29,0,-18],[-21,8,18],'Yard B'); zz('Main street A',[-21,0,-4],[-9,8,4],'Main street B')
zz('North lane, west',[-21,0,-18],[-.3,8,-12],'South lane, east'); zz('South lane, west',[-21,0,12],[-.3,8,18],'North lane, east'); zn('Plaza',[-9,0,-12],[9,9,12])
# ---- nav
s=g.near(*g.SA[1][::2]); D=g.dij(s,True); D2=g.dij(s); live=np.isfinite(D2); ix=np.cumsum(live)-1; keep=np.flatnonzero(live); P=np.array([n[:3] for n in g.nodes]); links=[(int(ix[a]),int(ix[b])) for a in keep for b,_ in g.E[a] if live[b] and a<b]; drops=[(int(ix[a]),int(ix[b])) for a in keep for b,_ in g.drop[a] if live[b]]
one=[(a,b) for a in keep for b,_ in g.E[a] if live[b] and a not in[m for m,_ in g.E[b]]]; assert not one
nodes=P[keep]
# ---- cover: standing places right behind something
eye=lambda q,h:q+np.array([0,h,0]); cov=[]; dirs=[(math.cos(a),math.sin(a)) for a in np.arange(8)*math.pi/4]
for d in dirs:
    v=np.array([d[0],0,d[1]]); near_=lambda q,h,L:~g.see(eye(q,h),eye(q,h)+v*L); open_=lambda q,h,L:g.see(eye(q,h),eye(q,h)+v*L); low=near_(nodes,.55,1.)&near_(nodes,.95,1.)&open_(nodes,1.62,9.); side=np.array([-d[1],0,d[0]]); hid=near_(nodes,.95,1.)&near_(nodes,1.62,1.)
    out=np.zeros(len(nodes),bool)
    for sg in(1,-1): q=nodes+side*sg*.8; out|=open_(q,1.62,10.)&g.see(eye(nodes,1.62),eye(q,1.62))
    for i in np.flatnonzero(low): cov.append((nodes[i],d,'low'))
    for i in np.flatnonzero(hid&out): cov.append((nodes[i],d,'corner'))
rng=np.random.default_rng(4); ch=[]
half=[c for c in cov if c[0][0]<-.01]; rng.shuffle(half); half.sort(key=lambda c:c[2]!='low')
for p,d,k in half:
    if all(np.linalg.norm(p-q)>(2.2) or (dd[0]*d[0]+dd[1]*d[1]<-.3 and np.linalg.norm(p-q)>.6) for q,dd,_ in ch): ch.append((p,d,k))
cover=[]
for p,d,k in ch:
    for m in(1,-1): cover.append(dict(x=round(m*p[0],2)+0.,y=round(p[1],2),z=round(m*p[2],2)+0.,facing=round(math.atan2(-m*d[0],-m*d[1]),3),type=k))
cols=[dict(min=r3(c['min']),max=r3(c['max']),surface=c['surface'],kind=c['kind'],name=c['name'].replace('prop-','')) for c in g.C]; clips=[dict(min=r3(c['min']),max=r3(c['max']),surface='none',kind='clip',name=c['name']) for c in g.clip]; gates=[dict(name=q['name'],min=r3(q['min']),max=r3(q['max']),surface='wood',kind='gate') for q in g.T['gates']]
# the two windows that look out of the small match: planks in the game (js/stage.js boarded()), here only the part that stops people and bullets
WIN=[dict(name='window-A',min=[-20.98,4.4,-8.0],max=[-20.67,5.9,-6.7],surface='wood',kind='gate'),dict(name='window-B',min=[20.67,4.4,6.7],max=[20.98,5.9,8.0],surface='wood',kind='gate')]
J=dict(name='Dead City',units='metres',up='+Y',yaw='radians, 0 looks to -Z, positive turns left (three.js camera.rotation.y)',bounds=dict(min=[-29,0,-18],max=[29,14,18]),player=dict(radius=.32,height=1.8,crouchHeight=1.2,eye=1.62,step=.36,runSpeed=5.8,note='the map was checked with these numbers'),
 modes=modes,respawns=re,gates=gates+WIN,zones=Z,
 objectives=dict(hill=dict(x=0.,y=0.,z=0.,radius=6.,name='Fountain'),bombSites=[dict(name='A',x=-13.6,y=0.,z=8.6,radius=2.5),dict(name='B',x=13.6,y=0.,z=-8.6,radius=2.5)],pickups=[dict(x=x,y=y,z=z) for a,y,b in((0.,0.,-15.),(-3.3,0.,0.),(-17.,3.4,-8.6)) for x,z in((a,b),(-a+0.,-b+0.))]),
 light=dict(lightMapIntensity=round(math.pi*1.25,4),sun=dict(position=[-25,100,65],color=[1.,.90,.74],intensity=4.2,shadowCamera=dict(left=-40,right=40,top=32,bottom=-32,near=60,far=190)),ambient=dict(sky=[.52,.66,.92],ground=[.62,.45,.28],intensity=1.7),toneMapping='AgXToneMapping',exposure=1.25),
 fog=dict(color=[.66,.66,.62],near=60,far=420),minimap=dict(image='minimap.png',min=[-30,-19],max=[30,19],note='world x -> right, world z -> down'),
 cover=cover,colliders=cols+clips,nav=dict(cell=.5,nodes=[round(float(v),2)+0. for v in nodes.ravel()],links=[a for l in links for a in l],drops=[a for l in drops for a in l]))
def pick():
    bad=[]
    for n,L in(('respawn',re),('pickup',J['objectives']['pickups']),('cover',cover))+tuple((m,v['spawns'][t]) for m,v in modes.items() for t in 'AB'):
        for q in L:
            if g.blocked(q['x'],q['y'],q['z'],r=.3): bad.append((n,q))
    return bad
print('blocked points',pick()); print('nodes',len(nodes),'links',len(links),'drops',len(drops),'cover',len(cover),{k:sum(c['type']==k for c in cover) for k in('low','corner')},'colliders',len(cols),'clips',len(clips))
json.dump(J,open('pack/dead-city.json','w'),separators=(',',':')); import os; print('json',os.path.getsize('pack/dead-city.json')//1024,'KB')
# ---- collision glb: one node per box, its size in the scale
B=np.array([[x,y,z] for x in(-.5,.5) for y in(-.5,.5) for z in(-.5,.5)],'f4'); I=np.array([0,1,3,0,3,2,4,6,7,4,7,5,0,4,5,0,5,1,2,3,7,2,7,6,0,2,6,0,6,4,1,5,7,1,7,3],'u2'); b=B.tobytes()+I.tobytes(); N=[]; cnt={}
def node(c,pre): 
    n=f"{pre}-{c['name'] or c['surface']}"; cnt[n]=cnt.get(n,0)+1; a,q=np.array(c['min']),np.array(c['max']); N.append(dict(name=f'{n}-{cnt[n]:03d}' if pre!='gate' else c['name'],mesh=0,translation=r3((a+q)/2),scale=r3(q-a),extras=dict(surface=c['surface'],kind=c['kind']))); return len(N)-1
groups=[('solid',[node(c,'box') for c in cols]),('clip-players-only',[node(c,'clip') for c in clips]),('gates',[node(c,'gate') for c in gates])]; top=[]
for n,k in groups: N.append(dict(name=n,children=k)); top.append(len(N)-1)
js=json.dumps(dict(asset=dict(version='2.0',generator='Dead City map'),scene=0,scenes=[dict(name='collision',nodes=top)],nodes=N,meshes=[dict(name='box',primitives=[dict(attributes=dict(POSITION=0),indices=1)])],accessors=[dict(bufferView=0,componentType=5126,count=8,type='VEC3',min=[-.5]*3,max=[.5]*3),dict(bufferView=1,componentType=5123,count=36,type='SCALAR')],bufferViews=[dict(buffer=0,byteOffset=0,byteLength=96,target=34962),dict(buffer=0,byteOffset=96,byteLength=72,target=34963)],buffers=[dict(byteLength=len(b))]),separators=(',',':')).encode(); js+=b' '*(-len(js)%4); open('pack/dead-city-collision.glb','wb').write(struct.pack('<III',0x46546c67,2,28+len(js)+len(b))+struct.pack('<II',len(js),0x4e4f534a)+js+struct.pack('<II',len(b),0x4e4942)+b)
