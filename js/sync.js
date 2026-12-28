'use strict';
/* ============================================================
   The same profiles on every device (public website only).
   - One random code (100 bits) links the devices. The server address of the data, the pass and the
     encryption key are all made from it here, so the server holds only text it cannot read.
   - localStorage stays the main copy. `fit_base_<id>` keeps what the server had last, so changes made
     on two devices are merged instead of one replacing the other.
   - A missing server copy never removes anything here. Only a profile deleted on a linked device does.
   Load after web.js and before app.js. Server: /sync in connector/worker.js
   ============================================================ */
const SYNC_KEY = 'fit_sync', SYNC_BASE = 'fit_base_', SYNC_LEN = 20;
const SYNC_ID = /^(prof_[a-z0-9]{4,24}|log_[a-z0-9]{4,24}_\d{6})$/;
const syncCan = () => S.mode === 'web' && !!LINK_URL && !!(window.crypto && crypto.subtle);
const readJSON = t => { try { return JSON.parse(t); } catch (e) { return null; } };
const syncGet = () => { const s = readJSON(lsGet(SYNC_KEY)); return s && s.code ? Object.assign({ seq: 0, del: [] }, s) : null; };
const syncSet = s => localStorage.setItem(SYNC_KEY, JSON.stringify(s));
const syncCode = t => String(t || '').toUpperCase().replace(/^.*#SYNC=/, '').replace(/[^A-Z0-9]/g, '');
const syncOk = c => c.length === SYNC_LEN && Array.from(c).every(x => LINK_ABC.indexOf(x) >= 0);
const syncShow = c => c.match(/.{4}/g).join('-');
const syncLink = c => location.origin + location.pathname + '#sync=' + c;
const Sync = { state: '', timer: 0, soon: 0, running: null, again: false, keys: null, fast: 0, want: '' };

/* ---------- keys and encryption ---------- */
const utf = t => new TextEncoder().encode(t);
const hex = b => Array.from(new Uint8Array(b), x => x.toString(16).padStart(2, '0')).join('');
function b64(buf) { const u = new Uint8Array(buf); let s = ''; for (let i = 0; i < u.length; i += 8192) s += String.fromCharCode.apply(null, u.subarray(i, i + 8192)); return btoa(s); }
const unb64 = t => Uint8Array.from(atob(t), c => c.charCodeAt(0));
async function syncKeys(code) {
  if (Sync.keys && Sync.keys.code === code) return Sync.keys;
  const root = await crypto.subtle.importKey('raw', utf(code), 'HKDF', false, ['deriveBits']);
  const part = (info, n) => crypto.subtle.deriveBits({ name: 'HKDF', hash: 'SHA-256', salt: utf('ai-fitness-coach/sync/1'), info: utf(info) }, root, n);
  const p = await Promise.all([part('room', 128), part('pass', 256), part('data', 256), part('name', 256)]);
  Sync.keys = {
    code: code, room: hex(p[0]), pass: hex(p[1]),
    data: await crypto.subtle.importKey('raw', p[2], 'AES-GCM', false, ['encrypt', 'decrypt']),
    name: await crypto.subtle.importKey('raw', p[3], { name: 'HMAC', hash: 'SHA-256' }, false, ['sign'])
  };
  return Sync.keys;
}
const syncName = async (K, id) => hex(await crypto.subtle.sign('HMAC', K.name, utf(id))).slice(0, 32);
async function seal(K, n, id, text) {
  const iv = crypto.getRandomValues(new Uint8Array(12));
  const d = new Uint8Array(await crypto.subtle.encrypt({ name: 'AES-GCM', iv: iv, additionalData: utf(n) }, K.data, utf(id + '\n' + text)));
  const all = new Uint8Array(12 + d.length); all.set(iv); all.set(d, 12); return b64(all);
}
async function unseal(K, n, d) {
  const u = unb64(d), t = new TextDecoder().decode(await crypto.subtle.decrypt({ name: 'AES-GCM', iv: u.subarray(0, 12), additionalData: utf(n) }, K.data, u.subarray(12)));
  const i = t.indexOf('\n'); return { id: t.slice(0, i), data: JSON.parse(t.slice(i + 1)) };
}

/* ---------- checking what another device sent ---------- */
// text can never become markup, whichever screen shows it
function plain(v) {
  if (typeof v === 'string') return v.replace(/</g, '‹').replace(/>/g, '›').replace(/"/g, '”');
  if (Array.isArray(v)) return v.map(plain);
  if (!v || typeof v !== 'object') return v;
  const o = {}; Object.keys(v).forEach(k => { if (/^[\w.-]{1,60}$/.test(k) && k !== '__proto__') o[k] = plain(v[k]); }); return o;
}
const isObj = v => !!v && typeof v === 'object' && !Array.isArray(v);
const isDay = d => /^\d{4}-\d{2}-\d{2}$/.test(d);
function syncValid(id, x) {
  if (!SYNC_ID.test(id) || !isObj(x)) return false;
  const p = id.split('_');
  if (p[0] === 'prof') return x.kind === 'profile' && x.pid === p[1] && isObj(x.form) && !!GOALS[x.form.goal] && !!LIFE[x.form.lifestyle] && Array.isArray(x.form.equip) && Array.isArray(x.form.cond) &&
    Number.isFinite(x.createdAt) && isObj(x.plan) && Array.isArray(x.plan.days) && x.plan.days.length === 7 && x.plan.days.every(d => isObj(d) && Array.isArray(d.exercises) && Array.isArray(d.cooldown) && d.exercises.every(e => isObj(e) && EXMAP[e.id]));
  return x.kind === 'log' && x.pid === p[1] && x.ym === p[2] && (x.weights || []).every(w => isObj(w) && isDay(w.d) && Number.isFinite(w.w)) &&
    Object.keys(x.sessions || {}).every(d => isDay(d) && isObj(x.sessions[d])) && Object.keys(x.checkins || {}).every(d => isDay(d) && isObj(x.checkins[d]));
}

/* ---------- merging ---------- */
const sorted = v => (isObj(v) ? Object.keys(v).sort().reduce((o, k) => { o[k] = sorted(v[k]); return o; }, {}) : Array.isArray(v) ? v.map(sorted) : v);
const same = (a, b) => a === b || JSON.stringify(sorted(a)) === JSON.stringify(sorted(b));
// base: what both devices had before; a part changed on one side only is taken from that side
function merge3(base, mine, theirs) {
  if (same(mine, theirs) || same(theirs, base)) return mine;
  if (same(mine, base)) return theirs;
  if (!isObj(mine) || !isObj(theirs)) return mine === undefined ? theirs : mine;
  const out = {}, b = isObj(base) ? base : {};
  Object.keys(Object.assign({}, theirs, mine)).forEach(k => { const v = merge3(b[k], mine[k], theirs[k]); if (v !== undefined) out[k] = v; });
  return out;
}
function mergeLog(base, mine, theirs, P) {
  const open = l => l && Object.assign({}, l, { weights: (l.weights || []).reduce((o, x) => { o[x.d] = x; return o; }, {}), sessions: l.sessions || {}, checkins: l.checkins || {} });
  const out = merge3(open(base), open(mine), open(theirs));
  out.weights = Object.keys(out.weights).sort().map(d => out.weights[d]);
  if (P) Object.keys(out.sessions).forEach(d => {   // half of the moves ticked on each device makes a whole day
    const s = out.sessions[d], day = P.plan.days[s.day];
    if (!s.finished && s.ex && day && day.exercises.length && day.exercises.every(e => exDone(s, e.id))) s.finished = true;
  });
  return out;
}
const PLAN_PART = ['plan', 'planAt', 'planSource', 'planHistory', 'form', 'nick', 'round', 'createdAt', 'startWeight', 'deadline', 'reviewedBlock'], MENU_PART = ['menu', 'menuNote'];
// a plan and the answers it was made from stay together; the plan that is not used goes to the history
function mergeProfile(base, mine, theirs) {
  const pick = (o, ks) => { const r = {}; ks.forEach(k => { if (o && o[k] !== undefined) r[k] = o[k]; }); return r; };
  const late = (mine.updatedAt || 0) >= (theirs.updatedAt || 0) ? mine : theirs, rest = o => { const r = Object.assign({}, o); PLAN_PART.concat(MENU_PART, 'updatedAt').forEach(k => delete r[k]); return r; };
  const part = ks => {
    const b = pick(base, ks), m = pick(mine, ks), t = pick(theirs, ks);
    return same(m, t) || (base && same(t, b)) ? m : base && same(m, b) ? t : pick(late, ks);
  };
  const out = Object.assign(merge3(base && rest(base), rest(mine), rest(theirs)), part(PLAN_PART), part(MENU_PART), { updatedAt: Math.max(mine.updatedAt || 0, theirs.updatedAt || 0) });
  const by = {};
  [mine, theirs].forEach(o => {
    (o.planHistory || []).forEach(h => { if (!by[h.at] || h.plan) by[h.at] = h; });
    if (o.planAt && o.planAt !== out.planAt) by[o.planAt] = by[o.planAt] || keepPlan(o);
  });
  delete by[out.planAt];
  out.planHistory = trimHistory(Object.keys(by).map(k => by[k]).sort((a, b) => a.at - b.at));
  return out;
}

/* ---------- one round: fetch, merge, send ---------- */
const syncCall = (K, method, body, since) => fetch(LINK_URL + '/sync/' + K.room + (since == null ? '' : '?since=' + since), {
  method: method, cache: 'no-store', body: body && JSON.stringify(body), headers: Object.assign({ 'x-sync-pass': K.pass }, body ? { 'content-type': 'application/json' } : {})
});
const docIds = pre => { const out = []; for (let i = 0; i < localStorage.length; i++) { const k = localStorage.key(i); if (k.indexOf(pre) === 0) out.push(k.slice(pre.length)); } return out; };
const rawDoc = id => localStorage.getItem(LocalDocs.pre + id);
const baseOf = id => readJSON(lsGet(SYNC_BASE + id));
const setBase = (id, v, j) => localStorage.setItem(SYNC_BASE + id, JSON.stringify({ v: v, j: j }));
function applyOne(id, v, data, st) {
  const base = baseOf(id);
  if (base && base.v >= v) return false;
  if (data === null) {
    const gone = [id];
    if (id.indexOf('prof_') === 0) docIds(LocalDocs.pre + 'log_' + id.slice(5) + '_').forEach(m => { const l = 'log_' + id.slice(5) + '_' + m; gone.push(l); if (st.del.indexOf(l) < 0) st.del.push(l); });
    gone.forEach(x => localStorage.removeItem(LocalDocs.pre + x)); lsDel(SYNC_BASE + id);
    return true;
  }
  if (st.del.indexOf(id) >= 0) { setBase(id, v, ''); return false; }   // deleted here and not sent yet: deleting wins
  if (!syncValid(id, data)) return false;
  const got = plain(data), text = JSON.stringify(got), raw = rawDoc(id), mine = readJSON(raw);
  let next = text;
  if (mine && !(base && raw === base.j)) {
    const was = base ? plain(readJSON(base.j)) : null, own = plain(mine), m = id.indexOf('prof_') === 0 ? mergeProfile(was, own, got) : mergeLog(was, own, got, readJSON(rawDoc('prof_' + got.pid)));
    if (!same(m, got)) next = JSON.stringify(m);
  }
  if (next !== raw) localStorage.setItem(LocalDocs.pre + id, next);   // before the base: if storage is full, the old text must not look like a new change
  setBase(id, v, text);
  return next !== raw;
}
async function syncRound() {
  let st = syncGet(); if (!st) return '';
  const code = st.code, K = await syncKeys(code), still = () => { const s = syncGet(); return s && s.code === code ? s : null; };
  let changed = false;
  for (let turn = 0; turn < 5; turn++) {
    st = still(); if (!st) return '';
    // an entry that vanished here without being deleted is fetched again
    docIds(SYNC_BASE).forEach(id => { if (rawDoc(id) == null && st.del.indexOf(id) < 0) { lsDel(SYNC_BASE + id); st.seq = 0; } });
    const r = await syncCall(K, 'GET', null, st.seq);
    if (r.status === 404) { if (still()) syncForget(); return 'lost'; }
    if (!r.ok) return 'offline';
    const j = await r.json(), got = [], names = {};
    if (j.items.some(x => x.d === null)) for (const id of new Set(docIds(LocalDocs.pre).concat(docIds(SYNC_BASE)))) names[await syncName(K, id)] = id;
    for (const x of j.items) {
      if (x.d === null) { if (names[x.n]) got.push({ id: names[x.n], v: x.v, data: null }); continue; }
      try { const o = await unseal(K, x.n, x.d); got.push({ id: o.id, v: x.v, data: o.data }); } catch (e) { /* damaged: leave it out */ }
    }
    st = still(); if (!st) return '';
    got.sort((a, b) => (a.data === null) - (b.data === null) || (b.id > a.id) - (b.id < a.id));   // profiles before their logs, deletions last
    let any = false; got.forEach(x => { if (applyOne(x.id, x.v, x.data, st)) any = true; });
    st.seq = j.seq; syncSet(st);
    if (any) { changed = true; syncShown(); }

    const out = [];
    for (const id of st.del) { const b = baseOf(id); out.push({ id: id, j: null, v: b ? b.v : 0, d: null, n: await syncName(K, id) }); }
    for (const id of docIds(LocalDocs.pre)) {
      const t = rawDoc(id), b = baseOf(id); if (t == null || !SYNC_ID.test(id) || !readJSON(t) || (b && b.j === t)) continue;
      const n = await syncName(K, id); out.push({ id: id, j: t, v: b ? b.v : 0, n: n, d: await seal(K, n, id, t) });
    }
    if (!out.length) return changed ? 'new' : 'ok';
    let clash = false;
    while (out.length) {
      const part = [out.shift()]; let size = (part[0].d || '').length;
      while (out.length && part.length < 40 && size + (out[0].d || '').length < 1000000) { size += (out[0].d || '').length; part.push(out.shift()); }
      const w = await syncCall(K, 'PUT', { items: part.map(x => ({ n: x.n, v: x.v, d: x.d })) });
      if (w.status === 404) { if (still()) syncForget(); return 'lost'; }
      if (w.status === 413) return 'full';
      if (!w.ok) return 'offline';
      const a = await w.json(); st = still(); if (!st) return '';
      part.forEach(x => {
        if (!(x.n in a.done)) { clash = true; return; }
        if (x.j === null) { st.del = st.del.filter(q => q !== x.id); lsDel(SYNC_BASE + x.id); } else setBase(x.id, a.done[x.n], x.j);
      });
      if (a.seq === st.seq + Object.keys(a.done).length) st.seq = a.seq;   // nobody else wrote in between
      syncSet(st);
    }
    if (!clash) return changed ? 'new' : 'ok';
    st.seq = 0; syncSet(st);
  }
  return 'offline';
}
// one round at a time, also across tabs of this browser
function syncNow() {
  if (!syncCan() || !syncGet()) return Promise.resolve('');
  if (Sync.running) { Sync.again = true; return Sync.running; }
  clearTimeout(Sync.soon); clearTimeout(Sync.timer);
  if (Sync.state !== 'ok') syncLabel('busy');
  const go = () => syncRound().catch(e => (e && e.name === 'QuotaExceededError' ? 'full' : 'offline'));
  Sync.running = (navigator.locks ? navigator.locks.request('fit_sync', go) : go()).then(r => {
    Sync.running = null;
    if (r === 'lost') { syncLabel(''); toast(tr('ข้อมูลซิงก์ถูกลบออกจากเซิร์ฟเวอร์แล้ว เครื่องนี้หยุดซิงก์ ข้อมูลในเครื่องยังอยู่ครบ', 'The synced data was deleted from the server. This device has stopped syncing, and its data is still here.'), 8000); if ($('#syncbox')) closeModal(); if (S.view === 'pick') render(); }
    else syncLabel(r === 'new' ? 'ok' : r);
    if (Sync.again) { Sync.again = false; return syncNow(); }
    syncPlan(); return r;
  });
  return Sync.running;
}
function syncPlan() {   // fast while the user is linking a device, slow otherwise, not at all in the background
  clearTimeout(Sync.timer);
  if (syncGet() && !document.hidden) Sync.timer = setTimeout(syncNow, Date.now() < Sync.fast && $('#syncbox') ? 4000 : 30000);
}
function syncTouch() { if (syncGet()) { clearTimeout(Sync.soon); Sync.soon = setTimeout(syncNow, 1000); } }
function syncForget() { lsDel(SYNC_KEY); docIds(SYNC_BASE).forEach(id => lsDel(SYNC_BASE + id)); Sync.state = ''; clearTimeout(Sync.timer); }
// another device changed something: show it, unless the user is in the middle of something here
function syncShown() {
  const before = Store.profiles().map(p => p.pid);
  Store.docs = LocalDocs.load();
  const fresh = Store.profiles().filter(p => before.indexOf(p.pid) < 0);
  if (fresh.length) toast(tr('ได้โปรไฟล์ ', 'Received profiles from the other device: ') + fresh.map(p => p.nick).join(', ') + tr(' จากอีกเครื่องแล้ว', ''), 6000);
  if ((S.view === 'plan' || S.view === 'work') && !curP()) { closeModal(); if (S.view === 'work') endWork(); openPick(); return; }
  if (!editingNow() && (S.view === 'pick' || S.view === 'plan') && ($('#ovl').hidden || $('#syncbox'))) render();
}

/* ---------- screens ---------- */
const SYNC_TEXT = { busy: tr('กำลังซิงก์', 'Syncing'), ok: tr('ซิงก์แล้ว', 'Synced'), offline: tr('รอซิงก์', 'Waiting to sync'), full: tr('พื้นที่เต็ม', 'Storage full') };
const SYNC_LONG = { busy: tr('กำลังซิงก์', 'Syncing'), ok: tr('ข้อมูลตรงกันแล้ว', 'Everything is up to date'), offline: tr('เชื่อมต่อเซิร์ฟเวอร์ไม่ได้ชั่วคราว ข้อมูลเก็บในเครื่องนี้ก่อน และจะซิงก์ให้เอง', 'Cannot reach the server for now. Your data is saved on this device and will sync by itself.'), full: tr('พื้นที่เก็บข้อมูลเต็ม บางรายการยังไม่ได้ซิงก์', 'Storage is full. Some items have not synced yet.') };
const syncTop = () => '<button class="acct acctb" data-act="sync" aria-label="' + tr('ซิงก์ข้อมูลหลายเครื่อง', 'Sync data across devices') + '"><span class="dot' + (Sync.state === 'offline' || Sync.state === 'full' ? ' off' : '') + '"></span><span id="synctxt">' + (syncGet() ? SYNC_TEXT[Sync.state] || SYNC_TEXT.busy : tr('เก็บในเครื่องนี้', 'Saved on this device')) + '</span></button>';
function syncLabel(s) {
  Sync.state = s;
  const t = $('#synctxt'); if (t) { t.textContent = syncGet() ? SYNC_TEXT[s] || SYNC_TEXT.busy : tr('เก็บในเครื่องนี้', 'Saved on this device'); t.previousElementSibling.classList.toggle('off', s === 'offline' || s === 'full'); }
  const l = $('#syncline'); if (l && SYNC_LONG[s]) { l.textContent = SYNC_LONG[s]; l.className = 'linkst ' + (s === 'ok' ? 'read' : s === 'busy' ? 'waiting' : 'failed'); }
}
function syncCard(ps) {
  if (!syncCan()) return '';
  if (syncGet()) return '<section class="card synccard"><div><h3>' + tr('ซิงก์ทุกเครื่องเปิดอยู่', 'Sync is on for all devices') + '</h3><p class="muted">' + tr('แก้หรือกด "ทำแล้ว" ในเครื่องไหน เครื่องอื่นที่เชื่อมไว้จะเห็นด้วย', 'Edit something or press “Mark as done” on one device, and your other linked devices will see it too.') + '</p></div><button class="btn-ghost" data-act="sync">' + tr('เพิ่มเครื่องหรือดูรหัส', 'Add a device or see the code') + '</button></section>';
  return '<section class="card synccard"><div><h3>' + (ps.length ? tr('ใช้โปรไฟล์นี้ในเครื่องอื่นด้วย', 'Use this profile on other devices too') : tr('เคยสร้างโปรไฟล์ในเครื่องอื่นแล้ว', 'Already have a profile on another device?')) + '</h3><p class="muted">' + tr('ตอนนี้โปรไฟล์อยู่เฉพาะในเบราว์เซอร์ที่สร้าง เปิดซิงก์แล้วทุกเครื่องจะเห็นข้อมูลเดียวกัน', 'Right now a profile exists only in the browser that created it. Turn on sync and every device will see the same data.') + '</p></div><button class="btn" data-act="sync">' + tr('เชื่อมเครื่อง', 'Link devices') + '</button></section>';
}
function syncModal(err, type) {   // type: show the code box even if this browser is linked already
  const st = type ? null : syncGet(), top = t => '<div class="modal-h" id="syncbox"><h2 id="mt">' + t + '</h2><button class="btn-ghost sm" data-act="close">' + tr('ปิด', 'Close') + '</button></div>';
  const enter = '<div class="field sub"><label for="sync_code">' + tr('รหัสจากอีกเครื่อง', 'Code from the other device') + '</label><input id="sync_code" type="text" autocomplete="off" autocapitalize="characters" spellcheck="false" placeholder="XXXX-XXXX-XXXX-XXXX-XXXX" aria-describedby="sync_err"><span class="err" id="sync_err" role="alert">' + esc(err || '') + '</span></div><div class="formbar sub"><button class="btn-ghost" data-act="syncenter">' + tr('เชื่อมด้วยรหัสนี้', 'Link with this code') + '</button></div>';
  if (!st) {
    openModal(top(tr('ใช้ข้อมูลเดียวกันทุกเครื่อง', 'Use the same data on every device')) +
      (syncGet() ? '' : '<h3>' + tr('เริ่มจากเครื่องนี้', 'Start on this device') + '</h3><p>' + tr('เว็บจะสร้างรหัสส่วนตัวและ QR ให้ แล้วใช้อีกเครื่องสแกน เริ่มจากเครื่องไหนก่อนก็ได้ โปรไฟล์ของทั้งสองเครื่องจะรวมกัน', 'The site makes a private code and a QR for you to scan with the other device. You can start on either one. Profiles from both devices are combined.') + '</p><div class="formbar sub"><button class="btn" data-act="syncon">' + tr('เปิดซิงก์', 'Turn on sync') + '</button></div>') +
      '<h3 class="sub">' + tr('อีกเครื่องเปิดซิงก์แล้ว', 'Sync is already on for the other device') + '</h3><p>' + tr('ใช้กล้องของเครื่องนี้สแกน QR บนจอของอีกเครื่อง', 'Use this device\'s camera to scan the QR on the other screen.') + '</p><div class="formbar sub"><button class="btn yellow" data-act="syncscan">' + tr('เปิดกล้องสแกน QR', 'Open camera to scan QR') + '</button></div>' + enter +
      '<p class="hint sub">' + tr('เมื่อเปิดซิงก์ โปรไฟล์ แผน เมนู และประวัติจะเก็บบนเซิร์ฟเวอร์ของเว็บนี้แบบเข้ารหัส เปิดอ่านได้เฉพาะเครื่องที่มีรหัส ลบออกได้ทุกเมื่อ และลบให้เองถ้าไม่มีใครเปิดใช้ 1 ปี', 'When sync is on, your profiles, plans, menus and history are kept encrypted on this site\'s server. Only devices with the code can read them. You can delete them at any time, and they are deleted automatically if nobody opens them for 1 year.') + '</p>', () => { if (S.view === 'pick') render(); });
    if (err || type) $('#sync_code').focus();
    return;
  }
  Sync.fast = Date.now() + 10 * 60000;
  openModal(top(tr('ซิงก์ทุกเครื่องเปิดอยู่', 'Sync is on for all devices')) + '<p class="linkst waiting" id="syncline" role="status">' + SYNC_LONG.busy + '</p>' +
    '<div class="qrrow"><div class="qr">' + qrSvg(syncLink(st.code)) + '</div><div><h3>' + tr('เพิ่มอีกเครื่อง', 'Add another device') + '</h3><ol><li>' + tr('เปิดเว็บนี้ในอีกเครื่อง ด้วยเบราว์เซอร์ที่มีโปรไฟล์อยู่', 'Open this site on the other device, in the browser that has your profile') + '</li><li>' + tr('กด "เชื่อมเครื่อง" แล้ว "เปิดกล้องสแกน QR"', 'Press “Link devices”, then “Open camera to scan QR”') + '</li><li>' + tr('ส่องมาที่ QR นี้ แล้วกด "เชื่อมเครื่องนี้"', 'Point it at this QR, then press “Link this device”') + '</li></ol><p class="muted">' + tr('ถ้าใช้กล้องไม่ได้ ใส่รหัสด้านล่างแทน', 'If you cannot use the camera, enter the code below instead.') + '</p></div></div>' +
    '<div class="copyrow"><code id="sync_show">' + syncShow(st.code) + '</code><button class="btn-ghost" data-act="synccopy">' + tr('คัดลอกรหัส', 'Copy code') + '</button></div>' +
    '<div class="callout"><b>' + tr('เก็บรหัสนี้ไว้ และอย่าส่งให้คนอื่น', 'Keep this code, and do not share it') + '</b>' + tr(' ใครมีรหัสจะเห็นและแก้ข้อมูลได้ ถ้าทุกเครื่องถูกล้างข้อมูลและไม่มีรหัส จะกู้คืนไม่ได้', ' Anyone with the code can see and change your data. If every device is cleared and you do not have the code, the data cannot be recovered.') + '</div>' +
    '<details class="sub"><summary>' + tr('เปิดซิงก์ไว้ทั้งสองเครื่อง แต่ข้อมูลไม่ตรงกัน', 'Sync is on for both devices, but the data is different') + '</summary><p>' + tr('แต่ละเครื่องอาจใช้คนละรหัส ใช้เครื่องนี้สแกน QR ของอีกเครื่อง โปรไฟล์ในเครื่องนี้จะไปรวมกัน', 'Each device may be using a different code. Use this device to scan the other device\'s QR. The profiles on this device will be combined with it.') + '</p><div class="formbar sub"><button class="btn-ghost" data-act="syncscan">' + tr('เปิดกล้องสแกน QR', 'Open camera to scan QR') + '</button></div></details>' +
    '<details class="sub"><summary>' + tr('หยุดซิงก์หรือลบข้อมูลบนเซิร์ฟเวอร์', 'Stop syncing or delete data from the server') + '</summary><div class="formbar sub"><button class="btn-ghost" data-act="syncoff">' + tr('หยุดซิงก์เครื่องนี้', 'Stop syncing this device') + '</button><button class="btn-ghost danger" data-act="syncwipe">' + tr('ลบข้อมูลออกจากเซิร์ฟเวอร์', 'Delete data from the server') + '</button></div></details>');
  syncLabel(Sync.state || 'busy'); syncNow();
}
/* ---------- scanning the other device's QR inside this page, so it stays in the browser that has the profiles ---------- */
let scanCam = null, scanRun = 0;
function scanStop() { scanRun++; if (scanCam) scanCam.getTracks().forEach(t => t.stop()); scanCam = null; }
const loadJsQR = () => (window.jsQR ? Promise.resolve() : new Promise((ok, no) => { const s = document.createElement('script'); s.src = 'js/jsqr.js?v=1'; s.onload = ok; s.onerror = () => { s.remove(); no({ name: 'Load' }); }; document.head.appendChild(s); }));
async function syncScan() {
  scanStop(); const run = scanRun;
  openModal('<div class="modal-h"><h2 id="mt">' + tr('สแกน QR ของอีกเครื่อง', 'Scan the other device\'s QR') + '</h2><button class="btn-ghost sm" data-act="close">' + tr('ปิด', 'Close') + '</button></div><div class="scan"><video id="scanv" playsinline muted autoplay aria-label="' + tr('ภาพจากกล้อง', 'Camera view') + '"></video></div>' +
    '<p class="linkst waiting" id="scanmsg" role="status">' + tr('กำลังเปิดกล้อง ถ้าเบราว์เซอร์ถาม ให้กดอนุญาต', 'Opening the camera. If your browser asks, allow it.') + '</p><p class="hint sub">' + tr('ภาพจากกล้องใช้อ่าน QR ในเครื่องนี้เท่านั้น ไม่ได้บันทึกหรือส่งออกไป', 'The camera is only used to read the QR on this device. Nothing is recorded or sent.') + '</p><div class="formbar sub"><button class="btn-ghost" data-act="synctype">' + tr('ใส่รหัสเองแทน', 'Enter the code instead') + '</button></div>', scanStop);
  const say = (t, bad) => { const m = $('#scanmsg'); if (m && run === scanRun) { m.textContent = t; m.className = 'linkst ' + (bad ? 'failed' : 'waiting'); } };
  try {
    if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) throw { name: 'None' };
    const cam = await navigator.mediaDevices.getUserMedia({ video: { facingMode: 'environment', width: { ideal: 1280 }, height: { ideal: 720 } }, audio: false });
    if (run !== scanRun) { cam.getTracks().forEach(t => t.stop()); return; }   // closed while the browser was asking
    scanCam = cam; const v = $('#scanv'); v.srcObject = cam; v.play().catch(() => { /* autoplay does it */ });
    await loadJsQR(); if (run !== scanRun) return;
    say(tr('ส่องให้เห็น QR บนจออีกเครื่องทั้งอัน', 'Point the camera so the whole QR on the other screen is visible'));
    const cv = document.createElement('canvas'), g = cv.getContext('2d', { willReadFrequently: true });
    const look = () => {
      if (run !== scanRun) return;
      if (v.videoWidth) {
        const k = Math.min(1, 720 / Math.max(v.videoWidth, v.videoHeight)); cv.width = Math.round(v.videoWidth * k); cv.height = Math.round(v.videoHeight * k);
        g.drawImage(v, 0, 0, cv.width, cv.height);
        const q = window.jsQR(g.getImageData(0, 0, cv.width, cv.height).data, cv.width, cv.height, { inversionAttempts: 'dontInvert' });
        if (q && q.data) {
          const c = /#sync=/i.test(q.data) ? syncCode(q.data) : '';
          if (syncOk(c)) { scanStop(); syncAsk(c); return; }
          say(tr('QR นี้ไม่ใช่ของเว็บนี้ ให้ส่อง QR ในหน้า "เชื่อมเครื่อง" ของอีกเครื่อง', 'This QR is not from this site. Scan the QR on the “Link devices” page of the other device.'), true);
        }
      }
      setTimeout(look, 150);
    };
    look();
  } catch (e) {
    const n = e && e.name; if (run !== scanRun) return;
    say(n === 'NotAllowedError' ? tr('เบราว์เซอร์ไม่ได้รับอนุญาตให้ใช้กล้อง เปิดสิทธิ์กล้องของเว็บนี้ในการตั้งค่าเบราว์เซอร์ หรือใส่รหัสเอง', 'The browser is not allowed to use the camera. Allow the camera for this site in your browser settings, or enter the code yourself.') : n === 'NotFoundError' ? tr('ไม่พบกล้องในเครื่องนี้ ใส่รหัสเองแทน', 'No camera was found on this device. Enter the code instead.') : n === 'NotReadableError' ? tr('กล้องถูกแอปอื่นใช้อยู่ ปิดแอปนั้นแล้วลองใหม่ หรือใส่รหัสเอง', 'Another app is using the camera. Close it and try again, or enter the code yourself.') : n === 'Load' ? tr('โหลดตัวอ่าน QR ไม่ได้ ตรวจอินเทอร์เน็ต หรือใส่รหัสเอง', 'The QR reader could not load. Check your internet, or enter the code yourself.') : tr('เบราว์เซอร์นี้เปิดกล้องไม่ได้ ใส่รหัสเองแทน', 'This browser cannot open the camera. Enter the code instead.'), true);
    if (scanCam) { scanCam.getTracks().forEach(t => t.stop()); scanCam = null; }
  }
}
// asked every time: a link from somebody else would otherwise pull this browser's profiles into their account
function syncAsk(code) {
  const st = syncGet();
  if (st && st.code === code) { openPick(); syncModal(); return; }
  Sync.want = code;
  const ps = Store.profiles();
  openModal('<div class="modal-h"><h2 id="mt">' + tr('เชื่อมเครื่องนี้ใช่ไหม', 'Link this device?') + '</h2></div><p>' + (ps.length ? tr('โปรไฟล์ในเบราว์เซอร์นี้: ', 'Profiles in this browser: ') + '<b>' + esc(ps.map(p => p.nick).join(', ')) + '</b>' + tr(' จะรวมกับอีกเครื่อง และเห็นได้ทุกเครื่องที่มีรหัสเดียวกัน', ' will be combined with the other device and visible on every device with the same code.') : tr('ยังไม่มีโปรไฟล์ในเบราว์เซอร์นี้ เชื่อมแล้วจะได้โปรไฟล์จากอีกเครื่อง ถ้าเคยสร้างโปรไฟล์ในมือถือเครื่องนี้ แปลว่าสร้างไว้ในเบราว์เซอร์อื่น', 'There are no profiles in this browser yet. After linking, you will get the profiles from the other device. If you already made a profile on this phone, it is in a different browser.')) + '</p>' +
    (st ? '<div class="callout sub">' + tr('เบราว์เซอร์นี้ซิงก์กับรหัสอื่นอยู่ ถ้าเชื่อม จะเปลี่ยนมาใช้รหัสใหม่แทน', 'This browser already syncs with another code. If you link, it will switch to the new code.') + '</div>' : '') +
    '<div class="callout red sub">' + tr('เชื่อมเฉพาะรหัสที่มาจากเครื่องของคุณเอง เจ้าของรหัสจะเห็นข้อมูลร่างกายและสุขภาพในโปรไฟล์', 'Only link codes that come from your own device. The owner of the code will see the body and health data in your profiles.') + '</div>' +
    '<div class="formbar sub"><button class="btn" data-act="syncyes">' + tr('เชื่อมเครื่องนี้', 'Link this device') + '</button><button class="btn-ghost" data-act="close">' + tr('ยกเลิก', 'Cancel') + '</button></div>');
}
async function syncJoin(code, create) {
  const K = await syncKeys(code);
  let r; try { r = create ? await syncCall(K, 'PUT', { create: true, items: [] }) : await syncCall(K, 'GET', null, 999999999); } catch (e) { return tr('เชื่อมต่อเซิร์ฟเวอร์ไม่ได้ ตรวจอินเทอร์เน็ตแล้วลองอีกครั้ง', 'Cannot reach the server. Check your internet and try again.'); }
  if (r.status === 404) return tr('ไม่พบรหัสนี้ ตรวจว่าพิมพ์ครบ 20 ตัว และอีกเครื่องยังเปิดซิงก์อยู่', 'This code was not found. Check that you typed all 20 characters and that sync is still on for the other device.');
  if (!r.ok) return tr('เซิร์ฟเวอร์ไม่ว่าง รอ 1 นาทีแล้วลองอีกครั้ง', 'The server is busy. Wait 1 minute and try again.');
  if (Sync.running) await Sync.running;
  syncForget();
  try { syncSet({ code: code, seq: 0, del: [] }); } catch (e) { return tr('เบราว์เซอร์นี้เก็บข้อมูลไม่ได้ พื้นที่เต็มหรือปิดการเก็บข้อมูลอยู่', 'This browser cannot store data. Storage is full or turned off.'); }
  return '';
}
async function syncAct(a, b) {
  if (a === '') { syncModal(); return; }
  if (a === 'scan') { syncScan(); return; }
  if (a === 'type') { scanStop(); syncModal('', true); return; }
  if (a === 'copy') { copySmall($('#sync_show'), tr('คัดลอกรหัสแล้ว', 'Code copied')); return; }
  if (a === 'enter') {
    const c = syncCode($('#sync_code').value);
    if (!syncOk(c)) { $('#sync_err').textContent = tr('รหัสมี 20 ตัว ไม่มีเลข 0 กับ 1 และตัวอักษร O กับ I', 'The code has 20 characters, with no 0 or 1 and no letters O or I'); $('#sync_code').focus(); return; }
    syncAsk(c); return;
  }
  if (a === 'on') {
    b.disabled = true; const e = await syncJoin(randomText(LINK_ABC, SYNC_LEN), true);
    if (e) { b.disabled = false; toast(e, 6000); return; }
    if ($('#syncbox')) syncModal(); else syncNow();
    if (S.view === 'pick' || S.view === 'plan') render(); return;
  }
  if (a === 'yes') {
    b.disabled = true; const e = await syncJoin(Sync.want, false);
    if (e) { closeModal(); syncModal(e); return; }
    closeModal(); openPick();
    const r = await syncNow(); if (r === 'ok') toast(tr('เชื่อมเครื่องแล้ว', 'Device linked')); return;
  }
  if (a === 'off') { confirmBox(tr('หยุดซิงก์เครื่องนี้', 'Stop syncing this device'), tr('ข้อมูลในเครื่องนี้ยังอยู่ครบ แต่จะไม่อัปเดตตามเครื่องอื่นอีก ข้อมูลบนเซิร์ฟเวอร์ยังอยู่ จดรหัสไว้ถ้าจะเชื่อมใหม่', 'The data on this device stays, but it will no longer update with your other devices. The data on the server also stays. Write down the code if you want to link again.'), tr('หยุดซิงก์', 'Stop syncing'), () => { syncForget(); render(); toast(tr('หยุดซิงก์เครื่องนี้แล้ว', 'This device has stopped syncing')); }); return; }
  if (a === 'wipe') confirmBox(tr('ลบข้อมูลออกจากเซิร์ฟเวอร์', 'Delete data from the server'), tr('สำเนาบนเซิร์ฟเวอร์จะถูกลบถาวร กู้คืนไม่ได้ และทุกเครื่องจะหยุดซิงก์ ข้อมูลที่อยู่ในแต่ละเครื่องแล้วยังอยู่', 'The copy on the server will be permanently deleted and cannot be recovered, and every device will stop syncing. Data already on each device stays.'), tr('ลบออกจากเซิร์ฟเวอร์', 'Delete from the server'), async () => {
    const st = syncGet(); if (!st) return;
    let ok = false; try { const r = await syncCall(await syncKeys(st.code), 'DELETE'); ok = r.ok || r.status === 404; } catch (e) { /* no network */ }
    if (!ok) { toast(tr('ลบไม่สำเร็จ ข้อมูลยังอยู่บนเซิร์ฟเวอร์ ตรวจอินเทอร์เน็ตแล้วลองอีกครั้ง', 'Could not delete. The data is still on the server. Check your internet and try again.'), 7000); return; }
    syncForget(); render(); toast(tr('ลบออกจากเซิร์ฟเวอร์แล้ว ข้อมูลในเครื่องนี้ยังอยู่', 'Deleted from the server. The data on this device is still here.'), 6000);
  }, true);
}
function syncHash() {
  const m = /^#sync=(.+)$/i.exec(location.hash); if (!m) return;
  history.replaceState(null, '', location.pathname + location.search);   // the code does not stay in the address
  const c = syncCode(m[1]); if (!syncCan()) return;
  if (syncOk(c)) syncAsk(c); else toast(tr('ลิงก์เชื่อมเครื่องไม่ครบ สแกนอีกครั้งหรือใส่รหัสเอง', 'The link is incomplete. Scan again or enter the code yourself.'), 6000);
}
function startSync() {
  if (!syncCan()) return;
  document.addEventListener('visibilitychange', () => { if (syncGet()) { if (document.hidden) { if (Sync.soon) syncNow(); } else syncNow(); } });
  window.addEventListener('online', syncNow);
  window.addEventListener('hashchange', syncHash);
  window.addEventListener('storage', e => { if (e.key === SYNC_KEY && !e.oldValue !== !e.newValue) { Sync.state = ''; if (S.view === 'pick' && $('#ovl').hidden) render(); syncNow(); } });
  document.addEventListener('keydown', e => { if (e.key === 'Enter' && e.target.id === 'sync_code') { e.preventDefault(); syncAct('enter'); } });
  syncHash(); syncNow();
}

/* ---------- QR code: bytes, error level L, versions 1 to 5 (up to 106 characters) ---------- */
function qrMatrix(text) {
  const data = Array.from(utf(text)), DATA = [19, 34, 55, 80, 108], ECC = [7, 10, 15, 20, 26], v = DATA.findIndex(n => data.length + 2 <= n) + 1;
  if (!v) return null;
  const nD = DATA[v - 1], nE = ECC[v - 1], N = 17 + 4 * v, bits = [];
  const put = (x, n) => { for (let i = n - 1; i >= 0; i--) bits.push(x >> i & 1); };
  put(4, 4); put(data.length, 8); data.forEach(b => put(b, 8)); put(0, Math.min(4, nD * 8 - bits.length)); while (bits.length % 8) bits.push(0);
  const words = []; for (let i = 0; i < bits.length; i += 8) words.push(parseInt(bits.slice(i, i + 8).join(''), 2));
  for (let p = 0xEC; words.length < nD; p ^= 0xFD) words.push(p);
  const mul = (a, b) => { let r = 0; for (; b; b >>= 1) { if (b & 1) r ^= a; a = a << 1 ^ (a & 128 ? 0x11D : 0); } return r; };
  let gen = [1], root = 1;
  for (let i = 0; i < nE; i++) { const g = gen.concat(0); gen.forEach((c, k) => { g[k + 1] ^= mul(c, root); }); gen = g; root = mul(root, 2); }
  const rem = words.concat(Array(nE).fill(0)); for (let i = 0; i < nD; i++) { const f = rem[i]; if (f) gen.forEach((c, k) => { rem[i + k] ^= mul(c, f); }); }
  const stream = []; words.concat(rem.slice(nD)).forEach(w => { for (let i = 7; i >= 0; i--) stream.push(w >> i & 1); });
  const M = Array.from({ length: N }, () => Array(N).fill(null)), set = (r, c, x) => { if (r >= 0 && c >= 0 && r < N && c < N) M[r][c] = x; };
  [[3, 3], [3, N - 4], [N - 4, 3]].forEach(p => { for (let r = -4; r <= 4; r++) for (let c = -4; c <= 4; c++) { const d = Math.max(Math.abs(r), Math.abs(c)); set(p[0] + r, p[1] + c, d !== 2 && d !== 4 ? 1 : 0); } });
  for (let i = 8; i < N - 8; i++) M[6][i] = M[i][6] = 1 - i % 2;
  if (v > 1) for (let r = -2; r <= 2; r++) for (let c = -2; c <= 2; c++) set(N - 7 + r, N - 7 + c, Math.max(Math.abs(r), Math.abs(c)) !== 1 ? 1 : 0);
  const fmt = mask => {
    let d = (8 | mask) << 10; for (let i = 14; i >= 10; i--) if (d >> i & 1) d ^= 0x537 << (i - 10);
    const f = ((8 | mask) << 10 | d) ^ 0x5412, b = i => f >> i & 1;
    for (let i = 0; i < 15; i++) {
      if (i < 6) M[i][8] = b(i); else if (i < 8) M[i + 1][8] = b(i); else M[N - 15 + i][8] = b(i);
      if (i < 8) M[8][N - 1 - i] = b(i); else if (i === 8) M[8][7] = b(i); else M[8][14 - i] = b(i);
    }
    M[N - 8][8] = 1;
  };
  fmt(0);
  const free = []; let up = true;
  for (let c = N - 1; c > 0; c -= 2) { if (c === 6) c--; for (let i = 0; i < N; i++) { const r = up ? N - 1 - i : i; [c, c - 1].forEach(q => { if (M[r][q] === null) free.push([r, q]); }); } up = !up; }
  const MASKS = [(r, c) => (r + c) % 2, r => r % 2, (r, c) => c % 3, (r, c) => (r + c) % 3, (r, c) => ((r >> 1) + Math.floor(c / 3)) % 2, (r, c) => r * c % 2 + r * c % 3, (r, c) => (r * c % 2 + r * c % 3) % 2, (r, c) => ((r + c) % 2 + r * c % 3) % 2];
  const draw = m => { free.forEach((p, i) => { M[p[0]][p[1]] = (stream[i] || 0) ^ (MASKS[m](p[0], p[1]) ? 0 : 1); }); fmt(m); };
  const cost = () => {   // runs, blocks and balance: enough to avoid the masks that are hard to scan
    let s = 0, dark = 0;
    for (let r = 0; r < N; r++) for (let c = 0; c < N; c++) { dark += M[r][c]; if (r && c && M[r][c] === M[r - 1][c] && M[r][c] === M[r][c - 1] && M[r][c] === M[r - 1][c - 1]) s += 3; }
    [0, 1].forEach(t => { for (let r = 0; r < N; r++) { let run = 0, last = -1; for (let c = 0; c < N; c++) { const x = t ? M[c][r] : M[r][c]; if (x === last) { run++; if (run === 5) s += 3; else if (run > 5) s++; } else { run = 1; last = x; } } } });
    return s + Math.floor(Math.abs(dark / N / N - .5) * 20) * 10;
  };
  let best = 0, low = Infinity; for (let m = 0; m < 8; m++) { draw(m); const c = cost(); if (c < low) { low = c; best = m; } }
  draw(best); return M;
}
function qrSvg(text) {
  const M = qrMatrix(text); if (!M) return '';
  const n = M.length + 8; let d = ''; M.forEach((row, r) => row.forEach((x, c) => { if (x) d += 'M' + (c + 4) + ' ' + (r + 4) + 'h1v1h-1z'; }));
  return '<svg viewBox="0 0 ' + n + ' ' + n + '" role="img" aria-label="' + tr('QR สำหรับเชื่อมอีกเครื่อง', 'QR for linking another device') + '" shape-rendering="crispEdges"><rect width="' + n + '" height="' + n + '" fill="#fff"/><path d="' + d + '" fill="#091322"/></svg>';
}
