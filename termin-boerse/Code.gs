// Lativ Fade Cut – Termin-Börse (nur Datum, Uhrzeit, Leistung – keine Namen, keine Nummern)
//                  + Warteliste: E-Mail, wenn ein Termin frei wird (Absage in Cal.com)
// SICHERHEIT: Die PIN steht NICHT mehr im Code (der Code ist öffentlich auf GitHub).
// Einrichten: Apps Script → Projekteinstellungen → Skripteigenschaften → "PIN" mit
// mindestens 6 Ziffern anlegen. Ohne gesetzte PIN ist der Verwaltungsbereich gesperrt.
const MAX_OFFEN = 30;
const MAX_FEHLVERSUCHE = 5;      // danach 30 Minuten Sperre
const MAX_EINTRAEGE_PRO_STUNDE = 15;

function pinOk_(pin) {
  const cache = CacheService.getScriptCache();
  const fehler = Number(cache.get("pin_fehler") || 0);
  if (fehler >= MAX_FEHLVERSUCHE) return false;
  const echt = PropertiesService.getScriptProperties().getProperty("PIN");
  if (!echt || echt.length < 6) return false;
  if (String(pin || "") === echt) { cache.remove("pin_fehler"); return true; }
  cache.put("pin_fehler", String(fehler + 1), 1800);
  return false;
}

function eintragErlaubt_() {
  const cache = CacheService.getScriptCache();
  const n = Number(cache.get("eintraege") || 0);
  if (n >= MAX_EINTRAEGE_PRO_STUNDE) return false;
  cache.put("eintraege", String(n + 1), 3600);
  return true;
}

function setup() {
  sheet_(); wl_();
  const p = PropertiesService.getScriptProperties();
  if (!p.getProperty("WEBHOOK_KEY")) p.setProperty("WEBHOOK_KEY", Utilities.getUuid().replace(/-/g, ""));
  Logger.log("Webhook-URL für Cal.com: " + ScriptApp.getService().getUrl() + "?key=" + p.getProperty("WEBHOOK_KEY"));
}

function sheet_() {
  const p = PropertiesService.getScriptProperties();
  const id = p.getProperty("SHEET_ID");
  if (id) return SpreadsheetApp.openById(id).getSheets()[0];
  const ss = SpreadsheetApp.create("Lativ Fade Cut – Termin-Börse");
  p.setProperty("SHEET_ID", ss.getId());
  const sh = ss.getSheets()[0];
  sh.appendRow(["id", "erstellt", "datum", "uhrzeit", "leistung", "status"]);
  sh.setFrozenRows(1);
  return sh;
}

function out_(o) { return ContentService.createTextOutput(JSON.stringify(o)).setMimeType(ContentService.MimeType.JSON); }
function today_() { return Utilities.formatDate(new Date(), "Europe/Berlin", "yyyy-MM-dd"); }
function d_(v) { return v instanceof Date ? Utilities.formatDate(v, "Europe/Berlin", "yyyy-MM-dd") : String(v); }
function t_(v) { return v instanceof Date ? Utilities.formatDate(v, "Europe/Berlin", "HH:mm") : String(v); }
function clean_(s, n) { return String(s || "").replace(/[<>]/g, "").trim().slice(0, n); }

function rows_(sh) {
  const v = sh.getDataRange().getValues(), h = v.shift();
  return v.map(function (r, i) {
    const o = { _row: i + 2 };
    h.forEach(function (k, j) { o[k] = r[j]; });
    o.id = String(o.id); o.datum = d_(o.datum); o.uhrzeit = t_(o.uhrzeit);
    return o;
  });
}

// Vergangene Termine automatisch löschen
function cleanup_(sh) {
  const today = today_();
  rows_(sh).filter(function (r) { return r.datum < today; })
    .map(function (r) { return r._row; }).reverse()
    .forEach(function (row) { sh.deleteRow(row); });
}

function pub_(r) { return { id: r.id, datum: r.datum, uhrzeit: r.uhrzeit, leistung: r.leistung, status: r.status, vergeben: r.status === "vergeben" }; }

function doGet(e) {
  const p0 = (e && e.parameter) || {};
  if (p0.action === "confirm" || p0.action === "unsub") return wlLink_(p0);
  const sh = sheet_(), p = p0, today = today_();
  const all = rows_(sh).filter(function (r) { return r.datum >= today; })
    .sort(function (a, b) { return (a.datum + a.uhrzeit).localeCompare(b.datum + b.uhrzeit); });
  if (p.action === "admin") {
    if (!pinOk_(p.pin)) return out_({ ok: false, error: "pin" });
    return out_({ ok: true, rows: all.map(pub_) });
  }
  return out_({ ok: true, offers: all.filter(function (r) { return r.status !== "vergeben"; }).map(pub_) });
}

