"""tex.py <name..>: tileable 1024 px materials for the map -> tex/<name>_{c,n,o}.jpg"""
import numpy as np,sys,io
from PIL import Image
from scipy.ndimage import gaussian_filter as gf
PI=np.pi; N=1024; V,U=np.meshgrid((N-1-np.arange(N)+.5)/N,(np.arange(N)+.5)/N,indexing='ij'); rgb=lambda *c:np.array(c,float)/255; ss=lambda a,b,x:(lambda t:t*t*(3-2*t))(np.clip((x-a)/(b-a),0,1))
def mix(a,b,k): k=np.asarray(k,float)[...,None]; return np.asarray(a,float)*(1-k)+np.asarray(b,float)*k
def hs(ix,iy,seed):
    with np.errstate(over='ignore'):
        h=ix.astype(np.int64).astype(np.uint32)*np.uint32(374761393)+iy.astype(np.int64).astype(np.uint32)*np.uint32(668265263)+np.uint32((seed*1442695041)&0xffffffff); h=(h^(h>>np.uint32(13)))*np.uint32(1274126177); h=(h^(h>>np.uint32(15)))*np.uint32(2246822519); h^=h>>np.uint32(16)
    return h.astype(np.float64)/4294967296.
def vn(x,y,fx,fy,seed):
    ix,iy=np.floor(x),np.floor(y); a,b=x-ix,y-iy; a=a**3*(a*(a*6-15)+10); b=b**3*(b*(b*6-15)+10); X0,X1,Y0,Y1=ix%fx,(ix+1)%fx,iy%fy,(iy+1)%fy
    return (hs(X0,Y0,seed)*(1-a)+hs(X1,Y0,seed)*a)*(1-b)+(hs(X0,Y1,seed)*(1-a)+hs(X1,Y1,seed)*a)*b
def fb(fx,fy,seed=0,o=4,u=None,v=None,g=.5):
    """periodic noise, fx x fy cells on the tile, 0..1"""
    u=U if u is None else u; v=V if v is None else v; s=0;w=0;a=1.
    for i in range(o): s=s+a*vn(u*fx*2**i,v*fy*2**i,fx*2**i,fy*2**i,seed+i*31); w+=a; a*=g
    return np.clip((s/w-.5)*1.7+.5,0,1)
def vor(fx,fy,seed=0,u=None,v=None,j=.8):
    x=(U if u is None else u)*fx; y=(V if v is None else v)*fy; ix,iy=np.floor(x),np.floor(y); f1=np.full(x.shape,9.); f2=f1.copy(); d_=np.zeros(x.shape)
    for a in(-1,0,1):
        for b in(-1,0,1):
            cx,cy=ix+a,iy+b; h1,h2=hs(cx%fx,cy%fy,seed),hs(cx%fx,cy%fy,seed+91); d=np.hypot(x-cx-.5-(h1-.5)*j,y-cy-.5-(h2-.5)*j); n=d<f1; f2=np.where(n,f1,np.minimum(f2,d)); d_=np.where(n,hs(cx%fx,cy%fy,seed+7),d_); f1=np.where(n,d,f1)
    return f1,f2,d_
W=lambda x,s:gf(x,s,mode='wrap')
def warp(k,f,seed): return U+k*(fb(f,f,seed)-.5),V+k*(fb(f,f,seed+5)-.5)
def cracks(f,seed,w=.03,mask=(.5,.62),k=.05):
    u,v=warp(k,6,seed); u,v=u+.012*(fb(24,24,seed+3)-.5),v+.012*(fb(24,24,seed+4)-.5); a,b,_=vor(f,f,seed,u,v); return ss(w,.0,b-a)*ss(*mask,fb(3,3,seed+9))
