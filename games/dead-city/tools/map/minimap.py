import json; from PIL import Image,ImageDraw,ImageEnhance
J=json.load(open('pack/dead-city.json')); I=Image.open('mini_cut.png').convert('RGB').resize((2400,1520),Image.LANCZOS); I=ImageEnhance.Color(I).enhance(.8); d=ImageDraw.Draw(I); X=lambda x:(x+30)*40; Y=lambda z:(z+19)*40
for c in J['colliders']:
    a,b=c['min'],c['max']
    if c['kind']=='clip' or c['name'] in('roof','balcony','floor') or a[1]>1.5 or b[1]<2.2 or c['name'] in('palm','stall','watertank','kiosk','wagon','barrels','crates-tall','crates-plaza') : continue
    d.rectangle([X(a[0]),Y(a[2]),X(b[0]),Y(b[2])],fill=(58,44,31))
d.rectangle([0,0,2399,Y(-18)],fill=(58,44,31)); d.rectangle([0,Y(18),2399,1519],fill=(58,44,31)); d.rectangle([0,0,X(-29),1519],fill=(58,44,31)); d.rectangle([X(29),0,2399,1519],fill=(58,44,31))
I.resize((1200,760),Image.LANCZOS).save('pack/minimap.png',optimize=True)