function doPost(e) {
  const lock = LockService.getScriptLock();
  lock.waitLock(10000);
  try {
    const b = JSON.parse((e && e.postData && e.postData.contents) || "{}");
    if (b.triggerEvent) return out_(calWebhook_(b, (e && e.parameter) || {}));
    if (b.action === "wl_join") return out_(wlJoin_(b));
    const sh = sheet_(), today = today_();
    if (b.action === "create") {
      if (b.website) return out_({ ok: true }); // Spam-Schutz
      if (!eintragErlaubt_()) return out_({ ok: false, error: "voll" });
      const d = clean_(b.datum, 10), t = clean_(b.uhrzeit, 5), l = clean_(b.leistung, 60);
      if (!/^\d{4}-\d{2}-\d{2}$/.test(d) || !/^\d{2}:\d{2}$/.test(t) || !l) return out_({ ok: false, error: "daten" });
      if (d < today) return out_({ ok: false, error: "datum" });
      cleanup_(sh);
      const rows = rows_(sh);
      if (rows.some(function (r) { return r.datum === d && r.uhrzeit === t && r.status !== "vergeben"; })) return out_({ ok: false, error: "doppelt" });
      if (rows.filter(function (r) { return r.status !== "vergeben"; }).length >= MAX_OFFEN) return out_({ ok: false, error: "voll" });
      sh.appendRow([Utilities.getUuid().slice(0, 8), new Date(), "'" + d, "'" + t, l, "offen"]);
      return out_({ ok: true });
    }
    if (b.action === "mark" || b.action === "delete") {
      if (!pinOk_(b.pin)) return out_({ ok: false, error: "pin" });
      const r = rows_(sh).filter(function (x) { return x.id === String(b.id); })[0];
      if (!r) return out_({ ok: false, error: "nicht gefunden" });
      if (b.action === "mark") sh.getRange(r._row, 6).setValue("vergeben");
      else sh.deleteRow(r._row);
      return out_({ ok: true });
    }
    return out_({ ok: false, error: "aktion" });
  } finally {
    lock.releaseLock();
  }
}


// ======================= WARTELISTE =======================
// Spalten: id | token | erstellt | vorname | email | tage | status (offen/aktiv)
const BUCHEN_URL = "https://cal.com/lativfadecut";
const WL_MAX = 300, WL_TAGE = ["Di", "Mi", "Do", "Fr", "Sa"];
const WL_LOESCHEN_NACH_TAGEN = 90;

function wl_() {
  const ss = sheet_().getParent();
  let sh = ss.getSheetByName("Warteliste");
  if (!sh) {
    sh = ss.insertSheet("Warteliste");
    sh.appendRow(["id", "token", "erstellt", "vorname", "email", "tage", "status"]);
    sh.setFrozenRows(1);
  }
  return sh;
}

function wlRows_(sh) {
  const v = sh.getDataRange().getValues(), h = v.shift();
  return v.map(function (r, i) { const o = { _row: i + 2 }; h.forEach(function (k, j) { o[k] = r[j]; }); o.id = String(o.id); return o; });
}

// unbestätigte Einträge nach 2 Tagen, alle nach 90 Tagen automatisch löschen
function wlCleanup_(sh) {
  const now = Date.now();
  wlRows_(sh).filter(function (r) {
    const alt = (now - new Date(r.erstellt).getTime()) / 86400000;
    return (r.status !== "aktiv" && alt > 2) || alt > WL_LOESCHEN_NACH_TAGEN;
  }).map(function (r) { return r._row; }).reverse().forEach(function (row) { sh.deleteRow(row); });
}

function wlMail_(to, subject, html) {
  MailApp.sendEmail({ to: to, subject: subject, name: "Lativ Fade Cut", htmlBody:
    '<div style="font-family:Arial,sans-serif;max-width:480px;margin:auto;color:#111">' + html +
    '<p style="color:#777;font-size:12px;margin-top:28px">Lativ Fade Cut · Georgenstraße 3 · 86152 Augsburg</p></div>' });
}

