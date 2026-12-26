import numpy as np
for k in('Melee','Up','KO','Stumble','Injured','Dizzy','Over','Flex','Fast'):
    d=np.load(f'clips/{k}.npz'); N=[str(n)[10:] for n in d['names']]; A=d['anim']; g=lambda n:A[:,N.index(n)][:,:3,3]
    hip,head,rh,lh,ch=g('Hips'),g('Head'),g('RightHand'),g('LeftHand'),g('Spine2'); st=max(1,len(A)//16); fr=A[:,N.index('Hips')][:,:3,:3]@np.linalg.inv(d['rest'][N.index('Hips')][:3,:3])
    print(k,len(A)); print('  hip z',np.round(hip[::st,2],2)); print('  hip y',np.round(hip[::st,1]-hip[0,1],2)); print('  head z',np.round(head[::st,2],2)); print('  chest fwd z',np.round((fr@np.array([0,-1,0]))[::st,2],2)); print('  rh -y',np.round(-(rh-hip)[::st,1],2)); print('  rh z',np.round(rh[::st,2],2)); print('  lh z',np.round(lh[::st,2],2))
