// Doomsday prep: sync script for Google Sheets.
// Paste into Extensions > Apps Script of your sheet, then Deploy > New deployment > Web app
// (Execute as: Me, Who has access: Anyone). Put the web app URL in SYNC_URL in index.html.
//
// Tabs it keeps:
//   "Data"       one row per profile name (name, last update, ticked ids). Delete a row to remove someone.
//   "Crew table" titles down the side, friends across the top, a check for each title seen.

const RAW = 'Data';
const TABLE = 'Crew table';
const HEAD = ['name', 'updated', 'seen'];

function doGet() {
  return json({ ok: true, people: readPeople() });
}

function doPost(e) {
  const lock = LockService.getScriptLock();
  lock.waitLock(10000);
  try {
    const d = JSON.parse(e.postData.contents);
    const name = clean(d.name);
    if (!name) return json({ ok: false, error: 'name required' });
    const seen = (Array.isArray(d.seen) ? d.seen : []).map(String).filter(s => /^[a-z0-9]{1,12}$/i.test(s)).slice(0, 300);

    const sh = sheet(RAW, HEAD);
    const n = sh.getLastRow() - 1;
    const names = n > 0 ? sh.getRange(2, 1, n, 1).getDisplayValues().flat().map(s => s.toLowerCase()) : [];
    const i = names.indexOf(name.replace(/^'/, '').toLowerCase());
    const row = i < 0 ? sh.getLastRow() + 1 : i + 2;
    sh.getRange(row, 1, 1, 3).setValues([[name, new Date(), seen.join(',')]]);

    if (Array.isArray(d.catalog) && d.catalog.length) {
      const cat = d.catalog.slice(0, 300).map(c => [String(c[0]), clean(c[1], 80), Number(c[2]) || '', clean(c[3], 20)]);
      PropertiesService.getScriptProperties().setProperty('catalog', JSON.stringify(cat));
    }
    buildTable();
    return json({ ok: true, people: readPeople() });
  } finally {
    lock.releaseLock();
  }
}

function readPeople() {
  const sh = sheet(RAW, HEAD);
  const n = sh.getLastRow() - 1;
  if (n < 1) return [];
  return sh.getRange(2, 1, n, 3).getDisplayValues()
    .filter(r => r[0])
    .map(r => ({ name: r[0], seen: String(r[2] || '').split(',').filter(Boolean) }));
}

function buildTable() {
  const cat = JSON.parse(PropertiesService.getScriptProperties().getProperty('catalog') || '[]');
  const people = readPeople().sort((a, b) => b.seen.length - a.seen.length);
  const sh = sheet(TABLE, []);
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

function sheet(name, header) {
  const ss = SpreadsheetApp.getActiveSpreadsheet();
  let sh = ss.getSheetByName(name);
  if (!sh) {
    sh = ss.insertSheet(name);
    if (header.length) sh.appendRow(header);
  }
  return sh;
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