def bricks(rows,cols,seed,tile,joint=.011,wob=.006,vary=.0,off=.5):
    """returns edge distance (m), id noise, id noise 2, mask of the joints"""
    u=U+wob/tile*2*(fb(20,20,seed)-.5); v=V+wob/tile*2*(fb(20,20,seed+1)-.5); r=np.floor(v*rows); fy=(v*rows-r)/rows*tile; r=r%rows; x=u*cols+off*(r%2)+vary*(hs(r,r*0,seed+2)-.5); i=np.floor(x); f=x-i; c=i%cols; bw=tile/cols; j0=(hs(c,r,seed+3)-.5)*vary*.6; j1=(hs((c+1)%cols,r,seed+3)-.5)*vary*.6; w=1-j0+j1; fx=(f-j0)
    m=fx<0; fx=np.where(m,f-j0,fx); # joints move a little
    left,right=(f-j0)*bw,(1+j1-f)*bw; idc=np.where(left<0,(c-1)%cols,np.where(right<0,(c+1)%cols,c)); ex=np.minimum(np.abs(left),np.abs(right)); ey=np.minimum(fy,tile/rows-fy); e=np.minimum(ex,ey); return e,hs(idc,r,seed+5),hs(idc,r,seed+6),idc,r
# each returns colour (sRGB), height in metres, roughness, metal, tile in metres
def plaster():
    t=3.; u,v=warp(.05,4,1); lo=fb(2,2,3,5); md=fb(9,9,4,5,u,v); fi=fb(70,70,5,4); tr=fb(5,16,6,5,u+.06*md,v); gr=fb(256,256,7,2)
    C=mix(rgb(205,191,166),rgb(236,226,205),.45*lo+.35*md+.2*tr); C=mix(C,rgb(188,164,130),.30*ss(.52,.86,fb(4,4,8,6))); C=C*(1+.09*(fi-.5)+.10*(gr-.5))[...,None]; H=.0050*(tr-.5)+.0040*(md-.5)+.0013*(fi-.5)+.0007*(gr-.5)
    ck=cracks(5,11,.022,(.50,.62)); H-=.0035*ck; C=mix(C,rgb(112,90,68),.62*ck)
    m=fb(6,6,12,6)*.72+.28*fb(40,40,13,3); p=ss(.705,.717,m); C=mix(C,mix(rgb(168,136,100),rgb(190,158,118),fb(30,30,14)),p); H-=.0065*p; rim=ss(.680,.706,m)*(1-p); C=mix(C,rgb(243,236,220),.5*rim)
    pt=ss(.84,1.0,fb(110,110,15,3)); C=C*(1-.14*pt)[...,None]; H-=.0014*pt; return C,H,.92-.05*md+.04*p,0*U,t
def brick():
    t=2.; e,a,b,i,r=bricks(14,5,21,t,wob=.010,vary=.25); n=fb(26,26,22,4); e2=e+.010*(n-.5); k=ss(.003,.013,e2); fi=fb(90,90,23,3); md=fb(12,12,24,4); C=mix(mix(rgb(158,118,80),rgb(198,160,114),a),rgb(180,128,90),.55*ss(.55,1,b)); C=C*(1+.26*(md-.5)+.16*(fi-.5))[...,None]
    st=ss(.84,.90,fb(40,200,25,2))*.5; C=mix(C,rgb(214,186,136),st); mo=mix(rgb(150,124,92),rgb(186,160,122),fb(50,50,26)); C=mix(mo,C,k); pit=ss(.76,1.0,fb(60,60,27,4)); H=.011*np.clip(e2/.022,0,1)**.6+.007*(a-.5)*k+.005*(md-.5)+.0022*(fi-.5)-.003*pit; C=C*(1-.16*pit)[...,None]; C=mix(C,rgb(206,178,136),.28*ss(.5,.8,fb(3,3,28,5))); return C,H,.95+0*U,0*U,t
def stone():
    t=2.4; e,a,b,i,r=bricks(6,4,31,t,wob=.014,vary=.55); n=fb(18,18,32,5); e2=e+.018*(n-.5); k=ss(.003,.018,e2); md=fb(10,10,33,5); fi=fb(80,80,34,3); bed=fb(4,44,35,4,U+.02*md,V+.02*n); C=mix(rgb(178,152,116),rgb(222,202,166),.5*a+.3*md+.2*bed); C=mix(C,rgb(196,164,122),.5*ss(.6,1,b)); C=C*(1+.20*(md-.5)+.13*(fi-.5))[...,None]; pit=ss(.72,1.0,fb(44,44,36,5)); ck=cracks(4,37,.02,(.56,.66)); C=C*(1-.24*pit-.35*ck)[...,None]
    C=mix(rgb(134,110,80)*(.85+.3*fi[...,None]),C,k); H=.016*np.clip(e2/.030,0,1)**.55+.010*(a-.5)*k+.008*(md-.5)*k+.003*(bed-.5)+.002*(fi-.5)-.005*pit*k-.004*ck; return C,H,.93-.05*k+.0*U,0*U,t
