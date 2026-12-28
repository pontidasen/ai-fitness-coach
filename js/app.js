'use strict';
/* ============================================================
   App: state, views, events
   ============================================================ */
const S = {
  mode: 'loading', view: 'loading', tab: 'plan', day: todayIdx(), pid: null, draft: null, editPid: null, newRound: false,
  wk: 0, step: 0, maxStep: 0, work: null, name: '', range: 'm3', gen: { msg: '', pct: 0 }, sample: null, opener: null
};
const HOT = (self.claude && self.claude.hot) || null;
const useCap = async n => { try { return (window.claude && window.claude.use) ? await window.claude.use(n) : null; } catch (e) { return null; } };
const withTimeout = (p, ms) => Promise.race([p, new Promise(r => setTimeout(() => r(null), ms))]);
const lsGet = k => { try { return localStorage.getItem(k); } catch (e) { return null; } };
const lsSet = (k, v) => { try { localStorage.setItem(k, v); } catch (e) { /* storage may be unavailable */ } };
const lsDel = k => { try { localStorage.removeItem(k); } catch (e) { /* storage may be unavailable */ } };
const curP = () => (S.pid ? Store.profile(S.pid) : null);

function toast(msg, ms) {
  const t = $('#toast'); t.textContent = msg; t.hidden = false;
  clearTimeout(toast.t); toast.t = setTimeout(() => { t.hidden = true; }, ms || 3800);
}
Store.onFail = () => toast(Store.local ? 'บันทึกไม่สำเร็จ พื้นที่เก็บข้อมูลของเบราว์เซอร์เต็มหรือถูกปิดอยู่' : 'บันทึกไม่สำเร็จ ตรวจอินเทอร์เน็ตแล้วลองอีกครั้ง', 5000);
const editingNow = () => { const a = document.activeElement; return !!(a && /^(INPUT|TEXTAREA|SELECT)$/.test(a.tagName) && $('#app').contains(a)); };

/* ============================ top bar ============================ */
function renderTop() {
  const ps = Store.profiles();
  let h = '';
  document.body.classList.toggle('inapp', S.view !== 'gate' && S.view !== 'home');
  if (S.view === 'gate' || S.view === 'home') {
    h = '<nav class="lnav" aria-label="เมนูหลัก"><button class="lk" data-act="scroll" data-to="how">วิธีทำงาน</button><button class="lk" data-act="scroll" data-to="lib">คลังท่า</button><button class="lk" data-act="scroll" data-to="faq">คำถามที่พบบ่อย</button></nav>' +
      (S.mode === 'ready' ? '<span class="acct"><span class="dot"></span><b>' + esc(S.name || 'บัญชี Claude') + '</b></span>' : '') +
      '<button class="btn sm" data-act="' + (S.mode === 'gate' ? 'guest' : 'start') + '">' + (S.mode === 'gate' ? 'ลองใช้ก่อน' : S.mode === 'web' ? 'เริ่มใช้งาน' : 'เข้าสู่ระบบ') + '</button>';
    $('#topctl').innerHTML = h; return;
  }
  if (S.view === 'plan' && ps.length) {
    h += '<label class="sr" for="profsel">เลือกโปรไฟล์ฟิตเนส</label><select id="profsel" class="compact">' +
      ps.map(p => '<option value="' + esc(p.pid) + '"' + (p.pid === S.pid ? ' selected' : '') + '>' + esc(p.nick) + '</option>').join('') +
      '<option value="__pick">หน้าเลือกโปรไฟล์</option><option value="__new">+ เพิ่มโปรไฟล์ใหม่</option></select>';
  }
  if (S.mode === 'ready') h += '<span class="acct"><span class="dot"></span><span class="lg">บัญชี Claude:</span> <b>' + esc(S.name || 'ของคุณ') + '</b></span>';
  else if (S.mode === 'web') h += syncCan() ? syncTop() : '<span class="acct"><span class="dot"></span>เก็บในเครื่องนี้</span>';
  else if (S.mode === 'guest') h += '<span class="acct"><span class="dot off"></span>โหมดทดลอง<span class="lg"> ข้อมูลไม่ถูกบันทึก</span></span>';
  $('#topctl').innerHTML = h;
}

/* ============================ modal ============================ */
function openModal(html, onClose) {
  const o = $('#ovl');
  S.opener = document.activeElement;
  o.innerHTML = '<div class="modal" role="dialog" aria-modal="true" aria-labelledby="mt">' + html + '</div>';
  o.hidden = false; document.body.style.overflow = 'hidden';
  o._onClose = onClose || null;
  mountAnims(o);
  const f = $('.modal [data-act="close"]', o); if (f) f.focus();
}
function closeModal() {
  const o = $('#ovl');
  if (o.hidden) return;
  o.hidden = true; o.innerHTML = ''; document.body.style.overflow = '';
  if (o._onClose) { o._onClose(); o._onClose = null; }
  if (S.opener && S.opener.focus && S.opener.isConnected) S.opener.focus();
}
function confirmBox(title, msg, okLabel, fn, danger) {
  openModal('<div class="modal-h"><h2 id="mt">' + esc(title) + '</h2></div><p>' + esc(msg) + '</p><div class="formbar sub"><button class="btn ' + (danger ? 'red' : '') + '" data-act="modal-ok">' + esc(okLabel) + '</button><button class="btn-ghost" data-act="close">ยกเลิก</button></div>');
  $('#ovl')._ok = fn;
}

function mountAnims(root) {
  $$('.anim[data-ex]', root || document).forEach(h => {
    const ex = EXMAP[h.dataset.ex];
    if (ex) new window.FIT.Anim(h, ex, { controls: h.dataset.big === '1' });
  });
}

function exModal(id, rx) {
  const x = EXMAP[id]; if (!x) return;
  const chips = x.p.map(m => '<span class="m p">' + esc(m) + '</span>').join('') + x.s.map(m => '<span class="m s">' + esc(m) + '</span>').join('');
  openModal(
    '<div class="modal-h"><div><h2 id="mt">' + esc(x.th) + '</h2><small>' + esc(x.en) + ' กลุ่มท่า' + esc(x.cat) + '</small></div><button class="btn-ghost sm" data-act="close">ปิด</button></div>' +
    '<div class="stage"><div class="anim" data-ex="' + x.id + '" data-big="1"></div></div><div class="dgrid' + (photoFig(x) ? '' : ' one') + '">' + photoFig(x) + '<div class="mmwrap">' + muscleMap(x) + '</div></div>' +
    '<div class="legend"><span><i style="background:var(--red)"></i>กล้ามเนื้อหลักที่ทำงาน</span><span><i style="background:var(--yellow)"></i>กล้ามเนื้อรองที่ช่วย</span></div>' +
    (rx ? '<div class="callout blue"><b>ในแผนของคุณ</b> ' + esc(rx.sets) + ' เซ็ต × ' + esc(repsLabel(rx.reps)) + (rx.load ? ' ' + esc(rx.load) : '') + ' พัก ' + esc(rx.rest) + ' วินาที' + (rx.note ? '<br>' + esc(rx.note) : '') + '</div>' : '') +
    '<div class="mus" style="margin-top:10px">' + chips + '</div>' +
    '<div class="grip">' + window.FIT_ANATOMY.gripHtml(x.id) + '</div><div class="two"><div><h4>วิธีทำทีละขั้น</h4><ol>' + x.steps.map(s => '<li>' + esc(s) + '</li>').join('') + '</ol></div>' +
    '<div><h4>เคล็ดลับ</h4><ul>' + x.tips.map(s => '<li>' + esc(s) + '</li>').join('') + '</ul><h4>ข้อผิดพลาดที่พบบ่อย</h4><ul>' + x.mistakes.map(s => '<li>' + esc(s) + '</li>').join('') + '</ul></div></div>' +
    '<p class="hint sub">ใช้แถบเลื่อนใต้ภาพเพื่อดูช่วงกลางของการเคลื่อนไหว ถ้าเจ็บแปลบให้หยุดทันที</p>'
  );
}

/* ============================ views ============================ */
function chips(k, opts, val, aria) {
  return '<div class="chips" role="radiogroup" aria-label="' + esc(aria) + '">' + Object.keys(opts).map(v =>
    '<label class="chip"><input type="radio" name="r_' + k + '" data-k="' + k + '" value="' + esc(v) + '"' + (String(val) === String(v) ? ' checked' : '') + '><span>' + esc(opts[v]) + '</span></label>').join('') + '</div>';
}
function multi(k, opts, vals) {
  return '<div class="chips">' + Object.keys(opts).map(v =>
    '<label class="chip"><input type="checkbox" data-multi="' + k + '" value="' + esc(v) + '"' + (vals.indexOf(v) >= 0 ? ' checked' : '') + '><span>' + esc(opts[v]) + '</span></label>').join('') + '</div>';
}
function fld(k, label, inner, hint) {
  return '<div class="field" data-f="' + k + '"><label for="f_' + k + '">' + label + '</label>' + inner + (hint ? '<span class="hint">' + hint + '</span>' : '') + '<span class="err" id="e_' + k + '" role="alert"></span></div>';
}
function numIn(k, ph, min, max, step) {
  const v = S.draft[k];
  return '<input id="f_' + k + '" data-k="' + k + '" type="number" inputmode="decimal" min="' + min + '" max="' + max + '" step="' + (step || 'any') + '" placeholder="' + ph + '" value="' + esc(v == null ? '' : v) + '">';
}

/* ============================ step 2: who is training ============================ */
const FLOW = ['เชื่อมต่อ Claude', 'เข้าสู่ระบบ', 'ตอบคำถาม', 'แผนของคุณ'], FLOW_WEB = ['เลือกโปรไฟล์', 'ตอบคำถาม', 'ถาม Claude', 'แผนของคุณ'];
function flowBar(cur) {   // the website starts at the profile page, so its steps sit one place earlier
  const web = S.mode === 'web'; if (web) cur--;
  return '<ol class="flow" aria-label="ขั้นตอน">' + (web ? FLOW_WEB : FLOW).map((t, i) => {
    const n = i + 1, off = n === 1 && S.mode === 'guest', done = n < cur && !off;
    return '<li class="' + (n === cur ? 'on' : done ? 'done' : '') + '"' + (n === cur ? ' aria-current="step"' : '') + '><i aria-hidden="true">' + (done ? '✓' : n) + '</i><span>' + (off ? 'โหมดทดลอง' : t) + (done ? '<span class="sr"> เสร็จแล้ว</span>' : '') + '</span></li>';
  }).join('') + '</ol>';
}
function viewPick() {
  const ps = Store.profiles(), last = lsGet('fit_pid');
  return flowBar(2) + '<div class="page-h"><div><h1>' + (ps.length ? 'วันนี้ใครจะฝึก' : 'สร้างโปรไฟล์แรกของคุณ') + '</h1><p>' +
    (ps.length ? 'เลือกโปรไฟล์เพื่อเปิดแผน หรือสร้างโปรไฟล์ใหม่ให้คนในบ้าน' : 'ตอบคำถามประมาณ 3 นาที แล้ว AI จะวิเคราะห์และออกแบบแผนให้') + '</p></div></div>' +
    (readDraft() ? '<div class="callout blue resume"><b>ตอบคำถามค้างไว้' + (readDraft().draft.nick ? ' (' + esc(readDraft().draft.nick) + ')' : '') + '</b><div class="formbar"><button class="btn" data-act="resume">ทำต่อ</button><button class="btn-ghost" data-act="dropdraft">ลบทิ้ง</button></div></div>' : '') +
    '<div class="who">' + ps.map((p, i) => {
      const J = journey(p), d = p.plan.days[todayIdx()], goal = GOALS[p.form.goal];
      return '<button class="who-i" data-act="pickprof" data-pid="' + esc(p.pid) + '"><span class="who-a c' + (i % 4) + '" aria-hidden="true">' + esc(Array.from(String(p.nick).replace(/^[เแโใไ]/, '') || '?')[0]) + '</span>' +
        '<span class="who-t"><b>' + esc(p.nick) + '</b><span>' + esc(goal ? goal.t : '') + ' · สัปดาห์ที่ ' + J.week + ' จาก ' + J.totalWeeks + '</span>' +
        (d ? '<span>วันนี้: ' + esc(d.type === 'rest' ? 'พักเต็มวัน' : d.focus || d.title) + '</span>' : '') + '</span>' +
        (p.pid === last && ps.length > 1 ? '<span class="pill s">ใช้ล่าสุด</span>' : '') + '</button>';
    }).join('') +
    '<button class="who-i new" data-act="newprof"><span class="who-a" aria-hidden="true">+</span><span class="who-t"><b>สร้างโปรไฟล์ใหม่</b><span>ตอบคำถามเพื่อให้ AI ออกแบบแผน</span></span></button></div>' + syncCard(ps) +
    '<p class="sub"><button class="btn-ghost" data-act="home">ดูแนะนำเว็บและคลังท่า</button></p>';
}

