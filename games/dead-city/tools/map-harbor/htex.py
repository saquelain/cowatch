"""htex.py <name..>: tileable 1024 px materials for the harbour -> tex/<name>_{c,n,o}.jpg, plus the decal sheet and the wire fence. Uses the helpers of ../map/tex.py"""
import sys,os; sys.path.insert(0,os.environ.get('MAPKIT',os.path.join(os.path.dirname(os.path.abspath(__file__)),'../map')))
import numpy as np
from PIL import Image,ImageDraw,ImageFont
import tex; from tex import *
rg=lambda a,b,k:mix(rgb(*a),rgb(*b),k)
def slab():
    """yard concrete, one cast field with its joints every 5 m"""
    t=5.; u,v=warp(.05,4,301); lo=fb(2,2,302,5); md=fb(9,9,303,5,u,v); fi=fb(90,90,304,4); g=fb(330,330,305,1); C=rg((118,117,113),(158,156,149),.5*lo+.35*md+.15*fi); br=fb(3,90,306,3,U+.01*md,V); C=C*(1+.10*(br-.5)+.16*(fi-.5)+.16*(g-.5))[...,None]
    ag=ss(.70,.95,fb(150,150,307,2))*ss(.42,.66,fb(5,5,308,5)); C=mix(C,rg((96,90,82),(186,180,168),fb(210,210,309,1)),.55*ag); st=ss(.55,.85,fb(4,4,310,6)); C=mix(C,rgb(84,80,74),.38*st); ck=cracks(4,311,.012,(.52,.60)); C=mix(C,rgb(52,50,47),.75*ck)
    e=np.minimum(np.minimum(U,1-U),np.minimum(V,1-V))*t; e=e+.006*(fb(40,40,312)-.5); j=ss(.013,.006,e); chip=ss(.05,.0,e)*ss(.62,.72,fb(26,26,313,4)); C=mix(C,rgb(44,42,40),.9*j); C=mix(C,rgb(134,128,118),.5*chip*(1-j)); H=.0035*(md-.5)+.0010*(br-.5)+.0014*(fi-.5)+.0010*(g-.5)*ag-.004*ck-.012*j-.008*chip; return C,H,.86-.16*st+.05*(fi-.5),0*U,t
def asphalt():
    t=4.; lo=fb(2,2,321,5); md=fb(8,8,322,5); a,b,d=vor(110,110,323); g=ss(.62,.2,a); fi=fb(200,200,324,2); C=mix(rgb(50,50,51)*(.8+.4*fi[...,None]),rg((84,82,79),(140,134,126),d**2),.62*g); C=C*(.86+.24*lo+.16*(md-.5))[...,None]; ck=cracks(6,325,.016,(.50,.58)); C=mix(C,rgb(28,28,28),.8*ck); pt=ss(.60,.615,fb(3,3,326,4)); C=C*(1-.22*pt)[...,None]; e=np.abs(pt-.5)<.45; C=mix(C,rgb(30,30,31),.5*W(e.astype(float),1.2)); w=ss(.5,.8,fb(5,5,327,5)); return C,.0035*g*(1-.35*pt)+.004*(md-.5)-.005*ck+.002*pt+.0008*(fi-.5),.90-.14*w-.05*pt,0*U,t
def gravel():
    t=3.; H=np.zeros_like(U); C=rgb(58,54,49)*(.7+.5*fb(80,80,331,3))[...,None]
    for f,s,k in((34,332,.034),(34,335,.040),(26,338,.052)):
        a,b,c=vor(f,f,s,u=U+.006*(fb(50,50,s+1)-.5),v=V+.006*(fb(50,50,s+2)-.5)); m=(c>.22)*ss(.50,.40,a+.10*(fb(60,60,s+3)-.5)); h=k*(c*.4+.6)*np.sqrt(np.clip(1-(a/.52)**2,0,1))*m; n=h>H; col=mix(rg((104,99,91),(156,149,138),(c*37)%1),rgb(122,96,74),((c*91)%1>.8)*.7)*(.80+.4*fb(130,130,s+4,2))[...,None]; col=mix(col,rgb(110,76,54),.35*ss(.45,.8,fb(4,4,340,4))[...]); C=np.where(n[...,None],col,C); H=np.maximum(H,h)
    return C,H*.8,.95+0*U,0*U,t
