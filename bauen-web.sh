#!/bin/bash
# Web-Version für Android: baut die App und legt sie als Ordner app/ in die Webseite
set -e; cd "$(dirname "$0")"; WEB=${WEB:-../lativfadecut.github.io}; bash bauen.sh
Z="$WEB/app"; rm -rf "$Z"; mkdir -p "$Z/icon"; cp -r www/. "$Z"/; rm -f "$Z/spiel/vorschau.jpg"; cp quelle/angebot.json "$Z"/; cp quelle/web/manifest.json "$Z"/
python3 - "$Z" <<'PY'
import sys,re,hashlib,json,glob,os
from PIL import Image
z=sys.argv[1];i=Image.open('quelle/icon_1024.png').convert('RGB')
i.resize((192,192),Image.LANCZOS).save(z+'/icon/192.png',optimize=True);i.resize((512,512),Image.LANCZOS).save(z+'/icon/512.png',optimize=True)
g=Image.new('RGB',(512,512),i.getpixel((8,8)));g.paste(i.resize((400,400),Image.LANCZOS),(56,56));g.save(z+'/icon/rund.png',optimize=True)
for n,f in((1,'1_1_start'),(2,'2_3_kalender'),(3,'5_5_spiel')):Image.open(f'store/bilder63/{f}.png').convert('RGB').resize((603,1311),Image.LANCZOS).save(f'{z}/icon/b{n}.jpg',quality=84,optimize=True)
p=z+'/index.html';s=open(p).read()
s=s.replace('<link rel="stylesheet" href="fonts.css">','<meta name="description" content="Die App von Lativ Fade Cut in Augsburg: Termin buchen, Warteliste, Spiel und Salon."><meta name="robots" content="noindex"><meta name="theme-color" content="#070707"><meta name="apple-itunes-app" content="app-id=6854307368"><link rel="manifest" href="manifest.json"><link rel="icon" href="icon/192.png"><link rel="apple-touch-icon" href="icon/192.png"><script>window.LFC_WEB=1;addEventListener("beforeinstallprompt",function(e){e.preventDefault();window.lfcBip=e;dispatchEvent(new Event("lfcbip"))})</script><link rel="stylesheet" href="fonts.css">',1)
assert 'LFC_WEB' in s;open(p,'w').write(s)
alle=sorted(os.path.relpath(f,z) for f in glob.glob(z+'/**/*',recursive=True) if os.path.isfile(f))
h=hashlib.sha256()
sw=open('quelle/web/sw.js').read();h.update(sw.encode())
for f in alle:h.update(f.encode());h.update(open(z+'/'+f,'rb').read())
kern=['./']+[f for f in alle if not f.startswith(('spiel/','icon/b')) and f not in('index.html','angebot.json')]
open(z+'/sw.js','w').write(sw.replace('__V__',h.hexdigest()[:10]).replace('__KERN__',json.dumps(kern)))
print(len(alle),'Dateien, Kern:',len(kern))
PY