def sand():
    t=4.; u,v=warp(.07,3,41); lo=fb(2,2,42,5); md=fb(10,10,43,5); fi=fb(120,120,44,3); g=fb(340,340,45,1); rp=np.sin((v*22+2.6*fb(3,3,46,3)+.5*fb(8,8,47))*2*PI)*.5+.5; rp=rp**1.5*ss(.42,.72,fb(3,3,48,3)); C=mix(rgb(194,160,114),rgb(226,197,150),.5*lo+.3*md+.2*rp); C=C*(1+.12*(fi-.5)+.20*(g-.5))[...,None]; H=.010*(md-.5)+.006*rp+.0018*(fi-.5)+.0010*(g-.5)
    for f,s,th,hh in((22,51,.94,.012),(60,54,.88,.007),(120,57,.80,.004)):
        a,b,c=vor(f,f,s,u=U+.004*(fb(60,60,s+1)-.5)); r=.20+.18*hs(np.floor(c*999),c*0,s); m=(c>th)*ss(r,r*.72,a); C=mix(C,mix(rgb(150,124,94),rgb(214,196,166),(c*37)%1)*(.85+.3*fi[...,None]),m); sh=(c>th)*ss(r*1.7,r,a)*(1-m); C=C*(1-.13*sh)[...,None]; H=H+hh*np.sqrt(np.clip(1-(a/r)**2,0,1))*(c>th)
    return C,H,.96+0*U,0*U,t
def paving():
    t=4.; e,a,b,i,r=bricks(8,8,61,t,wob=.012,vary=.16,off=0); n=fb(30,30,62,4); e2=e+.014*(n-.5); k=ss(.006,.020,e2); md=fb(14,14,63,5); fi=fb(110,110,64,3); C=mix(rgb(160,140,112),rgb(206,188,156),.62*a+.38*md); C=mix(C,rgb(172,142,108),.5*ss(.7,1,b)); C=C*(1+.16*(md-.5)+.14*(fi-.5))[...,None]; ck=cracks(9,65,.018,(.55,.63)); pit=ss(.76,1.0,fb(50,50,66,5)); C=C*(1-.40*ck-.18*pit)[...,None]
    sa=mix(rgb(196,163,118),rgb(222,192,146),fb(40,40,67)); du=ss(.50,.78,fb(5,5,68,6)+.10*(1-k)); C=mix(sa,C,k); H=.012*np.clip(e2/.024,0,1)**.5+.008*(a-.5)*k+.004*(md-.5)-.004*ck-.003*pit+.0014*(fi-.5); C=mix(C,sa,.72*du); H=H*(1-.55*du)+.004*du; return C,H,.90+.06*du-.08*k*(1-du),0*U,t
