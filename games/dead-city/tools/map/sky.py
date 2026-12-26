"""sky.py: 2048x1024 sky picture (equirectangular) with thin clouds, without the disc of the sun"""
import numpy as np
from PIL import Image
from tex import vn
SUN=np.array([-10.,40,26]); SUN/=np.linalg.norm(SUN)
def main():
    W,H=2048,1024; u=(np.arange(W)+.5)/W; v=1-(np.arange(H)+.5)/H; U,V=np.meshgrid(u,v); a=(U-.5)*2*np.pi; e=(V-.5)*np.pi; D=np.stack([np.cos(e)*np.cos(a),np.sin(e),np.cos(e)*np.sin(a)],-1); y=np.clip(D[...,1],0,1)[...,None]; mu=np.clip(D@SUN,-1,1)[...,None]; ss=lambda a,b,x:(lambda t:t*t*(3-2*t))(np.clip((x-a)/(b-a),0,1))
    ze,md,ho=np.array([.085,.22,.50]),np.array([.25,.45,.72]),np.array([.78,.74,.64]); C=ho+(md-ho)*(1-np.exp(-y*7)); C=C+(ze-md)*ss(.05,1.,y); C=C+np.array([1,.86,.62])*(.10*np.maximum(mu,0)**4+.34*np.maximum(mu,0)**40+.9*np.maximum(mu,0)**400)
    d=np.maximum(D[...,1],.02); x,z=D[...,0]/d,D[...,2]/d
    def f(x,z,s,o=6): 
        r=0;w=0;a=1.
        for i in range(o): r=r+a*vn(x*2**i+700,z*2**i+700,4096,4096,s+i); w+=a; a*=.55
        return r/w
    q=f(x*.55+.9*f(x*.4,z*.4,5,3),z*1.5+1.2*f(x*.5,z*.5,9,3),21); cl=ss(.50,.78,q)*ss(.02,.22,D[...,1])*.55; cc=np.array([1.,.97,.92])*(.80+.35*np.maximum(mu,0)**3); C=C*(1-cl[...,None])+cc*cl[...,None]
    g=np.clip(-D[...,1]*9,0,1)[...,None]; C=C*(1-g)+np.array([.62,.50,.34])*g; C=np.clip(C,0,1.6); np.save('sky.npy',C.astype('f4')); s=np.where(C<.0031308,C*12.92,1.055*np.maximum(C,1e-9)**(1/2.4)-.055); Image.fromarray((np.clip(s,0,1)*255+.5).astype('u1')).save('sky.jpg',quality=90,subsampling=0)
    w=np.cos(e)*np.maximum(D[...,1],0); print('sky irradiance up',(C*w[...,None]).sum((0,1))*(2*np.pi/W)*(np.pi/H))
if __name__=='__main__': main()
