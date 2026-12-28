'use strict';
/* ============================================================
   Public website mode (any host outside claude.ai).
   - Data stays in this browser (localStorage), one entry per document; sync.js links several devices.
   - Claude is asked in the user's own account: through the connector (LINK_URL)
     or by hand, copying the request and the answer. No account details pass through here.
   Inside claude.ai the same calls go to the page's own `sample` capability.
   Load before app.js.
   ============================================================ */
const isWeb = () => !(window.claude && window.claude.use);
const ASK_KEY = 'fit_ask';
const ASK_FORMAT = '\n\nส่งคำตอบในแชตนี้เป็นบล็อกโค้ด JSON บล็อกเดียวให้ครบทั้งหมด ห้ามสร้างไฟล์หรือ artifact ห้ามถามกลับ และไม่ต้องมีคำอธิบายอื่น';

/* ---------- data in this browser ---------- */
const LocalDocs = {
  pre: 'fit_doc_',
  load() {
    const out = {};
    try {
      for (let i = 0; i < localStorage.length; i++) {
        const k = localStorage.key(i);
        if (k.indexOf(this.pre) !== 0) continue;
        try { out[k.slice(this.pre.length)] = JSON.parse(localStorage.getItem(k)); } catch (e) { /* skip a damaged entry */ }
      }
    } catch (e) { /* storage is blocked */ }
    return out;
  },
  works() { try { localStorage.setItem('fit_test', '1'); localStorage.removeItem('fit_test'); return true; } catch (e) { return false; } },
  set(id, data) { localStorage.setItem(this.pre + id, JSON.stringify(data)); syncTouch(); },
  remove(id) {
    const st = syncGet(); if (st && st.del.indexOf(id) < 0) { st.del.push(id); syncSet(st); }   // tells the linked devices; first, so a crash cannot bring it back
    localStorage.removeItem(this.pre + id); syncTouch();
  }
};
function startWeb(hot) {
  Store.local = LocalDocs; Store.docs = LocalDocs.load();
  S.mode = 'web'; afterLoad(hot);
  if (!LocalDocs.works()) toast('เบราว์เซอร์นี้ปิดการเก็บข้อมูลอยู่ แผนจะหายเมื่อปิดหน้า ลองออกจากโหมดส่วนตัว', 8000);
  // another tab of this site changed something
  window.addEventListener('storage', e => {
    if (e.key === ASK_KEY && !e.newValue && S.ask && S.ask.link && S.ask.link.at) { askTaken(S.ask); return; }
    if (e.key && e.key.indexOf(LocalDocs.pre) !== 0) return;
    Store.docs = LocalDocs.load();
    if (S.view === 'plan' && !curP()) { openPick(); return; }
    if (!editingNow() && (S.view === 'pick' || S.view === 'plan') && $('#ovl').hidden) render();
  });
  resumeAsk();
  // the link in Claude's reply: #plan or #menu
  const to = /^#(plan|menu)$/.exec(location.hash);
  if (to) {
    history.replaceState(null, '', location.pathname + location.search);
    if (!S.ask && Store.profile(S.pid)) openSaved(to[1]);
  }
  startSync();
}
function openSaved(kind) {
  S.view = 'plan'; S.tab = kind === 'menu' ? 'info' : 'plan'; S.day = todayIdx(); S.wk = 0; S.exIdx = 0;
  render(); window.scrollTo(0, 0);
}
// another tab of this site has collected the answer, so this one shows what was saved
function askTaken(A) {
  clearTimeout(linkTimer); S.ask = null; S.draft = null; S.menuBusy = false;
  setTimeout(() => {
    Store.docs = LocalDocs.load();
    const id = lsGet('fit_pid');
    if (Store.profile(id)) { S.pid = id; openSaved(A.job.again.kind); } else openPick();
  }, 300);
}

