# Lativ Fade Cut – App für iPhone und Android

Spiel, Terminkalender (Cal.com) und Salon-Infos in einer App. Dieser Zweig gehört nicht zur Webseite.

- `quelle/` Oberfläche, `quelle/angebot.json` Leistungen und Preise
- `bauen.sh` setzt `www/` zusammen, danach `npx cap sync`
- `ios/`, `android/` die beiden App-Projekte
- `.github/workflows/app-testen.yml` baut und testet bei jeder Änderung, Ergebnis im Zweig `app-ergebnis`
