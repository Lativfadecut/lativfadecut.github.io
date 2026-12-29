#!/bin/bash
# setzt www/ zusammen: Oberfläche, Spiel, Bilder. Danach npx cap sync
set -e; cd "$(dirname "$0")"; SPIEL=${SPIEL:-../lativfadecut.github.io/salon-spiel}; WEB=${WEB:-../lativfadecut.github.io}
if [ -d "$SPIEL" ]; then rm -rf www; mkdir -p www/img www/spiel; cp -r "$SPIEL"/. www/spiel/; cp -r "$WEB"/fonts www/; cp "$WEB"/fonts.css www/; fi
cp quelle/index.html quelle/app.css www/; cp quelle/img/* www/img/
npx esbuild quelle/app.js --bundle --minify --target=safari15 --outfile=www/app.js --log-level=warning
python3 - <<'PY'
# Im Rahmen der App ist der Platz für Uhrzeit und Strich unten schon frei
import re
p='www/spiel/index.html';s=open(p).read()
s=re.sub(r'env\(safe-area-inset-\w+,0px\)','0px',s)
if '#zurApp' not in s:s=s.replace('</body>','<style>#zurApp{flex:none}#mpk{gap:6px}</style></body>')
open(p,'w').write(s)
PY
