#!/bin/bash
# setzt www/ zusammen: Oberfläche, Spiel, Bilder. Danach npx cap sync
set -e; cd "$(dirname "$0")"; SPIEL=${SPIEL:-../lativfadecut.github.io/salon-spiel}; WEB=${WEB:-../lativfadecut.github.io}
if [ -d "$SPIEL" ]; then rm -rf www; mkdir -p www/img www/spiel; cp -r "$SPIEL"/. www/spiel/; cp -r "$WEB"/fonts www/; cp "$WEB"/fonts.css www/; fi
cp quelle/index.html quelle/app.css www/; cp quelle/img/* www/img/
npx esbuild quelle/app.js --bundle --minify --target=safari15 --outfile=www/app.js --log-level=warning
npx esbuild quelle/spiel_app.js --bundle --minify --target=safari15 --outfile=www/spiel/spiel_app.js --log-level=warning
python3 - <<'PY'
import re
p='www/spiel/index.html';s=open(p).read()
if '--safe-area-inset' not in s:
    s=re.sub(r'env\(safe-area-inset-(\w+),0px\)',lambda m:f'var(--safe-area-inset-{m[1]},env(safe-area-inset-{m[1]},0px))',s)
if 'spiel_app.js' not in s:
    s=s.replace('</body>','<style>#zurApp{flex:none}#mpk{gap:6px}</style><script src="spiel_app.js"></script></body>')
open(p,'w').write(s)
PY
