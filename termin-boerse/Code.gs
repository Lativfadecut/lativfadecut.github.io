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
const BUCHEN_URL = "https://cal.eu/lativfadecut";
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

// Cal.com-Webhook (Absage) → alle passenden Personen auf der Warteliste benachrichtigen
function calWebhook_(b, q) {
  const key = PropertiesService.getScriptProperties().getProperty("WEBHOOK_KEY");
  if (!key || q.key !== key) return { ok: false, error: "key" };
  if (b.triggerEvent !== "BOOKING_CANCELLED") return { ok: true, ignoriert: b.triggerEvent };
  const pl = b.payload || {}, start = new Date(pl.startTime);
  if (isNaN(start) || start.getTime() < Date.now() + 60 * 60000) return { ok: true, zuSpaet: true };
  const cache = CacheService.getScriptCache(), slot = "slot_" + pl.startTime;
  if (cache.get(slot)) return { ok: true, doppelt: true };
  cache.put(slot, "1", 21600);
  const tagKurz = ["So", "Mo", "Di", "Mi", "Do", "Fr", "Sa"][Number(Utilities.formatDate(start, "Europe/Berlin", "u")) % 7];
  const wann = tagKurz + ", " + Utilities.formatDate(start, "Europe/Berlin", "dd.MM.") + " um " + Utilities.formatDate(start, "Europe/Berlin", "HH:mm") + " Uhr";
  const leistung = clean_(pl.eventTitle || pl.title || "", 60);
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
  return { ok: true, gesendet: n };
}
