'use strict';
/* ============================================================
   Public website mode (any host outside claude.ai).
   - Data stays in this browser (localStorage), one entry per document.
   - Claude is asked by hand: copy the request, paste it in the user's own
     Claude chat, paste the answer back. No account details pass through here.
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
  set(id, data) { localStorage.setItem(this.pre + id, JSON.stringify(data)); },
  remove(id) { localStorage.removeItem(this.pre + id); }
};
function startWeb(hot) {
  Store.local = LocalDocs; Store.docs = LocalDocs.load();
  S.mode = 'web'; afterLoad(hot);
  if (!LocalDocs.works()) toast('เบราว์เซอร์นี้ปิดการเก็บข้อมูลอยู่ แผนจะหายเมื่อปิดหน้า ลองออกจากโหมดส่วนตัว', 8000);
  // another tab of this site changed something
  window.addEventListener('storage', e => {
    if (e.key && e.key.indexOf(LocalDocs.pre) !== 0) return;
    Store.docs = LocalDocs.load();
    if (S.view === 'plan' && !curP()) { openPick(); return; }
    if (!editingNow() && (S.view === 'pick' || S.view === 'plan') && $('#ovl').hidden) render();
  });
  resumeAsk();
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
  lsSet(ASK_KEY, JSON.stringify({ at: Date.now(), again: job.again }));
  return new Promise((ok, no) => {
    const back = S.view;
    const end = fn => v => { S.ask = null; lsDel(ASK_KEY); S.view = back; fn(v); };
    S.ask = { prompt: prompt + ASK_FORMAT, job: job, check: check, text: '', err: '', copied: false, ok: end(ok), no: end(no) };
    S.view = 'ask'; render(); window.scrollTo(0, 0);
  });
}
// a phone may reload this tab while the user is in the Claude app
function resumeAsk() {
  let q = null;
  try { q = JSON.parse(lsGet(ASK_KEY)); } catch (e) { /* nothing usable */ }
  if (!q || !q.again || Date.now() - q.at > 864e5) { lsDel(ASK_KEY); return; }
  const a = q.again;
  if (a.pid && !Store.profile(a.pid)) { lsDel(ASK_KEY); return; }
  if (a.kind === 'menu') { S.pid = a.pid; S.view = 'plan'; S.tab = 'info'; render(); makeMenu(); return; }
  if (!a.pid) { const d = readDraft(); S.draft = d ? d.draft : null; S.step = S.maxStep = d ? d.maxStep : 0; } else S.pid = a.pid;
  generate(a.F, a.pid || null, a.note || '', a.opts || {});
}
function viewAsk() {
  const A = S.ask, canRead = !!(navigator.clipboard && navigator.clipboard.readText);
  return (A.job.fresh ? flowBar(4) : '') + '<div class="page-h"><div><h1>' + esc(A.job.title) + '</h1><p>ใช้บัญชี Claude ของคุณเอง ทำ 3 ขั้นตอนนี้</p></div></div>' +
    '<ol class="ask">' +
    '<li class="card"><h2>คัดลอกคำสั่ง</h2><p class="muted">คำสั่งนี้รวมข้อมูลร่างกาย เป้าหมาย และสุขภาพที่คุณตอบไว้</p>' +
      '<div class="formbar sub"><button class="btn" data-act="askcopy">' + (A.copied ? 'คัดลอกแล้ว กดเพื่อคัดลอกอีกครั้ง' : 'คัดลอกคำสั่ง') + '</button></div>' +
      '<details class="sub"' + (A.manual ? ' open' : '') + '><summary>ดูคำสั่งทั้งหมด</summary><textarea id="ask_prompt" readonly rows="8" aria-label="คำสั่งที่จะส่งให้ Claude">' + esc(A.prompt) + '</textarea></details></li>' +
    '<li class="card"><h2>วางใน Claude แล้วกดส่ง</h2><p class="muted">ถ้ายังไม่ได้เข้าสู่ระบบ Claude จะให้เข้าสู่ระบบก่อน คำสั่งอาจแสดงเป็นไฟล์แนบ กดส่งได้เลย</p>' +
      '<div class="formbar sub"><a class="btn" href="https://claude.ai/new" target="_blank" rel="noopener noreferrer">เปิด Claude</a></div></li>' +
    '<li class="card"><h2>คัดลอกคำตอบกลับมาวาง</h2><p class="muted">รอให้ Claude ตอบจนจบ แล้วกดปุ่มคัดลอกที่คำตอบ</p>' +
      '<div class="field sub"><label for="ask_text">คำตอบจาก Claude</label><textarea id="ask_text" rows="5" spellcheck="false" placeholder="วางคำตอบที่นี่"' + (A.err ? ' aria-invalid="true"' : '') + ' aria-describedby="ask_err">' + esc(A.text) + '</textarea><span class="err" id="ask_err" role="alert">' + esc(A.err) + '</span></div>' +
      '<div class="formbar sub">' + (canRead ? '<button class="btn-ghost" data-act="askpaste">วางจากคลิปบอร์ด</button>' : '') + '<button class="btn yellow" data-act="askdone">' + esc(A.job.done) + '</button></div></li></ol>' +
    '<p class="sub"><button class="btn-ghost" data-act="askcancel">ยกเลิกและย้อนกลับ</button></p>';
}
function askError(msg) {
  S.ask.err = msg; $('#ask_err').textContent = msg; $('#ask_text').setAttribute('aria-invalid', 'true'); $('#ask_text').focus();
}
async function askAct(a) {
  const A = S.ask; if (!A) return;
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
