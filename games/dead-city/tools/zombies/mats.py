"""procedural materials for the bake: colour, roughness and metal come out of plain values so they can be baked"""
from bl import *
class N:
    def __init__(s,m): s.t=m.node_tree; s.n=s.t.nodes; s.l=s.t.links; s.p=next(n for n in s.n if n.type=='BSDF_PRINCIPLED'); s.geo=s.n.new('ShaderNodeNewGeometry')
    def noise(s,scale,detail=3,rough=.5,off=0,vec=None,dist=0):
        a=s.n.new('ShaderNodeVectorMath'); a.operation='ADD'; s.l.new(vec or s.geo.outputs['Position'],a.inputs[0]); a.inputs[1].default_value=(off,off*1.7,off*.3); q=s.n.new('ShaderNodeTexNoise'); s.l.new(a.outputs[0],q.inputs['Vector']); q.inputs['Scale'].default_value=scale; q.inputs['Detail'].default_value=detail; q.inputs['Roughness'].default_value=rough; q.inputs['Distortion'].default_value=dist; return q.outputs[0]
    def scalepos(s,v): a=s.n.new('ShaderNodeVectorMath'); a.operation='MULTIPLY'; s.l.new(s.geo.outputs['Position'],a.inputs[0]); a.inputs[1].default_value=v; return a.outputs[0]
    def rng(s,x,a,b,c=0,d=1): q=s.n.new('ShaderNodeMapRange'); s.l.new(x,q.inputs[0]); [setattr(q.inputs[i+1],'default_value',v) for i,v in enumerate((a,b,c,d))]; return q.outputs[0]
    def mth(s,op,a,b): q=s.n.new('ShaderNodeMath'); q.operation=op; [s.l.new(v,q.inputs[i]) if hasattr(v,'links') else setattr(q.inputs[i],'default_value',v) for i,v in enumerate((a,b))]; return q.outputs[0]
    def mix(s,f,a,b,mode='MIX'):
        q=s.n.new('ShaderNodeMix'); q.data_type='RGBA'; q.blend_type=mode; I=[i for i in q.inputs if i.enabled or True]; F=q.inputs[0]; A,B=[i for i in q.inputs if i.type=='RGBA'][:2]
        for v,k in ((f,F),(a,A),(b,B)):
            if hasattr(v,'links'): s.l.new(v,k)
            else: k.default_value=(*v,1) if isinstance(v,tuple) else v
        return next(o for o in q.outputs if o.type=='RGBA')
    def z(s): q=s.n.new('ShaderNodeSeparateXYZ'); s.l.new(s.geo.outputs['Position'],q.inputs[0]); return q.outputs
    def col(s,c): s.l.new(c,s.p.inputs['Base Color'])
    def rough(s,c): s.l.new(c,s.p.inputs['Roughness'])
    def bump(s,h,dist=.0004,strength=1): q=s.n.new('ShaderNodeBump'); s.l.new(h,q.inputs['Height']); q.inputs['Distance'].default_value=dist; q.inputs['Strength'].default_value=strength; s.l.new(q.outputs[0],s.p.inputs['Normal'])
