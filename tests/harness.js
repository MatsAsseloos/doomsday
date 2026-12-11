// Runs the real Code.gs against an in-memory spreadsheet, so the sync rules can be tested in Node.
// load(codePath, seedRows) -> { post(obj), get(), rows() }
const fs = require('fs'), crypto = require('crypto'), vm = require('vm');

function load(codePath, seedRows) {
  const sheets = {};
  function mkSheet(name) {
    const s = { name, data: [] };
    const cell = (r, c) => (s.data[r] || [])[c] ?? '';
    const put = (r, c, v) => { (s.data[r] ||= [])[c] = typeof v === 'string' && v.startsWith("'") ? v.slice(1) : v; };
    s.getRange = (r, c, nr = 1, nc = 1) => ({
      getValues: () => Array.from({ length: nr }, (_, i) => Array.from({ length: nc }, (_, j) => cell(r - 1 + i, c - 1 + j))),
      getValue: () => cell(r - 1, c - 1),
      setValue: v => put(r - 1, c - 1, v),
      setValues: vals => vals.forEach((row, i) => row.forEach((v, j) => put(r - 1 + i, c - 1 + j, v))),
      setFontWeight() { return this; }, setHorizontalAlignment() { return this; }, setFontColor() { return this; },
    });
    s.getLastRow = () => s.data.length;
    s.appendRow = r => s.data.push(r.slice());
    s.deleteRow = r => s.data.splice(r - 1, 1);
    s.clear = () => { s.data = []; };
    s.setFrozenRows = s.setFrozenColumns = s.autoResizeColumn = () => {};
    return s;
  }
  const props = {};
  const ctx = {
    SpreadsheetApp: { getActiveSpreadsheet: () => ({ getSheetByName: n => sheets[n] || null, insertSheet: n => (sheets[n] = mkSheet(n)) }) },
    LockService: { getScriptLock: () => ({ waitLock() {}, releaseLock() {} }) },
    PropertiesService: { getScriptProperties: () => ({ getProperty: k => props[k] ?? null, setProperty: (k, v) => { props[k] = v; } }) },
    Utilities: {
      getUuid: () => crypto.randomUUID(), sleep() {},
      DigestAlgorithm: { SHA_256: 'sha256' },
      computeDigest: (a, s) => [...crypto.createHash('sha256').update(s).digest()].map(b => (b > 127 ? b - 256 : b)),
    },
    ContentService: { MimeType: { JSON: 'json' }, createTextOutput: t => ({ t, setMimeType() { return this; } }) },
  };
  vm.createContext(ctx);
  vm.runInContext(fs.readFileSync(codePath, 'utf8'), ctx);
  if (seedRows) { sheets.Data = mkSheet('Data'); sheets.Data.data = seedRows.map(r => r.slice()); }
  return {
    post: obj => JSON.parse(ctx.doPost({ postData: { contents: JSON.stringify(obj) } }).t),
    get: () => JSON.parse(ctx.doGet().t),
    rows: () => (sheets.Data ? sheets.Data.data : []),
  };
}
module.exports = { load };
