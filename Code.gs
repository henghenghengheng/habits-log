/* Habits log — the whole back end.
 *
 * Deployed from the owner's own Google account as a web app running "as me",
 * so it already has permission to touch the sheet. That is the point: no
 * OAuth client, no consent screen, no access token in the browser, nothing
 * that expires. The phone calls a URL.
 *
 * Deploy → New deployment → Web app
 *   Execute as:     Me
 *   Who has access: Anyone
 * "Anyone" is what lets the phone call it without a Google login. The URL is
 * unguessable and KEY below must match on every request, so the link is the
 * credential — treat it like a password.
 */

var SHEET_ID = 'PUT-YOUR-SHEET-ID-HERE';
var TAB = 'Habits';
var KEY = 'PUT-A-LONG-RANDOM-STRING-HERE';

function doGet(e) { return handle(e, e && e.parameter || {}); }

function doPost(e) {
  var body = {};
  try { body = JSON.parse(e.postData.contents); } catch (err) {}
  return handle(e, body);
}

function handle(e, p) {
  try {
    if (String(p.key || '') !== KEY) return json({ ok: false, error: 'bad key' });
    var days = Math.max(1, Math.min(Number(p.days) || 30, 400));
    if (p.debug) return json(debug());
    if (p.ticks) write(typeof p.ticks === 'string' ? JSON.parse(p.ticks) : p.ticks);
    return json(state(days));
  } catch (err) {
    return json({ ok: false, error: String(err && err.message || err) });
  }
}

function json(o) {
  return ContentService.createTextOutput(JSON.stringify(o))
    .setMimeType(ContentService.MimeType.JSON);
}

function sheet() {
  var s = SpreadsheetApp.openById(SHEET_ID).getSheetByName(TAB);
  if (!s) throw new Error('No tab named ' + TAB);
  return s;
}

/* A date cell comes back as a Date in the spreadsheet's own timezone; format
 * it there rather than in the script's, or a sheet and a script in different
 * zones disagree by a day. */
var _tz = null;
function tz() {
  if (_tz) return _tz;
  var z = '';
  // A sheet can report no timezone at all, and formatDate rejects an empty
  // one rather than defaulting, so fall back rather than throw.
  try { z = SpreadsheetApp.openById(SHEET_ID).getSpreadsheetTimeZone(); } catch (e) {}
  if (!z) { try { z = Session.getScriptTimeZone(); } catch (e) {} }
  _tz = z || 'Asia/Singapore';
  return _tz;
}

function ymd(v, zone) {
  // Apps Script hands back Date objects from another realm, so
  // `v instanceof Date` is FALSE for every one of them and every row gets
  // skipped. Duck-type on getTime instead.
  if (v && typeof v.getTime === 'function') return Utilities.formatDate(v, zone, 'yyyy-MM-dd');
  var s = String(v || '').trim();
  return /^\d{4}-\d{2}-\d{2}/.test(s) ? s.slice(0, 10) : '';
}

function state(days) {
  var zone = tz();
  var rows = sheet().getDataRange().getValues();
  var header = rows[0].map(function (h) { return String(h).trim(); });
  var habits = header.slice(1).filter(String);
  var today = Utilities.formatDate(new Date(), zone, 'yyyy-MM-dd');

  var byDate = {};
  for (var r = 1; r < rows.length; r++) {
    var d = ymd(rows[r][0], zone);
    if (!d) continue;
    byDate[d] = habits.map(function (h) {
      var v = rows[r][header.indexOf(h)];
      return v === true || v === 'TRUE' || v === 1 || v === '1' ? 1 : 0;
    });
  }

  // Hand back exactly the window asked for, ending today, so the caller's
  // completion rates are over the span it is displaying.
  var out = {};
  var t = new Date(today + 'T00:00:00Z');
  for (var i = days - 1; i >= 0; i--) {
    var day = new Date(t.getTime() - i * 86400000)
      .toISOString().slice(0, 10);
    if (byDate[day]) out[day] = byDate[day];
  }
  return { ok: true, today: today, habits: habits, days: out };
}

function write(ticks) {
  if (!ticks || !ticks.length) return;
  var lock = LockService.getScriptLock();
  lock.waitLock(20000);
  try {
    var zone = tz();
    var sh = sheet();
    var rows = sh.getDataRange().getValues();
    var header = rows[0].map(function (h) { return String(h).trim(); });

    // Locate by the sheet's own dates and headers, never by arithmetic: a
    // sorted sheet or an inserted column still lands the right cell, and an
    // unknown date or habit is skipped rather than guessed at.
    var rowOf = {};
    for (var r = 1; r < rows.length; r++) {
      var d = ymd(rows[r][0], zone);
      if (d) rowOf[d] = r + 1;
    }
    ticks.forEach(function (t) {
      var row = rowOf[t.d];
      var col = header.indexOf(t.h);
      if (!row || col < 1) return;
      sh.getRange(row, col + 1).setValue(!!Number(t.v));
    });
    SpreadsheetApp.flush();
  } finally {
    lock.releaseLock();
  }
}

/* ?key=…&debug=1 — what the first few date cells actually are. Worth keeping:
   it is how the instanceof trap above was found. */
function debug() {
  var rows = sheet().getDataRange().getValues();
  var out = [];
  for (var r = 1; r < Math.min(rows.length, 4); r++) {
    var v = rows[r][0];
    out.push({ str: String(v), isDate: v instanceof Date, type: typeof v,
               ctor: v && v.constructor && v.constructor.name || null,
               ymd: ymd(v, tz()) });
  }
  return { ok: true, zone: tz(), rows: rows.length, sample: out };
}