DUST={1:(.20,.18,.15),2:(.34,.26,.17)}
FAB=('shirt','pants','nylon','web','loop','glove','suede','scarf','cap','pack','knit','cord','patch','team','foam','thread')
def dress(M,team):
    mul=lambda c,k: tuple(min(1,x*k) for x in c)
    for k,m in M.items():
        m['base']=list(next(n for n in m.node_tree.nodes if n.type=='BSDF_PRINCIPLED').inputs['Base Color'].default_value); s=N(m); base=tuple(s.p.inputs['Base Color'].default_value)[:3]; r0=s.p.inputs['Roughness'].default_value
        if k in('eye',):
            q=s.z(); e=s.n.new('ShaderNodeTexCoord'); # iris by distance from the front of each eye
            x=s.mth('ABSOLUTE',q[0],0); dx=s.mth('SUBTRACT',x,.0305); dz=s.mth('SUBTRACT',q[2],1.7352); d=s.mth('SQRT',s.mth('ADD',s.mth('MULTIPLY',dx,dx),s.mth('MULTIPLY',dz,dz)),0); c=s.mix(s.rng(d,.0052,.0059),(.05,.085,.09),(.62,.56,.52)); c=s.mix(s.rng(d,.0021,.0026),(.004,.004,.004),c); s.col(c); continue
        if k in('hole','lens','smoke','glow','ink'): continue
        if k=='skin':
            a=s.mix(s.rng(s.noise(26,4),.35,.7),(.40,.225,.155),(.30,.150,.100)); a=s.mix(s.rng(s.noise(420,2),.55,.75,0,.28),a,(.22,.10,.07)); a=s.mix(s.rng(s.noise(9,2,off=5),.45,.75,0,.35),a,(.42,.19,.14)); s.col(a); s.rough(s.rng(s.noise(120,3),.3,.7,.40,.60)); s.bump(s.noise(900,2),.00025,.6); continue
        c=base
        if k in('shirt','pants') and team==1:
            v=s.scalepos((1,1,1.75)); C=[(.052,.062,.074),(.088,.104,.120),(.026,.031,.040),(.135,.150,.162)]
            c=s.mix(s.rng(s.noise(9.5,2.2,.55,3,v,.35),.500,.512),C[0],C[1]); c=s.mix(s.rng(s.noise(12.5,2.4,.55,11,v,.45),.575,.587),c,C[2]); c=s.mix(s.rng(s.noise(17,2.2,.5,23,v,.4),.632,.644),c,C[3])
        elif k=='pants' or k=='scarf' or k=='shirt':
            c=s.mix(s.rng(s.noise(6,3,.55,7),.35,.68),mul(base,.86),mul(base,1.14))
        elif k in('nylon','web','pack','cap','suede','glove','loop'): c=s.mix(s.rng(s.noise(14,4,.6,4),.3,.7),mul(base,.80),mul(base,1.20))
        elif k in('paint','plastic','pad','gun','shell'): c=s.mix(s.rng(s.noise(30,4,.6,2),.3,.72),mul(base,.85),mul(base,1.2))
        # worn edges and dirt in the folds
        at=s.n.new('ShaderNodeAttribute'); at.attribute_name='pt'; pt=at.outputs['Fac']
        if k in('shirt','pants','scarf','cap','pack','nylon','glove','suede'): c=s.mix(s.rng(pt,.508,.545,0,.50),c,mul(tuple(x*.6+.10 for x in base),1.35)); c=s.mix(s.rng(pt,.492,.455,0,.45),c,mul(base,.42))
        if k in('plastic','paint','pad','shell','gun'): c=s.mix(s.mth('MULTIPLY',s.rng(pt,.60,.82,0,.55),s.rng(s.noise(90,4,.7),.50,.62)),c,(.13,.13,.125))
        if k in('metal','brass'): c=s.mix(s.rng(s.noise(60,4,.7),.45,.7,0,.6),base,mul(base,.45))
        # dust rises from the ground, and a little everywhere
        dz=s.rng(s.z()[2],.02,.62,.62,0); c=s.mix(s.mth('MULTIPLY',dz,s.rng(s.noise(13,6,.68,9),.36,.66)),c,DUST[team])
        if k in FAB or k in('pad','paint','rubber'): c=s.mix(s.rng(s.noise(5.5,7,.70,31),.52,.80,0,.34),c,DUST[team])
        if k in FAB: c=s.mix(.5,c,s.mix(s.noise(700,2,.8,1),(.35,.35,.35),(.65,.65,.65)),'OVERLAY')
        s.col(c); s.rough(s.rng(s.noise(45,5,.7,17),.3,.7,max(.05,r0-.10),min(1,r0+.10)))
        if k in FAB: s.bump(s.noise(1500,1.5,.6),.0003,.55)
        elif k in('plastic','pad','shell','gun','rubber','paint'): s.bump(s.noise(1300,2,.6),.00016,.45)

def wear(L):
    """edge/fold value per vertex, 0.5 = flat, more = sticks out"""
    for o in L:
        m=o.data; n=len(m.vertices); E=np.empty(len(m.edges)*2,np.int32); m.edges.foreach_get('vertices',E); E=E.reshape(-1,2); P=co(o); N=np.empty(n*3,np.float32); m.vertex_normals.foreach_get('vector',N); N=N.reshape(-1,3); d=P[E[:,1]]-P[E[:,0]]; d/=np.maximum(np.linalg.norm(d,axis=1,keepdims=True),1e-12); S=np.zeros((n,3)); c=np.zeros(n)
        for k in range(3): S[:,k]=np.bincount(E[:,0],d[:,k],n)-np.bincount(E[:,1],d[:,k],n)
        c=np.bincount(E[:,0],minlength=n)+np.bincount(E[:,1],minlength=n); S/=np.maximum(c,1)[:,None]; a=np.arccos(np.clip((S*N).sum(1),-1,1))/np.pi; b=(a+np.bincount(E[:,0],a[E[:,1]],n)+np.bincount(E[:,1],a[E[:,0]],n))/(1+c); t=m.attributes.new('pt','FLOAT','POINT'); t.data.foreach_set('value',b.astype(np.float32))
