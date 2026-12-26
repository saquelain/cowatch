"""hminimap.py: tmp/mini_cut.png + the boxes -> pack/minimap.webp (walls dark, everything else as seen)"""
import json; from PIL import Image,ImageDraw,ImageEnhance
J=json.load(open('pack/town.json')); K=26.; I=Image.open('tmp/mini_cut.png').convert('RGB').resize((2392,1515),Image.LANCZOS); I=ImageEnhance.Brightness(ImageEnhance.Contrast(ImageEnhance.Color(I).enhance(.7)).enhance(.66)).enhance(1.75); d=ImageDraw.Draw(I,'RGBA'); X=lambda x:(x+46)*K; Y=lambda z:(z+29.2)*K; W=(27,33,38)
SK=('roof','floor','bridge','ship','tank','drum','crates-tall','crates-plaza','crate','goods','kiosk','lamp','wagon','trailer')
for c in J['colliders']: # what one cannot look over: darker, with an edge
    a,b=c['min'],c['max']
    if c['kind']=='solid' and a[1]<.5 and 1.7<b[1]<3.3 and min(b[0]-a[0],b[2]-a[2])>1.2 and max(b[0]-a[0],b[2]-a[2])<13 and a[2]>-21 and b[2]<28.1: d.rectangle([X(a[0]),Y(a[2]),X(b[0]),Y(b[2])],fill=W+(120,),outline=W+(255,),width=7)
for c in J['colliders']:
    a,b=c['min'],c['max']
    if c['kind']!='solid' or a[1]>1.6 or b[1]<2.2 or c['name'] in SK or min(b[0]-a[0],b[2]-a[2])>1.2: continue
    d.rectangle([X(a[0]),Y(a[2]),X(b[0]),Y(b[2])],fill=W,outline=W,width=6)
for q in((-46,-29.2,-45,29.1),(45,-29.2,46,29.1),(-46,28,46,29.1)): d.rectangle([X(q[0]),Y(q[1]),X(q[2]),Y(q[3])],fill=W)
I.resize((1196,758),Image.LANCZOS).save('pack/minimap.webp',quality=84,method=6)
