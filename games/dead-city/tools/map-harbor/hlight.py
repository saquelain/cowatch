"""hlight.py [quality]: b_sky + b_sun + b_ao -> without noise -> light.jpg, stored as sRGB of value/K"""
import sys,os; sys.path.insert(0,os.environ.get('MAPKIT',os.path.join(os.path.dirname(os.path.abspath(__file__)),'../map')))
import numpy as np
from PIL import Image
from scipy.ndimage import distance_transform_edt as edt
from light import oidn
K=1.25; FILL=np.array([.165,.172,.180])
a,b=np.load('b_sky.npy'),np.load('b_sun.npy'); own=(a.sum(-1)+b.sum(-1))>0; ix=edt(~own,return_distances=False,return_indices=True); a,b=a[tuple(ix)],b[tuple(ix)]; x=oidn(a)*1.22+oidn(b)*1.1; lum=x@[.3,.59,.11]; ao=np.load('b_ao.npy')[...,:1][tuple(ix)]; ao=oidn(np.repeat(ao,3,-1))[...,:1]; print('dark places before',np.percentile(lum[own],[2,10,25]).round(3)); x=x*(1+.30*np.exp(-lum/.16))[...,None]+FILL*(.30+.70*ao)*np.exp(-lum/.17)[...,None]; lum=x@[.3,.59,.11]; print('light mean',x[own].mean(0),'p50',np.percentile(lum[own],50),'p99',np.percentile(lum[own],99),'over',(x[own]>K).mean())
s=np.clip(x/K,0,1); s=np.where(s<.0031308,s*12.92,1.055*np.maximum(s,1e-9)**(1/2.4)-.055); Image.fromarray((s*255+.5).astype('u1')).save('light.jpg',quality=int(sys.argv[1]) if len(sys.argv)>1 else 88,subsampling=0); print('light.jpg',os.path.getsize('light.jpg')/1e6,'MB')