/* ============================ step 3: the questions, one group at a time ============================ */
const STEPS = ['ร่างกาย', 'ไลฟ์สไตล์', 'เป้าหมาย', 'เวลา', 'อุปกรณ์', 'สุขภาพ'];
const STEP_OF = { targetWeight: 2, targetBf: 2, dbSet: 4 };   // fields not listed here are in the first group
const stepOf = k => STEP_OF[k] || 0;
// answers in progress stay on this device, so a reload does not lose them; they are removed once a plan is made
const draftKey = () => 'fit_draft_' + (Store.uid || 'guest');
function keepDraft() { if (S.view === 'form' && S.draft && !S.editPid && JSON.stringify(S.draft) !== JSON.stringify(defaultDraft())) lsSet(draftKey(), JSON.stringify({ draft: S.draft, step: S.step, maxStep: S.maxStep })); }
function readDraft() {
  try {
    const d = JSON.parse(lsGet(draftKey())); if (!d || !d.draft) return null;
    const base = defaultDraft(), out = {};
    Object.keys(base).forEach(k => { const v = d.draft[k]; out[k] = Array.isArray(base[k]) ? (Array.isArray(v) ? v.map(String) : base[k]) : v == null ? base[k] : String(v); });
    return { draft: out, step: clamp(+d.step || 0, 0, 5), maxStep: clamp(+d.maxStep || 0, 0, 5) };
  } catch (e) { return null; }
}
// said while answering, not after the plan is made
function goalHint() {
  const w = $('#goalwarn'), D = S.draft; if (!w || !D) return;
  const now = num(D.weight), to = num(D.targetWeight), adj = (GOALS[D.goal] || {}).adj || 0;
  const bad = now && to && ((to < now && adj > 0) || (to > now && adj < 0));
  w.className = bad ? 'callout sub' : '';
  w.textContent = bad ? 'เลือกเป้าหมาย "' + GOALS[D.goal].t + '" แต่น้ำหนักเป้าหมาย' + (to < now ? 'น้อยกว่า' : 'มากกว่า') + 'น้ำหนักตอนนี้ (' + now + ' กก.) ตรวจอีกครั้ง หรือเว้นน้ำหนักเป้าหมายว่างไว้' : '';
}
function showStep(i, focus) {
  goalHint();
  S.step = clamp(i, 0, STEPS.length - 1); S.maxStep = Math.max(S.maxStep, S.step);
  $$('#pf > fieldset').forEach((f, n) => { f.hidden = n !== S.step; });
  $$('.fstep').forEach((b, n) => { b.disabled = !S.editPid && n > S.maxStep; if (n === S.step) b.setAttribute('aria-current', 'step'); else b.removeAttribute('aria-current'); b.classList.toggle('ok', n < S.step); });
  const last = S.step === STEPS.length - 1;
  $('#fback').hidden = !S.step; $('#fnext').hidden = last; $('#fsend').hidden = !last && !S.editPid; $('#formerr').textContent = '';
  if (focus) {   // moved by the user, not by a redraw
    keepDraft();
    $('.fsteps').scrollIntoView({ block: 'nearest' }); window.scrollTo(0, 0); const l = $$('#pf > fieldset')[S.step].querySelector('legend'); l.tabIndex = -1; l.focus({ preventScroll: true }); }
}
// shows the errors of one group (or all of them) and returns the first field with a problem
function showErrors(only) {
  const E = parseDraft(S.draft).E, keys = Object.keys(E).filter(k => only == null || stepOf(k) === only);
  $$('.field.bad').forEach(f => f.classList.remove('bad'));
  $$('.err', $('#pf')).forEach(e => { e.textContent = ''; });
  keys.forEach(k => { const e = $('#e_' + k), f = $('[data-f="' + k + '"]'); if (e) e.textContent = E[k]; if (f) f.classList.add('bad'); });
  if (!keys.length) return null;
  const first = keys.sort((a, b) => stepOf(a) - stepOf(b))[0];
  if (stepOf(first) !== S.step) showStep(stepOf(first));
  $('#formerr').textContent = 'ตรวจ ' + keys.filter(k => stepOf(k) === S.step).length + ' ช่องที่ยังไม่ครบ';
  const el = $('[data-f="' + first + '"] input, [data-f="' + first + '"] select'); if (el) el.focus();
  return first;
}

function viewForm() {
  const D = S.draft, editing = !!S.editPid;
  const title = S.newRound ? 'ตั้งเป้าหมายรอบใหม่' : editing ? 'แก้ข้อมูลและสร้างแผนใหม่' : 'สร้างโปรไฟล์ฟิตเนส';
  const weeks = { 4: '4 สัปดาห์', 8: '8 สัปดาห์', 12: '12 สัปดาห์ (3 เดือน)', 16: '16 สัปดาห์', 24: '24 สัปดาห์ (6 เดือน)', 36: '36 สัปดาห์', 52: '52 สัปดาห์ (1 ปี)' };
  return (editing ? '' : flowBar(3)) + '<div class="page-h"><div><h1>' + title + '</h1><p>ยิ่งตอบละเอียด แผนยิ่งตรงกับตัวคุณ ช่องที่ไม่ทราบเว้นว่างได้</p></div></div>' +
    '<div class="fsteps" role="group" aria-label="หมวดคำถาม">' + STEPS.map((t, i) => '<button type="button" class="fstep" data-act="fstep" data-i="' + i + '"><i>' + (i + 1) + '</i><span>' + t + '</span></button>').join('') + '</div>' +
    '<form class="form" id="pf" novalidate>' +
    '<fieldset><legend><span class="n">1</span>ข้อมูลร่างกาย</legend><div class="grid2">' +
    fld('nick', 'ชื่อโปรไฟล์', '<input id="f_nick" data-k="nick" type="text" maxlength="30" placeholder="เช่น ฉัน, พี่เอ" value="' + esc(D.nick) + '">') +
    fld('sex', 'เพศ', chips('sex', { m: 'ชาย', f: 'หญิง' }, D.sex, 'เพศ'), 'ใช้คำนวณพลังงานที่ร่างกายใช้') + '</div>' +
    '<div class="grid3 sub">' + fld('age', 'อายุ (ปี)', numIn('age', '30', 14, 80, 1)) + fld('weight', 'น้ำหนัก (กก.)', numIn('weight', '70', 30, 250, 0.1)) + fld('height', 'ส่วนสูง (ซม.)', numIn('height', '170', 120, 230, 0.1)) + '</div>' +
    '<div class="sub">' + fld('bf', '% ไขมันในร่างกาย (ถ้าทราบ)', numIn('bf', 'เช่น 24', 3, 60, 0.1), 'จากเครื่องวัด InBody หรือเครื่องชั่งอัจฉริยะ ถ้าไม่ทราบให้ประเมินด้านล่าง') + '</div>' +
    '<details class="sub"><summary>ประเมิน % ไขมันจากรอบเอวและรอบคอ (วิธี US Navy)</summary><div class="grid3 sub">' +
    fld('waist', 'รอบเอว (ซม.)', numIn('waist', '82', 40, 200, 0.1), 'วัดระดับสะดือ') + fld('neck', 'รอบคอ (ซม.)', numIn('neck', '37', 20, 70, 0.1)) +
    '<div data-f="hipwrap"' + (D.sex === 'f' ? '' : ' hidden') + '>' + fld('hip', 'รอบสะโพก (ซม.)', numIn('hip', '95', 50, 200, 0.1), 'เฉพาะเพศหญิง') + '</div></div>' +
    '<div class="est"><button type="button" class="btn-ghost" data-act="estbf">ประเมิน % ไขมัน</button><span id="bfmsg" class="hint" aria-live="polite"></span></div></details></fieldset>' +

    '<fieldset><legend><span class="n">2</span>ไลฟ์สไตล์</legend>' +
    fld('lifestyle', 'ชีวิตประจำวันของคุณเป็นแบบไหน', '<select id="f_lifestyle" data-k="lifestyle">' + Object.keys(LIFE).map(k => '<option value="' + k + '"' + (D.lifestyle === k ? ' selected' : '') + '>' + esc(LIFE[k].t) + '</option>').join('') + '</select>') +
    '<div class="sub field"><span class="lbl">ชั่วโมงนอนต่อคืน</span>' + chips('sleep', SLEEP, D.sleep, 'ชั่วโมงนอน') + '</div>' +
    '<div class="sub field"><span class="lbl">ระดับความเครียดช่วงนี้</span>' + chips('stress', STRESS, D.stress, 'ความเครียด') + '</div></fieldset>' +

    '<fieldset><legend><span class="n">3</span>เป้าหมาย</legend>' +
    '<div class="goals" role="radiogroup" aria-label="เป้าหมายหลัก">' + Object.keys(GOALS).map(k =>
      '<label class="goal"><input type="radio" name="r_goal" data-k="goal" value="' + k + '"' + (D.goal === k ? ' checked' : '') + '><span><b>' + esc(GOALS[k].t) + '</b><small>' + esc(GOALS[k].d) + '</small></span></label>').join('') + '</div>' +
    '<div class="sub field"><span class="lbl">แนวการฝึก</span>' + chips('style', STYLES, D.style, 'แนวการฝึก') + '<span class="hint">เน้นเวท: ทุกวันฝึกใช้ท่าเวทเป็นหลัก วันอื่นพักหรือเดินเบาๆ</span></div>' +
    '<div class="grid3 sub">' + fld('targetWeight', 'น้ำหนักเป้าหมาย (กก.)', numIn('targetWeight', 'ไม่บังคับ', 30, 250, 0.1), 'ใส่แล้วระบบจะวาดเส้นทางและคาดการณ์วันถึงเป้า') +
    fld('targetBf', '% ไขมันเป้าหมาย', numIn('targetBf', 'ไม่บังคับ', 4, 50, 0.1)) +
    fld('weeks', 'ระยะเวลา', '<select id="f_weeks" data-k="weeks">' + Object.keys(weeks).map(k => '<option value="' + k + '"' + (String(D.weeks) === k ? ' selected' : '') + '>' + weeks[k] + '</option>').join('') + '</select>', 'ระยะยาวได้ ระบบแบ่งเป็นบล็อกละ 4 สัปดาห์') + '</div><div id="goalwarn" role="status"></div>' +
    '<div class="sub field"><span class="lbl">อยากเน้นส่วนไหนเป็นพิเศษ</span>' + multi('focus', FOCUS, D.focus) + '</div></fieldset>' +

    '<fieldset><legend><span class="n">4</span>เวลาและประสบการณ์</legend>' +
    '<div class="field"><span class="lbl">ประสบการณ์ออกกำลังกาย</span>' + chips('exp', EXPS, D.exp, 'ประสบการณ์') + '</div>' +
    '<div class="sub field"><span class="lbl">ฝึกได้กี่วันต่อสัปดาห์</span>' + chips('days', { 2: '2 วัน', 3: '3 วัน', 4: '4 วัน', 5: '5 วัน', 6: '6 วัน' }, D.days, 'จำนวนวันฝึก') + '</div>' +
    '<div class="sub field"><span class="lbl">เวลาต่อวัน</span>' + chips('minutes', { 30: '30 นาที', 45: '45 นาที', 60: '60 นาที', 75: '75 นาที' }, D.minutes, 'เวลาต่อวัน') + '</div></fieldset>' +

    '<fieldset><legend><span class="n">5</span>อุปกรณ์ที่มีตอนนี้</legend>' +
    '<p class="hint" style="margin-bottom:8px">ถ้าจะเน้นเวท ควรมีดัมเบล บาร์เบล หรือเคตเทิลเบลอย่างน้อยหนึ่งอย่าง ไม่เลือกอะไรเลยแปลว่าใช้น้ำหนักตัวอย่างเดียว</p>' + multi('equip', EQUIP, D.equip) +
    '<div class="sub grid2">' + fld('dbSet', 'ดัมเบลที่มี (กก. ต่อข้าง)', '<input id="f_dbSet" data-k="dbSet" type="text" maxlength="60" placeholder="เช่น 5, 10 หรือ 2-20" value="' + esc(D.dbSet) + '">', 'มีหลายขนาดให้คั่นด้วยจุลภาค ถ้าเป็นแบบปรับน้ำหนักได้ใส่เป็นช่วง เช่น 2-20 ระบบจะเลือกน้ำหนักให้แต่ละท่า') + '</div></fieldset>' +

    '<fieldset><legend><span class="n">6</span>สุขภาพและข้อจำกัด</legend>' + multi('cond', CONDS, D.cond) +
    (D.cond.indexOf('heart') >= 0 || D.cond.indexOf('pregnant') >= 0 || D.cond.indexOf('surgery') >= 0 ? '<div class="callout red sub" id="condwarn">ควรปรึกษาแพทย์ก่อนเริ่มโปรแกรมนี้ แผนที่ได้จะลดความหนักลงและเป็นเพียงข้อมูลทั่วไป</div>' : '<div id="condwarn"></div>') +
    '<div class="sub field"><label for="f_notes">บาดเจ็บ ท่าที่เลี่ยง หรือสิ่งที่อยากบอกโค้ช</label><textarea id="f_notes" data-k="notes" maxlength="300" placeholder="เช่น เคยเอ็นไหล่อักเสบ, ไม่ชอบวิ่ง, ทำงานกะดึก">' + esc(D.notes) + '</textarea></div>' +
    '<div class="sub field"><label for="f_avoid">แพ้อาหารหรือไม่กินอะไร</label><input id="f_avoid" type="text" data-k="avoid" maxlength="120" placeholder="เช่น แพ้กุ้ง ไม่กินเนื้อวัว" value="' + esc(D.avoid || '') + '"><p class="hint">ใช้จัดเมนูตัวอย่างที่มาพร้อมแผน ถ้าไม่มีให้เว้นว่าง</p></div></fieldset>' +
    '<div class="formbar formnav"><button type="button" class="btn-ghost" id="fback" data-act="fback">ย้อนกลับ</button><button type="button" class="btn' + (editing ? '-ghost' : '') + '" id="fnext" data-act="fnext">ถัดไป</button><button class="btn" id="fsend" type="submit">' + (editing ? 'สร้างแผนใหม่ด้วย Claude' : 'ให้ Claude สร้างแผนและเมนู') + '</button><button type="button" class="btn-ghost" data-act="cancelform">' + (editing ? 'ยกเลิก' : 'ออก') + '</button><span class="hint" id="formerr" role="alert"></span></div>' +
    '</form>';
}