/* ---------- the connector (connector/worker.js) ---------- */
// The request waits on our small server under a random code. The user's Claude reads it through the
// connector and hands the answer back; this page collects it and the server forgets it.
const LINK_URL = 'https://ai-fitness-coach.fitcoach-app7.workers.dev';                       // server address without a slash at the end; empty = copy and paste only
const LINK_LIFE = 55 * 60000;              // the server keeps a request for 60 minutes
const LINK_ABC = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
const randomText = (abc, n) => Array.from(crypto.getRandomValues(new Uint8Array(n)), b => abc[b % abc.length]).join('');
const newLink = () => ({ code: randomText(LINK_ABC, 12), secret: randomText(LINK_ABC + 'abcdefghijkmnpqrstuvwxyz', 40), at: 0, state: 'new' });
const linkMsg = L => 'ใช้ตัวเชื่อมต่อ AI Fitness Coach อ่านคำขอของฉัน รหัส ' + L.code.match(/.{4}/g).join('-') + ' ทำตามคำขอนั้น แล้วส่งผลกลับเข้าเว็บ';
const linkFetch = (L, method, body) => fetch(LINK_URL + '/jobs/' + L.code, {
  method: method, cache: 'no-store', body: body, keepalive: !!body && new Blob([body]).size < 60000,
  headers: Object.assign({ 'x-job-secret': L.secret }, body ? { 'content-type': 'application/json' } : {})
});
const LINK_TEXT = {
  new: 'ยังไม่ได้ส่งคำขอ',
  sending: 'กำลังส่งคำขอ',
  waiting: 'ส่งคำขอแล้ว รอ Claude ของคุณมาอ่าน',
  read: 'Claude อ่านคำขอแล้ว กำลังทำ มักใช้เวลา 1-3 นาที',
  failed: 'ส่งคำขอไม่สำเร็จ ตรวจอินเทอร์เน็ต แล้วกด "ลองส่งอีกครั้ง"',
  gone: 'คำขอเดิมหมดอายุแล้ว กด "เปิด Claude" เพื่อส่งคำขอใหม่',
  bad: 'ผลที่ Claude ส่งมาไม่ครบ กด "เปิด Claude" เพื่อขอใหม่',
  offline: 'ตรวจผลไม่ได้ชั่วคราว กำลังลองใหม่'
};
function linkState(A, s) {
  A.link.state = s; keepAsk(A);
  const el = $('#link_state'); if (!el || S.ask !== A) return;
  el.textContent = LINK_TEXT[s]; el.className = 'linkst ' + s; $('#link_retry').hidden = s !== 'failed';
}
// a used or expired code is replaced, so the next press starts a clean request
function renewLink(A, why) {
  A.link = Object.assign(newLink(), { state: why }); keepAsk(A);
  const box = $('#ask_text'); if (box) A.text = box.value;
  render();
}
// on a computer Claude opens as a small window beside this page, so the answer appears in view
const linkBeside = () => matchMedia('(min-width: 1000px) and (pointer: fine)').matches;
function openLink(L) {
  const w = 520, h = Math.min(820, screen.availHeight);
  window.open(linkOpen(L), '_blank', 'noopener' + (linkBeside() ? ',popup,width=' + w + ',height=' + h + ',left=' + ((screen.availLeft || 0) + screen.availWidth - w) + ',top=' + (screen.availTop || 0) : ''));
}
async function sendLink(A) {
  const L = A.link; if (L.at) return;
  L.at = Date.now(); linkState(A, 'sending');
  let ok = false;
  try { ok = (await linkFetch(L, 'PUT', JSON.stringify({ kind: A.job.again.kind, prompt: A.ask }))).ok; } catch (e) { /* no network */ }
  if (S.ask !== A || A.link !== L) return;
  if (!ok) L.at = 0;
  linkState(A, ok ? 'waiting' : 'failed'); if (ok) pollLink(A, 3000);
}
function dropLink(A) { if (A.link && A.link.at) linkFetch(A.link, 'DELETE').catch(() => { /* it expires by itself */ }); }
let linkTimer = 0;
function pollLink(A, wait) { clearTimeout(linkTimer); linkTimer = setTimeout(() => checkLink(A), wait); }
async function checkLink(A) {
  const L = A.link; if (S.ask !== A || !L.at || document.hidden) return;   // continues when the page is shown again
  let r = null, j = null;
  try { r = await linkFetch(L, 'GET'); if (r.ok) j = await r.json(); } catch (e) { /* no network */ }
  if (S.ask !== A || A.link !== L) return;
  if (r && r.status === 404) {
    if (L.state !== 'sending') renewLink(A, 'gone');
    else if (Date.now() - L.at < 15000) pollLink(A, 3000);
    else { L.at = 0; linkState(A, 'failed'); }   // the page was closed before the request got through
    return;
  }
  if (j && j.state === 'done') {
    let v, mine = null;
    try { mine = JSON.parse(lsGet(ASK_KEY)); } catch (e) { /* treated as collected */ }
    if (!mine || !mine.link || mine.link.code !== L.code) { askTaken(A); return; }   // two tabs must not save it twice
    try { v = A.check(JSON.stringify(j.result)); } catch (e) { dropLink(A); renewLink(A, 'bad'); return; }
    lsSet('fit_linked', '1'); A.ok(v); toast('ได้ผลจาก Claude แล้ว'); return;
  }
  const s = j ? j.state : 'offline';
  if (s !== L.state) linkState(A, s);
  if (s === 'read') lsSet('fit_linked', '1');
  pollLink(A, Date.now() - L.at > 5 * 60000 ? 8000 : 3000);
}
document.addEventListener('visibilitychange', () => { if (!document.hidden && S.ask && S.ask.link && S.ask.link.at) pollLink(S.ask, 0); });
// Claude's documented install link: opens its "Add custom connector" box already filled in; the user confirms there
const linkAdd = () => 'https://claude.ai/customize/connectors?modal=add-custom-connector&connectorName=' + encodeURIComponent('AI Fitness Coach') + '&connectorUrl=' + encodeURIComponent(LINK_URL + '/mcp');
const linkOpen = L => 'https://claude.ai/new?q=' + encodeURIComponent(linkMsg(L));
const linkKnown = () => lsGet('fit_linked') === '1';   // this browser has had an answer through the connector
function linkSetup() {
  return '<p class="muted">ทำครั้งเดียว Claude จะเปิดกล่องที่กรอกไว้ให้แล้ว กด Continue และ Add</p>' +
    '<div class="formbar sub"><a class="btn" href="' + esc(linkAdd()) + '" target="_blank" rel="noopener noreferrer">เพิ่มใน Claude</a></div>' +
    '<p class="linkst waiting">ใช้บัญชี Claude ส่วนตัว ถ้ากดแล้วเห็นแค่รายการ Connectors ไม่มีกล่องขึ้น แปลว่ากำลังใช้บัญชีบริษัทอยู่ ให้สลับเป็นบัญชีส่วนตัวแล้วกดปุ่มนี้อีกครั้ง</p>';
}
function linkHelp(L) {
  return '<details class="why"><summary>ติดปัญหา ดูวิธีแก้</summary><ul>' +
    '<li>ช่องข้อความใน Claude ว่าง: คัดลอกข้อความนี้ไปวาง<div class="copyrow"><span id="link_msg">' + esc(linkMsg(L)) + '</span><button class="btn-ghost" data-act="askmsg">คัดลอกข้อความ</button></div></li>' +
    '<li>Claude เตือนว่า Anthropic ไม่ได้ตรวจสอบตัวเชื่อมต่อ: ขึ้นกับทุกตัวที่เพิ่มเอง ตรวจว่าที่อยู่ตรงกับด้านล่างก่อนเพิ่ม</li>' +
    '<li>ขึ้นว่า You already have a connector: เพิ่มไว้แล้ว กด Cancel แล้วไปขั้นต่อไป</li>' +
    '<li>กล่องไม่ขึ้น: ใช้บัญชี Claude ส่วนตัว บัญชีบริษัทต้องให้ผู้ดูแลเพิ่มให้ก่อน และบัญชีฟรีเพิ่มได้ 1 ตัว</li>' +
    '<li>Claude หาตัวเชื่อมต่อไม่เจอ: กดปุ่ม + ในช่องแชต เลือก Connectors แล้วเปิด AI Fitness Coach ถ้าไม่มีในรายการ <a href="' + esc(linkAdd()) + '" target="_blank" rel="noopener noreferrer">เพิ่มใน Claude</a></li>' +
    '<li>เพิ่มเองด้วยที่อยู่นี้ ในหน้า Connectors ของ Claude กด Add แล้วเลือก Add custom connector<div class="copyrow"><code id="link_addr">' + esc(LINK_URL) + '/mcp</code><button class="btn-ghost" data-act="askaddr">คัดลอกที่อยู่</button></div></li></ul></details>';
}
function viewLink(A) {
  const L = A.link, known = linkKnown();
  const send = '<p class="muted">ถ้า Claude ขออนุญาตใช้ตัวเชื่อมต่อ ให้กดอนุญาต เสร็จแล้วกดลิงก์ที่ Claude ตอบกลับ หรือกลับมาหน้านี้ ผลจะขึ้นเอง</p>' +
    '<p class="linkst ' + L.state + '" id="link_state" role="status">' + LINK_TEXT[L.state] + '</p>' +
    '<div class="formbar sub"><a class="btn" data-act="asklink" href="' + esc(linkOpen(L)) + '" target="_blank" rel="noopener noreferrer">เปิด Claude</a>' +
    '<button class="btn-ghost" id="link_retry" data-act="askretry"' + (L.state === 'failed' ? '' : ' hidden') + '>ลองส่งอีกครั้ง</button></div>' +
    '<p class="muted sub">คำตอบเรื่องร่างกาย เป้าหมาย และสุขภาพจะพักที่เซิร์ฟเวอร์ของเว็บนี้ให้ Claude มาอ่าน และลบเมื่อได้ผลแล้วหรือครบ 1 ชั่วโมง</p>';
  return (known ? '<div class="card askone"><h2>กดส่งข้อความใน Claude</h2>' + send + '</div>' :
    '<ol class="ask"><li class="card"><h2>เพิ่มตัวเชื่อมต่อใน Claude</h2>' + linkSetup() + '</li><li class="card"><h2>เปิด Claude แล้วกดส่งข้อความ</h2>' + send + '</li></ol>') + linkHelp(L);
}

