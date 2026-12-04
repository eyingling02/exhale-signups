/** @OnlyCurrentDoc */
/**
 * Exhale with Erica · sign-up portal backend
 * Lives in Erica's Google Sheet (Extensions > Apps Script). Not part of the public website.
 *
 * 1. Change ADMIN_PASSCODE below to your own passcode.
 * 2. Run setup() once (top menu: select "setup", press Run, approve access).
 * 3. Deploy > New deployment > Web app. Execute as: Me. Who has access: Anyone. Copy the URL.
 */
const ADMIN_PASSCODE = 'change-me';

const LIST_COLS = ['id', 'title', 'kind', 'when', 'where', 'spots', 'blurb', 'open', 'order'];
const SIGN_COLS = ['id', 'listId', 'first', 'last', 'email', 'phone', 'deposit', 'note', 'createdAt', 'token', 'textOk', 'location'];
const KINDS = ['lift', 'pose', 'book', 'host', 'love', 'make'];

function setup() {
  const ss = SpreadsheetApp.getActiveSpreadsheet();
  let lists = ss.getSheetByName('Lists');
  if (!lists) {
    lists = ss.insertSheet('Lists');
    lists.appendRow(LIST_COLS);
    const seed = [
      ['l-strongstart-jan', 'Strong Start Series, January (Sat & Sun)', 'lift', 'Sat & Sun, 2:00–3:00pm · Jan 2–31', 'Eden Fitness, San Francisco', 0,
        'Every Saturday and Sunday in January, 2–3pm: Jan 2, 3, 9, 10, 16, 17, 23, 24, 30 and 31. Start the year strong with Erica.', true, 0],
      ['l-strongstart-jan-tf', 'Strong Start Series, January (Tue & Fri)', 'lift', 'Tue & Fri, 3:00–4:00pm · Jan 1–29', 'Eden Fitness, San Francisco', 0,
        'Every Tuesday and Friday in January, 3–4pm: Jan 1, 5, 8, 12, 15, 19, 22, 26 and 29. Start the year strong with Erica.', true, 0.5],
      ['l-smallgroup', 'Privates and duos', 'book', 'Times set with Erica', 'Eden Fitness, Tantara or Glow Yoga & Wellness', 0,
        'One on one training programmed for you, or bring a friend and train as a duo. Add your name and Erica will reach out to set up times.', true, 1],
      ['l-gatherings', 'First to hear about gatherings', 'host', 'Next date coming soon', 'Tantara, 914 Pacific Ave', 0,
        'Workshops, special classes and get-togethers. Put your name down to hear first when the next one is on the calendar.', true, 2]
    ];
    seed.forEach(r => lists.appendRow(r));
    lists.setFrozenRows(1);
  }
  let su = ss.getSheetByName('Signups');
  if (!su) {
    su = ss.insertSheet('Signups');
    su.appendRow(SIGN_COLS);
    su.setFrozenRows(1);
    su.getRange('G2:G').insertCheckboxes();
  }
  const s1 = ss.getSheetByName('Sheet1');
  if (s1 && ss.getSheets().length > 2 && s1.getLastRow() === 0) ss.deleteSheet(s1);
}

/* ---------- helpers ---------- */
function sheet_(name) {
  const sh = SpreadsheetApp.getActiveSpreadsheet().getSheetByName(name);
  if (name === 'Signups' && sh.getRange(1, 11).getValue() === '') sh.getRange(1, 11).setValue('textOk');
  if (name === 'Signups' && sh.getRange(1, 12).getValue() === '') sh.getRange(1, 12).setValue('location');
  return sh;
}
function feedbackSheet_() {
  const ss = SpreadsheetApp.getActiveSpreadsheet();
  let fb = ss.getSheetByName('Feedback');
  if (!fb) { fb = ss.insertSheet('Feedback'); fb.appendRow(['received', 'about', 'feedback']); fb.setFrozenRows(1); fb.setColumnWidth(3, 600); }
  return fb;
}
function readAll_(name, cols) {
  const sh = sheet_(name), n = sh.getLastRow();
  if (n < 2) return [];
  return sh.getRange(2, 1, n - 1, cols.length).getValues().map((r, i) => {
    const o = { _row: i + 2 };
    cols.forEach((c, j) => o[c] = r[j]);
    return o;
  }).filter(o => o.id !== '');
}
function out_(obj) { return ContentService.createTextOutput(JSON.stringify(obj)).setMimeType(ContentService.MimeType.JSON); }
function clean_(v, max) { return String(v == null ? '' : v).replace(/[\u0000-\u001f]/g, ' ').trim().slice(0, max); }
function bool_(v) { return v === true || v === 'TRUE' || v === 'true'; }
function initials_(f, l) { return [f, l].map(x => String(x || '').trim().charAt(0).toUpperCase()).filter(Boolean).join('.') + '.'; }
function isAdmin_(key) { return ADMIN_PASSCODE !== 'change-me' && String(key || '') === ADMIN_PASSCODE; }
function listOut_(l) {
  return { id: String(l.id), title: l.title, kind: KINDS.indexOf(l.kind) >= 0 ? l.kind : 'pose', when: l.when, where: l.where,
    spots: Number(l.spots) || 0, blurb: l.blurb, open: bool_(l.open), order: Number(l.order) || 0 };
}