function viewWorking() {
  return (S.gen.fresh ? flowBar(3) : '') + '<div class="working"><div class="spin" aria-hidden="true"></div><h2>กำลังออกแบบแผนของคุณ</h2><p class="muted" id="genmsg">' + esc(S.gen.msg) + '</p><div class="bar" aria-hidden="true"><i id="genbar" style="width:' + S.gen.pct + '%"></i></div>' +
    '<p class="hint sub">ใช้เวลาประมาณ 20-60 วินาที ครั้งแรกระบบจะขออนุญาตให้ Claude ทำงานในหน้านี้</p></div>';
}
function setGen(msg, pct) {
  S.gen = { msg: msg, pct: pct };
  const m = $('#genmsg'), b = $('#genbar');
  if (m) m.textContent = msg; if (b) b.style.width = pct + '%';
}

/* ---------- plan view ---------- */
function typeLabel(t) { return { strength: ['ฝึกกล้ามเนื้อ', 's'], cardio: ['คาร์ดิโอ', 'c'], rest: ['พัก', 'r'], active_rest: ['เดินเบาและยืดเหยียด', 'r'] }[t] || ['พัก', 'r']; }

function viewPlan() {
  const P = curP(); if (!P) return viewLanding();
  const F = P.form, M = metrics(F), J = journey(P);
  const tabs = [['plan', 'แผน 7 วัน'], ['track', 'ความคืบหน้า'], ['info', 'ร่างกายและอาหาร']];
  const dchg = J.change === 0 ? 'ยังไม่เปลี่ยน' : (J.change > 0 ? '+' : '') + J.change + ' กก. จากตอนเริ่ม';
  const tiles = '<div class="tiles">' +
    '<div class="tile"><div class="v">' + Math.min(J.week, J.totalWeeks) + '<small> / ' + J.totalWeeks + ' สัปดาห์</small></div><div class="l">ความคืบหน้าตามเวลา</div><div class="d muted">บล็อกที่ ' + J.block + ' สัปดาห์ที่ ' + J.blockWeek + ' ของ 4</div></div>' +
    '<div class="tile y"><div class="v">' + J.cur + '<small> กก.</small></div><div class="l">น้ำหนักล่าสุด</div><div class="d muted">' + dchg + '</div></div>' +
    '<div class="tile g"><div class="v">' + M.kcal.toLocaleString('th-TH') + '<small> กิโลแคลอรี</small></div><div class="l">พลังงานเป้าหมายต่อวัน</div><div class="d muted">' + (M.weekly ? (M.weekly > 0 ? 'ประมาณ +' : 'ประมาณ ') + M.weekly + ' กก./สัปดาห์' : 'รักษาน้ำหนัก') + '</div></div>' +
    '<div class="tile r"><div class="v">' + M.protein + '<small> ก.</small></div><div class="l">โปรตีนต่อวัน</div><div class="d muted">น้ำดื่มประมาณ ' + (M.water / 1000).toFixed(1) + ' ลิตร</div></div></div>';
  return '<div class="page-h"><div><h1>โปรแกรมของ ' + esc(P.nick) + '</h1><p>เป้าหมาย: ' + esc(GOALS[F.goal].t) + ', ฝึก ' + F.days + ' วันต่อสัปดาห์, วันละประมาณ ' + F.minutes + ' นาที' +
    (P.round > 1 ? ', รอบที่ ' + P.round : '') + (J.reviewDue ? '' : ', ทบทวนแผนครั้งถัดไป ' + fmtDate(J.nextReview)) + '</p></div><button class="btn-ghost" data-act="edit">แก้ข้อมูล</button></div>' +
    (J.reviewDue ? '<div class="callout blue" style="margin-bottom:14px"><b>ถึงเวลาทบทวนแผนแล้ว</b> ครบ 4 สัปดาห์ ให้ Claude ปรับน้ำหนัก เซ็ต และจำนวนครั้งจากผลที่คุณทำจริง <button class="btn sm" style="margin-left:8px" data-act="review">ทบทวนแผนตอนนี้</button></div>' : '') +
    '<div class="tabs" role="tablist">' + tabs.map(t => '<button class="tab" role="tab" aria-selected="' + (S.tab === t[0]) + '" data-act="tab" data-tab="' + t[0] + '">' + t[1] + '</button>').join('') + '</div>' +
    (S.tab === 'plan' ? tabPlan(P, M, J) : S.tab === 'track' ? tiles + tabTrack(P, M, J) : tabInfo(P, M, J));
}

// each day has its own record, so a missed tap can be added later; S.wk: 0 = this week, -1 = last week, down to -4
const dayDate = i => (S.work ? S.work.date : addDays(weekStart(new Date()), S.wk * 7 + i));
const minWeek = P => Math.max(-4, Math.round(daysBetween(weekStart(new Date()), weekStart(new Date(P.createdAt))) / 7));
function dayProgress(d, cur) {
  const total = d.exercises.length, done = d.exercises.filter(e => exDone(cur, e.id)).length;
  return { total: total, done: done, pct: total ? Math.round(done / total * 100) : 0 };
}
// ids: exercises to mark; on: done or not. A day is finished once every exercise is done.
function setDone(ids, on) {
  const P = curP(), date = dayDate(S.day), d = P.plan.days[S.day];
  if (date > isoDate()) return;
  const had = Store.sessions(P.pid)[date], J = journey(P);
  if (!on && had && had.feel) ids.forEach(id => { if (had.feel[id]) setFeel(id, null); });
  Store.mutMonth(P.pid, date, l => {
    const s = l.sessions[date] || (l.sessions[date] = { day: S.day, ex: {}, finished: false });
    s.day = S.day; s.ex = s.ex || {};
    if (!on && s.feel) ids.forEach(id => { delete s.feel[id]; });
    ids.forEach(id => {
      const old = (s.ex[id] || []).filter(Boolean);
      // w, u, r, n: weight, unit, reps and sets the plan asked for that day
      const e = d.exercises.find(q => q.id === id), use = e ? Object.assign({ done: true, r: e.reps, n: setsNow(e, J) }, e.kg ? { w: e.kg, u: e.unit } : {}) : { done: true };
      if (on) s.ex[id] = exDone(s, id) ? old : old.length ? old.map(z => Object.assign({}, z, { done: true })) : [use];
      else { const keep = old.filter(z => z.kg || z.reps).map(z => Object.assign({}, z, { done: false })); if (keep.length) s.ex[id] = keep; else delete s.ex[id]; }
    });
    s.finished = d.exercises.every(e => exDone(s, e.id));
    if (s.finished) s.finishedAt = Date.now();
  });
}
function tickBtn(on, act, id, label, off) {
  return '<button class="tick" data-act="' + act + '"' + (id ? ' data-ex="' + id + '"' : '') + ' aria-pressed="' + on + '" aria-label="ทำแล้ว: ' + esc(label) + '"' + (off ? ' disabled' : '') + '><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M5 12.500l4.500 4.500L19 7.500"/></svg><span>ทำแล้ว</span></button>';
}
let rtInt = 0;
function tickTimer() {
  const el = $('#rt'), left = Math.max(0, Math.ceil((S.timerEnd - Date.now()) / 1000));
  if (el) el.textContent = S.timerEnd ? (left ? Math.floor(left / 60) + ':' + String(left % 60).padStart(2, '0') : 'พักครบแล้ว') : '';
  if (!left) { clearInterval(rtInt); if (S.timerEnd) { Beep.play(); Voice.say(['พักครบแล้ว เริ่มเซ็ตต่อไป']); } S.timerEnd = 0; }
}
function startTimer(sec) { Beep.ready(); S.timerEnd = Date.now() + sec * 1000; clearInterval(rtInt); rtInt = setInterval(tickTimer, 250); tickTimer(); }