/* ---------- asking Claude ---------- */
// job: { title, done, fresh, again } where `again` holds what is needed to ask the same thing after a reload
// check(text) returns the usable value or throws
async function askClaude(prompt, opts, job, check) {
  if (!isWeb()) {
    const sample = S.sample || (S.sample = await withTimeout(useCap('sample'), 60000));
    if (!sample) throw { code: 'unavailable' };
    return check((await sample(prompt, opts)).text);
  }
  const kept = askKept; askKept = null;
  return new Promise((ok, no) => {
    const back = S.view;
    const end = fn => v => { dropLink(A); clearTimeout(linkTimer); S.ask = null; lsDel(ASK_KEY); S.view = back; fn(v); };
    const A = S.ask = { ask: prompt, link: LINK_URL ? kept || newLink() : null, prompt: prompt + ASK_FORMAT, job: job, check: check, text: '', err: '', copied: false, ok: end(ok), no: end(no) };
    keepAsk(A);
    S.view = 'ask'; render(); window.scrollTo(0, 0);
    if (A.link && A.link.at) pollLink(A, 0);
    // later requests: the press that asked for the plan also sends it and opens Claude
    else if (A.link && linkKnown() && navigator.userActivation && navigator.userActivation.isActive) { sendLink(A); openLink(A.link); }
  });
}
let askKept = null;   // the sent request that a reloaded page picks up again
const keepAsk = A => lsSet(ASK_KEY, JSON.stringify({ at: Date.now(), again: A.job.again, link: A.link }));
// a phone may reload this tab while the user is in the Claude app
function resumeAsk() {
  let q = null;
  try { q = JSON.parse(lsGet(ASK_KEY)); } catch (e) { /* nothing usable */ }
  if (!q || !q.again || Date.now() - q.at > 864e5) { lsDel(ASK_KEY); return; }
  const a = q.again, L = q.link;
  if (a.pid && !Store.profile(a.pid)) { lsDel(ASK_KEY); return; }
  if (L && L.at && Date.now() - L.at < LINK_LIFE) askKept = L;
  if (a.kind === 'menu') { S.pid = a.pid; S.view = 'plan'; S.tab = 'info'; render(); makeMenu(); return; }
  if (!a.pid) { const d = readDraft(); S.draft = d ? d.draft : null; S.step = S.maxStep = d ? d.maxStep : 0; } else S.pid = a.pid;
  generate(a.F, a.pid || null, a.note || '', a.opts || {});
}
function viewAsk() {
  const A = S.ask, canRead = !!(navigator.clipboard && navigator.clipboard.readText);
  return (A.job.fresh ? flowBar(4) : '') + '<div class="page-h"><div><h1>' + esc(A.job.title) + '</h1><p>ใช้บัญชี Claude ของคุณเอง' + (A.link ? '' : ' ทำตามขั้นตอนนี้') + '</p></div></div>' +
    (A.link ? viewLink(A) + '<details class="why" id="byhand"' + (A.text || A.manual ? ' open' : '') + '><summary>ไม่ใช้ตัวเชื่อมต่อ คัดลอกและวางเอง</summary>' : '') + '<ol class="ask">' +
    '<li class="card"><h2>คัดลอกคำสั่ง</h2><p class="muted">คำสั่งนี้รวมข้อมูลร่างกาย เป้าหมาย และสุขภาพที่คุณตอบไว้</p>' +
      '<div class="formbar sub"><button class="btn" data-act="askcopy">' + (A.copied ? 'คัดลอกแล้ว กดเพื่อคัดลอกอีกครั้ง' : 'คัดลอกคำสั่ง') + '</button></div>' +
      '<details class="sub"' + (A.manual ? ' open' : '') + '><summary>ดูคำสั่งทั้งหมด</summary><textarea id="ask_prompt" readonly rows="8" aria-label="คำสั่งที่จะส่งให้ Claude">' + esc(A.prompt) + '</textarea></details></li>' +
    '<li class="card"><h2>วางใน Claude แล้วกดส่ง</h2><p class="muted">ถ้ายังไม่ได้เข้าสู่ระบบ Claude จะให้เข้าสู่ระบบก่อน คำสั่งอาจแสดงเป็นไฟล์แนบ กดส่งได้เลย</p>' +
      '<div class="formbar sub"><a class="btn" href="https://claude.ai/new" target="_blank" rel="noopener noreferrer">เปิด Claude</a></div></li>' +
    '<li class="card"><h2>คัดลอกคำตอบกลับมาวาง</h2><p class="muted">รอให้ Claude ตอบจนจบ แล้วกดปุ่มคัดลอกที่คำตอบ</p>' +
      '<div class="field sub"><label for="ask_text">คำตอบจาก Claude</label><textarea id="ask_text" rows="5" spellcheck="false" placeholder="วางคำตอบที่นี่"' + (A.err ? ' aria-invalid="true"' : '') + ' aria-describedby="ask_err">' + esc(A.text) + '</textarea><span class="err" id="ask_err" role="alert">' + esc(A.err) + '</span></div>' +
      '<div class="formbar sub">' + (canRead ? '<button class="btn-ghost" data-act="askpaste">วางจากคลิปบอร์ด</button>' : '') + '<button class="btn yellow" data-act="askdone">' + esc(A.job.done) + '</button></div></li></ol>' + (A.link ? '</details>' : '') +
    '<p class="sub"><button class="btn-ghost" data-act="askcancel">ยกเลิกและย้อนกลับ</button></p>';
}
function askError(msg) {
  S.ask.err = msg; $('#ask_err').textContent = msg; $('#ask_text').setAttribute('aria-invalid', 'true'); $('#ask_text').focus();
}
async function copySmall(el, done) {
  try { await navigator.clipboard.writeText(el.textContent); toast(done); }
  catch (e) { const r = document.createRange(), s = getSelection(); r.selectNodeContents(el); s.removeAllRanges(); s.addRange(r); toast('เลือกข้อความให้แล้ว กดคัดลอกเอง', 5000); }
}
async function askAct(a) {
  const A = S.ask; if (!A) return;
  if (a === 'addr') { copySmall($('#link_addr'), 'คัดลอกที่อยู่แล้ว'); return; }
  if (a === 'msg') { copySmall($('#link_msg'), 'คัดลอกข้อความแล้ว วางใน Claude ได้เลย'); sendLink(A); return; }
  if (a === 'link' || a === 'retry') { sendLink(A); if (a === 'link' && linkBeside()) openLink(A.link); return; }
  const box = $('#ask_text'); if (box) A.text = box.value;
  if (a === 'cancel') { A.no({ code: 'cancelled' }); return; }
  if (a === 'copy') {
    let ok = false;
    try { await navigator.clipboard.writeText(A.prompt); ok = true; } catch (e) { /* try the older way */ }
    if (S.ask !== A) return;
    const t = $('#ask_prompt');
    if (!ok) { t.closest('details').open = true; t.focus(); t.select(); try { ok = document.execCommand('copy'); } catch (e) { /* the user can copy it by hand */ } if (ok) t.closest('details').open = false; }
    A.copied = ok; A.manual = !ok;
    if (ok) { const b = $('[data-act="askcopy"]'); b.textContent = 'คัดลอกแล้ว กดเพื่อคัดลอกอีกครั้ง'; b.focus({ preventScroll: true }); toast('คัดลอกคำสั่งแล้ว ต่อไปกด "เปิด Claude"'); }
    else toast('คัดลอกอัตโนมัติไม่ได้ เลือกข้อความในกล่องแล้วคัดลอกเอง', 6000);
    return;
  }
  if (a === 'paste') {
    let t = '';
    try { t = await navigator.clipboard.readText(); } catch (e) { /* not allowed */ }
    if (S.ask !== A) return;
    if (!t) { $('#ask_text').focus(); toast('อ่านคลิปบอร์ดไม่ได้ แตะค้างในช่องแล้วเลือก "วาง"', 5000); return; }
    A.text = t; $('#ask_text').value = t;
  }
  const text = A.text.trim();
  if (!text) { askError('วางคำตอบจาก Claude ก่อน'); return; }
  if (text.indexOf(A.prompt.slice(0, 50)) >= 0) { askError('ข้อความนี้เป็นคำสั่ง ไม่ใช่คำตอบ กลับไปที่ Claude แล้วคัดลอกคำตอบ'); return; }
  let v;
  try { v = A.check(text); }
  catch (e) { askError('คำตอบไม่ครบหรือไม่ใช่รูปแบบที่ใช้ได้ คัดลอกคำตอบทั้งหมดอีกครั้ง ถ้ายังไม่ได้ ให้พิมพ์บอก Claude ว่า "ส่ง JSON ทั้งหมดอีกครั้ง"'); return; }
  A.ok(v);
}
// a pasted answer must really be a week plan, because cleanPlan() fills gaps without saying so
function checkPlan(raw) {
  if (!raw || !Array.isArray(raw.days) || raw.days.length < 7) throw new Error('bad_plan');
  if (!raw.days.some(d => d && Array.isArray(d.exercises) && d.exercises.filter(e => e && EXMAP[e.id]).length >= 2)) throw new Error('bad_plan');
  return raw;
}
