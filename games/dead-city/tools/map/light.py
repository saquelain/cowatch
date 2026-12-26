"""light.py: b_sky + b_sun -> denoise (Open Image Denoise) -> light.jpg. stored = sqrt-like sRGB of value/K"""
import numpy as np,ctypes as C,glob,json,sys
from PIL import Image
K=1.25; FILL=np.array([.150,.128,.104])
def oidn(x):
    import bpy; so=['/tmp/deadcity/map/v/lib/python3.13/site-packages/bpy/lib/libOpenImageDenoise.so.2']; L=C.CDLL(so[0]); P=C.c_void_p; Z=C.c_size_t
    for f,r,a in(('oidnNewDevice',P,[C.c_int]),('oidnCommitDevice',None,[P]),('oidnNewFilter',P,[P,C.c_char_p]),('oidnSetSharedFilterImage',None,[P,C.c_char_p,P,C.c_int,Z,Z,Z,Z,Z]),('oidnSetFilterBool',None,[P,C.c_char_p,C.c_bool]),('oidnCommitFilter',None,[P]),('oidnExecuteFilter',None,[P]),('oidnGetDeviceError',C.c_int,[P,C.POINTER(C.c_char_p)])): g=getattr(L,f); g.restype=r; g.argtypes=a
    x=np.ascontiguousarray(x,'f4'); o=np.empty_like(x); D=L.oidnNewDevice(1); L.oidnCommitDevice(D); F=L.oidnNewFilter(D,b'RT'); L.oidnSetFilterBool(F,b'hdr',True); H,W=x.shape[:2]; L.oidnSetSharedFilterImage(F,b'color',x.ctypes.data,3,W,H,0,0,0); L.oidnSetSharedFilterImage(F,b'output',o.ctypes.data,3,W,H,0,0,0); L.oidnCommitFilter(F); L.oidnExecuteFilter(F); m=C.c_char_p(); e=L.oidnGetDeviceError(D,C.byref(m)); assert e==0,m.value; return o
if __name__=='__main__':
    a,b=np.load('b_sky.npy'),np.load('b_sun.npy'); own=(a.sum(-1)+b.sum(-1))>0
    # fill the empty places between the islands so that nothing dark leaks in
    from scipy.ndimage import distance_transform_edt as edt
    ix=edt(~own,return_distances=False,return_indices=True); a,b=a[tuple(ix)],b[tuple(ix)]; x=oidn(a)+oidn(b); lum=x@[.3,.59,.11]; ao=np.load('b_ao.npy')[...,:1][tuple(ix)]; ao=oidn(np.repeat(ao,3,-1))[...,:1]; x=x+FILL*(.35+.65*ao)*np.exp(-lum/.13)[...,None]; print('dark places before',np.percentile(lum[own],[2,10,25]).round(3)); lum=x@[.3,.59,.11]; print('light mean',x[own].mean(0),'p50',np.percentile(lum[own],50),'p99',np.percentile(lum[own],99),'over',(x[own]>K).mean())
    s=np.clip(x/K,0,1); s=np.where(s<.0031308,s*12.92,1.055*np.maximum(s,1e-9)**(1/2.4)-.055); Image.fromarray((s*255+.5).astype('u1')).save('light.jpg',quality=int(sys.argv[1]) if len(sys.argv)>1 else 88,subsampling=0); import os; print('light.jpg',os.path.getsize('light.jpg')/1e6,'MB')