function tabPlan(P, M, J) {
  const plan = P.plan, F = P.form, sess = Store.sessions(P.pid), low = minWeek(P);
  S.wk = clamp(S.wk, low, 0);
  const wk = addDays(weekStart(new Date()), S.wk * 7);
  const pills = plan.days.map((d, i) => {
    const date = addDays(wk, i), done = sess[date] && sess[date].finished, part = !done && doneIds(sess[date]).length, tl = typeLabel(d.type);
    return '<button class="daybtn' + (date === isoDate() ? ' today' : '') + (done ? ' done' : part ? ' part' : '') + '" data-act="day" data-i="' + i + '" aria-pressed="' + (S.day === i) + '"><b>' + DS[i] + '</b><small>' + esc(d.type === 'strength' || d.type === 'cardio' ? d.title || tl[0] : 'พัก') + '</small></button>';
  }).join('');
  const weekNav = low < 0 ? '<div class="weeknav"><button class="btn-ghost" data-act="week" data-d="-1"' + (S.wk <= low ? ' disabled' : '') + ' aria-label="สัปดาห์ก่อนหน้า">‹ ก่อนหน้า</button><b>' + (S.wk === 0 ? 'สัปดาห์นี้' : S.wk === -1 ? 'สัปดาห์ที่แล้ว' : (-S.wk) + ' สัปดาห์ก่อน') + '<small>' + fmtDate(wk) + ' - ' + fmtDate(addDays(wk, 6)) + '</small></b><button class="btn-ghost" data-act="week" data-d="1"' + (S.wk >= 0 ? ' disabled' : '') + ' aria-label="สัปดาห์ถัดไป">ถัดไป ›</button></div>' : '';
  const d = plan.days[S.day], tl = typeLabel(d.type), date = addDays(wk, S.day), cur = sess[date], future = date > isoDate();
  const head = '<div class="dayhead"><div><h2>' + esc(d.title) + '</h2><div class="meta"><span class="pill ' + tl[1] + '">' + tl[0] + '</span><span>วัน' + DAYS[S.day] + ' ' + fmtDate(date) + '</span>' + (d.focus ? '<span>' + esc(d.focus) + '</span>' : '') + '</div></div>' + (d.exercises.length && !future && !(cur && cur.finished) ? '<button class="btn yellow" data-act="startwork">' + (doneIds(cur).length ? 'ฝึกต่อทีละท่า' : 'เริ่มฝึกทีละท่า') + '</button>' : '') + '</div>';
  const days = weekNav + '<div class="days" role="group" aria-label="เลือกวัน">' + pills + '</div>';
  const why = '<details class="why"><summary>ทำไมถึงออกแบบแผนนี้' + (plan.split ? ' (' + esc(plan.split) + ')' : '') + '</summary><p>' + esc(plan.summary || '') + '</p>' + (plan.dose ? '<p><b>น้ำหนัก เซ็ต และจำนวนครั้ง:</b> ' + esc(plan.dose) + '</p>' : '') +
    ((plan.principles || []).length ? '<ul>' + plan.principles.map(x => '<li>' + esc(x) + '</li>').join('') + '</ul>' : '') + '<p>' + esc(J.phase) + '</p></details><div class="formbar sub"><button class="btn-ghost" data-act="calendar">ลงปฏิทิน</button><button class="btn-ghost" data-act="saveplan">บันทึกแผนเป็นไฟล์ (พิมพ์ได้)</button></div>';
  if (!d.exercises.length) {
    const did = !!(cur && cur.cardio);
    return days + head + (d.cardio || d.type === 'cardio' ? '<div class="block"><h4>กิจกรรมวันนี้</h4><p>' + esc(d.cardio || d.title) + '</p><div class="actrow"><button class="btn green" data-act="cardiodone" aria-pressed="' + did + '"' + (future ? ' disabled' : '') + '>' + (did ? '✓ ทำแล้ว (กดเพื่อยกเลิก)' : 'ทำแล้ว') + '</button></div></div>' : '') +
      (d.cooldown.length ? '<div class="block"><h4>ยืดเหยียด</h4><ul>' + d.cooldown.map(x => '<li>' + esc(x) + '</li>').join('') + '</ul></div>' : '') +
      '<div class="callout green">วันนี้ให้กล้ามเนื้อได้ซ่อมแซม เดินเล่น ยืดเหยียด และกินให้พอ การพักเป็นส่วนหนึ่งของโปรแกรม</div>' + (d.tip ? '<div class="callout" style="margin-top:12px">' + esc(d.tip) + '</div>' : '') + why;
  }
  const n = d.exercises.length, idx = clamp(S.exIdx || 0, 0, n - 1), e = d.exercises[idx], x = EXMAP[e.id];
  const isDone = exDone(cur, e.id), sh = shownDose(e, cur, J);
  const active = '<section class="panel active"><div class="eyebrow">ท่าที่กำลังฝึก ' + (idx + 1) + ' จาก ' + n + '</div><h3>' + esc(x.th) + '</h3>' +
    (loadLabel(sh) ? '<p class="load"><small>น้ำหนักที่ใช้</small><b>' + esc(loadLabel(sh)) + '</b>' + (sh.kg ? '<span>' + (plateText(sh) ? esc(plateText(sh)) + '<br>' : '') + 'ถ้าคุมท่าไม่ได้ ให้ลดลงหนึ่งขนาด</span>' : '') + '</p>' : '') +
    '<div class="specs"><span>เซ็ต <b>' + sh.sets + '</b></span><span>จำนวน <b>' + esc(repsLabel(sh.reps)) + '</b></span><span>พัก <b>' + e.rest + ' วินาที</b></span></div>' + (J.blockWeek === 4 ? '<p class="hint">สัปดาห์เบา ระบบลดเซ็ตให้แล้ว</p>' : '') +
    '<button class="btn green bigdone" data-act="markdone" aria-pressed="' + isDone + '"' + (future ? ' disabled' : '') + '>' + (isDone ? '✓ ทำแล้ว (กดเพื่อยกเลิก)' : 'ทำแล้ว') + '</button>' + (isDone && canFeel(date) ? feelRow(e.id, cur) : '') +
    (future ? '<p class="hint">ยังไม่ถึงวันนี้ กดบันทึกได้เมื่อถึงวัน' + DAYS[S.day] + '</p>' : date < isoDate() ? '<p class="hint">กำลังบันทึกย้อนหลังของวัน' + DAYS[S.day] + 'ที่ ' + fmtDate(date) + '</p>' : '') +
    '<p class="tgt">เป้าหมาย: ' + esc(x.p.join(', ')) + '</p>' + (e.note ? '<p class="note">' + esc(e.note) + '</p>' : '') +
    '<div class="actrow"><button class="btn-ghost" data-act="prevex"' + (idx === 0 ? ' disabled' : '') + '>ท่าก่อนหน้า</button><button class="btn' + (isDone && idx < n - 1 ? '' : '-ghost') + '" data-act="nextex"' + (idx === n - 1 ? ' disabled' : '') + '>ท่าถัดไป</button>' +
    '<button class="btn-ghost" data-act="timer" data-sec="' + e.rest + '">จับเวลาพัก</button><span class="rt num" id="rt" aria-live="polite"></span></div>' +
    '<div class="actrow"><button class="btn-ghost sm" data-act="swap">เปลี่ยนท่า</button><button class="btn-ghost sm" data-act="voice" aria-pressed="' + Voice.on + '">เสียงโค้ช: ' + (Voice.on ? 'เปิด' : 'ปิด') + '</button>' +
    (Voice.on ? '<button class="btn-ghost sm" data-act="readsteps">อ่านวิธีทำ</button>' : '') + '</div></section>';
  let list = '<ol class="rows">';
  const warm = warmupOf(F, d);
  if (warm.length) list += '<li class="row static"><span class="rn">W</span><div><b>วอร์มอัพ</b><small>' + esc(warm.join(' / ')) + '</small></div></li>';
  d.exercises.forEach((q, i) => {
    const all = exDone(cur, q.id), th = EXMAP[q.id].th;
    list += '<li class="rx"><button class="row' + (i === idx ? ' on' : '') + (all ? ' fin' : '') + '" data-act="selex" data-i="' + i + '" aria-current="' + (i === idx) + '"><span class="rn">' + (i + 1) + '</span><div><b>' + esc(th) + '</b><small>' + esc(doseLabel(shownDose(q, cur, J))) + '</small></div></button>' + tickBtn(all, 'tick', q.id, th, future) + '</li>';
  });
  if (d.cardio) list += '<li class="row static"><span class="rn">C</span><div><b>คาร์ดิโอ</b><small>' + esc(d.cardio) + '</small></div></li>';
  if (d.cooldown.length) list += '<li class="row static"><span class="rn">S</span><div><b>คูลดาวน์</b><small>' + esc(d.cooldown.join(' / ')) + '</small></div></li>';
  list += '</ol>';
  const display = '<section class="panel display"><div class="disp-h"><div><h3>ภาพสาธิตและแผนที่กล้ามเนื้อ</h3><p class="muted">' + esc(x.en) + '</p></div><button class="btn-ghost sm" data-act="exinfo" data-id="' + x.id + '" data-load="' + esc(loadLabel(sh)) + '" data-sets="' + sh.sets + '" data-reps="' + esc(sh.reps) + '" data-rest="' + e.rest + '" data-note="' + esc(e.note) + '">วิธีทำทีละขั้น</button></div>' +
    '<div class="stage"><div class="anim" data-ex="' + x.id + '" data-big="1"></div></div><details class="more"' + (window.innerWidth > 940 ? ' open' : '') + '><summary>กล้ามเนื้อที่ใช้และวิธีจับอุปกรณ์</summary><div class="dgrid' + (photoFig(x) ? '' : ' one') + '">' + photoFig(x) + '<div class="mmwrap">' + muscleMap(x) +
    '<div class="legend"><span><i style="background:var(--red)"></i>หลัก: ' + esc(x.p.join(', ')) + '</span><span><i style="background:var(--yellow)"></i>รอง: ' + esc(x.s.join(', ') || 'ไม่มี') + '</span></div></div></div><div class="grip">' + window.FIT_ANATOMY.gripHtml(x.id) + '</div></details></section>';
  const pr = dayProgress(d, cur), met = d.type === 'cardio' ? 7 : 5, kcal = Math.round(met * J.cur * (d.minutes || F.minutes) / 60 / 10) * 10;
  const inten = { beginner: 'ปานกลาง', mid: 'ปานกลางถึงสูง', adv: 'สูง' }[F.exp] || 'ปานกลาง';
  const strip = '<section class="panel strip"><div class="strip-h"><b>สัปดาห์ที่ ' + Math.min(J.week, J.totalWeeks) + ' วัน' + DAYS[S.day] + ': ' + esc(d.title) + '</b><span class="num muted" id="ptxt">ทำแล้ว ' + pr.done + ' จาก ' + pr.total + ' ท่า</span></div>' +
    '<div class="pbar"><i id="pbar" style="width:' + pr.pct + '%"></i></div><div class="stats"><div class="stat"><small>พลังงานที่ใช้โดยประมาณ</small><b class="num">' + kcal + ' กิโลแคลอรี</b></div><div class="stat"><small>เวลารวม</small><b class="num">' + (d.minutes || F.minutes) + ' นาที</b></div><div class="stat"><small>ระดับความหนัก</small><b>' + inten + '</b></div>' +
    '<div class="stat-act"><button class="btn" data-act="finish"' + (future || pr.done === pr.total ? ' disabled' : '') + '>' + (pr.done === pr.total ? 'ทำครบทุกท่าแล้ว' : 'ทำครบทุกท่า') + '</button></div></div></section>';
  const old = needsDose(plan) ? '<div class="callout blue" style="margin-bottom:14px">แผนนี้สร้างก่อนที่ AI จะกำหนดน้ำหนักและจำนวนครั้งให้แบบเจาะจง <button class="btn sm" style="margin-left:8px" data-act="review">ให้ AI กำหนดให้ครบ</button></div>' : '';
  return days + head + old + '<div class="wk"><div class="wk-l">' + active + list + '</div><div class="wk-r">' + display + strip + '</div></div>' + (d.tip ? '<div class="callout" style="margin-top:14px">' + esc(d.tip) + '</div>' : '') + why;
}

