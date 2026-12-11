// Doomsday prep: sync script for Google Sheets.
// Paste into Extensions > Apps Script of your sheet, then Deploy > Manage deployments > Edit > New version
// (Execute as: Me, Who has access: Anyone). The web app URL stays the same.
//
// Every profile has a PIN. Only the person who knows a profile's PIN can change its ticks.
// The profile named ADMIN (with its own PIN) can rename and delete profiles and reset PINs.
//
// Tabs it keeps:
//   "Data"       one row per profile (name, last update, ticked ids, id, PIN hash, picture). Don't edit the id/pin columns.
//   "Crew table" titles down the side, friends across the top, a check for each title seen.

const ADMIN = 'Mats';
const RAW = 'Data';
const TABLE = 'Crew table';
const HEAD = ['name', 'updated', 'seen', 'id', 'pin', 'pic'];
// Characters people can pick as their picture (same ids as CHARS in index.html).
const CHARS = ['ironman', 'cap', 'thor', 'hulk', 'widow', 'hawkeye', 'spidey', 'panther', 'strange', 'wanda', 'vision', 'marvel', 'antman', 'wasp', 'falcon', 'bucky', 'starlord', 'gamora', 'groot', 'rocket', 'loki', 'thanos', 'deadpool', 'wolverine', 'shangchi', 'msmarvel', 'moonknight', 'fury', 'doom'];

function doGet() {
  return json({ ok: true, admin: ADMIN, people: readPeople() });
}

function doPost(e) {
  const lock = LockService.getScriptLock();
  lock.waitLock(15000);
  try {
    const d = JSON.parse(e.postData.contents);
    const rows = loadRows();
    const res = handle(d, rows);
    if (res.ok) {
      if (Array.isArray(d.catalog) && d.catalog.length) {
        const cat = d.catalog.slice(0, 300).map(c => [String(c[0]), clean(c[1], 80), Number(c[2]) || '', clean(c[3], 20)]);
        PropertiesService.getScriptProperties().setProperty('catalog', JSON.stringify(cat));
      }
      if (res.dirty) buildTable();
      delete res.dirty;
      res.people = readPeople();
      res.admin = ADMIN;
    } else {
      Utilities.sleep(1200); // slows down PIN guessing
    }
    return json(res);
  } catch (err) {
    return json({ ok: false, error: 'bad request' });
  } finally {
    lock.releaseLock();
  }
}

