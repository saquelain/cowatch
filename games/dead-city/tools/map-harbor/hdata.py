"""hdata.py -> pack/town.json: everything the game knows about the harbour besides the picture"""
import sys,os; sys.path.insert(0,os.environ.get('MAPKIT',os.path.join(os.path.dirname(os.path.abspath(__file__)),'../map')))
import hgame as g,numpy as np,json,math
from hsky import SUN,SUNC,SUNI
r3=lambda v:[round(float(a),3)+0. for a in v]; pi=math.pi
yaw=lambda p,q:round(math.atan2(-(q[0]-p[0]),-(q[2]-p[2])),3)
def sp(p,q,**k): return dict(x=p[0]+0.,y=p[1]+0.,z=p[2]+0.,yaw=yaw(p,q),**k)
m_=lambda s:dict(s,x=-s['x']+0.,yaw=-s['yaw']+0.)
def both(L): return dict(A=L,B=[m_(s) for s in L])
AS=[sp(p,(-34,0,-9.6 if p[2]<-6 else -3.4)) for p in g.SA]; SS=[sp(p,(-17.6,0,3 if i==0 else 26)) for i,p in enumerate(g.S1)]; GN=[q['name'] for q in g.T['gates']]
mode=lambda a,b,sm:dict(teamA=a,teamB=b,spawns=both((SS if sm else AS)[:max(a,b)]),gatesClosed=GN if sm else [],small=sm)
modes={f'{a}v{b}':mode(a,b,sm) for a,b,sm in((1,1,1),(2,2,1),(1,2,1),(2,1,1),(3,3,0),(2,3,0),(3,2,0),(4,4,0),(5,5,0))}
for v in modes.values(): v['small']=bool(v['small'])
re=[]
for L,sm in((g.DM,False),(g.DS,True)):
    for p in L: s=sp(p,(0,0,-6.8) if abs(p[2])<12 else (0,0,p[2]*.6),small=sm); re+=[s,m_(s)]
Z=[]
def zn(n,mn,mx,**k): Z.append(dict(name=n,min=mn,max=mx,**k))
def zz(a,b,mn,mx,**k): zn(a,mn,mx,**k); zn(b,[-mx[0]+0.,mn[1],mn[2]],[-mn[0]+0.,mx[1],mx[2]],**k)
zz('Deck house, west','Deck house, east',[-21.6,1.3,-28.1],[-18.3,4,-21.1],indoor=True,ambient=.5); zn('Ship deck',[-30,1.3,-28.5],[30,9,-21.1]); zn('Crane container',[-3,0,-8],[3,2.5,-5.6],indoor=True,ambient=.55)
zz('Container A','Container B',[-23,0,-7.9],[-17,2.5,-5.5],indoor=True,ambient=.5); zz('Container A','Container B',[-13.4,0,-9.6],[-11,2.5,-3.6],indoor=True,ambient=.55); zz('Container A','Container B',[-35.7,0,-7.2],[-29.7,2.5,-4.8],indoor=True,ambient=.55)
zn('Warehouse office',[-4.5,3.3,18.5],[4.5,7.6,23],indoor=True,ambient=.5); zn('Mezzanine',[-15,3.3,16.6],[15,9,23],indoor=True,ambient=.6); zn('Warehouse',[-15,0,9],[15,9,23],indoor=True,ambient=.5)
zz('Customs house, upstairs','Harbour office, upstairs',[-32,3.3,9],[-20,7,21],indoor=True,ambient=.5); zz('Customs house','Harbour office',[-32,0,9],[-20,3.3,21],indoor=True,ambient=.42); zz('Guard hut, west','Guard hut, east',[-44.2,0,6.7],[-41,2.7,9.7],indoor=True,ambient=.55)
zz('Footbridge, west','Footbridge, east',[-20,3.2,18.9],[-15,8,20.6]); zz('Alley, west','Alley, east',[-20,0,9],[-15,3.2,23]); zn('Back alley',[-20,0,23],[20,8,28]); zz('Back alley, west','Back alley, east',[-32,0,21],[-20,8,28]); zz('Fuel shed, west','Fuel shed, east',[-45,0,14.6],[-38,8,21])
zn('Crane',[-10,0,-14],[10,12,2]); zn('Quay',[-20,0,-21.1],[20,9,-14]); zz('Quay, west','Quay, east',[-36,0,-21.1],[-20,9,-14]); zz('Container yard, west','Container yard, east',[-36,0,-14],[-10,12,2]); zn('Rail street',[-36,0,2],[36,12,9]); zz('West yard','East yard',[-45,0,-21.1],[-32,12,28])
# ---- walking grid
s=g.near(*g.SA[0][::2]); live=np.isfinite(g.dij(s)); ix=np.cumsum(live)-1; keep=np.flatnonzero(live); links=[(int(ix[a]),int(ix[b])) for a in keep for b,_ in g.E[a] if live[b] and a<b]; drops=[(int(ix[a]),int(ix[b])) for a in keep for b,_ in g.drop[a] if live[b]]; assert not [1 for a in keep for b,_ in g.E[a] if live[b] and a not in[m for m,_ in g.E[b]]]
nodes=g.NP_[keep]
# ---- cover: standing places right behind something, west half and its mirror picture
hf=nodes[nodes[:,0]<.01]; eye=lambda q,h:q+np.array([0,h,0]); cov=[]; dirs=[(math.cos(a),math.sin(a)) for a in np.arange(8)*pi/4]
for d in dirs:
    v=np.array([d[0],0,d[1]]); side=np.array([-d[1],0,d[0]]); nr=lambda q,h,L:~g.see(eye(q,h),eye(q,h)+v*L); a95=nr(hf,.95,1.); a55=a95&nr(hf,.55,1.); w=np.flatnonzero(a55); lo=np.zeros(len(hf),bool); lo[w]=g.see(eye(hf[w],1.62),eye(hf[w],1.62)+v*9.); w2=np.flatnonzero(a95&nr(hf,1.62,1.)); out=np.zeros(len(w2),bool)
    for sg in(1,-1): q=hf[w2]+side*sg*.8; out|=g.see(eye(q,1.62),eye(q,1.62)+v*10.)&g.see(eye(hf[w2],1.62),eye(q,1.62))
    cov+=[(hf[i],d,'low') for i in np.flatnonzero(lo)]+[(hf[i],d,'corner') for i in w2[out]]