/* ---------- track view: the long-term journey ---------- */
function statusText(J) {
  const dl = thDate(parseISO(J.deadline).getTime(), true);
  switch (J.status) {
    case 'achieved': return '<b>ถึงเป้าหมายแล้ว</b> น้ำหนักตอนนี้ ' + J.cur + ' กก. ผ่านมา ' + J.week + ' สัปดาห์';
    case 'ahead': return '<b>เร็วกว่าแผน</b> ถ้าคงจังหวะนี้ จะถึงเป้าประมาณ ' + thDate(parseISO(J.projected).getTime(), true) + ' (กำหนด ' + dl + ')';
    case 'on': return '<b>เป็นไปตามแผน</b> คาดว่าจะถึงเป้าประมาณ ' + thDate(parseISO(J.projected).getTime(), true) + ' (กำหนด ' + dl + ')';
    case 'behind': return '<b>ช้ากว่าแผนเล็กน้อย</b> จังหวะตอนนี้จะถึงเป้าประมาณ ' + thDate(parseISO(J.projected).getTime(), true) + ' เลยกำหนด ' + dl + ' ยังปรับได้ ดูข้อเสนอด้านล่าง';
    case 'wrongdir': return '<b>น้ำหนักยังไม่ไปทางเป้าหมาย</b> ใน 4 สัปดาห์ล่าสุด ดูข้อเสนอด้านล่าง';
    default: return J.target != null ? 'ชั่งน้ำหนักอย่างน้อย 3 ครั้งในช่วง 1 สัปดาห์ขึ้นไป ระบบจะคาดการณ์วันถึงเป้าให้' : 'ยังไม่ได้ตั้งน้ำหนักเป้าหมาย เส้นทางนี้วัดจากเวลาและความสม่ำเสมอ แก้ข้อมูลเพื่อเพิ่มเป้าหมายได้';
  }
}
const CKQ = [['energy', 'พลังงานตลอดสัปดาห์', ['หมดแรง', 'ล้า', 'ปกติ', 'ดี', 'สดชื่นมาก']], ['sleep', 'คุณภาพการนอน', ['แย่', 'ไม่ค่อยดี', 'พอใช้', 'ดี', 'ดีมาก']], ['diet', 'กินตามแผน', ['แทบไม่ได้', 'บางมื้อ', 'ครึ่งหนึ่ง', 'เกือบทุกมื้อ', 'ครบ']]];

function tabTrack(P, M, J) {
  const F = P.form, wk = weekStart(new Date()), ck = Store.checkins(P.pid), mine = ck[wk] || {};
  const adv = adviceFor(P, M, J);
  /* journey card */
  let h = '<section class="card journey-card"><h3>เส้นทางสู่เป้าหมาย' + (P.round > 1 ? ' รอบที่ ' + P.round : '') + '</h3>' + journeyTrack(J) + '<p class="status ' + J.status + '">' + statusText(J) + '</p>';
  if (J.status === 'achieved') {
    h += '<div class="callout green sub"><b>ขอแสดงความยินดี</b> ตั้งเป้าหมายใหม่เพื่อไปต่อ หรือเข้าช่วงรักษาน้ำหนักเพื่อให้ร่างกายคงที่ ประวัติทั้งหมดยังอยู่ครบ<div class="formbar" style="margin-top:10px"><button class="btn" data-act="newround" data-mode="goal">ตั้งเป้าหมายใหม่</button><button class="btn-ghost" data-act="newround" data-mode="maintain">ช่วงรักษาน้ำหนัก</button></div></div>';
  } else {
    h += '<ul class="adv">' + adv.map(x => '<li>' + esc(x) + '</li>').join('') + '</ul>';
  }
  h += '</section>';
  /* weight chart */
  const rangeDays = { m1: 35, m3: 100, all: 99999 }[S.range] || 100;
  const lastT = parseISO(J.all[J.all.length - 1].d).getTime();
  let pts = J.all.filter(x => parseISO(x.d).getTime() >= lastT - rangeDays * DAY_MS).map(x => ({ t: parseISO(x.d).getTime(), v: x.w }));
  const opt = { label: 'น้ำหนักตามเวลา', target: J.target != null ? J.target : null };
  if (S.range === 'all') { opt.deadlineT = parseISO(J.deadline).getTime(); opt.xmax = opt.deadlineT; }
  if (J.projected && J.target != null && S.range !== 'm1') { opt.proj = [{ t: lastT, v: J.cur }, { t: parseISO(J.projected).getTime(), v: J.target }]; opt.xmax = Math.max(opt.xmax || 0, opt.proj[1].t); }
  const wChart = '<section class="card"><div class="formbar" style="justify-content:space-between;margin-bottom:8px"><h3 style="margin:0">น้ำหนักตามเวลา</h3><select id="rng" class="compact" aria-label="ช่วงเวลาของกราฟ"><option value="m1"' + (S.range === 'm1' ? ' selected' : '') + '>1 เดือน</option><option value="m3"' + (S.range === 'm3' ? ' selected' : '') + '>3 เดือน</option><option value="all"' + (S.range === 'all' ? ' selected' : '') + '>ทั้งหมด</option></select></div>' +
    lineChart(pts, opt) + '<p class="hint">' + (J.pace != null ? 'แนวโน้ม 4 สัปดาห์ล่าสุด ' + (J.pace > 0 ? '+' : '') + J.pace + ' กก./สัปดาห์ (' + (J.pacePct > 0 ? '+' : '') + J.pacePct + '% ของน้ำหนักตัว)' : 'ต้องมีข้อมูลอย่างน้อย 3 จุดใน 4 สัปดาห์เพื่อคำนวณแนวโน้ม') + '</p></section>';
  /* record forms */
  const recent = Store.weights(P.pid).slice(-6).reverse();
  const rec = '<section class="card"><h3>บันทึกน้ำหนักและสัดส่วน</h3><div class="grid2">' +
    '<div class="field"><label for="w_date">วันที่</label><input id="w_date" type="date" value="' + isoDate() + '" max="' + isoDate() + '"></div>' +
    '<div class="field"><label for="w_w">น้ำหนัก (กก.)</label><input id="w_w" type="number" inputmode="decimal" step="0.1" min="25" max="300" placeholder="' + J.cur + '"></div>' +
    '<div class="field"><label for="w_bf">% ไขมัน (ถ้าวัด)</label><input id="w_bf" type="number" inputmode="decimal" step="0.1" min="3" max="60"></div>' +
    '<div class="field"><label for="w_waist">รอบเอว (ซม.)</label><input id="w_waist" type="number" inputmode="decimal" step="0.1" min="40" max="200"></div></div>' +
    '<div class="formbar sub"><button class="btn" data-act="addweight">บันทึก</button><span class="err" id="w_err" role="alert"></span></div>' +
    (recent.length ? '<table class="table sub"><thead><tr><th>วันที่</th><th class="r">น้ำหนัก</th><th class="r">ไขมัน</th><th class="r">เอว</th><th></th></tr></thead><tbody>' + recent.map(x =>
      '<tr><td>' + fmtDate(x.d) + '</td><td class="r">' + x.w + '</td><td class="r">' + (x.bf != null ? x.bf + '%' : '-') + '</td><td class="r">' + (x.waist != null ? x.waist : '-') + '</td><td class="r"><button class="link" data-act="delweight" data-d="' + x.d + '" aria-label="ลบบันทึกวันที่ ' + fmtDate(x.d) + '">ลบ</button></td></tr>').join('') + '</tbody></table>' : '<p class="hint sub">ยังไม่มีบันทึก ชั่งตอนเช้า หลังเข้าห้องน้ำ สัปดาห์ละ 1-2 ครั้งให้ผลน่าเชื่อถือกว่าชั่งทุกวัน</p>') + '</section>';
  /* body-fat / waist trends */
  const bfPts = J.all.filter(x => x.bf != null).map(x => ({ t: parseISO(x.d).getTime(), v: x.bf }));
  const waPts = J.all.filter(x => x.waist != null).map(x => ({ t: parseISO(x.d).getTime(), v: x.waist }));
  let extra = '';
  if (bfPts.length >= 2) extra += '<section class="card"><h3>% ไขมันในร่างกาย</h3>' + lineChart(bfPts, { h: 180, label: 'เปอร์เซ็นต์ไขมัน', target: F.targetBf != null ? F.targetBf : null }) + '</section>';
  if (waPts.length >= 2) extra += '<section class="card"><h3>รอบเอว (ซม.)</h3>' + lineChart(waPts, { h: 180, label: 'รอบเอว' }) + '</section>';
  /* weekly check-in */
  const cki = '<section class="card"><h3>เช็กอินประจำสัปดาห์นี้</h3><p class="hint" style="margin-bottom:8px">ใช้เวลา 20 วินาที ข้อมูลนี้ช่วยให้ Claude ปรับแผนตอนทบทวนทุก 4 สัปดาห์</p>' +
    CKQ.map(q => '<div class="field" style="margin-bottom:8px"><span class="lbl">' + q[1] + '</span><div class="chips" role="radiogroup" aria-label="' + q[1] + '">' + q[2].map((t, i) =>
      '<label class="chip"><input type="radio" name="ck_' + q[0] + '" data-ck="' + q[0] + '" value="' + (i + 1) + '"' + (mine[q[0]] === i + 1 ? ' checked' : '') + '><span>' + (i + 1) + ' ' + t + '</span></label>').join('') + '</div></div>').join('') +
    '<div class="field"><label for="ck_note">บันทึกสั้นๆ (ไม่บังคับ)</label><input id="ck_note" type="text" maxlength="120" data-cknote="1" placeholder="เช่น ปวดเข่าเล็กน้อย, เดินทางต่างจังหวัด" value="' + esc(mine.note || '') + '"></div></section>';
  /* consistency */
  const ad = weekAdherence(P, wk), sess = Store.sessions(P.pid), allDone = Object.keys(sess).filter(d => sess[d].finished);
  let totalVol = 0; allDone.forEach(d => { totalVol += sessionVolume(sess[d]).volume; });
  const cons = '<section class="card"><h3>ความสม่ำเสมอ 16 สัปดาห์ล่าสุด</h3>' + consistencyGrid(P, 16) +
    '<div class="legend"><span><i style="background:var(--green)"></i>ทำครบ</span><span><i style="background:var(--yellow)"></i>ทำบางท่า</span><span><i style="background:var(--red-soft);border:1.5px solid var(--red)"></i>พลาดวันฝึก</span><span><i style="background:var(--line)"></i>วันพัก</span></div>' +
    '<dl class="kv"><dt>สัปดาห์นี้</dt><dd class="num">' + ad.done + ' จาก ' + ad.planned + ' วัน</dd><dt>ฝึกติดต่อกัน</dt><dd class="num">' + streakWeeks(P) + ' สัปดาห์</dd><dt>ฝึกทั้งหมด</dt><dd class="num">' + allDone.length + ' วัน</dd>' + (totalVol ? '<dt>ปริมาณยกรวม</dt><dd class="num">' + Math.round(totalVol).toLocaleString('th-TH') + ' กก.</dd>' : '') + '</dl></section>';
  /* milestones */
  let ms = '';
  if (J.target != null && J.dir) {
    ms = '<section class="card"><h3>หลักไมล์</h3><table class="table"><thead><tr><th>ช่วง</th><th class="r">น้ำหนัก</th><th>สถานะ</th></tr></thead><tbody>' + [0.25, 0.5, 0.75, 1].map(f => {
      const v = r1(J.startW + (J.target - J.startW) * f);
      const hit = J.series.find(x => J.dir < 0 ? x.w <= v + 0.01 : x.w >= v - 0.01);
      return '<tr><td>' + Math.round(f * 100) + '%</td><td class="r">' + v + '</td><td>' + (hit ? '<span class="pill r">ถึงแล้ว ' + fmtDate(hit.d) + '</span>' : 'เหลืออีก ' + r1(Math.abs(J.cur - v)) + ' กก.') + '</td></tr>';
    }).join('') + '</tbody></table></section>';
  }
  /* strength */
  const lifts = bestLifts(P.pid), lk = Object.keys(lifts).filter(id => EXMAP[id]);
  const st = lk.length ? '<section class="card"><h3>ความแข็งแรงที่เพิ่มขึ้น</h3><table class="table"><thead><tr><th>ท่า</th><th class="r">ดีที่สุด</th><th class="r">เทียบครั้งแรก</th></tr></thead><tbody>' + lk.map(id => {
    const b = lifts[id], pct = b.first ? Math.round((b.best / b.first - 1) * 100) : 0;
    return '<tr><td>' + esc(EXMAP[id].th) + '</td><td class="r">' + b.kg + ' กก. x ' + b.reps + '</td><td class="r">' + (pct > 0 ? '+' + pct + '%' : 'เริ่มต้น') + '</td></tr>';
  }).join('') + '</tbody></table></section>' : '';
  /* reviews */
  const hist = (P.planHistory || []).slice().reverse();
  const rv = '<section class="card"><h3>ทบทวนแผนกับ Claude</h3><p class="hint" style="margin-bottom:8px">ระบบส่งสรุปน้ำหนัก ความสม่ำเสมอ ท่าที่ทำแล้ว และเช็กอินให้ Claude แล้วกำหนดน้ำหนัก เซ็ต และจำนวนครั้งของบล็อกถัดไป แผนเดิมถูกเก็บเป็นประวัติ</p><p><b>' + (J.reviewDue ? 'ถึงเวลาทบทวนแล้ว' : 'ครั้งถัดไป ' + fmtDate(J.nextReview)) + '</b></p>' +
    '<button class="btn' + (J.reviewDue ? ' yellow' : '') + '" data-act="review">ทบทวนและปรับแผน</button>' +
    (hist.length ? '<table class="table sub"><thead><tr><th>วันที่</th><th>แผนเดิม</th></tr></thead><tbody>' + hist.map(x => '<tr><td>' + thDate(x.at, true) + '</td><td>' + esc(x.split || 'แผน') + ': ' + esc((x.summary || '').slice(0, 90)) + (x.plan ? '<br><button class="btn-ghost sm" data-act="restore" data-at="' + x.at + '">กลับไปใช้แผนนี้</button>' : '') + '</td></tr>').join('') + '</tbody></table>' : '') + '</section>';
  /* recent sessions */
  const rs = Object.keys(sess).filter(d => sess[d].finished || sess[d].cardio || doneIds(sess[d]).length).sort().slice(-14).reverse();
  const rsh = '<section class="card"><h3>บันทึกว่าวันไหนทำท่าอะไร</h3>' + (rs.length ? '<table class="table hist"><thead><tr><th>วันที่</th><th>ท่าที่ทำแล้ว</th></tr></thead><tbody>' + rs.map(d => {
    const names = doneIds(sess[d]).map(id => EXMAP[id].th).concat(sess[d].cardio ? ['คาร์ดิโอ / เดิน'] : []);
    return '<tr><td>' + DS[(parseISO(d).getDay() + 6) % 7] + ' ' + fmtDate(d) + '</td><td>' + (names.length ? esc(names.join(', ')) : 'ฝึกแล้ว (ไม่ได้ระบุท่า)') + (sess[d].finished ? ' <span class="pill r">ครบ</span>' : '') + '</td></tr>';
  }).join('') + '</tbody></table>' : '<p class="hint">ยังไม่มีบันทึก กด "ทำแล้ว" ที่ท่าในแผน 7 วัน แล้วรายการจะขึ้นที่นี่</p>') + '</section>';
  const used = loadsUsed(P.pid), uk = Object.keys(used);
  const lu = uk.length ? '<section class="card"><h3>น้ำหนักที่ใช้ในแต่ละท่า</h3><table class="table"><thead><tr><th>ท่า</th><th>ครั้งแรก</th><th>ล่าสุด</th></tr></thead><tbody>' + uk.map(id => {
    const L = z => loadLabel({ id: id, kg: z.w, unit: z.u }), a = used[id].first, b = used[id].last;
    return '<tr><td>' + esc(EXMAP[id].th) + '</td><td>' + esc(L(a)) + '</td><td>' + esc(L(b)) + (b.w > a.w ? ' <span class="pill r">+' + kgText(b.w - a.w) + '</span>' : '') + '</td></tr>';
  }).join('') + '</tbody></table></section>' : '';
  return h + '<div class="cols"><div>' + rsh + cons + lu + wChart + extra + st + '</div><div>' + rec + cki + ms + rv + '</div></div>';
}