function wlJoin_(b) {
  if (b.website) return { ok: true }; // Spam-Schutz
  const cache = CacheService.getScriptCache(), n = Number(cache.get("wl_join") || 0);
  if (n >= 20) return { ok: false, error: "voll" };
  cache.put("wl_join", String(n + 1), 3600);
  const email = clean_(b.email, 120).toLowerCase(), name = clean_(b.vorname, 30);
  const tage = (b.tage || []).filter(function (t) { return WL_TAGE.indexOf(t) >= 0; }).join(",");
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(email) || !name || b.einwilligung !== true) return { ok: false, error: "daten" };
  const sh = wl_(); wlCleanup_(sh);
  const rows = wlRows_(sh);
  if (rows.some(function (r) { return String(r.email).toLowerCase() === email; })) return { ok: true, schon: true };
  if (rows.length >= WL_MAX) return { ok: false, error: "voll" };
  const id = Utilities.getUuid().slice(0, 8), token = Utilities.getUuid().replace(/-/g, "");
  sh.appendRow([id, token, new Date(), name, email, tage, "offen"]);
  const url = ScriptApp.getService().getUrl();
  wlMail_(email, "Bitte bestätigen: Warteliste Lativ Fade Cut",
    "<p>Hallo " + name + ",</p><p>du möchtest eine E-Mail bekommen, sobald bei Lativ Fade Cut ein Termin frei wird" +
    (tage ? " (" + tage.replace(/,/g, ", ") + ")" : "") + ".</p>" +
    '<p><a href="' + url + "?action=confirm&id=" + id + "&t=" + token + '" style="display:inline-block;background:#111;color:#fff;padding:12px 20px;border-radius:999px;text-decoration:none">Ja, Warteliste bestätigen</a></p>' +
    "<p>Wenn du das nicht warst, ignoriere diese E-Mail einfach – dann wirst du nicht eingetragen.</p>");
  return { ok: true };
}

function wlPage_(titel, text) {
  // Handy-taugliche Seite im Stil der Webseite (Viewport muss über addMetaTag gesetzt werden)
  const html =
    '<style>html,body{margin:0;background:#0b0b0b;color:#e9eef6;font-family:-apple-system,BlinkMacSystemFont,"Segoe UI",Roboto,Arial,sans-serif}' +
    '.w{max-width:440px;margin:0 auto;padding:56px 22px;text-align:center}' +
    '.logo{font-family:Georgia,serif;letter-spacing:.18em;color:#e8c36f;font-size:15px;margin-bottom:34px}' +
    'h1{font-size:26px;line-height:1.25;margin:0 0 14px;color:#fff}' +
    'p{font-size:17px;line-height:1.6;color:#cfd8e3;margin:0 0 30px}' +
    'a.b{display:inline-block;padding:15px 28px;border-radius:999px;color:#fff;text-decoration:none;font-weight:600;font-size:16px;' +
    'border:1.5px solid rgba(255,255,255,.7);background:linear-gradient(180deg,rgba(255,255,255,.22),rgba(255,255,255,.06))}' +
    '.f{margin-top:40px;font-size:13px;color:#7d8796}</style>' +
    '<div class="w"><div class="logo">LATIV · FADE CUT</div><h1>' + titel + '</h1><p>' + text + '</p>' +
    '<a class="b" href="https://www.lativfadecut.de" target="_top">Zur Webseite</a>' +
    '<div class="f">Lativ Fade Cut · Georgenstraße 3 · 86152 Augsburg</div></div>';
  return HtmlService.createHtmlOutput(html)
    .setTitle("Lativ Fade Cut")
    .addMetaTag("viewport", "width=device-width, initial-scale=1");
}

function wlLink_(p) {
  const sh = wl_(), r = wlRows_(sh).filter(function (x) { return x.id === String(p.id) && String(x.token) === String(p.t); })[0];
  if (p.action === "confirm") {
    if (!r) return wlPage_("Link abgelaufen", "Bitte trag dich auf der Webseite noch einmal ein.");
    sh.getRange(r._row, 7).setValue("aktiv");
    return wlPage_("Du bist auf der Warteliste ✓", "Sobald ein Termin frei wird, bekommst du sofort eine E-Mail. Abmelden kannst du dich jederzeit über den Link in jeder E-Mail.");
  }
  if (r) sh.deleteRow(r._row);
  return wlPage_("Abgemeldet", "Du bekommst keine E-Mails mehr. Deine Daten wurden gelöscht.");
}