rng=np.random.default_rng(4); rng.shuffle(cov); cov.sort(key=lambda c:c[2]!='low'); ch=[]
for p,d,k in cov:
    if all(np.linalg.norm(p-q)>2.4 or (dd[0]*d[0]+dd[1]*d[1]<-.3 and np.linalg.norm(p-q)>.6) for q,dd,_ in ch): ch.append((p,d,k))
cover=[dict(x=round(m*p[0],2)+0.,y=round(p[1],2),z=round(p[2],2)+0.,facing=round(math.atan2(-m*d[0],-d[1]),3)+0.,type=k) for p,d,k in ch for m in((1,-1) if p[0]<-.3 else (1,))]
box=lambda c:dict(min=r3(c['min']),max=r3(c['max']),surface=c['surface'],kind=c['kind'],name=c['name'].replace('prop-',''))
gates=[dict(name=q['name'],min=r3(q['min']),max=r3(q['max']),surface='metal',kind='gate') for q in g.T['gates']]
P100=SUN*100
J=dict(name='Harbor',units='metres',up='+Y',yaw='radians, 0 looks to -Z, positive turns left (three.js camera.rotation.y)',bounds=dict(min=[-45,0,-28],max=[45,14,28]),player=dict(radius=.32,height=1.8,crouchHeight=1.2,eye=1.62,step=.36,runSpeed=5.8,note='the map was checked with these numbers'),modes=modes,respawns=re,gates=gates,zones=Z,
 objectives=dict(hill=dict(x=0.,y=0.,z=-6.8,radius=6.,name='Crane'),bombSites=[dict(name='A',x=-12.2,y=0.,z=-10.6,radius=2.5),dict(name='B',x=12.2,y=0.,z=-10.6,radius=2.5)],pickups=[dict(x=a,y=y,z=z) for a,y,z in((0.,1.4,-22.6),(0.,.12,-6.8),(0.,3.4,17.8),(-25.,3.4,12.8),(25.,3.4,12.8))]),
 light=dict(lightMapIntensity=round(pi*1.25,4),sun=dict(position=r3(P100),color=list(SUNC),intensity=SUNI,shadowCamera=dict(left=-56,right=56,top=38,bottom=-30,near=45,far=160)),ambient=dict(sky=[.62,.68,.76],ground=[.34,.34,.34],intensity=1.5),toneMapping='AgXToneMapping',exposure=1.25),
 fog=dict(color=[.53,.545,.55],near=45,far=420),minimap=dict(image='minimap.webp',min=[-46,-29.2],max=[46,29.06],note='world x -> right, world z -> down'),
 cover=cover,colliders=[box(c) for c in g.C+g.CL],nav=dict(cell=.5,nodes=[round(float(v),2)+0. for v in nodes.ravel()],links=[a for l in links for a in l],drops=[a for l in drops for a in l]))
bad=[(n,q) for n,L in (('respawn',re),('pickup',J['objectives']['pickups']),('cover',cover))+tuple((m,v['spawns'][t]) for m,v in modes.items() for t in 'AB') for q in L if g.blocked(q['x'],q['y'],q['z'],r=.3) or not np.isfinite(g.dij(g.near(q['x'],q['z'],q['y'])) [s]) ] if '-check' in sys.argv else [(n,q) for n,L in (('respawn',re),('pickup',J['objectives']['pickups']),('cover',cover))+tuple((m,v['spawns'][t]) for m,v in modes.items() for t in 'AB') for q in L if g.blocked(q['x'],q['y'],q['z'],r=.3)]
print('blocked points',bad); print('nodes',len(nodes),'links',len(links),'drops',len(drops),'cover',len(cover),{k:sum(c['type']==k for c in cover) for k in('low','corner')},'boxes',len(g.C),'clips',len(g.CL)); from collections import Counter; print(Counter(c['surface'] for c in J['colliders']))
json.dump(J,open('pack/town.json','w'),separators=(',',':')); print('json',os.path.getsize('pack/town.json')//1024,'KB')