/* ---------- info view ---------- */
function tabInfo(P, M, J) {
  const F = P.form, plan = P.plan, log = Store.weights(P.pid).filter(x => x.bf != null).pop();   // the newest measured % fat
  const kv = (a, b) => '<dt>' + a + '</dt><dd>' + b + '</dd>';
  const total = M.protein * 4 + M.carb * 4 + M.fat * 9 || 1;
  const pc = Math.round(M.protein * 4 / total * 100), fc = Math.round(M.fat * 9 / total * 100), cc = 100 - pc - fc;
  let tl = '';
  if (M.timeline) {
    if (M.timeline.mismatch) tl = '<div class="callout red" style="margin-bottom:14px">น้ำหนักเป้าหมายอยู่คนละทางกับเป้าหมายหลักที่เลือก ลองตรวจข้อมูลในหน้าแก้ข้อมูล</div>';
    else if (M.timeline.tooFast) tl = '<div class="callout" style="margin-bottom:14px">เป้าหมาย ' + (M.timeline.diff > 0 ? '+' : '') + M.timeline.diff + ' กก. ใน ' + F.weeks + ' สัปดาห์ ต้องเปลี่ยนประมาณ ' + Math.abs(M.timeline.perWeek) + ' กก./สัปดาห์ ซึ่งเร็วกว่าที่ปลอดภัยและยั่งยืน ควรใช้เวลาอย่างน้อย ' + M.timeline.recWeeks + ' สัปดาห์ ระบบเก็บเส้นทางตามที่ตั้งไว้ และเปลี่ยนระยะเวลาได้ในหน้าแก้ข้อมูล</div>';
  }
  const warn = (plan.safety || []).length ? '<div class="callout red" style="margin-bottom:14px"><b>ข้อควรระวัง</b><ul style="margin:6px 0 0;padding-left:20px">' + plan.safety.map(x => '<li>' + esc(x) + '</li>').join('') + '</ul></div>' : '';
  return tl + warn + '<div class="cols"><div>' +
    '<section class="card"><h3>ค่าร่างกายที่ระบบคำนวณ</h3><dl class="kv">' +
    kv('ดัชนีมวลกาย (BMI)', M.bmi + ' <span class="pill ' + (M.bmiL[1] === 'g' ? 'r' : 'c') + '">' + M.bmiL[0] + '</span> <span class="hint">เกณฑ์ชาวเอเชีย</span>') +
    kv('% ไขมัน', log ? log.bf + '% <span class="pill ' + (bfLabel(log.bf, F.sex === 'm')[1] === 'g' ? 'r' : 'c') + '">' + bfLabel(log.bf, F.sex === 'm')[0] + '</span> <span class="hint">บันทึกเมื่อ ' + fmtDate(log.d) + '</span>' : M.bf != null ? M.bf + '% <span class="pill ' + (M.bfL[1] === 'g' ? 'r' : 'c') + '">' + M.bfL[0] + '</span> <span class="hint">' + esc(M.bfSrc) + '</span>' : 'ยังไม่ทราบ (ประเมินได้ในหน้าแก้ข้อมูล)') +
    (M.lbm ? kv('มวลไร้ไขมัน', M.lbm + ' กก.') : '') + kv('พลังงานพื้นฐาน (BMR)', M.bmr.toLocaleString('th-TH') + ' กิโลแคลอรี') +
    kv('พลังงานที่ใช้จริงต่อวัน (TDEE)', M.tdee.toLocaleString('th-TH') + ' กิโลแคลอรี') + '</dl><p class="hint sub">ค่าทั้งหมดเป็นการประมาณ ปรับตามผลจริงจากน้ำหนักที่เปลี่ยนใน 3-4 สัปดาห์</p></section>' +
    '<section class="card"><h3>โภชนาการต่อวัน</h3><div class="num" style="font:600 28px var(--f-display)">' + M.kcal.toLocaleString('th-TH') + ' <small style="font-size:14px;font-weight:400" class="muted">กิโลแคลอรี</small></div>' +
    '<div class="macro" role="img" aria-label="สัดส่วนโปรตีน ' + pc + ' คาร์บ ' + cc + ' ไขมัน ' + fc + ' เปอร์เซ็นต์"><i style="width:' + pc + '%;background:var(--blue)"></i><i style="width:' + cc + '%;background:var(--yellow)"></i><i style="width:' + fc + '%;background:var(--green)"></i></div>' +
    '<table class="table"><tbody><tr><td><span class="dot" style="background:var(--blue)"></span> โปรตีน</td><td class="r">' + M.protein + ' ก.</td><td class="r muted">' + pc + '%</td></tr><tr><td><span class="dot" style="background:var(--yellow)"></span> คาร์โบไฮเดรต</td><td class="r">' + M.carb + ' ก.</td><td class="r muted">' + cc + '%</td></tr><tr><td><span class="dot" style="background:var(--green)"></span> ไขมัน</td><td class="r">' + M.fat + ' ก.</td><td class="r muted">' + fc + '%</td></tr></tbody></table>' +
    '<p class="hint sub">น้ำดื่มประมาณ ' + (M.water / 1000).toFixed(1) + ' ลิตรต่อวัน นอนอย่างน้อย 7 ชั่วโมง</p></section>' +
    ((plan.nutrition_tips || []).length ? '<section class="card"><h3>เคล็ดลับการกิน</h3><ul style="margin:0;padding-left:20px">' + plan.nutrition_tips.map(x => '<li>' + esc(x) + '</li>').join('') + '</ul></section>' : '') +
    (plan.progression ? '<section class="card"><h3>การปรับความหนักในบล็อกถัดไป</h3><p>' + esc(plan.progression) + '</p><p class="hint sub">' + esc(J.phase) + '</p></section>' : '') +
    '</div><div>' + menuCard(P, M) +
    '<section class="card"><h3>ปรับแผนด้วยคำพูดของคุณ</h3><div class="field"><label for="adj_note">บอก Claude ว่าอยากปรับอะไร</label><textarea id="adj_note" maxlength="300" placeholder="เช่น ขอวันศุกร์เป็นวันพัก, เข่าเจ็บ เลี่ยงท่าขา, อยากเน้นหลังมากขึ้น"></textarea></div><div class="formbar sub"><button class="btn" data-act="adjust">ปรับแผน</button></div></section>' +
    '<section class="card"><h3>ข้อมูลที่ตอบไว้</h3><dl class="kv">' +
    kv('เพศ / อายุ', (F.sex === 'm' ? 'ชาย' : 'หญิง') + ' ' + F.age + ' ปี') + kv('น้ำหนัก / ส่วนสูง', F.weight + ' กก. / ' + F.height + ' ซม.') + kv('ไลฟ์สไตล์', esc(LIFE[F.lifestyle].t)) +
    kv('เป้าหมาย', esc(GOALS[F.goal].t) + (F.targetWeight ? ' ถึง ' + F.targetWeight + ' กก.' : '') + ' ใน ' + F.weeks + ' สัปดาห์') + kv('แนวการฝึก', STYLES[liftFirst(F) ? 'weights' : 'mix']) + kv('ประสบการณ์', esc(EXPS[F.exp])) +
    kv('อุปกรณ์', F.equip.length ? esc(F.equip.map(k => EQUIP[k]).join(', ') + (F.dbSet ? ' (ดัมเบล ' + F.dbSet + ' กก. ต่อข้าง)' : '')) : 'น้ำหนักตัว') + kv('ข้อจำกัด', F.cond.length ? esc(F.cond.map(k => CONDS[k]).join(', ')) : 'ไม่มี') + (F.notes ? kv('หมายเหตุ', esc(F.notes)) : '') +
    kv('สร้างแผนโดย', P.planSource === 'claude' ? 'Claude' : 'แผนมาตรฐานจากระบบ') + '</dl>' +
    '<div class="formbar sub"><button class="btn-ghost" data-act="edit">แก้ข้อมูล</button><button class="btn-ghost danger" data-act="delprof">ลบโปรไฟล์นี้</button></div></section>' +
    '</div></div>';
}

