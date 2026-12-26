"""the three bodies"""
import numpy as np
X='expression/units/caucasian/'
two=lambda p,w:[(p.replace('#','l'),w),(p.replace('#','r'),w)]
lr=lambda p,w:[(p.replace('#','left'),w),(p.replace('#','right'),w)]
K=dict(
 walker=dict(muscle=.42,height=.52,weight=-.45,old=.75,extra=two('cheek/#-cheek-volume-decr',1.)+two('cheek/#-cheek-bones-incr',.5)+two('eyes/#-eye-bag-incr',.6)+[('head/head-fat-decr',.6),(X+'mouth-open',.62),('nose/nose-volume-decr',.4),(X+'mouth-depression',.5)]+lr(X+'eyebrows-#-inner-up',.5)),
 runner=dict(muscle=.62,height=.58,weight=-.75,old=.12,extra=two('cheek/#-cheek-volume-decr',.9)+two('cheek/#-cheek-bones-incr',.4)+[('head/head-fat-decr',.5),(X+'mouth-open',.95),(X+'mouth-upward-retraction',.8),(X+'nose-compression',.6)]+lr(X+'eyebrows-#-down',.9)+lr(X+'eye-#-opened-up',.7)),
 brute=dict(muscle=.86,height=.62,weight=.72,old=.40,extra=[('chin/chin-width-incr',.6),('chin/chin-jaw-drop-incr',.4),('neck/neck-scale-horiz-incr',.6),('head/head-square',.6),(X+'mouth-open',.45),(X+'mouth-depression-retraction',.7)]+two('eyes/#-eye-scale-decr',.5)+lr(X+'eyebrows-#-down',.8)),
)
def body(kind):
    from base import shape,joints
    V,VT,F,FT,G=shape(**K[kind]) if kind else shape(muscle=.74,height=.555)
    b=np.array(sorted({i for f,g in zip(F,G) if g=='body' for i in f})); V[:,2]+=.03-V[b,2].min(); return V,VT,F,FT,G,b
