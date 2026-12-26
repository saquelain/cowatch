cd /tmp/deadcity/map; export NODE_PATH=$(npm root -g); set -e
v/bin/python light.py 88; v/bin/python exp.py pack/dead-city.glb light.jpg; node small.mjs pack/dead-city.glb pack/dead-city-small.glb | tail -1; timeout 60 node mini.js; v/bin/python minimap.py
v/bin/python - <<'P'
import json,struct,os,re
f=open('pack/dead-city.glb','rb').read(); j=json.loads(f[20:20+struct.unpack('<I',f[12:16])[0]]); J=json.load(open('pack/dead-city.json')); tri=sum(j['accessors'][p['indices']]['count']//3 for m in j['meshes'] if not m['name'].startswith('gate') for p in m['primitives'])
s=open('README.tpl').read(); mb=lambda p:f"{os.path.getsize(p)/1e6:.0f}"
for k,v in dict(FULL=mb('pack/dead-city.glb'),SMALL=mb('pack/dead-city-small.glb'),TRI=f'{tri:,}',MAT=len(j['materials']),BOX=sum(c['kind']!='clip' for c in J['colliders']),CLIP=sum(c['kind']=='clip' for c in J['colliders']),RUN='11').items(): s=s.replace(f'@{k}@',str(v))
assert '@' not in s; open('pack/README.txt','w').write(s); print(s[s.index('NUMBERS'):s.index('LICENCE')])
P