def _wood(seed,n,paint=None):
    t=2.; r=np.floor(V*n); f=V*n-r; pw=t/n; h1,h2=hs(r,r*0,seed),hs(r,r*0+1,seed); u=(U+h1)%1; e=np.minimum(f,1-f)*pw; y=V+.006*(fb(3,n*2,seed+1,3,u)-.5); kn=np.zeros_like(U); rng=np.random.default_rng(seed)
    for _ in range(int(n*1.6)):
        cu,cv=rng.uniform(),(rng.integers(n)+rng.uniform(.25,.75))/n; du=(U-cu+.5)%1-.5; dv=V-cv; g=np.exp(-(du/.045)**2-(dv/.013)**2); y=y-dv*.8*g; kn=np.maximum(kn,np.exp(-(du/.0095)**2-(dv/.0060)**2))
    g1=fb(3,96,seed+2,3,u,y); g2=fb(10,300,seed+3,2,u,y); ring=.5+.5*np.sin((y*46+3.*fb(2,8,seed+4,3,u,y))*2*PI); lo=fb(3,5,seed+5,4); ck=ss(.10,.0,np.abs(fb(3,52,seed+6,2,u,y)-.5)*2)*ss(.50,.66,fb(4,14,seed+7,3,u)); k=np.clip(.5*g1+.25*ring+.25*g2,0,1)
    C=mix(rgb(108,88,68),rgb(178,154,124),ss(.15,.75,k)); C=mix(C,rgb(202,186,160),.55*ss(.45,.8,lo)); C=C*(.82+.36*h2+.12*(g2-.5))[...,None]; C=mix(C,rgb(74,54,38),.65*kn); C=mix(C,rgb(58,42,30),.75*ck); H=.0030*(k-.5)-.0045*ck-.001*kn+.006*(h2-.5); R=.90-.05*k
    if paint is not None:
        m=.55*fb(5,34,seed+8,5,u)+.45*fb(18,40,seed+9,3); p=ss(.36,.42,m-.25*ck+.10-.30*ss(.012,.0,e)); pc=rgb(*paint)*(1-.12*(fb(6,6,seed+10,4)[...,None]-.4)-.10*(g1[...,None]-.5)); C=mix(C,pc,.96*p); H+=.0013*p; R-=.10*p
    for x in(.03,.53):
        for q in(.27,.73):
            d=np.hypot(((U-x+.5)%1-.5)*t,(f-q)*pw); C=mix(C,rgb(86,56,40),.9*ss(.0085,.0055,d)); H+=.002*ss(.009,.004,d); C=mix(C,rgb(110,72,48),.35*ss(.02,.0,np.abs((U-x+.5)%1-.5)*t)*ss(.0,.02,(q-f)*pw)*ss(.12,.0,(q-f)*pw))
    g=ss(.0065,.0025,e); C=mix(C,rgb(34,26,20),.92*g); H-=.012*g+.004*ss(.012,.0,e); return C,H,R,0*U,t
wood=lambda:_wood(71,12); paint=lambda:_wood(81,14,(226,222,210))
def cloth():
    t=2.; lo=fb(3,3,91,5); md=fb(12,12,92,4); a=np.sin(U*2*PI*300)*.5+.5; b=np.sin(V*2*PI*300)*.5+.5; wv=np.where((np.floor(U*300)+np.floor(V*300))%2>0,a,b); wr=fb(5,16,93,5,*warp(.10,4,94)); C=mix(rgb(206,196,176),rgb(242,236,222),.5*lo+.3*wr+.2*wv); st=ss(.56,.92,fb(4,4,95,6)); C=mix(C,rgb(190,158,114),.42*st); C=C*(1+.10*(md-.5)+.10*(fb(300,20,96,2)-.5))[...,None]; H=.012*(wr-.5)+.0006*wv+.002*(md-.5); return C,H,.94+0*U,0*U,t
def metal():
    t=2.; lo=fb(4,4,101,5); md=fb(16,16,102,5); fi=fb(120,120,103,3); m=.5*lo+.35*md+.15*fi; C=mix(rgb(78,50,38),rgb(160,98,60),md); C=mix(C,rgb(190,132,86),.4*ss(.6,.85,fi)); H=.0020*(md-.5)+.0012*(fi-.5); p=ss(.50,.53,m); C=mix(C,mix(rgb(96,92,86),rgb(134,128,118),lo),p); H+=.0012*p; dr=ss(.6,.85,fb(40,3,104,4)); C=mix(C,rgb(132,82,54),.5*dr*p); return C,H,.86-.22*p,.75*p*(1-.5*dr),t
def tiles():
    t=2.; n=8; e,a,b,i,r=bricks(n,n,111,t,wob=.002,vary=0,off=0); x=(U*n)%1-.5; y=(V*n)%1-.5; X,Y=np.abs(x),np.abs(y); d1=X+Y; rr=np.hypot(x,y); an=np.arctan2(y,x); cr=rgb(214,202,178); te=rgb(104,132,126); oc=rgb(176,126,84); dk=rgb(82,76,70)
    f=lambda q:ss(-.012,.012,q); C=np.zeros(U.shape+(3,))+cr; C=mix(C,te,f(d1-.62)); C=mix(C,dk,f(.018-np.abs(d1-.62))); st=.30+.085*np.cos(4*an); C=mix(C,oc,f(st-rr)); C=mix(C,cr,f(.19-rr)); C=mix(C,te,f(.13-d1)); C=mix(C,dk,f(.012-np.abs(rr-st)))
    md=fb(14,14,112,5); fi=fb(100,100,113,3); C=C*(.88+.20*a+.14*(md-.5)+.10*(fi-.5))[...,None]; wn=ss(.50,.72,fb(6,6,114,6)); C=mix(C,rgb(190,172,142),.55*wn); k=ss(.0015,.005,e+.003*(fb(60,60,115)-.5)); ck=cracks(6,116,.016,(.54,.62)); C=mix(rgb(126,106,82),C,k); C=C*(1-.45*ck)[...,None]; miss=(b>.94); br=mix(rgb(160,134,102),rgb(190,164,126),md); C=mix(C,br,miss*k); H=.0025*k+.003*(a-.5)*k-.003*ck-.008*miss*k+.001*(fi-.5)+.004*(md-.5)*miss; C=mix(C,rgb(206,176,134),.45*ss(.58,.85,fb(3,3,117,6))); return C,H,.62+.24*wn+.2*miss,0*U,t