def concrete():
    """wall concrete with the marks of the boards and tie holes"""
    t=3.; u,v=warp(.04,4,341); lo=fb(2,2,342,5); md=fb(8,8,343,5,u,v); fi=fb(80,80,344,4); g=fb(260,260,345,1); r=np.floor(V*6); f=V*6-r; bt=hs(r,r*0,346)
    C=rg((134,131,124),(178,174,164),.35*lo+.35*md+.3*bt); C=C*(1+.12*(fi-.5)+.10*(g-.5))[...,None]; st=ss(.50,.86,fb(20,2,347,5,U,V)*.7+.3*fb(50,3,348,3)); C=mix(C,rgb(86,80,71),.42*st); li=ss(.74,.92,fb(16,3,349,5)); C=mix(C,rgb(206,202,192),.45*li)
    pit=ss(.88,1.,fb(70,70,350,3)); C=C*(1-.28*pit)[...,None]; e=np.minimum(f,1-f)/6*t; jn=ss(.010,.003,e+.004*(fb(60,60,351)-.5)); H=.004*(md-.5)+.0014*(fi-.5)+.004*(bt-.5)-.004*jn-.004*pit; C=C*(1-.20*jn)[...,None]; ck=cracks(3,352,.010,(.55,.63)); C=mix(C,rgb(64,59,53),.7*ck); H-=.004*ck
    sp=ss(.735,.745,fb(5,5,353,5)*.75+.25*fb(30,30,354,3)); C=mix(C,rg((120,110,97),(158,146,128),fb(60,60,355,2)),sp); H-=.008*sp-.004*sp*fb(60,60,356,3)
    for x in(.25,.75):
        for q in(1/12,7/12): d=np.hypot((U-x)*t,(V-q)*t); C=mix(C,rgb(60,56,51),.85*ss(.019,.015,d)); H-=.012*ss(.020,.014,d); C=mix(C,rgb(104,84,64),.35*ss(.03,.0,np.abs(U-x)*t)*ss(.0,.03,q-V)*ss(.22,.0,q-V))
    return C,H,.90-.05*st,0*U,t
def _rust(s): m=fb(14,14,s,5); return mix(rg((74,47,35),(128,80,52),m),rgb(158,106,68),.35*ss(.6,.85,fb(60,60,s+1,3)))
def _paint(C,H,s,chip,streak,edge=None,vert=True):
    """chips with rust below, streaks that run down. chip: part of the area that is bare"""
    n=.40*fb(7,7,s,6)+.34*fb(22,22,s+1,5)+.26*fb(80,80,s+2,3); n=n+(0 if edge is None else edge); chip=float(np.quantile(n,1-chip)); p=ss(chip,chip+.012,n); rim=ss(chip-.035,chip,n)*(1-p); ru=_rust(s+3); C=mix(C,ru*.9,.55*rim); C=mix(C,ru,p); H=H-.0012*p+.0006*p*fb(70,70,s+5,2); sk=np.zeros_like(U); w=(n>chip).astype(float)
    if streak:
        k=np.zeros_like(U); c=w.copy(); # rust washed down below the chips
        for i in range(150): c=np.maximum(np.roll(c,1,0)*.978,w); 
        sk=W(c,1.4)*(1-p)*ss(.35,.7,fb(60,3,s+6,3)); C=mix(C,rgb(150,98,62),streak*sk)
    return C,H,p,sk
