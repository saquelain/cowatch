"""hsky.py: sky picture (equirectangular), broken grey cloud with a low warm sun behind it. sky.npy keeps the linear light for the bake"""
import sys,os; sys.path.insert(0,os.environ.get('MAPKIT',os.path.join(os.path.dirname(os.path.abspath(__file__)),'../map')))
import numpy as np
from PIL import Image
from tex import vn
SUN=np.array([-12.,20,-32]); SUN/=np.linalg.norm(SUN); SUNC=(1.,.76,.48); SUNI=4.0
def main():
    W,H=2048,1024; u=(np.arange(W)+.5)/W; v=1-(np.arange(H)+.5)/H; U,V=np.meshgrid(u,v); a=(U-.5)*2*np.pi; e=(V-.5)*np.pi; D=np.stack([np.cos(e)*np.cos(a),np.sin(e),np.cos(e)*np.sin(a)],-1); y=np.clip(D[...,1],0,1); mu=np.clip(D@SUN,-1,1); ss=lambda a,b,x:(lambda t:t*t*(3-2*t))(np.clip((x-a)/(b-a),0,1)); A=lambda *c:np.array(c)
    d=np.maximum(D[...,1]+.10,.07); x,z=D[...,0]/d,D[...,2]/d
    def f(x,z,s,o=6,g=.55):
        r=0;w=0;k=1.
        for i in range(o): r=r+k*vn(x*2**i+700,z*2**i+700,4096,4096,s+i); w+=k; k*=g
        return r/w
    wx,wz=f(x*.35,z*.35,5,3),f(x*.35,z*.35,9,3); q=f(x*.62+.6*wx,z*.75+.6*wz,21); q2=f(x*.62+.6*wx-.10*SUN[0]/SUN[1],z*.75+.6*wz-.10*SUN[2]/SUN[1],21) # the same a little towards the sun: which side of a cloud is lit
    det=f(x*4+wx,z*4.6+wz,41,4); blue=A(.24,.35,.48)+(A(.55,.58,.58)-A(.24,.35,.48))*np.exp(-y*5)[...,None]; cl=ss(.30,.45,q+.09*(det-.5)); th=ss(.36,.70,q); lit=np.clip((q-q2)*9+.5,0,1)
    base=A(.53,.56,.60)*(1-th)[...,None]+A(.225,.255,.30)*th[...,None]; base=base*(1+.28*(det-.5))[...,None]; warm=(np.maximum(mu,0)**3)[...,None]; base=base+(lit*(1-.6*th))[...,None]*(A(.13,.13,.125)+warm*A(.55,.36,.16)); C=blue*(1-cl[...,None])+base*cl[...,None]
    thin=np.clip(1-.8*cl*th,0,1); C=C+(np.maximum(mu,0)**9*.42*thin+np.maximum(mu,0)**60*.9*thin)[...,None]*A(1,.72,.40); hz=np.exp(-y*13)[...,None]; ho=A(.56,.575,.58)+warm*A(.42,.22,.02); C=C*(1-.80*hz)+ho*.80*hz; g=np.clip(-D[...,1]*9,0,1)[...,None]; C=C*(1-g)+A(.20,.215,.22)*g; C=np.clip(C,0,1.9)
    np.save('sky.npy',C.astype('f4')); s=np.where(C<.0031308,C*12.92,1.055*np.maximum(C,1e-9)**(1/2.4)-.055); Image.fromarray((np.clip(s,0,1)*255+.5).astype('u1')).save('pack/sky.jpg',quality=88,subsampling=0); w=np.cos(e)*np.maximum(D[...,1],0); print('light from the sky, upwards',(C*w[...,None]).sum((0,1))*(2*np.pi/W)*(np.pi/H)); print('horizon',C[(abs(D[...,1]-.02)<.01)].mean(0))
if __name__=='__main__': main()