// ---------- Absagen ----------
// Seit dem Umzug (29.12.2026) gibt es viele Termine doppelt: im alten Konto (Cal.eu) und als Kopie mit derselben
// Kennung im neuen (Cal.com). Sagt jemand über einen alten Link ab, bleibt die Kopie stehen und blockiert die Zeit.
// Darum merkt sich der Webhook die Absage nur; kurz danach sagt nacharbeiten() auch die Kopie ab und
// schreibt erst dann der Warteliste, wenn die Zeit wirklich frei ist.
const CAL_NEU = "https://api.cal.com/v2/bookings/", CAL_ALT = "https://api.cal.eu/v2/bookings/", CAL_VERSION = "2026-02-25";
const MAX_VERSUCHE = 6;

function calWebhook_(b, q) {
  const key = PropertiesService.getScriptProperties().getProperty("WEBHOOK_KEY");
  if (!key || q.key !== key) return { ok: false, error: "key" };
  if (b.triggerEvent !== "BOOKING_CANCELLED") return { ok: true, ignoriert: b.triggerEvent };
  const pl = b.payload || {}, start = new Date(pl.startTime), uid = String(pl.uid || "");
  if (isNaN(start) || start.getTime() < Date.now()) return { ok: true, zuSpaet: true };
  const liste = offene_();
  if (uid && liste.some(function (x) { return x.uid === uid; })) return { ok: true, doppelt: true };
  liste.push({ uid: /^[A-Za-z0-9_-]{8,60}$/.test(uid) ? uid : "", start: start.toISOString(), ende: String(pl.endTime || ""), leistung: clean_(pl.eventTitle || pl.title || "", 60), v: 0 });
  offene_(liste.slice(-40));
  planen_();
  return { ok: true, gemerkt: true };
}

function offene_(neu) {
  const p = PropertiesService.getScriptProperties();
  if (neu) { p.setProperty("ABSAGEN", JSON.stringify(neu)); return neu; }
  try { return JSON.parse(p.getProperty("ABSAGEN") || "[]"); } catch (x) { return []; }
}

function planen_() {
  if (!ScriptApp.getProjectTriggers().some(function (t) { return t.getHandlerFunction() === "nacharbeiten"; }))
    ScriptApp.newTrigger("nacharbeiten").timeBased().after(15000).create();
}

function calStatus_(basis, uid) {
  try {
    const r = UrlFetchApp.fetch(basis + encodeURIComponent(uid), { headers: { "cal-api-version": CAL_VERSION }, muteHttpExceptions: true });
    if (r.getResponseCode() === 404) return "fehlt";
    if (r.getResponseCode() !== 200) return "?";
    return String((JSON.parse(r.getContentText()).data || {}).status || "?");
  } catch (x) { return "?"; }
}

function calAbsagen_(uid) {
  try {
    const r = UrlFetchApp.fetch(CAL_NEU + encodeURIComponent(uid) + "/cancel", { method: "post", contentType: "application/json", muteHttpExceptions: true,
      headers: { "cal-api-version": CAL_VERSION }, payload: JSON.stringify({ cancellationReason: "Du hast diesen Termin schon abgesagt. Wir räumen nur unseren Kalender auf, du musst nichts tun." }) });
    return r.getResponseCode() < 300;
  } catch (x) { return false; }
}

// Kann man die Zeit gerade wirklich online buchen? null = nicht zu klären. Geprüft wird mit der kurzen Leistung (20 Min.)
const CAL_SLOTS = "https://api.cal.com/v2/slots?username=lativfadecut&eventTypeSlug=kinder-haarschnitt-uber-3-mm-bis-12-jahre-alt-16&timeZone=Europe/Berlin";
function buchbar_(x) {
  try {
    const von = new Date(x.start), bis = new Date(x.ende), ende = isNaN(bis) ? von.getTime() + 35 * 60000 : bis.getTime();
    const tag = Utilities.formatDate(von, "Europe/Berlin", "yyyy-MM-dd");
    const r = UrlFetchApp.fetch(CAL_SLOTS + "&start=" + tag + "&end=" + tag, { headers: { "cal-api-version": "2024-09-04" }, muteHttpExceptions: true });
    if (r.getResponseCode() !== 200) return null;
    const d = JSON.parse(r.getContentText()).data || {};
    return Object.keys(d).some(function (k) { return d[k].some(function (s) { const t = new Date(s.start || s).getTime(); return t >= von.getTime() && t < ende; }); });
  } catch (y) { return null; }
}