def corr():
    """side of a freight container: upright folds, 8 to the tile"""
    n=8; t=.278*n; x=(U*n)%1; d=.036; pr=np.interp(x,[0,.13,.37,.63,.87,1],[0,0,1,1,0,0]); lo=fb(2,2,361,5); md=fb(10,10,362,4); fi=fb(120,120,363,3); C=rgb(205,205,203)*(.93+.10*lo+.06*(md-.5)+.05*(fi-.5))[...,None]; C=C*(1-.13*(1-pr))[...,None]; H=d*pr+.0016*(fb(5,5,364,3)-.5)*2+.0003*(fi-.5); de=ss(.75,.95,fb(4,4,365,3)); H-=.008*de; g=ss(.50,.85,fb(18,2,366,5)); C=mix(C,rgb(108,100,90),.30*g)
    C,H,p,sk=_paint(C,H,367,.024,.50,edge=.03*(np.abs(x-.37)<.05)+.03*(np.abs(x-.63)<.05)); return C,H,.56+.30*p+.12*sk+.08*g,.12*p,t
def sheet():
    """wall cladding: narrow upright ribs, laps and screws"""
    t=3.; n=16; x=(U*n)%1; pr=np.interp(x,[0,.30,.42,.58,.70,1],[0,0,1,1,0,0]); lo=fb(2,2,371,5); fi=fb(120,120,373,3); r=np.floor(V*2); ro=hs(np.floor(U*4),r,372); C=rgb(196,200,200)*(.90+.10*lo+.10*(ro-.5)+.05*(fi-.5))[...,None]; C=C*(1-.10*(1-pr))[...,None]; H=.028*pr+.0004*(fi-.5); lap=(V*2)%1; C=C*(1-.35*ss(.010,.0,1-lap))[...,None]; H+=.0015*ss(.0,.05,lap)
    st=ss(.48,.86,fb(40,2,374,5)); C=mix(C,rgb(112,106,96),.40*st); C,H,p,sk=_paint(C,H,375,.020,.55,edge=.10*ss(.10,.0,lap)+.05*ss(.94,1.,lap))
    for q in(.02,.27,.52,.77):
        yy=(V-q)*t; dx=(x-.5)*t/n; k=(np.floor(U*n)%2==0); d=np.hypot(dx,yy); C=mix(C,rgb(92,88,84),k*ss(.011,.008,d)); C=mix(C,rgb(134,86,56),.55*k*ss(.012,.0,np.abs(dx))*ss(.0,.01,-yy)*ss(.20,.0,-yy)*hs(np.floor(U*n),np.floor(U*0+q*9),379)); H+=.003*k*ss(.011,.006,d)
    return C,H,.60+.26*p+.10*st,.10*p,t
def steel():
    t=2.; lo=fb(2,2,381,5); md=fb(12,12,382,4); fi=fb(150,150,383,2); C=rgb(208,208,205)*(.92+.12*lo+.07*(md-.5)+.06*(fi-.5))[...,None]; H=.0010*(md-.5)+.0004*(fi-.5); g=ss(.52,.88,fb(16,3,384,5)); C=mix(C,rgb(98,90,80),.36*g); C,H,p,sk=_paint(C,H,385,.020,.50); sc=ss(.975,1.0,fb(5,180,388,2,U+.2*V,V)); C=mix(C,rgb(150,146,140),.4*sc); return C,H,.52+.34*p+.10*sk+.10*g,.15*p,t
def plate():
    """chequer plate"""
    t=1.2; n=16; X=U*n; Y=V*n; i=np.floor(X);j=np.floor(Y); a=X-i-.5; b=Y-j-.5; q=(i+j)%2; s=np.where(q>0,1,-1); al=(a+s*b)*.7071; ac=(a-s*b)*.7071; e=(al/.50)**2+(ac/.15)**2; b_=np.sqrt(np.clip(1-e,0,1)); lo=fb(3,3,391,5); fi=fb(130,130,392,3); md=fb(12,12,393,4); C=rg((104,104,103),(150,149,146),.5*lo+.3*md+.2*fi); C=mix(C,rgb(186,184,178),.55*ss(.2,.8,b_)); m=ss(.54,.70,.6*fb(4,4,394,6)+.4*md-.16*b_); C=mix(C,_rust(395),.75*m); C=C*(1-.18*ss(.0,.25,e-1)*ss(1.6,1.,e))[...,None]; return C,.0032*b_+.0008*(md-.5)+.0004*(fi-.5),.50+.36*m-.10*b_*(1-m),.55*(1-m),t