/* ============================ render ============================ */
function render() {
  renderTop();
  const app = $('#app');
  let h = '';
  if (S.view === 'loading') h = '<div class="working"><div class="spin" aria-hidden="true"></div><h2>กำลังเปิดข้อมูลของคุณ</h2></div>';
  else if (S.view === 'gate' || S.view === 'home') h = viewLanding();
  else if (S.view === 'pick') h = viewPick();
  else if (S.view === 'form') h = viewForm();
  else if (S.view === 'gen') h = viewWorking();
  else if (S.view === 'ask') h = viewAsk();
  else if (S.view === 'plan') h = viewPlan();
  else if (S.view === 'work') h = viewWork();
  app.innerHTML = h;
  app.classList.toggle('land', S.view === 'gate' || S.view === 'home');
  mountAnims(app);
  if (S.view === 'form') showStep(S.step);
  const sel = $('.daybtn[aria-pressed="true"]'); if (sel) sel.parentNode.scrollLeft = sel.offsetLeft - sel.parentNode.offsetLeft - (sel.parentNode.clientWidth - sel.offsetWidth) / 2;
  if (S.timerEnd) tickTimer();
  voiceSync();
  if (S.view === 'gate' || S.view === 'home') mountHero(); else clearInterval(heroTimer);
}

/* ============================ generate ============================ */
async function generate(F, pid, note, opts) {
  opts = opts || {};
  let old = pid ? Store.profile(pid) : null;
  const M = metrics(F);
  S.view = 'gen'; S.gen = { msg: 'กำลังส่งข้อมูลให้ Claude วิเคราะห์', pct: 8, fresh: !old }; render(); window.scrollTo(0, 0);
  let plan, src = 'claude', why = '', menu = null;
  const avoid = opts.avoid != null ? opts.avoid : (old && old.menuNote) || '';
  // the same request brings a day of food, unless this is a small change to a plan that already has one
  const withMenu = !(note && old && old.menu && old.menu.note === avoid);
  try {
    const J = old ? journey(old) : null;
    const prev = old && old.plan ? (old.plan.split || 'แผนเดิม') + ': ' + String(old.plan.summary || '').slice(0, 160) : '';
    const ctx = [prev, J && old.plan ? progressSummary(old, M, J) : ''].filter(Boolean).join(' | ');
    plan = await askClaude(buildPrompt(F, M, note || (opts.review ? 'ทบทวนแผนตามผลจริงและออกแบบบล็อก 4 สัปดาห์ถัดไป' : ''), ctx, withMenu ? menuRules(F, M, avoid) : ''), {
      modelTier: 'complex', cache: false,
      onText: o => setGen('Claude กำลังเขียนแผน (' + o.text.length + ' ตัวอักษร)', Math.min(92, 12 + o.text.length / 45))
    }, { title: old ? 'ให้ Claude ปรับแผนของคุณ' : 'ให้ Claude สร้างแผนและเมนู', done: old ? 'ใช้แผนจากคำตอบนี้' : 'สร้างแผนจากคำตอบนี้', fresh: !old, again: { kind: 'plan', F: F, pid: pid || null, note: note || '', opts: opts } },
    t => {
      const raw = parseJSONText(t);
      try { menu = withMenu ? cleanMenu(raw.menu) : null; } catch (e) { menu = null; }   // the plan is still good without it
      return cleanPlan(isWeb() ? checkPlan(raw) : raw, F, old ? old.plan : null);
    });
  } catch (e) {
    if (e && e.code === 'cancelled') {   // website only: back to where the request was made
      if (S.draft && (!old || S.editPid)) S.view = 'form';
      else if (old) { S.view = 'plan'; S.tab = note ? 'info' : opts.review ? 'track' : 'plan'; }
      else S.view = 'pick';
      render(); window.scrollTo(0, 0); if (note && S.view === 'plan' && $('#adj_note')) $('#adj_note').value = note;
      return;
    }
    src = 'rule'; why = (e && (e.code || e.message)) || 'error';
    if (old && old.plan && (opts.review || note)) { // never swap a working plan for the generic one
      S.view = 'plan'; S.tab = note ? 'info' : 'plan'; render();
      if (note && $('#adj_note')) $('#adj_note').value = note;
      toast('Claude ตอบไม่ได้ในตอนนี้ (' + why + ') แผนเดิมยังอยู่ครบ ลองใหม่อีกครั้งภายหลัง', 7000);
      return;
    }
    plan = fallbackPlan(F);
  }
  const now = Date.now(), live = old && Store.profile(pid);
  if (live) old = live;   // another device may have changed it while Claude was working
  const P = old ? clone(old) : { kind: 'profile', pid: uid(), createdAt: now, startWeight: F.weight, round: 1, planHistory: [] };
  if (old && !live) P.pid = uid();   // deleted on another device meanwhile: the new plan starts its own profile
  if (old && old.plan) {
    P.planHistory = (P.planHistory || []).concat([keepPlan(old)]); P.planHistory = trimHistory(P.planHistory);
  }
  if (old && (opts.review || !note)) P.reviewedBlock = journey(old).block;
  if (opts.newRound && old) { P.round = (P.round || 1) + 1; P.createdAt = now; P.startWeight = F.weight; P.deadline = null; P.reviewedBlock = 0; }
  P.nick = F.nick; P.form = F; P.plan = plan; P.planAt = now; P.planSource = src; P.updatedAt = now; P.menuNote = avoid;
  if (menu && src === 'claude') P.menu = Object.assign(menu, { note: avoid, goalKcal: M.kcal, goalProtein: M.protein });
  Store.save('prof_' + P.pid, P);
  if (!old) lsDel(draftKey());
  S.pid = P.pid; lsSet('fit_pid', P.pid); S.wk = 0; S.exIdx = 0;
  S.view = 'plan'; S.tab = opts.tab || 'plan'; S.day = todayIdx(); S.editPid = null; S.newRound = false;
  render(); window.scrollTo(0, 0);
  if (src === 'claude' && withMenu) toast(menu ? 'ได้แผนและเมนูแล้ว ดูเมนูที่แท็บ "ร่างกายและอาหาร"' : 'ได้แผนแล้ว แต่เมนูมาไม่ครบ กด "ให้ AI จัดเมนู" ที่แท็บ "ร่างกายและอาหาร"', 6000);
  if (src === 'rule') toast('Claude ตอบไม่ได้ในตอนนี้ (' + why + ') จึงใช้แผนมาตรฐานจากระบบแทน ลองกด "ปรับแผน" อีกครั้งภายหลังได้', 7000);
}

/* ============================ actions ============================ */
function startForm(editPid, newRound) {
  const P = editPid ? Store.profile(editPid) : null;
  if (S.view !== 'form') S.from = S.view;
  S.editPid = editPid || null; S.newRound = !!newRound;
  if (P) {
    const f = clone(P.form), d = defaultDraft();
    Object.keys(d).forEach(k => { d[k] = f[k] == null ? d[k] : (Array.isArray(f[k]) ? f[k].slice() : String(f[k])); });
    if (!f.dbSet && f.dbKg) d.dbSet = '1-' + f.dbKg;   // profiles from before the list of weights
    d.avoid = P.menuNote || '';
    S.draft = d;
  } else S.draft = defaultDraft();
  S.step = 0; S.maxStep = 0;
  S.view = 'form'; render(); window.scrollTo(0, 0);
}
function openPick() { S.view = 'pick'; render(); window.scrollTo(0, 0); }
function openProfile(pid) {
  if (!Store.profile(pid)) { openPick(); return; }
  S.pid = pid; lsSet('fit_pid', pid); S.view = 'plan'; S.tab = 'plan'; S.day = todayIdx(); S.wk = 0; S.exIdx = 0; render(); window.scrollTo(0, 0);
}
function submitForm() {
  if (!S.editPid && S.step < STEPS.length - 1) { nextStep(); return; }   // Enter in a field moves on
  if (showErrors()) return;
  const r = parseDraft(S.draft);
  generate(r.F, S.editPid, '', { newRound: S.newRound, avoid: (S.draft.avoid || '').trim().slice(0, 120) });
}
function nextStep() { if (!showErrors(S.step)) showStep(S.step + 1, true); }
function estimateBF() {
  const D = S.draft, F = { sex: D.sex, height: num(D.height), waist: num(D.waist), neck: num(D.neck), hip: num(D.hip) };
  const msg = $('#bfmsg');
  if (!F.sex || !F.height || !F.waist || !F.neck || (F.sex === 'f' && !F.hip)) { msg.textContent = 'กรอกเพศ ส่วนสูง รอบเอว รอบคอ' + (F.sex === 'f' ? ' และรอบสะโพก' : '') + ' ให้ครบก่อน'; return; }
  const v = navyBF(F);
  if (v == null || v < 3 || v > 60) { msg.textContent = 'ค่าที่กรอกให้ผลที่ไม่สมเหตุสมผล ตรวจตัวเลขอีกครั้ง'; return; }
  S.draft.bf = String(r1(v)); $('#f_bf').value = S.draft.bf;
  keepDraft(); msg.textContent = 'ประเมินได้ประมาณ ' + r1(v) + '% (คลาดเคลื่อนได้ 3-4%)';
}
function addWeight() {
  const P = curP(), d = $('#w_date').value || isoDate(), w = num($('#w_w').value), bf = num($('#w_bf').value), wa = num($('#w_waist').value), err = $('#w_err');
  if (w == null || w < 25 || w > 300) { err.textContent = 'ใส่น้ำหนัก 25-300 กก.'; $('#w_w').focus(); return; }
  if (bf != null && (bf < 3 || bf > 60)) { err.textContent = '% ไขมัน 3-60'; return; }
  Store.mutMonth(P.pid, d, l => {
    l.weights = l.weights.filter(x => x.d !== d);
    const e = { d: d, w: r1(w) }; if (bf != null) e.bf = r1(bf); if (wa != null) e.waist = r1(wa);
    l.weights.push(e); l.weights.sort((a, b) => (a.d < b.d ? -1 : 1));
  });
  toast('บันทึกน้ำหนัก ' + r1(w) + ' กก. แล้ว');
  render();
}
function finishSession() {
  setDone(curP().plan.days[S.day].exercises.map(e => e.id), true);
  render();
  toast('บันทึกว่าทำครบทุกท่าแล้ว');
}