/* ---------- read ---------- */
function doGet(e) {
  const p = (e && e.parameter) || {};
  const admin = p.action === 'admin';
  if (admin && !isAdmin_(p.key)) return out_({ ok: false, error: 'passcode' });
  let lists = readAll_('Lists', LIST_COLS).map(listOut_);
  if (!admin) lists = lists.filter(l => l.open);
  const signups = readAll_('Signups', SIGN_COLS).map(s => {
    const at = s.createdAt instanceof Date ? s.createdAt.getTime() : Number(s.createdAt) || 0;
    const base = { id: String(s.id), listId: String(s.listId), initials: initials_(s.first, s.last), at: at };
    if (admin) Object.assign(base, { first: s.first, last: s.last, email: s.email, phone: String(s.phone), deposit: bool_(s.deposit), note: s.note, textOk: bool_(s.textOk), location: s.location });
    return base;
  });
  const res = { ok: true, lists: lists, signups: signups };
  if (admin) {
    const fb = feedbackSheet_(), n = fb.getLastRow();
    res.feedback = n < 2 ? [] : fb.getRange(2, 1, n - 1, 3).getValues().map(r => ({
      at: r[0] instanceof Date ? r[0].getTime() : 0, about: String(r[1]), text: String(r[2]) })).reverse().slice(0, 100);
  }
  return out_(res);
}

/* ---------- write ---------- */
function doPost(e) {
  let b = {};
  try { b = JSON.parse(e.postData.contents); } catch (err) { return out_({ ok: false, error: 'bad request' }); }
  const lock = LockService.getScriptLock();
  lock.waitLock(20000);
  try {
    if (b.action === 'feedback') {
      // anonymous: no name, email, phone or device details are stored
      if (b.website) return out_({ ok: true });
      const text = clean_(b.text, 1500);
      if (text.length < 3) return out_({ ok: false, error: 'Please write a little more.' });
      feedbackSheet_().appendRow([new Date(), clean_(b.about, 80) || 'General', text]);
      return out_({ ok: true });
    }
    const su = sheet_('Signups'), ls = sheet_('Lists');
    const lists = readAll_('Lists', LIST_COLS);

    if (b.action === 'join' || (b.action === 'addPerson' && isAdmin_(b.key))) {
      const l = lists.find(x => String(x.id) === String(b.listId));
      if (!l) return out_({ ok: false, error: 'That list no longer exists.' });
      if (b.action === 'join' && !bool_(l.open)) return out_({ ok: false, error: 'This list is closed.' });
      const first = clean_(b.first, 40), last = clean_(b.last, 40), email = clean_(b.email, 80), phone = clean_(b.phone, 25);
      if (!first || !last) return out_({ ok: false, error: 'Please add your first and last name.' });
      if (b.action === 'join' && (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) || phone.replace(/\D/g, '').length < 7))
        return out_({ ok: false, error: 'Please add a valid email and phone number.' });
      const id = 's' + Date.now().toString(36) + Math.random().toString(36).slice(2, 6);
      const token = Utilities.getUuid();
      su.appendRow([id, String(l.id), first, last, email, "'" + phone, !!b.deposit, clean_(b.note, 120), new Date(), token, !!b.texts, clean_(b.location, 80)]);
      const r = su.getLastRow();
      su.getRange(r, 7).insertCheckboxes().setValue(!!b.deposit);
      su.getRange(r, 11).insertCheckboxes().setValue(!!b.texts);
      return out_({ ok: true, id: id, token: token });
    }

    if (b.action === 'leave') {
      const s = readAll_('Signups', SIGN_COLS).find(x => String(x.id) === String(b.id));
      if (s && String(s.token) === String(b.token)) su.deleteRow(s._row);
      return out_({ ok: true });
    }

    if (!isAdmin_(b.key)) return out_({ ok: false, error: 'passcode' });

    if (b.action === 'remove') {
      const s = readAll_('Signups', SIGN_COLS).find(x => String(x.id) === String(b.id));
      if (s) su.deleteRow(s._row);
      return out_({ ok: true });
    }
    if (b.action === 'deposit') {
      const s = readAll_('Signups', SIGN_COLS).find(x => String(x.id) === String(b.id));
      if (s) su.getRange(s._row, 7).setValue(!!b.value);
      return out_({ ok: true });
    }
    if (b.action === 'saveList') {
      const d = b.list || {};
      const row = [clean_(d.title, 80), KINDS.indexOf(d.kind) >= 0 ? d.kind : 'pose', clean_(d.when, 60), clean_(d.where, 80),
        Math.max(0, parseInt(d.spots, 10) || 0), clean_(d.blurb, 600)];
      if (!row[0]) return out_({ ok: false, error: 'Add a title.' });
      const l = d.id && lists.find(x => String(x.id) === String(d.id));
      if (l) ls.getRange(l._row, 2, 1, 6).setValues([row]);
      else ls.appendRow(['l' + Date.now().toString(36)].concat(row, [true, Date.now()]));
      return out_({ ok: true });
    }
    if (b.action === 'toggleList') {
      const l = lists.find(x => String(x.id) === String(b.id));
      if (l) ls.getRange(l._row, 8).setValue(!bool_(l.open));
      return out_({ ok: true });
    }
    if (b.action === 'deleteList') {
      const l = lists.find(x => String(x.id) === String(b.id));
      if (l) {
        const rows = readAll_('Signups', SIGN_COLS).filter(s => String(s.listId) === String(l.id)).map(s => s._row).sort((a, c) => c - a);
        rows.forEach(r => su.deleteRow(r));
        ls.deleteRow(l._row);
      }
      return out_({ ok: true });
    }
    return out_({ ok: false, error: 'unknown action' });
  } finally {
    lock.releaseLock();
  }
}