def hbrick():
    """dark sooty harbour brick, stretcher rows"""
    t=2.1; e,a,b,i,r=bricks(28,9,401,t,wob=.003,vary=.05); n=fb(60,60,402,3); e2=e+.004*(n-.5); k=ss(.0035,.0075,e2); fi=fb(130,130,403,3); md=fb(10,10,404,5); C=mix(rg((104,56,44),(152,84,62),a),rgb(74,48,44),.75*ss(.72,.95,b)); C=mix(C,rgb(168,112,82),.5*ss(.88,1,1-b)); C=C*(1+.24*(md-.5)+.18*(fi-.5))[...,None]; mo=rg((118,110,99),(152,143,130),fb(60,60,405,3)); C=mix(mo,C,k); so=ss(.50,.85,fb(3,3,406,6)); C=mix(C,rgb(54,47,43),.42*so); ef=ss(.66,.86,fb(5,9,407,6)); C=mix(C,rgb(182,170,156),.30*ef); pit=ss(.82,1.,fb(70,70,408,3)); return C*(1-.2*pit*k)[...,None],.006*np.clip(e2/.010,0,1)**.6+.003*(a-.5)*k+.0012*(fi-.5)-.002*pit,.92+0*U,0*U,t
def water():
    t=8.; H=np.zeros_like(U); s=411
    for f,a in((3,.10),(6,.055),(13,.026),(28,.011),(60,.0045)):
        q=fb(f,f*2,s,2,U+.05*fb(3,3,s+1),V+.04*fb(4,4,s+2)); H+=a*(1-np.abs(q*2-1))**1.4; s+=7
    C=rg((22,34,37),(40,56,57),ss(.03,.15,H)); return C,H*.8,.10+0*U,0*U,t
# ---- decals: x0,y0,x1,y1 of the sheet, 0,0 is bottom left
REG=dict(stainA=(0,.75,.25,1),stainB=(.25,.75,.5,1),oil=(.5,.75,.75,1),puddleA=(.75,.75,1,1),puddleB=(0,.5,.375,.75),puddleC=(.375,.5,.75,.75),rust=(.75,.375,.875,.75),streak=(.875,.375,1,.75),crack=(0,.25,.25,.5),bullets=(.25,.25,.5,.5),tyre=(.5,.375,.75,.5),hazard=(.5,.3125,.75,.375),line=(.5,.25,.75,.3125),arrow=(.75,.25,.875,.375),moss=(.875,.25,1,.375),
 n0=(0,.125,.0625,.25),n1=(.0625,.125,.125,.25),n2=(.125,.125,.1875,.25),n3=(.1875,.125,.25,.25),n4=(.25,.125,.3125,.25),n5=(.3125,.125,.375,.25),n6=(.375,.125,.4375,.25),n7=(.4375,.125,.5,.25),n8=(.5,.125,.5625,.25),n9=(.5625,.125,.625,.25),nA=(.625,.125,.6875,.25),nB=(.6875,.125,.75,.25),weed=(.75,.125,1,.25),stripe=(0,0,.25,.125),plateA=(.25,0,.5,.125),warn=(.5,0,.625,.125),noentry=(.625,0,.75,.125),paper=(.75,0,.875,.125),peel=(.875,0,1,.125))