// Läuft kurz nach jeder Absage (Zeitauslöser). Was noch nicht geklärt ist, kommt beim nächsten Lauf wieder dran
function nacharbeiten() {
  const lock = LockService.getScriptLock();
  lock.waitLock(25000);
  try {
    ScriptApp.getProjectTriggers().forEach(function (t) { if (t.getHandlerFunction() === "nacharbeiten") ScriptApp.deleteTrigger(t); });
    const rest = [];
    offene_().forEach(function (x) {
      if (new Date(x.start).getTime() < Date.now()) return;
      if (x.uid) {
        const neu = calStatus_(CAL_NEU, x.uid);
        let frei = neu === "cancelled" || neu === "rejected" || neu === "fehlt";
        if (!frei && neu === "accepted" && calStatus_(CAL_ALT, x.uid) === "cancelled") frei = calAbsagen_(x.uid);
        if (!frei) {
          x.v = (x.v || 0) + 1;
          if (x.v < MAX_VERSUCHE) rest.push(x); else hinweis_(x);
          return;
        }
      }
      // An Feiertagen oder gesperrten Zeiten wird durch eine Absage nichts frei: dann keine E-Mail an die Warteliste
      if (buchbar_(x) === false) {
        x.z = (x.z || 0) + 1;
        if (x.z < 4) rest.push(x);
        return;
      }
      warteliste_(x);
    });
    offene_(rest);
    if (rest.length) planen_();
  } finally {
    lock.releaseLock();
  }
}

function wann_(start) {
  const tagKurz = ["So", "Mo", "Di", "Mi", "Do", "Fr", "Sa"][Number(Utilities.formatDate(start, "Europe/Berlin", "u")) % 7];
  return { tag: tagKurz, text: tagKurz + ", " + Utilities.formatDate(start, "Europe/Berlin", "dd.MM.") + " um " + Utilities.formatDate(start, "Europe/Berlin", "HH:mm") + " Uhr" };
}

// Nachricht an den Salon, wenn sich eine Absage nicht übertragen ließ
function hinweis_(x) {
  const an = sheet_().getParent().getOwner().getEmail();
  wlMail_(an, "Bitte prüfen: Termin " + wann_(new Date(x.start)).text, "<p>Dieser Termin wurde abgesagt, steht in Cal.com aber vielleicht noch:</p><p><b>" + wann_(new Date(x.start)).text + "</b><br>" + x.leistung +
    '</p><p><a href="https://app.cal.com/booking/' + x.uid + '">In Cal.com ansehen</a></p><p>Bitte sag ihn dort ab, damit die Zeit wieder frei wird.</p>');
}

// Alle passenden Personen auf der Warteliste benachrichtigen
function warteliste_(x) {
  const start = new Date(x.start);
  if (start.getTime() < Date.now() + 60 * 60000) return 0;
  const cache = CacheService.getScriptCache(), slot = "slot_" + (x.uid || x.start);
  if (cache.get(slot)) return 0;
  cache.put(slot, "1", 21600);
  const w = wann_(start), tagKurz = w.tag, wann = w.text, leistung = x.leistung;
  const sh = wl_(); wlCleanup_(sh);
  const url = ScriptApp.getService().getUrl();
  let n = 0;
  wlRows_(sh).forEach(function (r) {
    if (r.status !== "aktiv" || n >= 90) return;
    const t = String(r.tage || "");
    if (t && t.split(",").indexOf(tagKurz) < 0) return;
    wlMail_(r.email, "Termin frei: " + wann + " – Lativ Fade Cut",
      "<p>Hallo " + r.vorname + ",</p><p>gerade ist ein Termin frei geworden:</p><p style=\"font-size:20px\"><b>" + wann + "</b>" +
      (leistung ? "<br><span style=\"font-size:14px;color:#555\">" + leistung + "</span>" : "") + "</p>" +
      '<p><a href="' + BUCHEN_URL + '" style="display:inline-block;background:#111;color:#fff;padding:12px 20px;border-radius:999px;text-decoration:none">Jetzt schnell buchen</a></p>' +
      "<p>Wer zuerst bucht, bekommt den Termin.</p>" +
      '<p style="font-size:12px"><a href="' + url + "?action=unsub&id=" + r.id + "&t=" + r.token + '">Von der Warteliste abmelden</a></p>');
    n++;
  });
  return n;
}

// Einmal von Hand starten: fragt die Erlaubnis für Cal.com und den Zeitauslöser ab. Verschickt und ändert nichts
function erlauben() {
  ScriptApp.requireAllScopes(ScriptApp.AuthMode.FULL); // fragt alles ab, was noch fehlt
  Logger.log("Cal.com antwortet: " + calStatus_(CAL_NEU, "pruefung0000") + ", Cal.eu antwortet: " + calStatus_(CAL_ALT, "pruefung0000"));
  Logger.log("Auslöser: " + ScriptApp.getProjectTriggers().length + ", offen: " + offene_().length);
}