function act(a, b) {
  switch (a) {
    case 'start': openPick(); break;
    case 'askaddr': case 'askmsg': case 'asklink': case 'askretry': case 'askcopy': case 'askpaste': case 'askdone': case 'askcancel': askAct(a.slice(3)); break;
    case 'sync': case 'syncon': case 'syncenter': case 'syncyes': case 'synccopy': case 'syncoff': case 'syncwipe': case 'syncscan': case 'synctype': syncAct(a.slice(4), b); break;
    case 'home': S.view = 'home'; render(); window.scrollTo(0, 0); break;
    case 'newprof':
      if (readDraft()) confirmBox('เริ่มตอบใหม่ทั้งหมด', 'มีคำตอบที่กรอกค้างไว้ ถ้าเริ่มใหม่ คำตอบนั้นจะหายไป', 'เริ่มใหม่', () => { lsDel(draftKey()); startForm(null); });
      else startForm(null);
      break;
    case 'resume': { const d = readDraft(); startForm(null); if (d) { S.draft = d.draft; S.step = d.step; S.maxStep = d.maxStep; render(); } break; }
    case 'dropdraft': confirmBox('ลบคำตอบที่ค้างไว้', 'คำตอบที่กรอกไว้จะหายไป ไม่กระทบโปรไฟล์ที่มีอยู่', 'ลบ', () => { lsDel(draftKey()); render(); }, true); break;
    case 'fstep': showStep(+b.dataset.i, true); break;
    case 'fback': showStep(S.step - 1, true); break;
    case 'fnext': nextStep(); break;
    case 'liball': { S.libAll = true; const w = $('#libwrap'); w.innerHTML = libGrid(); mountAnims(w); break; }
    case 'week': S.wk = clamp(S.wk + +b.dataset.d, minWeek(curP()), 0); S.exIdx = 0; render(); break;
    case 'startwork': startWork(); break;
    case 'work': workAct(b.dataset.w); break;
    case 'workexit': endWork(); break;
    case 'feel': { const id = b.dataset.ex; setFeel(id, +b.dataset.v); render(); const f = $('[data-act="feel"][data-v="' + b.dataset.v + '"]'); if (f) f.focus({ preventScroll: true }); break; }
    case 'swap': swapModal(); break;
    case 'swapto': swapTo(b.dataset.ex, b.dataset.id); break;
    case 'restore': { const at = +b.dataset.at; confirmBox('กลับไปใช้แผนเดิม', 'แผนปัจจุบันจะถูกเก็บไว้ในประวัติ เปลี่ยนกลับมาได้ภายหลัง', 'ใช้แผนนี้', () => restorePlan(at)); break; }
    case 'menu': makeMenu(); break;
    case 'saveplan': savePlan(); break;
    case 'pickprof': openProfile(b.dataset.pid); break;
    case 'scroll': { const t = document.getElementById(b.dataset.to); if (t) t.scrollIntoView({ behavior: 'smooth', block: 'start' }); break; }
    case 'heroex': clearInterval(heroTimer); setHero(b.dataset.id); break;
    case 'libcat': { S.libAll = false; S.libCat = b.dataset.cat; const w = $('#libwrap'); if (w) { w.innerHTML = libGrid(); mountAnims(w); } break; }
    case 'guest': S.mode = 'guest'; openPick(); break;
    case 'cancelform': S.view = S.from === 'plan' && Store.profile(S.pid) ? 'plan' : 'pick'; S.editPid = null; S.newRound = false; render(); window.scrollTo(0, 0); break;
    case 'estbf': estimateBF(); break;
    case 'tab': S.tab = b.dataset.tab; render(); break;
    case 'day': { S.day = +b.dataset.i; S.exIdx = 0; render(); const f = $('.daybtn[aria-pressed="true"]'); if (f) f.focus({ preventScroll: true }); break; }
    case 'selex': S.exIdx = +b.dataset.i; render(); break;
    case 'prevex': S.exIdx = Math.max(0, (S.exIdx || 0) - 1); render(); break;
    case 'nextex': S.exIdx = (S.exIdx || 0) + 1; render(); break;
    case 'timer': startTimer(+b.dataset.sec || 60); break;
    case 'markdone': {
      const P = curP(), d = P.plan.days[S.day], i = clamp(S.exIdx || 0, 0, d.exercises.length - 1), e = d.exercises[i];
      const was = exDone(Store.sessions(P.pid)[dayDate(S.day)], e.id);
      setDone([e.id], !was);
      if (!was) {
        const cur = Store.sessions(P.pid)[dayDate(S.day)], left = d.exercises.map((q, n) => n).filter(n => !exDone(cur, d.exercises[n].id));
        if (left.length) { toast('บันทึก ' + EXMAP[e.id].th + ' แล้ว เหลืออีก ' + left.length + ' ท่า'); }
        else { toast('ทำครบทุกท่าแล้ว เก่งมาก'); Voice.say(['ทำครบทุกท่าแล้ว เก่งมาก']); }
      }
      render(); const f = $('[data-act="markdone"]'); if (f) f.focus({ preventScroll: true });
      break;
    }
    case 'tick': {
      const id = b.dataset.ex; setDone([id], b.getAttribute('aria-pressed') !== 'true');
      render(); const f = $('.tick[data-ex="' + id + '"]'); if (f) f.focus({ preventScroll: true });
      break;
    }
    case 'cardiodone': {
      const P = curP(), date = dayDate(S.day), d = P.plan.days[S.day];
      if (date > isoDate()) break;
      Store.mutMonth(P.pid, date, l => {
        const s = l.sessions[date] || (l.sessions[date] = { day: S.day, ex: {}, finished: false });
        s.cardio = !s.cardio;
        if (d.type === 'cardio') s.finished = s.cardio;   // rest-day walks are kept, but are not a planned session
      });
      render(); const f = $('[data-act="cardiodone"]'); if (f) f.focus({ preventScroll: true });
      break;
    }
    case 'finish': finishSession(); Voice.say(['ทำครบทุกท่าแล้ว เก่งมาก']); break;
    case 'voice': Voice.toggle().then(render); break;
    case 'readsteps': voiceSteps(); break;
    case 'calendar': calendarModal(); break;
    case 'dlcal': downloadCalendar(); break;
    case 'exinfo': exModal(b.dataset.id, b.dataset.sets ? { sets: b.dataset.sets, load: b.dataset.load, reps: b.dataset.reps, rest: b.dataset.rest, note: b.dataset.note } : null); break;
    case 'close': closeModal(); break;
    case 'modal-ok': { const f = $('#ovl')._ok; closeModal(); if (f) f(); break; }
    case 'edit': startForm(S.pid); break;
    case 'addweight': addWeight(); break;
    case 'delweight': confirmBox('ลบบันทึกน้ำหนัก', 'ลบบันทึกวันที่ ' + fmtDate(b.dataset.d) + ' ใช่หรือไม่', 'ลบ', () => { Store.mutMonth(S.pid, b.dataset.d, l => { l.weights = l.weights.filter(x => x.d !== b.dataset.d); }); render(); }, true); break;
    case 'review': { const P = curP(); generate(P.form, P.pid, '', { review: true, tab: 'plan' }); break; }
    case 'adjust': { const note = ($('#adj_note').value || '').trim(); if (!note) { $('#adj_note').focus(); toast('พิมพ์สิ่งที่อยากปรับก่อน'); return; } const P = curP(); generate(P.form, P.pid, note, { tab: 'plan' }); break; }
    case 'newround': {
      const P = curP(), J = journey(P);
      startForm(P.pid, true);
      S.draft.weight = String(J.cur);
      if (b.dataset.mode === 'maintain') { S.draft.goal = 'fit'; S.draft.targetWeight = String(J.cur); S.draft.weeks = '12'; } else S.draft.targetWeight = '';
      render(); break;
    }
    case 'delprof': {
      const P = curP();
      confirmBox('ลบโปรไฟล์ ' + P.nick, 'ลบโปรไฟล์นี้พร้อมประวัติน้ำหนักและการฝึกทั้งหมด' + (S.mode === 'web' && syncGet() ? 'จากทุกเครื่องที่ซิงก์อยู่' : '') + ' ไม่สามารถกู้คืนได้', 'ลบโปรไฟล์', async () => {
        await Store.removeProfile(P.pid);
        S.pid = null; openPick();
      }, true);
      break;
    }
  }
}

/* ============================ events ============================ */
document.addEventListener('click', e => {
  const b = e.target.closest('[data-act]');
  if (b) { if (b.dataset.act !== 'asklink' || linkBeside()) e.preventDefault(); act(b.dataset.act, b); return; }
  if (e.target.id === 'ovl') closeModal();
});
document.addEventListener('keydown', e => { if (e.key === 'Escape') closeModal(); });
document.addEventListener('submit', e => { if (e.target.id === 'pf') { e.preventDefault(); submitForm(); } });
document.addEventListener('input', e => {
  const t = e.target;
  if (t.dataset && t.dataset.k && S.draft) { S.draft[t.dataset.k] = t.value; keepDraft(); goalHint(); }
});
document.addEventListener('change', e => {
  const t = e.target, d = t.dataset || {};
  if (t.id === 'profsel') {
    if (t.value === '__new') startForm(null);
    else if (t.value === '__pick') openPick();
    else openProfile(t.value);
    return;
  }
  if (t.id === 'rng') { S.range = t.value; render(); return; }
  if (d.k && S.draft) {
    S.draft[d.k] = t.value;
    if (d.k === 'sex') { const w = $('[data-f="hipwrap"]'); if (w) w.hidden = t.value !== 'f'; }
    keepDraft(); goalHint(); return;
  }
  if (d.multi && S.draft) {
    const arr = S.draft[d.multi], i = arr.indexOf(t.value);
    if (t.checked && i < 0) arr.push(t.value); else if (!t.checked && i >= 0) arr.splice(i, 1);
    keepDraft();
    if (d.multi === 'cond') {
      const bad = ['heart', 'pregnant', 'surgery'].some(k => arr.indexOf(k) >= 0), w = $('#condwarn');
      if (w) { w.className = bad ? 'callout red sub' : ''; w.textContent = bad ? 'ควรปรึกษาแพทย์ก่อนเริ่มโปรแกรมนี้ แผนที่ได้จะลดความหนักลงและเป็นเพียงข้อมูลทั่วไป' : ''; }
    }
    return;
  }
  if (d.ck || d.cknote) {
    const P = curP(), wk = weekStart(new Date());
    Store.mutMonth(P.pid, wk, l => {
      const c = l.checkins[wk] || (l.checkins[wk] = {});
      if (d.ck) c[d.ck] = +t.value; else c.note = t.value.slice(0, 120);
    });
    toast('บันทึกเช็กอินแล้ว', 1800);
  }
});

// charts are drawn for the window width, so redraw them when a phone is turned
let lastW = window.innerWidth;
window.addEventListener('resize', () => { const w = window.innerWidth; if (w === lastW) return; const small = Math.min(w, lastW) < 640; lastW = w; if (small && S.view === 'plan' && S.tab === 'track' && !editingNow() && $('#ovl').hidden) render(); });

/* ============================ boot ============================ */
function afterLoad(hot) {
  const ps = Store.profiles();
  const want = (hot && hot.pid) || lsGet('fit_pid');
  S.pid = ps.some(p => p.pid === want) ? want : (ps[0] ? ps[0].pid : null);
  if (hot && hot.view === 'form' && hot.draft) { S.draft = hot.draft; S.editPid = hot.editPid || null; S.step = hot.step || 0; S.maxStep = hot.maxStep || 0; S.view = 'form'; }
  else if (hot && hot.view === 'plan' && S.pid) S.view = 'plan';   // the page was swapped under an open plan
  else S.view = ps.length ? 'pick' : 'home';
  if (hot && hot.tab) S.tab = hot.tab;
  render();
}
function subscribe(hot) {
  let first = true;
  const timer = setTimeout(() => { if (first) toast('เชื่อมต่อข้อมูลช้ากว่าปกติ รอสักครู่', 6000); }, 10000);
  Store.db.collection('data/users/' + Store.uid).onSnapshot(snap => {
    const docs = {};
    snap.docs.forEach(d => { docs[d.id] = d.data(); });
    Object.keys(Store.queue).forEach(id => { const q = Store.queue[id]; if ((q.running || q.next) && Store.docs[id]) docs[id] = Store.docs[id]; });
    Store.docs = docs;
    if (first) { first = false; clearTimeout(timer); S.mode = 'ready'; afterLoad(hot); return; }
    if (!snap.metadata.hasPendingWrites && !editingNow() && (S.view === 'pick' || (S.view === 'plan' && curP())) && $('#ovl').hidden) render();
  }, () => {
    clearTimeout(timer);
    if (first) { first = false; S.mode = 'gate'; S.view = 'gate'; render(); }
    else toast('การเชื่อมต่อข้อมูลหลุด ลองเปิดหน้านี้ใหม่', 6000);
  });
}
async function boot(hot) {
  if (isWeb()) { startWeb(hot); return; }
  render();
  const res = await Promise.all([withTimeout(useCap('user'), 8000), withTimeout(useCap('db'), 8000)]);
  const user = res[0], db = res[1];
  if (user) {
    try { Store.uid = await user.id(); } catch (e) { Store.uid = null; }
    try { const ps = await user.profiles([Store.uid]); S.name = (ps && ps[Store.uid] && ps[Store.uid].name) || ''; } catch (e) { /* name is optional */ }
  }
  if (db && Store.uid) { Store.db = db; S.mode = 'loading'; subscribe(hot); }
  else { S.mode = 'gate'; S.view = 'gate'; render(); }
}
if (HOT && HOT.snapshot) HOT.snapshot(() => ({ draft: S.view === 'form' ? S.draft : null, step: S.step, maxStep: S.maxStep, view: S.view === 'form' ? 'form' : S.view === 'plan' || S.view === 'work' ? 'plan' : null, editPid: S.editPid, pid: S.pid, tab: S.tab }));
if (HOT && HOT.ready) HOT.ready(d => boot(d || {})); else boot((HOT && HOT.data) || {});