def decals():
    N2=2048; global U,V; old=(tex.U,tex.V,tex.N); tex.N=N2; tex.V,tex.U=np.meshgrid((N2-1-np.arange(N2)+.5)/N2,(np.arange(N2)+.5)/N2,indexing='ij'); U,V=tex.U,tex.V
    C=np.zeros((N2,N2,3))+rgb(80,76,70); A=np.zeros((N2,N2)); H=np.zeros((N2,N2)); font=ImageFont.truetype(FONT,400)
    def reg(k): x0,y0,x1,y1=REG[k]; q=(U>=x0)&(U<x1)&(V>=y0)&(V<y1); return q,(U-x0)/(x1-x0),(V-y0)/(y1-y0)
    ed=lambda u,v,w=.04:ss(0,w,np.minimum(np.minimum(u,1-u),np.minimum(v,1-v)))
    def put(q,c,a,h=None): C[q]=np.broadcast_to(c,C.shape)[q]; A[q]=np.clip(a,0,1)[q]; H[q]=0 if h is None else h[q]
    for k,s,c,am in(('stainA',501,(50,46,41),.62),('stainB',511,(128,122,112),.50),('oil',521,(22,21,21),.80)):
        q,u,v=reg(k); d=np.hypot(u-.5,v-.5)*2; a=ss(.95,.25,d+.75*(fb(5,5,s,6,u,v)-.5)+.2*(fb(24,24,s+1,3,u,v)-.5)); a=a*(.7+.3*fb(12,12,s+2,4,u,v)) if k!='oil' else ss(.25,.7,a)*(.75+.25*fb(8,8,s+2,3,u,v)); put(q,rgb(*c),a*am*ed(u,v))
    for k,s,x,y in(('puddleA',531,1.,1.),('puddleB',541,1.5,1.),('puddleC',551,1.5,1.)):
        q,u,v=reg(k); d=np.hypot((u-.5)*2,(v-.5)*2); m=.92-d+1.05*(fb(3,3,s,5,u,v)-.5)+.22*(fb(14,14,s+1,3,u,v)-.5); a=ss(.10,.26,m)*.62+.38*ss(.24,.34,m); put(q,rgb(255,255,255),a*ed(u,v,.03))
    q,u,v=reg('rust'); top=ss(1.,.985,v); st=.7*fb(9,2,561,5,u,v)+.3*fb(30,3,562,3,u,v); sb=.90-.34*fb(7,1,564,4,u,0*v); a=ss(.36,.80,st+.42*(v-.62))*ss(sb+.10,sb-.12,v)*ed(u,v,.10); put(q,rg((104,58,34),(164,98,56),fb(20,20,563,4,u,v)),a*.88)
    q,u,v=reg('streak'); st=.7*fb(12,2,571,5,u,v)+.3*fb(44,3,572,3,u,v); sb=.92-.36*fb(8,1,574,4,u,0*v); a=ss(.40,.84,st+.34*(v-.6))*ss(sb+.08,sb-.14,v)*ed(u,v,.10); put(q,rgb(42,38,33),a*.66)
    q,u,v=reg('crack'); w=u+.12*(fb(3,6,581,4,u,v)-.5)+.03*(fb(12,24,582,3,u,v)-.5); c0=np.abs(w-.5-.10*np.sin(v*5)); c1=np.abs(w-.5-.10*np.sin(v*5)-.55*(v-.45))+(v<.45)*9; c2=np.abs(w-.5-.10*np.sin(v*5)+.40*(v-.62))+(v<.62)*9; e=np.minimum(np.minimum(c0,c1*1.3),c2*1.4); tw=.010*ss(0,.12,v)*ss(1,.80,v)+1e-4; a=ss(tw*1.3,tw*.7,e); put(q,rgb(40,37,34),a*.85,-.006*a)
    q,u,v=reg('bullets'); r_=np.random.default_rng(5); a=np.zeros_like(U); c=np.zeros(U.shape+(3,))+rgb(170,165,156); h=np.zeros_like(U)
    for _ in range(8):
        cx,cy=r_.uniform(.14,.86,2); r=r_.uniform(.026,.046); d=np.hypot(u-cx,v-cy)/r*(1+.55*(fb(16,16,591,3,u,v)-.5)); a=np.maximum(a,ss(1.8,1.4,d)); c=mix(c,rgb(188,183,174),ss(1.9,1.6,d)); c=mix(c,rgb(112,106,98),ss(1.25,1.0,d)); c=mix(c,rgb(30,28,26),ss(.62,.42,d)); h-=.010*ss(1.3,.3,d)
    put(q,c,a,h)
    q,u,v=reg('tyre'); a=np.zeros_like(U)
    for y0 in(.22,.76): w=np.abs(v-y0-.03*np.sin(u*4)); tr=(np.sin((u*46+np.sign(v-y0)*w*14)*2*PI)*.5+.5); a=np.maximum(a,ss(.13,.10,w)*(.45+.55*ss(.35,.6,tr)))
    put(q,rgb(24,23,23),a*ss(.25,.7,fb(5,9,601,5,u,v))*.62*ss(0,.18,np.minimum(u,1-u)))
    wear=lambda s,u,v,k=.42:ss(k,k+.16,.6*fb(7,7,s,6,u,v)+.4*fb(40,40,s+1,3,u,v))
    q,u,v=reg('hazard'); s_=((u*8+v)%1)<.5; put(q,np.where(s_[...,None],rgb(206,158,40),rgb(30,29,28)),wear(611,u,v,.36)*.92*ed(u,v,.02))
    q,u,v=reg('line'); put(q,rgb(206,200,186),wear(621,u*2,v*.5,.44)*.80*(np.abs(v-.5)<.40))
    q,u,v=reg('arrow'); w=((np.abs(u-.5)<.09)&(v<.62)&(v>.06))|((v>=.55)&(v<.94)&(np.abs(u-.5)<(.94-v)*.80)); put(q,rgb(206,200,186),wear(631,u,v,.44)*.80*w)
    q,u,v=reg('moss'); a=ss(.50,.75,fb(7,7,641,6,u,v)+.35*(.5-v))*ed(u,v,.1); put(q,rg((44,54,30),(88,96,52),fb(40,40,642,3,u,v)),a*.85,.004*a)
    for i,ch in enumerate('0123456789AB'):
        k='n'+ch; x0,y0,x1,y1=REG[k]; q,u,v=reg(k); w_,h_=int((x1-x0)*N2),int((y1-y0)*N2); im=Image.new('L',(w_*2,h_*2),0); d=ImageDraw.Draw(im); f=ImageFont.truetype(FONT,430); bb=d.textbbox((0,0),ch,font=f); g=Image.new('L',(bb[2]-bb[0],bb[3]-bb[1]),0); ImageDraw.Draw(g).text((-bb[0],-bb[1]),ch,font=f,fill=255); g=g.resize((int(w_*2*.80) if ch!='1' else int(w_*2*.46),int(h_*2*.86)),Image.LANCZOS); im.paste(g,((w_*2-g.width)//2,int(h_*2*.07))); g=np.asarray(im.resize((w_,h_),Image.LANCZOS),float)/255; M=np.zeros_like(U); yy=int((1-y1)*N2); xx=int(x0*N2); M[yy:yy+h_,xx:xx+w_]=g; put(q,rgb(236,234,226),M*wear(650+i,u,v,.30)*.95)
    q,u,v=reg('weed'); a=np.zeros_like(U); c=np.zeros(U.shape+(3,))+rgb(96,98,58); r_=np.random.default_rng(9); X=u*2.
    for i in range(120):
        x0=r_.normal(1.,.16); le=r_.uniform(.35,.95); be=r_.normal(0,.32)+(x0-1)*1.0; y=v/le; xx=x0+be*y**1.7*le; wd=.012*(1-np.clip(y,0,1))**.7+.0015; m=ss(wd*1.4,wd*.7,np.abs(X-xx))*(y<1); k=r_.uniform(); cc=rgb(62,72,34)*(1-k)+rgb(150,140,88)*k; c=mix(c,cc,m*(.6+.4*ss(0,.5,v))); a=np.maximum(a,m)
    a[v<.004]=0; put(q,c,a)
    q,u,v=reg('stripe'); put(q,rgb(232,230,222),((np.abs(v-.5)<.42)&(((u*3+v*.5)%1)<.5)).astype(float)*wear(661,u,v,.32)*.92)
    q,u,v=reg('plateA'); w=ed(u,v,.03); ln=np.zeros_like(U); r_=np.random.default_rng(3)
    for i in range(6): y0=.80-.12*i; ln=np.maximum(ln,(np.abs(v-y0)<.030)*(u>.10)*(u<.10+r_.uniform(.35,.8))*(np.sin(u*r_.uniform(90,160))>-.55))
    put(q,mix(rgb(190,190,184),rgb(40,40,42),ln*.9),(w>.5)*.98)
    q,u,v=reg('warn'); y=(v-.10)/.80; tri=(y>0)&(y<1)&(np.abs(u-.5)<.46*(1-y)); inn=(y>.10)&(y<.80)&(np.abs(u-.5)<.46*(1-y)-.085); ex=((np.abs(u-.5)<.035+.02*(y-.3))&(y>.32)&(y<.64))|(np.hypot(u-.5,(y-.21)*.8)<.042); put(q,np.where((inn&~ex)[...,None],rgb(222,172,42),rgb(26,25,25)),tri*wear(671,u,v,.24)*.97)
    q,u,v=reg('noentry'); d=np.hypot(u-.5,v-.5); put(q,np.where(((d<.40)&~((np.abs(v-.5)<.075)&(np.abs(u-.5)<.29)))[...,None],rgb(168,40,30),rgb(226,222,212)),(d<.45)*wear(681,u,v,.24)*.97)
    q,u,v=reg('paper'); ln=np.zeros_like(U)
    for i in range(9): y0=.84-.085*i; ln=np.maximum(ln,(np.abs(v-y0)<.016)*(u>.16)*(u<.86-.25*((i*7)%3==0)))
    put(q,mix(rgb(208,198,172),rgb(70,66,60),ln*.6)*(.85+.3*fb(6,6,691,4,u,v))[...,None],(ed(u,v,.02)>.5+.0*u)*ss(.16,.22,fb(9,9,692,4,u,v)+.5*np.minimum(np.minimum(u,1-u),np.minimum(v,1-v))*4)*.95)
    q,u,v=reg('peel'); m=ss(.50,.515,fb(4,4,701,6,u,v)+.25*(ed(u,v,.35)-1)); rim=ss(.46,.50,fb(4,4,701,6,u,v)+.25*(ed(u,v,.35)-1))*(1-m); put(q,mix(rg((128,122,112),(158,150,138),fb(30,30,702,3,u,v)),rgb(214,210,200),rim),np.maximum(m,rim)*ed(u,v,.03),-.004*m)
    g=2./N2; gx=(np.roll(H,-1,1)-np.roll(H,1,1))/(2*g); gy=(np.roll(H,1,0)-np.roll(H,-1,0))/(2*g); n=np.stack([-gx,-gy,np.ones_like(gx)],-1); n/=np.linalg.norm(n,axis=-1,keepdims=True); n[A<.01]=(0,0,1); q8=lambda x:(np.clip(x,0,1)*255+.5).astype('u1')
    # colour runs on under the clear edge, so that no dark rim shows
    from scipy.ndimage import distance_transform_edt as edt; ix=edt(A<.02,return_distances=False,return_indices=True); C=C[tuple(ix)]
    Image.fromarray(q8(np.dstack([C,A]))).save('tex/decals_c.png'); Image.fromarray(q8(n*.5+.5)).resize((512,512),Image.LANCZOS).save('tex/decals_n.jpg',quality=88); print('decals'); tex.U,tex.V,tex.N=old; U,V=tex.U,tex.V
def fence():
    n=512; k=8; y,x=np.meshgrid((np.arange(n)+.5)/n*k,(np.arange(n)+.5)/n*k,indexing='ij'); a=(x+y)%1; b=(x-y)%1; da=np.abs(a-.5); db=np.abs(b-.5); w=.075; A=np.maximum(ss(w,w*.55,da),ss(w,w*.55,db)); s=np.where(da<db,(a-.5)/w,(b-.5)/w); C=rgb(150,150,146)*(1.05-.45*np.abs(s))[...,None]; ru=fb(5,5,711,5)[::2,::2]; C=mix(C,rgb(126,82,54),.7*ss(.5,.7,ru)); Image.fromarray((np.clip(np.dstack([C,A]),0,1)*255+.5).astype('u1')).save('tex/fence_c.png'); print('fence')
FONT=[p for p in('/usr/share/fonts/truetype/dejavu/DejaVuSansCondensed-Bold.ttf','/usr/share/fonts/truetype/dejavu/DejaVuSans-Bold.ttf','/usr/share/fonts/truetype/liberation/LiberationSans-Bold.ttf') if os.path.exists(p)][0]
if __name__=='__main__':
    for n in sys.argv[1:]: globals()[n]() if n in('decals','fence') else save(n,globals()[n])