def save(name,f):
    C,H,R,M,t=f(); C=np.clip(C,0,1); g=t/N; cav=np.clip((W(H,7)-H)/.012,-.4,1); C=np.clip(C*(1-.42*np.clip(cav,0,1)+.10*np.clip(-cav,0,.4))[...,None],0,1); gx=(np.roll(H,-1,1)-np.roll(H,1,1))/(2*g); gy=(np.roll(H,1,0)-np.roll(H,-1,0))/(2*g)*1.
    # rows go down, V goes up: gy is the slope towards up
    n=np.stack([-gx,-gy,np.ones_like(gx)],-1); n/=np.linalg.norm(n,axis=-1,keepdims=True); o=np.stack([np.clip(1-.6*np.clip(cav,0,1),0,1),np.clip(R,0,1),np.clip(M,0,1)],-1); q=lambda x:Image.fromarray((np.clip(x,0,1)*255+.5).astype('u1'))
    q(C).save(f'tex/{name}_c.jpg',quality=88,subsampling=0); q(n*.5+.5).save(f'tex/{name}_n.jpg',quality=88,subsampling=0); q(o).resize((512,512),Image.LANCZOS).save(f'tex/{name}_o.jpg',quality=86,subsampling=0); np.save(f'tex/{name}_h.npy',H.astype('f4')); print(name,t,'m mean',(C.mean((0,1))*255).round())
