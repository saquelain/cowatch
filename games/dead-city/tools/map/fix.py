"""fix.py: corrections after the light bake. boxes(T): finer boxes for props; keep(v,i,m): drops stray stones of the upper storey inside the workshops"""
import numpy as np,math
FINE={'barrels':[(-.297,-.297,.52,0,1.2,.52),(.30,-.288,.52,0,1.09,.52),(.02,.283,.54,0,1.15,.54)],'handcart':[(-.325,0,1.75,.0,1.25,1.3)],'palm':[(0,0,.5,0,5.5,.5)],'well':[(0,0,1.92,0,.9,1.0),(0,0,1.0,0,.9,1.92),(0,0,1.55,0,.9,1.55)]}
SF={'well':'stone'}
def boxes(T):
    out=[c for c in T['col'] if not any(c['name']=='prop-'+n for n in FINE)]; clip=[]
    def add(p,b,**k):
        ox,oz,w,a,h,d=b; t=math.radians(p['turn']); c,s=round(math.cos(t)),round(math.sin(t)); x,z=ox*c+oz*s,-ox*s+oz*c; w,d=(d,w) if s else (w,d); x+=p['p'][0]; z+=p['p'][2]; y=p['p'][1]; return dict(min=[x-w/2,y+a,z-d/2],max=[x+w/2,y+h,z+d/2],**k)
    for p in T['props']:
        for b in FINE.get(p['name'],()): out.append(add(p,b,surface=SF.get(p['name'],'wood'),kind='solid',name='prop-'+p['name']))
        if p['name']=='handcart': clip.append(add(p,(.875,0,.65,0,1.25,1.1),surface='none',kind='clip',name='cart handles'))
    A,B=np.array([-12.0,3.43,-7.4]),np.array([-11.6,6.5,-8.9])          # fallen roof beam upstairs
    for i in range(8):
        a,b=A+(B-A)*i/8,A+(B-A)*(i+1)/8; lo,hi=np.minimum(a,b),np.maximum(a,b); lo[[0,2]]-=.05; hi[[0,2]]+=.05
        for s in(1,-1): q=np.array([s,1,s]); u,v=lo*q,hi*q; out.append(dict(min=np.minimum(u,v).tolist(),max=np.maximum(u,v).tolist(),surface='wood',kind='solid',name='beam'))
    return out,clip
def keep(v,i,m):
    if m not in('stone','decals','plaster','brick','wood'): return i
    c=v[i]; r=np.ones(len(i),bool)
    for s in(1,-1):
        x,y,z=c[...,0]*s,c[...,1],c[...,2]*s; low=(y<3.63).any(1)&((y<3.98).all(1)|(m=='decals'))
        a=low&((x>-21.3)&(x<-14.6)&(z>6.1)&(z<6.72)).all(1)&(x>-20.6).any(1); b=low&((x>-15.25)&(x<-14.55)&(z>6.1)&(z<12.1)).all(1)&(z<11.6).any(1)&((y>.3).any(1)|(z<7.3).all(1))
        if m=='wood': a=a&(y>2.9).all(1)&((x.max(1)-x.min(1))<.4)&(z<6.7).all(1); b=((y>2.9)&(y<3.98)&(x>-15.1)&(x<-14.4)&(z>6.2)&(z<11.6)).all(1)&((z.max(1)-z.min(1))<.4)&((x.max(1)-x.min(1))>.2)
        r&=~(a|b)
        if m=='stone': r&=~((x>-15.62)&(x<-14.93)&(z>11.85)&(z<12.12)&(y>.72)&(y<2.75)).all(1)
        if m=='decals': # patches that hang in an open arch or door: the whole patch goes
            hit=np.zeros(len(i),bool)
            for x0,x1,z0,z1,h in((-21.1,-20.4,.45,3.55,3.1),(-21.1,-20.4,-17.35,-14.25,3.1),(-21.1,-20.4,12.65,15.75,3.1),(-21.1,-20.6,8.05,10.55,2.9),(-9.4,-8.9,5.05,7.55,2.9),(-.35,.35,-15.45,-12.75,2.85),(-12.45,-11.25,11.6,12.1,2.2),(-16.4,-13.6,3.9,4.4,2.2)):
                ylo=1.15 if z1==4.4 else .06; k=c.mean(1); X,Y,Z=k[:,0]*s,k[:,1],k[:,2]*s; hit|=(X>x0)&(X<x1)&(Z>z0)&(Z<z1)&(Y<h)&(Y>ylo)
            if hit.any():
                key=np.unique(np.round(v,3),axis=0,return_inverse=True)[1].ravel(); j=key[i]; bad=set(j[hit].ravel().tolist())
                while True:
                    t=np.isin(j,list(bad)).any(1); n=set(j[t].ravel().tolist())
                    if len(n)==len(bad): break
                    bad=n
                r&=~t
    return i[r]
