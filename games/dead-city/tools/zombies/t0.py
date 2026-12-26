from kit import *; import zk
for k in zk.K:
    reset(); studio(10); V,VT,F,FT,G,b=zk.body(k); print(k,V[b].max(0),V[b].min(0))
    c=dict(body=(.42,.36,.30)); 
    for g,col in(('body',(.42,.36,.3)),('helper-l-eye',(.7,.7,.65)),('helper-r-eye',(.7,.7,.65)),('helper-upper-teeth',(.6,.55,.4)),('helper-lower-teeth',(.6,.55,.4)),('helper-tongue',(.4,.1,.1))):
        v,f,_=sub(V,F,G,lambda i:G[i]==g); o=mesh(g,v,f,principled(g,col,.6)); mod(o,'SUBSURF',levels=1)
    z=V[b][:,2].max(); shot(f'pic/t_{k}0.png',25,4,.95,(0,-.05,z-.13),size=(600,600),lens=70)
sheet('pic/t0.png',[f'pic/t_{k}0.png' for k in zk.K],600)