function handle(d, rows) {
  const pin = String(d.pin || '');
  const find = id => rows.find(r => r.id && r.id === String(d.id || '_'));
  const byName = n => rows.find(r => r.name.toLowerCase() === String(n).replace(/^'/, '').toLowerCase());

  if (d.action === 'create') {
    const name = cleanName(d.name);
    if (!name) return { ok: false, error: 'name' };
    if (!/^\d{4,8}$/.test(pin)) return { ok: false, error: 'pin' };
    if (byName(name)) return { ok: false, error: 'taken' };
    const id = Utilities.getUuid().slice(0, 12);
    writeRow(null, [name, new Date(), cleanSeen(d.seen).join(','), id, hash(id, pin), '']);
    return { ok: true, dirty: true, id: id, name: name, seen: cleanSeen(d.seen) };
  }

  if (d.action === 'login') {
    const r = byName(String(d.name || ''));
    if (!r) return { ok: false, error: 'gone' };
    if (!/^\d{4,8}$/.test(pin)) return { ok: false, error: 'pin' };
    if (!r.pin) { // old profile or reset PIN: the first PIN typed becomes the PIN
      writeRow(r.row, [r.name, new Date(), r.seen.join(','), r.id, hash(r.id, pin), r.pic]);
    } else if (r.pin !== hash(r.id, pin)) {
      return { ok: false, error: 'wrong' };
    }
    return { ok: true, id: r.id, name: r.name, seen: r.seen };
  }

  // everything below needs a logged-in profile
  const me = find();
  if (!me) return { ok: false, error: 'gone' };
  if (!me.pin || me.pin !== hash(me.id, pin)) return { ok: false, error: 'wrong' };

  if (d.action === 'save') {
    const seen = cleanSeen(d.seen);
    writeRow(me.row, [me.name, new Date(), seen.join(','), me.id, me.pin, me.pic]);
    return { ok: true, dirty: true, name: me.name };
  }

  if (d.action === 'avatar') {
    const pic = String(d.pic || '');
    if (pic && CHARS.indexOf(pic) < 0) return { ok: false, error: 'pic' };
    if (pic && rows.some(r => r.pic === pic && r.id !== me.id)) return { ok: false, error: 'taken' };
    writeRow(me.row, [me.name, me.updated, me.seen.join(','), me.id, me.pin, pic]);
    return { ok: true, name: me.name };
  }

  // admin actions
  if (me.name.toLowerCase() !== ADMIN.toLowerCase()) return { ok: false, error: 'admin' };
  const t = rows.find(r => r.id === String(d.target || '_'));
  if (!t) return { ok: false, error: 'gone' };
  if (t.id === me.id && d.action !== 'rename') return { ok: false, error: 'self' };

  if (d.action === 'rename') {
    const name = cleanName(d.newName);
    if (!name) return { ok: false, error: 'name' };
    if (t.id === me.id) return { ok: false, error: 'self' };
    if (name.replace(/^'/, '').toLowerCase() === ADMIN.toLowerCase()) return { ok: false, error: 'taken' };
    const other = byName(name);
    if (other && other.id !== t.id) return { ok: false, error: 'taken' };
    writeRow(t.row, [name, t.updated, t.seen.join(','), t.id, t.pin, t.pic]);
    return { ok: true, dirty: true, name: me.name };
  }
  if (d.action === 'resetpin') {
    writeRow(t.row, [t.name, t.updated, t.seen.join(','), t.id, '', t.pic]);
    return { ok: true, name: me.name };
  }
  if (d.action === 'clearpic') {
    writeRow(t.row, [t.name, t.updated, t.seen.join(','), t.id, t.pin, '']);
    return { ok: true, name: me.name };
  }
  if (d.action === 'delete') {
    sheet().deleteRow(t.row);
    return { ok: true, dirty: true, name: me.name };
  }
  return { ok: false, error: 'action' };
}

// ---- storage ----
function sheet() {
  const ss = SpreadsheetApp.getActiveSpreadsheet();
  let sh = ss.getSheetByName(RAW);
  if (!sh) { sh = ss.insertSheet(RAW); sh.appendRow(HEAD); }
  if (sh.getRange(1, 6).getValue() !== 'pic') sh.getRange(1, 1, 1, HEAD.length).setValues([HEAD]);
  return sh;
}

function loadRows() {
  const sh = sheet();
  const n = sh.getLastRow() - 1;
  if (n < 1) return [];
  const vals = sh.getRange(2, 1, n, HEAD.length).getValues();
  const out = [];
  vals.forEach((v, i) => {
    if (!String(v[0]).trim()) return;
    let id = String(v[3] || '');
    if (!id) { id = Utilities.getUuid().slice(0, 12); sh.getRange(i + 2, 4).setValue(id); }
    out.push({ row: i + 2, name: String(v[0]).replace(/^'/, ''), updated: v[1], seen: String(v[2] || '').split(',').filter(Boolean), id: id, pin: String(v[4] || ''), pic: String(v[5] || '') });
  });
  return out;
}

function writeRow(row, vals) {
  const sh = sheet();
  if (!row) row = sh.getLastRow() + 1;
  vals[0] = clean(vals[0], 24);
  sh.getRange(row, 1, 1, HEAD.length).setValues([vals]);
}

function readPeople() {
  return loadRows().map(r => ({ id: r.id, name: r.name, seen: r.seen, pic: r.pic }));
}

function hash(id, pin) {
  const props = PropertiesService.getScriptProperties();
  let salt = props.getProperty('salt');
  if (!salt) { salt = Utilities.getUuid(); props.setProperty('salt', salt); }
  return 'h' + Utilities.computeDigest(Utilities.DigestAlgorithm.SHA_256, salt + '|' + id + '|' + pin).map(b => ('0' + (b & 255).toString(16)).slice(-2)).join('');
}

function buildTable() {
  const cat = JSON.parse(PropertiesService.getScriptProperties().getProperty('catalog') || '[]');
  const people = readPeople().sort((a, b) => b.seen.length - a.seen.length);
  const ss = SpreadsheetApp.getActiveSpreadsheet();
  const sh = ss.getSheetByName(TABLE) || ss.insertSheet(TABLE);
  sh.clear();
  if (!cat.length) return;
  const head = ['Title', 'Year', 'Type'].concat(people.map(p => p.name), ['Seen by']);
  const rows = cat.map(c => {
    const marks = people.map(p => p.seen.indexOf(c[0]) >= 0 ? '✓' : '');
    return [c[1], c[2], c[3]].concat(marks, [marks.filter(Boolean).length + ' of ' + people.length]);
  });
  const total = ['Total seen', '', ''].concat(people.map(p => p.seen.filter(id => cat.some(c => c[0] === id)).length + ' of ' + cat.length), ['']);
  const all = [head, total].concat(rows);
  sh.getRange(1, 1, all.length, head.length).setValues(all);
  sh.getRange(1, 1, 2, head.length).setFontWeight('bold');
  if (people.length) sh.getRange(3, 4, rows.length, people.length).setHorizontalAlignment('center').setFontColor('#1a7f37');
  sh.setFrozenRows(2);
  sh.setFrozenColumns(1);
  sh.autoResizeColumn(1);
}

// ---- input cleaning ----
function cleanSeen(a) {
  return (Array.isArray(a) ? a : []).map(String).filter(s => /^[a-z0-9]{1,12}$/i.test(s)).slice(0, 300);
}
function cleanName(v) {
  return clean(v, 24);
}
// Text only, short, and never read by Sheets as a formula.
function clean(v, max) {
  let s = String(v == null ? '' : v).replace(/[\r\n\t]/g, ' ').trim().slice(0, max || 24);
  if (/^[=+\-@]/.test(s)) s = "'" + s;
  return s;
}

function json(o) {
  return ContentService.createTextOutput(JSON.stringify(o)).setMimeType(ContentService.MimeType.JSON);
}