def decals():
    # one RGBA sheet: 0,0 is bottom left. bricks A 0-.5 x .5-1, bricks B .5-1 x .5-1, streaks 0-.25 x 0-.5, cracks .25-.5 x 0-.5, bullets .5-.75 x .25-.5, soot .75-1 x .25-.5, sand .5-1 x 0-.125, grass .5-1 x .125-.25
    C=np.zeros((N,N,3))+rgb(120,95,68); A=np.zeros((N,N)); H=np.zeros((N,N)); bc,bh,_,_,_=brick(); fi=fb(120,120,201,3)
    def reg(x0,y0,x1,y1): q=(U>=x0)&(U<x1)&(V>=y0)&(V<y1); return q,(U-x0)/(x1-x0),(V-y0)/(y1-y0)
    for x0,sd in((0,211),(.5,223)):
        q,u,v=reg(x0,.5,x0+.5,1); d=np.hypot((u-.5)/.47,(v-.5)/.43); m=1.05-d+1.15*(fb(5,5,sd,6,u,v)-.5)+.25*(fb(24,24,sd+1,3,u,v)-.5); m=np.where(np.minimum(np.minimum(u,1-u),np.minimum(v,1-v))<.02,-1,m); p=ss(.30,.312,m); rim=ss(.235,.29,m)*(1-p); a=np.maximum(p,ss(.225,.25,m))
        c=mix(bc,rgb(240,232,214),rim); c=c*(1-.40*ss(.375,.312,m)*p)[...,None]; C[q]=c[q]; A[q]=a[q]; H[q]=(bh*p+.013*(1-p))[q]
    q,u,v=reg(0,0,.25,.5); st=fb(14,2,231,5,u,v)*.75+.25*fb(40,4,232,3,u,v); a=ss(.42,.85,st+.25*(v-.6))*ss(1,.93,v)*ss(.0,.55,v)*ss(0,.12,u)*ss(1,.88,u)*.62; C[q]=(rgb(92,70,50)+0*C)[q]; A[q]=a[q]
    q,u,v=reg(.25,0,.5,.5); w=u+.10*(fb(3,6,241,4,u,v)-.5)+.03*(fb(12,24,242,3,u,v)-.5); d=np.abs(w-.5-.10*np.sin(v*5)); d2=np.abs(w-.5-.10*np.sin(v*5)-.55*(v-.45))+(v<.45)*9; d3=np.abs(w-.5-.10*np.sin(v*5)+.40*(v-.62))+(v<.62)*9; e=np.minimum(np.minimum(d,d2*1.3),d3*1.4); tw=.013*ss(0,.12,v)*ss(1,.80,v)+1e-4; a=ss(tw*1.25,tw*.8,e); C[q]=(rgb(62,46,34)+0*C)[q]; A[q]=(a*.92)[q]; H[q]=(-.006*a)[q]
    q,u,v=reg(.5,.25,.75,.5); rg=np.random.default_rng(5); a=np.zeros((N,N)); c=np.zeros((N,N,3))+rgb(206,184,150)
    for _ in range(9):
        cx,cy=rg.uniform(.14,.86,2); r=rg.uniform(.030,.052); d=np.hypot(u-cx,v-cy)/r*(1+.55*(fb(16,16,251,3,u,v)-.5)); a=np.maximum(a,ss(1.9,1.5,d)); c=mix(c,rgb(214,196,166),ss(1.9,1.6,d)); c=mix(c,rgb(150,122,92),ss(1.25,1.0,d)); c=mix(c,rgb(44,34,27),ss(.62,.42,d)); H=np.where(q,H-.012*ss(1.3,.3,d),H)
    C[q]=c[q]; A[q]=a[q]
    q,u,v=reg(.75,.25,1,.5); d=np.hypot((u-.5)*2,(v-.42)*1.7); a=ss(.95,.05,d+.55*(fb(5,5,261,5,u,v)-.5))*.80; C[q]=(rgb(40,32,27)+0*C)[q]; A[q]=(a*ss(0,.08,np.minimum(np.minimum(u,1-u),np.minimum(v,1-v))))[q]
    q,u,v=reg(.5,0,1,.125); sc=mix(rgb(204,171,124),rgb(228,200,153),fb(60,60,271,4)); a=ss(.05,.62,(1-v)*1.0-.12+.55*(fb(8,3,272,5,u,v)-.5))*ss(1,.86,v)*ss(0,.10,u)*ss(1,.90,u); C[q]=(sc*(1+.12*(fi-.5))[...,None])[q]; A[q]=a[q]
    q,u,v=reg(.5,.125,1,.25); a=np.zeros((N,N)); c=np.zeros((N,N,3))+rgb(170,140,88); rg=np.random.default_rng(9); X=u*2.
    for i in range(150):
        x0=rg.normal(1.,.17); le=rg.uniform(.35,.95); be=rg.normal(0,.32)+(x0-1)*1.0; y=v/le; xx=x0+be*y**1.7*le; wd=.011*(1-np.clip(y,0,1))**.7+.0015; m=ss(wd*1.4,wd*.7,np.abs(X-xx))*(y<1); k=rg.uniform(); cc=rgb(132,108,64)*(1-k)+rgb(214,186,126)*k; c=mix(c,cc,m*(.6+.4*ss(0,.5,v))); a=np.maximum(a,m)
    a[(v<.004)]=0; C[q]=c[q]; A[q]=a[q]
    g=2./N; gx=(np.roll(H,-1,1)-np.roll(H,1,1))/(2*g); gy=(np.roll(H,1,0)-np.roll(H,-1,0))/(2*g); n=np.stack([-gx,-gy,np.ones_like(gx)],-1); n/=np.linalg.norm(n,axis=-1,keepdims=True); n[A<.01]=(0,0,1); q8=lambda x:(np.clip(x,0,1)*255+.5).astype('u1')
    Image.fromarray(q8(np.dstack([C,A]))).save('tex/decals_c.png',optimize=True); Image.fromarray(q8(n*.5+.5)).save('tex/decals_n.jpg',quality=88); print('decals')
if __name__=='__main__':
    for n in sys.argv[1:]: save(n,globals()[n]) if n!='decals' else decals()
