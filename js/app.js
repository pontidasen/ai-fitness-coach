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
Store.onFail = () => toast(Store.local ? tr('บันทึกไม่สำเร็จ พื้นที่เก็บข้อมูลของเบราว์เซอร์เต็มหรือถูกปิดอยู่', 'Could not save. This browser\'s storage is full or turned off.') : tr('บันทึกไม่สำเร็จ ตรวจอินเทอร์เน็ตแล้วลองอีกครั้ง', 'Could not save. Check your internet and try again.'), 5000);
const editingNow = () => { const a = document.activeElement; return !!(a && /^(INPUT|TEXTAREA|SELECT)$/.test(a.tagName) && $('#app').contains(a)); };

/* ============================ top bar ============================ */
function renderTop() {
  const ps = Store.profiles();
  let h = '';
  // changing language reloads the page, so it is not offered while something is running
  $('#lang').hidden = !!S.menuBusy || ['work', 'gen', 'ask', 'loading'].indexOf(S.view) >= 0;
  document.body.classList.toggle('inapp', S.view !== 'gate' && S.view !== 'home');
  if (S.view === 'gate' || S.view === 'home') {
    h = '<nav class="lnav" aria-label="' + tr('เมนูหลัก', 'Main menu') + '"><button class="lk" data-act="scroll" data-to="how">' + tr('วิธีทำงาน', 'How it works') + '</button><button class="lk" data-act="scroll" data-to="lib">' + tr('คลังท่า', 'Exercises') + '</button><button class="lk" data-act="scroll" data-to="faq">' + tr('คำถามที่พบบ่อย', 'FAQ') + '</button></nav>' +
      (S.mode === 'ready' ? '<span class="acct"><span class="dot"></span><b>' + esc(S.name || tr('บัญชี Claude', 'Claude account')) + '</b></span>' : '') +
      '<button class="btn sm" data-act="' + (S.mode === 'gate' ? 'guest' : 'start') + '">' + (S.mode === 'gate' ? tr('ลองใช้ก่อน', 'Try it first') : S.mode === 'web' ? tr('เริ่มใช้งาน', 'Get started') : tr('เข้าสู่ระบบ', 'Sign in')) + '</button>';
    $('#topctl').innerHTML = h; return;
  }
  if (S.view === 'plan' && ps.length) {
    h += '<label class="sr" for="profsel">' + tr('เลือกโปรไฟล์ฟิตเนส', 'Choose a fitness profile') + '</label><select id="profsel" class="compact">' +
      ps.map(p => '<option value="' + esc(p.pid) + '"' + (p.pid === S.pid ? ' selected' : '') + '>' + esc(p.nick) + '</option>').join('') +
      '<option value="__pick">' + tr('หน้าเลือกโปรไฟล์', 'Profile page') + '</option><option value="__new">' + tr('+ เพิ่มโปรไฟล์ใหม่', '+ Add a profile') + '</option></select>';
  }
  if (S.mode === 'ready') h += '<span class="acct"><span class="dot"></span><span class="lg">' + tr('บัญชี Claude:', 'Claude account:') + '</span> <b>' + esc(S.name || tr('ของคุณ', 'yours')) + '</b></span>';
  else if (S.mode === 'web') h += syncCan() ? syncTop() : '<span class="acct"><span class="dot"></span>' + tr('เก็บในเครื่องนี้', 'Saved on this device') + '</span>';
  else if (S.mode === 'guest') h += '<span class="acct"><span class="dot off"></span>' + tr('โหมดทดลอง', 'Trial mode') + '<span class="lg">' + tr(' ข้อมูลไม่ถูกบันทึก', ', nothing is saved') + '</span></span>';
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
  openModal('<div class="modal-h"><h2 id="mt">' + esc(title) + '</h2></div><p>' + esc(msg) + '</p><div class="formbar sub"><button class="btn ' + (danger ? 'red' : '') + '" data-act="modal-ok">' + esc(okLabel) + '</button><button class="btn-ghost" data-act="close">' + tr('ยกเลิก', 'Cancel') + '</button></div>');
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
  const chips = x.p.map(m => '<span class="m p">' + esc(mus(m)) + '</span>').join('') + x.s.map(m => '<span class="m s">' + esc(mus(m)) + '</span>').join('');
  openModal(
    '<div class="modal-h"><div><h2 id="mt">' + esc(x.th) + '</h2><small>' + tr(esc(x.en) + ' กลุ่มท่า', 'Group: ') + esc(mus(x.cat)) + '</small></div><button class="btn-ghost sm" data-act="close">' + tr('ปิด', 'Close') + '</button></div>' +
    '<div class="stage"><div class="anim" data-ex="' + x.id + '" data-big="1"></div></div><div class="dgrid' + (photoFig(x) ? '' : ' one') + '">' + photoFig(x) + '<div class="mmwrap">' + muscleMap(x) + '</div></div>' +
    '<div class="legend"><span><i style="background:var(--red)"></i>' + tr('กล้ามเนื้อหลักที่ทำงาน', 'Main muscles') + '</span><span><i style="background:var(--yellow)"></i>' + tr('กล้ามเนื้อรองที่ช่วย', 'Assisting muscles') + '</span></div>' +
    (rx ? '<div class="callout blue"><b>' + tr('ในแผนของคุณ', 'In your plan') + '</b> ' + esc(rx.sets) + tr(' เซ็ต × ', ' ' + plural(rx.sets, 'set') + ' × ') + esc(repsLabel(rx.reps)) + (rx.load ? ' ' + esc(rx.load) : '') + tr(' พัก ', ', rest ') + esc(rx.rest) + tr(' วินาที', ' sec') + (rx.note ? '<br>' + esc(rx.note) : '') + '</div>' : '') +
    '<div class="mus" style="margin-top:10px">' + chips + '</div>' +
    '<div class="grip">' + window.FIT_ANATOMY.gripHtml(x.id) + '</div><div class="two"><div><h4>' + tr('วิธีทำทีละขั้น', 'Step by step') + '</h4><ol>' + x.steps.map(s => '<li>' + esc(s) + '</li>').join('') + '</ol></div>' +
    '<div><h4>' + tr('เคล็ดลับ', 'Tips') + '</h4><ul>' + x.tips.map(s => '<li>' + esc(s) + '</li>').join('') + '</ul><h4>' + tr('ข้อผิดพลาดที่พบบ่อย', 'Common mistakes') + '</h4><ul>' + x.mistakes.map(s => '<li>' + esc(s) + '</li>').join('') + '</ul></div></div>' +
    '<p class="hint sub">' + tr('ใช้แถบเลื่อนใต้ภาพเพื่อดูช่วงกลางของการเคลื่อนไหว ถ้าเจ็บแปลบให้หยุดทันที', 'Use the slider under the picture to see the middle of the movement. Stop at once if you feel sharp pain.') + '</p>'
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
const FLOW = [tr('เชื่อมต่อ Claude', 'Connect Claude'), tr('เข้าสู่ระบบ', 'Sign in'), tr('ตอบคำถาม', 'Answer questions'), tr('แผนของคุณ', 'Your plan')], FLOW_WEB = [tr('เลือกโปรไฟล์', 'Choose profile'), tr('ตอบคำถาม', 'Answer questions'), tr('ถาม Claude', 'Ask Claude'), tr('แผนของคุณ', 'Your plan')];
function flowBar(cur) {   // the website starts at the profile page, so its steps sit one place earlier
  const web = S.mode === 'web'; if (web) cur--;
  return '<ol class="flow" aria-label="' + tr('ขั้นตอน', 'Steps') + '">' + (web ? FLOW_WEB : FLOW).map((t, i) => {
    const n = i + 1, off = n === 1 && S.mode === 'guest', done = n < cur && !off;
    return '<li class="' + (n === cur ? 'on' : done ? 'done' : '') + '"' + (n === cur ? ' aria-current="step"' : '') + '><i aria-hidden="true">' + (done ? '✓' : n) + '</i><span>' + (off ? tr('โหมดทดลอง', 'Trial mode') : t) + (done ? '<span class="sr">' + tr(' เสร็จแล้ว', ' done') + '</span>' : '') + '</span></li>';
  }).join('') + '</ol>';
}
function viewPick() {
  const ps = Store.profiles(), last = lsGet('fit_pid');
  return flowBar(2) + '<div class="page-h"><div><h1>' + (ps.length ? tr('วันนี้ใครจะฝึก', 'Who is training today?') : tr('สร้างโปรไฟล์แรกของคุณ', 'Create your first profile')) + '</h1><p>' +
    (ps.length ? tr('เลือกโปรไฟล์เพื่อเปิดแผน หรือสร้างโปรไฟล์ใหม่ให้คนในบ้าน', 'Choose a profile to open its plan, or create one for someone else at home') : tr('ตอบคำถามประมาณ 3 นาที แล้ว AI จะวิเคราะห์และออกแบบแผนให้', 'Answer questions for about 3 minutes, and AI will analyse them and design your plan')) + '</p></div></div>' +
    (readDraft() ? '<div class="callout blue resume"><b>' + tr('ตอบคำถามค้างไว้', 'Unfinished answers') + (readDraft().draft.nick ? ' (' + esc(readDraft().draft.nick) + ')' : '') + '</b><div class="formbar"><button class="btn" data-act="resume">' + tr('ทำต่อ', 'Continue') + '</button><button class="btn-ghost" data-act="dropdraft">' + tr('ลบทิ้ง', 'Discard') + '</button></div></div>' : '') +
    '<div class="who">' + ps.map((p, i) => {
      const J = journey(p), d = p.plan.days[todayIdx()], goal = GOALS[p.form.goal];
      return '<button class="who-i" data-act="pickprof" data-pid="' + esc(p.pid) + '"><span class="who-a c' + (i % 4) + '" aria-hidden="true">' + esc(Array.from(String(p.nick).replace(/^[เแโใไ]/, '') || '?')[0]) + '</span>' +
        '<span class="who-t"><b>' + esc(p.nick) + '</b><span>' + esc(goal ? goal.t : '') + tr(' · สัปดาห์ที่ ', ' · Week ') + J.week + tr(' จาก ', ' of ') + J.totalWeeks + '</span>' +
        (d ? '<span>' + tr('วันนี้: ', 'Today: ') + esc(d.type === 'rest' ? tr('พักเต็มวัน', 'Full rest day') : d.focus || d.title) + '</span>' : '') + '</span>' +
        (p.pid === last && ps.length > 1 ? '<span class="pill s">' + tr('ใช้ล่าสุด', 'Last used') + '</span>' : '') + '</button>';
    }).join('') +
    '<button class="who-i new" data-act="newprof"><span class="who-a" aria-hidden="true">+</span><span class="who-t"><b>' + tr('สร้างโปรไฟล์ใหม่', 'Create a new profile') + '</b><span>' + tr('ตอบคำถามเพื่อให้ AI ออกแบบแผน', 'Answer questions so AI can design a plan') + '</span></span></button></div>' + syncCard(ps) +
    '<p class="sub"><button class="btn-ghost" data-act="home">' + tr('ดูแนะนำเว็บและคลังท่า', 'About this site and exercise library') + '</button></p>';
}

/* ============================ step 3: the questions, one group at a time ============================ */
const STEPS = [tr('ร่างกาย', 'Body'), tr('ไลฟ์สไตล์', 'Lifestyle'), tr('เป้าหมาย', 'Goal'), tr('เวลา', 'Time'), tr('อุปกรณ์', 'Equipment'), tr('สุขภาพ', 'Health')];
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
  w.textContent = bad ? tr('เลือกเป้าหมาย "', 'Your goal is "') + GOALS[D.goal].t + tr('" แต่น้ำหนักเป้าหมาย', '", but your target weight is ') + (to < now ? tr('น้อยกว่า', 'below') : tr('มากกว่า', 'above')) + tr('น้ำหนักตอนนี้ (', ' your current weight (') + now + tr(' กก.) ตรวจอีกครั้ง หรือเว้นน้ำหนักเป้าหมายว่างไว้', ' kg). Check it again, or leave the target weight empty.') : '';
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
  $('#formerr').textContent = tr('ตรวจ ', 'Fields to check: ') + keys.filter(k => stepOf(k) === S.step).length + tr(' ช่องที่ยังไม่ครบ', '');
  const el = $('[data-f="' + first + '"] input, [data-f="' + first + '"] select'); if (el) el.focus();
  return first;
}

function viewForm() {
  const D = S.draft, editing = !!S.editPid;
  const title = S.newRound ? tr('ตั้งเป้าหมายรอบใหม่', 'Set a new goal') : editing ? tr('แก้ข้อมูลและสร้างแผนใหม่', 'Edit answers and make a new plan') : tr('สร้างโปรไฟล์ฟิตเนส', 'Create a fitness profile');
  const weeks = { 4: tr('4 สัปดาห์', '4 weeks'), 8: tr('8 สัปดาห์', '8 weeks'), 12: tr('12 สัปดาห์ (3 เดือน)', '12 weeks (3 months)'), 16: tr('16 สัปดาห์', '16 weeks'), 24: tr('24 สัปดาห์ (6 เดือน)', '24 weeks (6 months)'), 36: tr('36 สัปดาห์', '36 weeks'), 52: tr('52 สัปดาห์ (1 ปี)', '52 weeks (1 year)') };
  return (editing ? '' : flowBar(3)) + '<div class="page-h"><div><h1>' + title + '</h1><p>' + tr('ยิ่งตอบละเอียด แผนยิ่งตรงกับตัวคุณ ช่องที่ไม่ทราบเว้นว่างได้', 'The more you tell us, the better the plan fits you. Leave anything you do not know empty.') + '</p></div></div>' +
    '<div class="fsteps" role="group" aria-label="' + tr('หมวดคำถาม', 'Question groups') + '">' + STEPS.map((t, i) => '<button type="button" class="fstep" data-act="fstep" data-i="' + i + '"><i>' + (i + 1) + '</i><span>' + t + '</span></button>').join('') + '</div>' +
    '<form class="form" id="pf" novalidate>' +
    '<fieldset><legend><span class="n">1</span>' + tr('ข้อมูลร่างกาย', 'Your body') + '</legend><div class="grid2">' +
    fld('nick', tr('ชื่อโปรไฟล์', 'Profile name'), '<input id="f_nick" data-k="nick" type="text" maxlength="30" placeholder="' + tr('เช่น ฉัน, พี่เอ', 'e.g. Me, Alex') + '" value="' + esc(D.nick) + '">') +
    fld('sex', tr('เพศ', 'Sex'), chips('sex', { m: tr('ชาย', 'Male'), f: tr('หญิง', 'Female') }, D.sex, tr('เพศ', 'Sex')), tr('ใช้คำนวณพลังงานที่ร่างกายใช้', 'Used to work out how much energy your body uses')) + '</div>' +
    '<div class="grid3 sub">' + fld('age', tr('อายุ (ปี)', 'Age (years)'), numIn('age', '30', 14, 80, 1)) + fld('weight', tr('น้ำหนัก (กก.)', 'Weight (kg)'), numIn('weight', '70', 30, 250, 0.1)) + fld('height', tr('ส่วนสูง (ซม.)', 'Height (cm)'), numIn('height', '170', 120, 230, 0.1)) + '</div>' +
    '<div class="sub">' + fld('bf', tr('% ไขมันในร่างกาย (ถ้าทราบ)', 'Body fat % (if known)'), numIn('bf', tr('เช่น 24', 'e.g. 24'), 3, 60, 0.1), tr('จากเครื่องวัด InBody หรือเครื่องชั่งอัจฉริยะ ถ้าไม่ทราบให้ประเมินด้านล่าง', 'From an InBody test or a smart scale. If you do not know it, estimate it below.')) + '</div>' +
    '<details class="sub"><summary>' + tr('ประเมิน % ไขมันจากรอบเอวและรอบคอ (วิธี US Navy)', 'Estimate body fat % from waist and neck (US Navy method)') + '</summary><div class="grid3 sub">' +
    fld('waist', tr('รอบเอว (ซม.)', 'Waist (cm)'), numIn('waist', '82', 40, 200, 0.1), tr('วัดระดับสะดือ', 'Measure at the navel')) + fld('neck', tr('รอบคอ (ซม.)', 'Neck (cm)'), numIn('neck', '37', 20, 70, 0.1)) +
    '<div data-f="hipwrap"' + (D.sex === 'f' ? '' : ' hidden') + '>' + fld('hip', tr('รอบสะโพก (ซม.)', 'Hips (cm)'), numIn('hip', '95', 50, 200, 0.1), tr('เฉพาะเพศหญิง', 'Women only')) + '</div></div>' +
    '<div class="est"><button type="button" class="btn-ghost" data-act="estbf">' + tr('ประเมิน % ไขมัน', 'Estimate body fat %') + '</button><span id="bfmsg" class="hint" aria-live="polite"></span></div></details></fieldset>' +

    '<fieldset><legend><span class="n">2</span>' + tr('ไลฟ์สไตล์', 'Lifestyle') + '</legend>' +
    fld('lifestyle', tr('ชีวิตประจำวันของคุณเป็นแบบไหน', 'What is your daily life like?'), '<select id="f_lifestyle" data-k="lifestyle">' + Object.keys(LIFE).map(k => '<option value="' + k + '"' + (D.lifestyle === k ? ' selected' : '') + '>' + esc(LIFE[k].t) + '</option>').join('') + '</select>') +
    '<div class="sub field"><span class="lbl">' + tr('ชั่วโมงนอนต่อคืน', 'Hours of sleep per night') + '</span>' + chips('sleep', SLEEP, D.sleep, tr('ชั่วโมงนอน', 'Hours of sleep')) + '</div>' +
    '<div class="sub field"><span class="lbl">' + tr('ระดับความเครียดช่วงนี้', 'Stress level lately') + '</span>' + chips('stress', STRESS, D.stress, tr('ความเครียด', 'Stress')) + '</div></fieldset>' +

    '<fieldset><legend><span class="n">3</span>' + tr('เป้าหมาย', 'Goal') + '</legend>' +
    '<div class="goals" role="radiogroup" aria-label="' + tr('เป้าหมายหลัก', 'Main goal') + '">' + Object.keys(GOALS).map(k =>
      '<label class="goal"><input type="radio" name="r_goal" data-k="goal" value="' + k + '"' + (D.goal === k ? ' checked' : '') + '><span><b>' + esc(GOALS[k].t) + '</b><small>' + esc(GOALS[k].d) + '</small></span></label>').join('') + '</div>' +
    '<div class="sub field"><span class="lbl">' + tr('แนวการฝึก', 'Training style') + '</span>' + chips('style', STYLES, D.style, tr('แนวการฝึก', 'Training style')) + '<span class="hint">' + tr('เน้นเวท: ทุกวันฝึกใช้ท่าเวทเป็นหลัก วันอื่นพักหรือเดินเบาๆ', 'Weights first: every training day is built on weights. Other days are for rest or an easy walk.') + '</span></div>' +
    '<div class="grid3 sub">' + fld('targetWeight', tr('น้ำหนักเป้าหมาย (กก.)', 'Target weight (kg)'), numIn('targetWeight', tr('ไม่บังคับ', 'Optional'), 30, 250, 0.1), tr('ใส่แล้วระบบจะวาดเส้นทางและคาดการณ์วันถึงเป้า', 'Fill this in to see your route and a predicted finish date')) +
    fld('targetBf', tr('% ไขมันเป้าหมาย', 'Target body fat %'), numIn('targetBf', tr('ไม่บังคับ', 'Optional'), 4, 50, 0.1)) +
    fld('weeks', tr('ระยะเวลา', 'Timeframe'), '<select id="f_weeks" data-k="weeks">' + Object.keys(weeks).map(k => '<option value="' + k + '"' + (String(D.weeks) === k ? ' selected' : '') + '>' + weeks[k] + '</option>').join('') + '</select>', tr('ระยะยาวได้ ระบบแบ่งเป็นบล็อกละ 4 สัปดาห์', 'Long goals are fine. The app splits them into 4-week blocks.')) + '</div><div id="goalwarn" role="status"></div>' +
    '<div class="sub field"><span class="lbl">' + tr('อยากเน้นส่วนไหนเป็นพิเศษ', 'Areas you want to focus on') + '</span>' + multi('focus', FOCUS, D.focus) + '</div></fieldset>' +

    '<fieldset><legend><span class="n">4</span>' + tr('เวลาและประสบการณ์', 'Time and experience') + '</legend>' +
    '<div class="field"><span class="lbl">' + tr('ประสบการณ์ออกกำลังกาย', 'Training experience') + '</span>' + chips('exp', EXPS, D.exp, tr('ประสบการณ์', 'Experience')) + '</div>' +
    '<div class="sub field"><span class="lbl">' + tr('ฝึกได้กี่วันต่อสัปดาห์', 'Training days per week') + '</span>' + chips('days', { 2: tr('2 วัน', '2 days'), 3: tr('3 วัน', '3 days'), 4: tr('4 วัน', '4 days'), 5: tr('5 วัน', '5 days'), 6: tr('6 วัน', '6 days') }, D.days, tr('จำนวนวันฝึก', 'Number of training days')) + '</div>' +
    '<div class="sub field"><span class="lbl">' + tr('เวลาต่อวัน', 'Time per day') + '</span>' + chips('minutes', { 30: tr('30 นาที', '30 min'), 45: tr('45 นาที', '45 min'), 60: tr('60 นาที', '60 min'), 75: tr('75 นาที', '75 min') }, D.minutes, tr('เวลาต่อวัน', 'Time per day')) + '</div></fieldset>' +

    '<fieldset><legend><span class="n">5</span>' + tr('อุปกรณ์ที่มีตอนนี้', 'Equipment you have now') + '</legend>' +
    '<p class="hint" style="margin-bottom:8px">' + tr('ถ้าจะเน้นเวท ควรมีดัมเบล บาร์เบล หรือเคตเทิลเบลอย่างน้อยหนึ่งอย่าง ไม่เลือกอะไรเลยแปลว่าใช้น้ำหนักตัวอย่างเดียว', 'For weights first, you need at least one of dumbbells, a barbell or kettlebells. If you choose nothing, the plan uses body weight only.') + '</p>' + multi('equip', EQUIP, D.equip) +
    '<div class="sub grid2">' + fld('dbSet', tr('ดัมเบลที่มี (กก. ต่อข้าง)', 'Dumbbells you have (kg per hand)'), '<input id="f_dbSet" data-k="dbSet" type="text" maxlength="60" placeholder="' + tr('เช่น 5, 10 หรือ 2-20', 'e.g. 5, 10 or 2-20') + '" value="' + esc(D.dbSet) + '">', tr('มีหลายขนาดให้คั่นด้วยจุลภาค ถ้าเป็นแบบปรับน้ำหนักได้ใส่เป็นช่วง เช่น 2-20 ระบบจะเลือกน้ำหนักให้แต่ละท่า', 'Separate several sizes with commas. For adjustable dumbbells enter a range, such as 2-20. The app picks the weight for each exercise.')) + '</div></fieldset>' +

    '<fieldset><legend><span class="n">6</span>' + tr('สุขภาพและข้อจำกัด', 'Health and limits') + '</legend>' + multi('cond', CONDS, D.cond) +
    (D.cond.indexOf('heart') >= 0 || D.cond.indexOf('pregnant') >= 0 || D.cond.indexOf('surgery') >= 0 ? '<div class="callout red sub" id="condwarn">' + tr('ควรปรึกษาแพทย์ก่อนเริ่มโปรแกรมนี้ แผนที่ได้จะลดความหนักลงและเป็นเพียงข้อมูลทั่วไป', 'See your doctor before starting this program. Your plan will be made lighter and is general information only.') + '</div>' : '<div id="condwarn"></div>') +
    '<div class="sub field"><label for="f_notes">' + tr('บาดเจ็บ ท่าที่เลี่ยง หรือสิ่งที่อยากบอกโค้ช', 'Injuries, moves to avoid, or anything to tell your coach') + '</label><textarea id="f_notes" data-k="notes" maxlength="300" placeholder="' + tr('เช่น เคยเอ็นไหล่อักเสบ, ไม่ชอบวิ่ง, ทำงานกะดึก', 'e.g. past shoulder tendinitis, dislike running, work night shifts') + '">' + esc(D.notes) + '</textarea></div>' +
    '<div class="sub field"><label for="f_avoid">' + tr('แพ้อาหารหรือไม่กินอะไร', 'Food allergies or foods you do not eat') + '</label><input id="f_avoid" type="text" data-k="avoid" maxlength="120" placeholder="' + tr('เช่น แพ้กุ้ง ไม่กินเนื้อวัว', 'e.g. allergic to shrimp, no beef') + '" value="' + esc(D.avoid || '') + '"><p class="hint">' + tr('ใช้จัดเมนูตัวอย่างที่มาพร้อมแผน ถ้าไม่มีให้เว้นว่าง', 'Used for the sample menu that comes with your plan. Leave empty if none.') + '</p></div></fieldset>' +
    '<div class="formbar formnav"><button type="button" class="btn-ghost" id="fback" data-act="fback">' + tr('ย้อนกลับ', 'Back') + '</button><button type="button" class="btn' + (editing ? '-ghost' : '') + '" id="fnext" data-act="fnext">' + tr('ถัดไป', 'Next') + '</button><button class="btn" id="fsend" type="submit">' + (editing ? tr('สร้างแผนใหม่ด้วย Claude', 'Make a new plan with Claude') : tr('ให้ Claude สร้างแผนและเมนู', 'Ask Claude for a plan and menu')) + '</button><button type="button" class="btn-ghost" data-act="cancelform">' + (editing ? tr('ยกเลิก', 'Cancel') : tr('ออก', 'Exit')) + '</button><span class="hint" id="formerr" role="alert"></span></div>' +
    '</form>';
}

function viewWorking() {
  return (S.gen.fresh ? flowBar(3) : '') + '<div class="working"><div class="spin" aria-hidden="true"></div><h2>' + tr('กำลังออกแบบแผนของคุณ', 'Designing your plan') + '</h2><p class="muted" id="genmsg">' + esc(S.gen.msg) + '</p><div class="bar" aria-hidden="true"><i id="genbar" style="width:' + S.gen.pct + '%"></i></div>' +
    '<p class="hint sub">' + tr('ใช้เวลาประมาณ 20-60 วินาที ครั้งแรกระบบจะขออนุญาตให้ Claude ทำงานในหน้านี้', 'This takes about 20-60 seconds. The first time, you will be asked to let Claude work on this page.') + '</p></div>';
}
function setGen(msg, pct) {
  S.gen = { msg: msg, pct: pct };
  const m = $('#genmsg'), b = $('#genbar');
  if (m) m.textContent = msg; if (b) b.style.width = pct + '%';
}

/* ---------- plan view ---------- */
function typeLabel(t) { return { strength: [tr('ฝึกกล้ามเนื้อ', 'Strength'), 's'], cardio: [tr('คาร์ดิโอ', 'Cardio'), 'c'], rest: [tr('พัก', 'Rest'), 'r'], active_rest: [tr('เดินเบาและยืดเหยียด', 'Easy walk and stretching'), 'r'] }[t] || [tr('พัก', 'Rest'), 'r']; }

function viewPlan() {
  const P = curP(); if (!P) return viewLanding();
  const F = P.form, M = metrics(F), J = journey(P);
  const tabs = [['plan', tr('แผน 7 วัน', '7-day plan')], ['track', tr('ความคืบหน้า', 'Progress')], ['info', tr('ร่างกายและอาหาร', 'Body and food')]];
  const dchg = J.change === 0 ? tr('ยังไม่เปลี่ยน', 'No change yet') : (J.change > 0 ? '+' : '') + J.change + tr(' กก. จากตอนเริ่ม', ' kg since the start');
  const tiles = '<div class="tiles">' +
    '<div class="tile"><div class="v">' + Math.min(J.week, J.totalWeeks) + '<small> / ' + J.totalWeeks + tr(' สัปดาห์', ' weeks') + '</small></div><div class="l">' + tr('ความคืบหน้าตามเวลา', 'Progress over time') + '</div><div class="d muted">' + tr('บล็อกที่ ', 'Block ') + J.block + tr(' สัปดาห์ที่ ', ', week ') + J.blockWeek + tr(' ของ 4', ' of 4') + '</div></div>' +
    '<div class="tile y"><div class="v">' + J.cur + '<small>' + tr(' กก.', ' kg') + '</small></div><div class="l">' + tr('น้ำหนักล่าสุด', 'Latest weight') + '</div><div class="d muted">' + dchg + '</div></div>' +
    '<div class="tile g"><div class="v">' + M.kcal.toLocaleString(LOCALE) + '<small>' + tr(' กิโลแคลอรี', ' kcal') + '</small></div><div class="l">' + tr('พลังงานเป้าหมายต่อวัน', 'Daily energy target') + '</div><div class="d muted">' + (M.weekly ? (M.weekly > 0 ? tr('ประมาณ +', 'About +') : tr('ประมาณ ', 'About ')) + M.weekly + tr(' กก./สัปดาห์', ' kg/week') : tr('รักษาน้ำหนัก', 'Keep weight steady')) + '</div></div>' +
    '<div class="tile r"><div class="v">' + M.protein + '<small>' + tr(' ก.', ' g') + '</small></div><div class="l">' + tr('โปรตีนต่อวัน', 'Protein per day') + '</div><div class="d muted">' + tr('น้ำดื่มประมาณ ', 'Water: about ') + (M.water / 1000).toFixed(1) + tr(' ลิตร', ' litres') + '</div></div></div>';
  return '<div class="page-h"><div><h1>' + tr('โปรแกรมของ ', 'Program for ') + esc(P.nick) + '</h1><p>' + tr('เป้าหมาย: ', 'Goal: ') + esc(GOALS[F.goal].t) + tr(', ฝึก ', ', train ') + F.days + tr(' วันต่อสัปดาห์, วันละประมาณ ', ' days a week, about ') + F.minutes + tr(' นาที', ' minutes a day') +
    (P.round > 1 ? tr(', รอบที่ ', ', round ') + P.round : '') + (J.reviewDue ? '' : tr(', ทบทวนแผนครั้งถัดไป ', ', next plan review ') + fmtDate(J.nextReview)) + '</p></div><button class="btn-ghost" data-act="edit">' + tr('แก้ข้อมูล', 'Edit answers') + '</button></div>' +
    (J.reviewDue ? '<div class="callout blue" style="margin-bottom:14px"><b>' + tr('ถึงเวลาทบทวนแผนแล้ว', 'Time to review your plan') + '</b>' + tr(' ครบ 4 สัปดาห์ ให้ Claude ปรับน้ำหนัก เซ็ต และจำนวนครั้งจากผลที่คุณทำจริง ', ' 4 weeks are done. Let Claude adjust the weights, sets and reps from what you really did. ') + '<button class="btn sm" style="margin-left:8px" data-act="review">' + tr('ทบทวนแผนตอนนี้', 'Review plan now') + '</button></div>' : '') +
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
  return '<button class="tick" data-act="' + act + '"' + (id ? ' data-ex="' + id + '"' : '') + ' aria-pressed="' + on + '" aria-label="' + tr('ทำแล้ว: ', 'Done: ') + esc(label) + '"' + (off ? ' disabled' : '') + '><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M5 12.500l4.500 4.500L19 7.500"/></svg><span>' + tr('ทำแล้ว', 'Done') + '</span></button>';
}
let rtInt = 0;
function tickTimer() {
  const el = $('#rt'), left = Math.max(0, Math.ceil((S.timerEnd - Date.now()) / 1000));
  if (el) el.textContent = S.timerEnd ? (left ? Math.floor(left / 60) + ':' + String(left % 60).padStart(2, '0') : tr('พักครบแล้ว', 'Rest is over')) : '';
  if (!left) { clearInterval(rtInt); if (S.timerEnd) { Beep.play(); Voice.say([tr('พักครบแล้ว เริ่มเซ็ตต่อไป', 'Rest is over. Start the next set')]); } S.timerEnd = 0; }
}
function startTimer(sec) { Beep.ready(); S.timerEnd = Date.now() + sec * 1000; clearInterval(rtInt); rtInt = setInterval(tickTimer, 250); tickTimer(); }

// text written by AI stays in the language it was made in
function langNote(made) {
  return (made.lang || 'th') === LANG ? '' : '<p class="hint" style="margin-bottom:14px">' + tr('คำอธิบายบางส่วนเป็นภาษาอังกฤษ เพราะสร้างไว้ตอนใช้ภาษาอังกฤษ ครั้งถัดไปที่ให้ AI สร้างใหม่จะเป็นภาษาไทย', 'Some notes are in Thai because they were made while the site was in Thai. The next time AI makes them, they will be in English.') + '</p>';
}
function tabPlan(P, M, J) {
  const plan = P.plan, F = P.form, sess = Store.sessions(P.pid), low = minWeek(P);
  S.wk = clamp(S.wk, low, 0);
  const wk = addDays(weekStart(new Date()), S.wk * 7);
  const pills = plan.days.map((d, i) => {
    const date = addDays(wk, i), done = sess[date] && sess[date].finished, part = !done && doneIds(sess[date]).length, tl = typeLabel(d.type);
    return '<button class="daybtn' + (date === isoDate() ? ' today' : '') + (done ? ' done' : part ? ' part' : '') + '" data-act="day" data-i="' + i + '" aria-pressed="' + (S.day === i) + '"><b>' + DS[i] + '</b><small>' + esc(d.type === 'strength' || d.type === 'cardio' ? d.title || tl[0] : tr('พัก', 'Rest')) + '</small></button>';
  }).join('');
  const weekNav = low < 0 ? '<div class="weeknav"><button class="btn-ghost" data-act="week" data-d="-1"' + (S.wk <= low ? ' disabled' : '') + ' aria-label="' + tr('สัปดาห์ก่อนหน้า', 'Previous week') + '">' + tr('‹ ก่อนหน้า', '‹ Previous') + '</button><b>' + (S.wk === 0 ? tr('สัปดาห์นี้', 'This week') : S.wk === -1 ? tr('สัปดาห์ที่แล้ว', 'Last week') : (-S.wk) + tr(' สัปดาห์ก่อน', ' ' + plural(-S.wk, 'week') + ' ago')) + '<small>' + fmtDate(wk) + ' - ' + fmtDate(addDays(wk, 6)) + '</small></b><button class="btn-ghost" data-act="week" data-d="1"' + (S.wk >= 0 ? ' disabled' : '') + ' aria-label="' + tr('สัปดาห์ถัดไป', 'Next week') + '">' + tr('ถัดไป ›', 'Next ›') + '</button></div>' : '';
  const d = plan.days[S.day], tl = typeLabel(d.type), date = addDays(wk, S.day), cur = sess[date], future = date > isoDate();
  const head = '<div class="dayhead"><div><h2>' + esc(d.title) + '</h2><div class="meta"><span class="pill ' + tl[1] + '">' + tl[0] + '</span><span>' + tr('วัน', '') + DAYS[S.day] + ' ' + fmtDate(date) + '</span>' + (d.focus ? '<span>' + esc(d.focus) + '</span>' : '') + '</div></div>' + (d.exercises.length && !future && !(cur && cur.finished) ? '<button class="btn yellow" data-act="startwork">' + (doneIds(cur).length ? tr('ฝึกต่อทีละท่า', 'Continue workout') : tr('เริ่มฝึกทีละท่า', 'Start workout')) + '</button>' : '') + '</div>';
  const days = weekNav + '<div class="days" role="group" aria-label="' + tr('เลือกวัน', 'Choose a day') + '">' + pills + '</div>';
  const why = '<details class="why"><summary>' + tr('ทำไมถึงออกแบบแผนนี้', 'Why this plan was designed this way') + (plan.split ? ' (' + esc(plan.split) + ')' : '') + '</summary><p>' + esc(plan.summary || '') + '</p>' + (plan.dose ? '<p><b>' + tr('น้ำหนัก เซ็ต และจำนวนครั้ง:', 'Weights, sets and reps:') + '</b> ' + esc(plan.dose) + '</p>' : '') +
    ((plan.principles || []).length ? '<ul>' + plan.principles.map(x => '<li>' + esc(x) + '</li>').join('') + '</ul>' : '') + '<p>' + esc(J.phase) + '</p></details><div class="formbar sub"><button class="btn-ghost" data-act="calendar">' + tr('ลงปฏิทิน', 'Add to calendar') + '</button><button class="btn-ghost" data-act="saveplan">' + tr('บันทึกแผนเป็นไฟล์ (พิมพ์ได้)', 'Save plan as a file (printable)') + '</button></div>';
  if (!d.exercises.length) {
    const did = !!(cur && cur.cardio);
    return days + head + (d.cardio || d.type === 'cardio' ? '<div class="block"><h4>' + tr('กิจกรรมวันนี้', 'Today\'s activity') + '</h4><p>' + esc(d.cardio || d.title) + '</p><div class="actrow"><button class="btn green" data-act="cardiodone" aria-pressed="' + did + '"' + (future ? ' disabled' : '') + '>' + (did ? tr('✓ ทำแล้ว (กดเพื่อยกเลิก)', '✓ Done (press to undo)') : tr('ทำแล้ว', 'Mark as done')) + '</button></div></div>' : '') +
      (d.cooldown.length ? '<div class="block"><h4>' + tr('ยืดเหยียด', 'Stretching') + '</h4><ul>' + d.cooldown.map(x => '<li>' + esc(x) + '</li>').join('') + '</ul></div>' : '') +
      '<div class="callout green">' + tr('วันนี้ให้กล้ามเนื้อได้ซ่อมแซม เดินเล่น ยืดเหยียด และกินให้พอ การพักเป็นส่วนหนึ่งของโปรแกรม', 'Let your muscles repair today. Take a walk, stretch and eat enough. Rest is part of the program.') + '</div>' + (d.tip ? '<div class="callout" style="margin-top:12px">' + esc(d.tip) + '</div>' : '') + why;
  }
  const n = d.exercises.length, idx = clamp(S.exIdx || 0, 0, n - 1), e = d.exercises[idx], x = EXMAP[e.id];
  const isDone = exDone(cur, e.id), sh = shownDose(e, cur, J);
  const active = '<section class="panel active"><div class="eyebrow">' + tr('ท่าที่กำลังฝึก ', 'Current exercise ') + (idx + 1) + tr(' จาก ', ' of ') + n + '</div><h3>' + esc(x.th) + '</h3>' +
    (loadLabel(sh) ? '<p class="load"><small>' + tr('น้ำหนักที่ใช้', 'Weight to use') + '</small><b>' + esc(loadLabel(sh)) + '</b>' + (sh.kg ? '<span>' + (plateText(sh) ? esc(plateText(sh)) + '<br>' : '') + tr('ถ้าคุมท่าไม่ได้ ให้ลดลงหนึ่งขนาด', 'If you cannot control the move, go down one size') + '</span>' : '') + '</p>' : '') +
    '<div class="specs"><span>' + tr('เซ็ต ', 'Sets ') + '<b>' + sh.sets + '</b></span><span>' + tr('จำนวน ', 'Target ') + '<b>' + esc(repsLabel(sh.reps)) + '</b></span><span>' + tr('พัก ', 'Rest ') + '<b>' + e.rest + tr(' วินาที', ' sec') + '</b></span></div>' + (J.blockWeek === 4 ? '<p class="hint">' + tr('สัปดาห์เบา ระบบลดเซ็ตให้แล้ว', 'Lighter week: the app has already cut the sets') + '</p>' : '') +
    '<button class="btn green bigdone" data-act="markdone" aria-pressed="' + isDone + '"' + (future ? ' disabled' : '') + '>' + (isDone ? tr('✓ ทำแล้ว (กดเพื่อยกเลิก)', '✓ Done (press to undo)') : tr('ทำแล้ว', 'Mark as done')) + '</button>' + (isDone && canFeel(date) ? feelRow(e.id, cur) : '') +
    (future ? '<p class="hint">' + tr('ยังไม่ถึงวันนี้ กดบันทึกได้เมื่อถึงวัน', 'This day has not come yet. You can log it on ') + DAYS[S.day] + '</p>' : date < isoDate() ? '<p class="hint">' + tr('กำลังบันทึกย้อนหลังของวัน', 'Logging a past workout: ') + DAYS[S.day] + tr('ที่ ', ', ') + fmtDate(date) + '</p>' : '') +
    '<p class="tgt">' + tr('เป้าหมาย: ', 'Works: ') + esc(musList(x.p)) + '</p>' + (e.note ? '<p class="note">' + esc(e.note) + '</p>' : '') +
    '<div class="actrow"><button class="btn-ghost" data-act="prevex"' + (idx === 0 ? ' disabled' : '') + '>' + tr('ท่าก่อนหน้า', 'Previous') + '</button><button class="btn' + (isDone && idx < n - 1 ? '' : '-ghost') + '" data-act="nextex"' + (idx === n - 1 ? ' disabled' : '') + '>' + tr('ท่าถัดไป', 'Next') + '</button>' +
    '<button class="btn-ghost" data-act="timer" data-sec="' + e.rest + '">' + tr('จับเวลาพัก', 'Start rest timer') + '</button><span class="rt num" id="rt" aria-live="polite"></span></div>' +
    '<div class="actrow"><button class="btn-ghost sm" data-act="swap">' + tr('เปลี่ยนท่า', 'Swap exercise') + '</button><button class="btn-ghost sm" data-act="voice" aria-pressed="' + Voice.on + '">' + tr('เสียงโค้ช: ', 'Voice coach: ') + (Voice.on ? tr('เปิด', 'On') : tr('ปิด', 'Off')) + '</button>' +
    (Voice.on ? '<button class="btn-ghost sm" data-act="readsteps">' + tr('อ่านวิธีทำ', 'Read the steps') + '</button>' : '') + '</div></section>';
  let list = '<ol class="rows">';
  const warm = warmupOf(F, d);
  if (warm.length) list += '<li class="row static"><span class="rn">W</span><div><b>' + tr('วอร์มอัพ', 'Warm-up') + '</b><small>' + esc(warm.join(' / ')) + '</small></div></li>';
  d.exercises.forEach((q, i) => {
    const all = exDone(cur, q.id), th = EXMAP[q.id].th;
    list += '<li class="rx"><button class="row' + (i === idx ? ' on' : '') + (all ? ' fin' : '') + '" data-act="selex" data-i="' + i + '" aria-current="' + (i === idx) + '"><span class="rn">' + (i + 1) + '</span><div><b>' + esc(th) + '</b><small>' + esc(doseLabel(shownDose(q, cur, J))) + '</small></div></button>' + tickBtn(all, 'tick', q.id, th, future) + '</li>';
  });
  if (d.cardio) list += '<li class="row static"><span class="rn">C</span><div><b>' + tr('คาร์ดิโอ', 'Cardio') + '</b><small>' + esc(d.cardio) + '</small></div></li>';
  if (d.cooldown.length) list += '<li class="row static"><span class="rn">S</span><div><b>' + tr('คูลดาวน์', 'Cool-down') + '</b><small>' + esc(d.cooldown.join(' / ')) + '</small></div></li>';
  list += '</ol>';
  const display = '<section class="panel display"><div class="disp-h"><div><h3>' + tr('ภาพสาธิตและแผนที่กล้ามเนื้อ', 'Demo and muscle map') + '</h3><p class="muted">' + tr(esc(x.en), esc(mus(x.cat))) + '</p></div><button class="btn-ghost sm" data-act="exinfo" data-id="' + x.id + '" data-load="' + esc(loadLabel(sh)) + '" data-sets="' + sh.sets + '" data-reps="' + esc(sh.reps) + '" data-rest="' + e.rest + '" data-note="' + esc(e.note) + '">' + tr('วิธีทำทีละขั้น', 'Step by step') + '</button></div>' +
    '<div class="stage"><div class="anim" data-ex="' + x.id + '" data-big="1"></div></div><details class="more"' + (window.innerWidth > 940 ? ' open' : '') + '><summary>' + tr('กล้ามเนื้อที่ใช้และวิธีจับอุปกรณ์', 'Muscles used and how to grip') + '</summary><div class="dgrid' + (photoFig(x) ? '' : ' one') + '">' + photoFig(x) + '<div class="mmwrap">' + muscleMap(x) +
    '<div class="legend"><span><i style="background:var(--red)"></i>' + tr('หลัก: ', 'Main: ') + esc(musList(x.p)) + '</span><span><i style="background:var(--yellow)"></i>' + tr('รอง: ', 'Assisting: ') + esc(musList(x.s) || tr('ไม่มี', 'none')) + '</span></div></div></div><div class="grip">' + window.FIT_ANATOMY.gripHtml(x.id) + '</div></details></section>';
  const pr = dayProgress(d, cur), met = d.type === 'cardio' ? 7 : 5, kcal = Math.round(met * J.cur * (d.minutes || F.minutes) / 60 / 10) * 10;
  const inten = { beginner: tr('ปานกลาง', 'Medium'), mid: tr('ปานกลางถึงสูง', 'Medium to high'), adv: tr('สูง', 'High') }[F.exp] || tr('ปานกลาง', 'Medium');
  const strip = '<section class="panel strip"><div class="strip-h"><b>' + tr('สัปดาห์ที่ ', 'Week ') + Math.min(J.week, J.totalWeeks) + tr(' วัน', ', ') + DAYS[S.day] + ': ' + esc(d.title) + '</b><span class="num muted" id="ptxt">' + tr('ทำแล้ว ', 'Done ') + pr.done + tr(' จาก ', ' of ') + pr.total + tr(' ท่า', ' exercises') + '</span></div>' +
    '<div class="pbar"><i id="pbar" style="width:' + pr.pct + '%"></i></div><div class="stats"><div class="stat"><small>' + tr('พลังงานที่ใช้โดยประมาณ', 'Energy used (estimate)') + '</small><b class="num">' + kcal + tr(' กิโลแคลอรี', ' kcal') + '</b></div><div class="stat"><small>' + tr('เวลารวม', 'Total time') + '</small><b class="num">' + (d.minutes || F.minutes) + tr(' นาที', ' min') + '</b></div><div class="stat"><small>' + tr('ระดับความหนัก', 'Intensity') + '</small><b>' + inten + '</b></div>' +
    '<div class="stat-act"><button class="btn" data-act="finish"' + (future || pr.done === pr.total ? ' disabled' : '') + '>' + (pr.done === pr.total ? tr('ทำครบทุกท่าแล้ว', 'All exercises done') : tr('ทำครบทุกท่า', 'Mark all as done')) + '</button></div></div></section>';
  const old = langNote(plan) + (needsDose(plan) ? '<div class="callout blue" style="margin-bottom:14px">' + tr('แผนนี้สร้างก่อนที่ AI จะกำหนดน้ำหนักและจำนวนครั้งให้แบบเจาะจง ', 'This plan was made before AI set exact weights and reps. ') + '<button class="btn sm" style="margin-left:8px" data-act="review">' + tr('ให้ AI กำหนดให้ครบ', 'Let AI fill them in') + '</button></div>' : '');
  return days + head + old + '<div class="wk"><div class="wk-l">' + active + list + '</div><div class="wk-r">' + display + strip + '</div></div>' + (d.tip ? '<div class="callout" style="margin-top:14px">' + esc(d.tip) + '</div>' : '') + why;
}

/* ---------- track view: the long-term journey ---------- */
function statusText(J) {
  const dl = thDate(parseISO(J.deadline).getTime(), true);
  switch (J.status) {
    case 'achieved': return '<b>' + tr('ถึงเป้าหมายแล้ว', 'You reached your goal') + '</b>' + tr(' น้ำหนักตอนนี้ ', ' Current weight ') + J.cur + tr(' กก. ผ่านมา ', ' kg, in week ') + J.week + tr(' สัปดาห์', '');
    case 'ahead': return '<b>' + tr('เร็วกว่าแผน', 'Ahead of plan') + '</b>' + tr(' ถ้าคงจังหวะนี้ จะถึงเป้าประมาณ ', ' At this pace you will reach your goal around ') + thDate(parseISO(J.projected).getTime(), true) + tr(' (กำหนด ', ' (deadline ') + dl + ')';
    case 'on': return '<b>' + tr('เป็นไปตามแผน', 'On track') + '</b>' + tr(' คาดว่าจะถึงเป้าประมาณ ', ' You should reach your goal around ') + thDate(parseISO(J.projected).getTime(), true) + tr(' (กำหนด ', ' (deadline ') + dl + ')';
    case 'behind': return '<b>' + tr('ช้ากว่าแผนเล็กน้อย', 'Slightly behind plan') + '</b>' + tr(' จังหวะตอนนี้จะถึงเป้าประมาณ ', ' At this pace you will reach your goal around ') + thDate(parseISO(J.projected).getTime(), true) + tr(' เลยกำหนด ', ', after your deadline of ') + dl + tr(' ยังปรับได้ ดูข้อเสนอด้านล่าง', '. You can still adjust: see the suggestions below.');
    case 'wrongdir': return '<b>' + tr('น้ำหนักยังไม่ไปทางเป้าหมาย', 'Your weight is not moving toward your goal') + '</b>' + tr(' ใน 4 สัปดาห์ล่าสุด ดูข้อเสนอด้านล่าง', ' in the last 4 weeks. See the suggestions below.');
    default: return J.target != null ? tr('ชั่งน้ำหนักอย่างน้อย 3 ครั้งในช่วง 1 สัปดาห์ขึ้นไป ระบบจะคาดการณ์วันถึงเป้าให้', 'Weigh yourself at least 3 times over a week or more, and the app will predict when you will reach your goal.') : tr('ยังไม่ได้ตั้งน้ำหนักเป้าหมาย เส้นทางนี้วัดจากเวลาและความสม่ำเสมอ แก้ข้อมูลเพื่อเพิ่มเป้าหมายได้', 'You have not set a target weight, so this route shows time and consistency. Edit your answers to add one.');
  }
}
const CKQ = [['energy', tr('พลังงานตลอดสัปดาห์', 'Energy this week'), [tr('หมดแรง', 'Drained'), tr('ล้า', 'Tired'), tr('ปกติ', 'Normal'), tr('ดี', 'Good'), tr('สดชื่นมาก', 'Full of energy')]], ['sleep', tr('คุณภาพการนอน', 'Sleep quality'), [tr('แย่', 'Bad'), tr('ไม่ค่อยดี', 'Not great'), tr('พอใช้', 'Fair'), tr('ดี', 'Good'), tr('ดีมาก', 'Very good')]], ['diet', tr('กินตามแผน', 'Followed the food plan'), [tr('แทบไม่ได้', 'Hardly'), tr('บางมื้อ', 'Some meals'), tr('ครึ่งหนึ่ง', 'About half'), tr('เกือบทุกมื้อ', 'Most meals'), tr('ครบ', 'Fully')]]];

function tabTrack(P, M, J) {
  const F = P.form, wk = weekStart(new Date()), ck = Store.checkins(P.pid), mine = ck[wk] || {};
  const adv = adviceFor(P, M, J);
  /* journey card */
  let h = '<section class="card journey-card"><h3>' + tr('เส้นทางสู่เป้าหมาย', 'Road to your goal') + (P.round > 1 ? tr(' รอบที่ ', ', round ') + P.round : '') + '</h3>' + journeyTrack(J) + '<p class="status ' + J.status + '">' + statusText(J) + '</p>';
  if (J.status === 'achieved') {
    h += '<div class="callout green sub"><b>' + tr('ขอแสดงความยินดี', 'Congratulations') + '</b>' + tr(' ตั้งเป้าหมายใหม่เพื่อไปต่อ หรือเข้าช่วงรักษาน้ำหนักเพื่อให้ร่างกายคงที่ ประวัติทั้งหมดยังอยู่ครบ', ' Set a new goal to keep going, or move to a maintenance phase to keep your weight steady. Your full history is still here.') + '<div class="formbar" style="margin-top:10px"><button class="btn" data-act="newround" data-mode="goal">' + tr('ตั้งเป้าหมายใหม่', 'Set a new goal') + '</button><button class="btn-ghost" data-act="newround" data-mode="maintain">' + tr('ช่วงรักษาน้ำหนัก', 'Maintenance phase') + '</button></div></div>';
  } else {
    h += '<ul class="adv">' + adv.map(x => '<li>' + esc(x) + '</li>').join('') + '</ul>';
  }
  h += '</section>';
  /* weight chart */
  const rangeDays = { m1: 35, m3: 100, all: 99999 }[S.range] || 100;
  const lastT = parseISO(J.all[J.all.length - 1].d).getTime();
  let pts = J.all.filter(x => parseISO(x.d).getTime() >= lastT - rangeDays * DAY_MS).map(x => ({ t: parseISO(x.d).getTime(), v: x.w }));
  const opt = { label: tr('น้ำหนักตามเวลา', 'Weight over time'), target: J.target != null ? J.target : null };
  if (S.range === 'all') { opt.deadlineT = parseISO(J.deadline).getTime(); opt.xmax = opt.deadlineT; }
  if (J.projected && J.target != null && S.range !== 'm1') { opt.proj = [{ t: lastT, v: J.cur }, { t: parseISO(J.projected).getTime(), v: J.target }]; opt.xmax = Math.max(opt.xmax || 0, opt.proj[1].t); }
  const wChart = '<section class="card"><div class="formbar" style="justify-content:space-between;margin-bottom:8px"><h3 style="margin:0">' + tr('น้ำหนักตามเวลา', 'Weight over time') + '</h3><select id="rng" class="compact" aria-label="' + tr('ช่วงเวลาของกราฟ', 'Chart period') + '"><option value="m1"' + (S.range === 'm1' ? ' selected' : '') + '>' + tr('1 เดือน', '1 month') + '</option><option value="m3"' + (S.range === 'm3' ? ' selected' : '') + '>' + tr('3 เดือน', '3 months') + '</option><option value="all"' + (S.range === 'all' ? ' selected' : '') + '>' + tr('ทั้งหมด', 'All') + '</option></select></div>' +
    lineChart(pts, opt) + '<p class="hint">' + (J.pace != null ? tr('แนวโน้ม 4 สัปดาห์ล่าสุด ', 'Trend over the last 4 weeks: ') + (J.pace > 0 ? '+' : '') + J.pace + tr(' กก./สัปดาห์ (', ' kg/week (') + (J.pacePct > 0 ? '+' : '') + J.pacePct + tr('% ของน้ำหนักตัว)', '% of body weight)') : tr('ต้องมีข้อมูลอย่างน้อย 3 จุดใน 4 สัปดาห์เพื่อคำนวณแนวโน้ม', 'Needs at least 3 entries within 4 weeks to work out a trend')) + '</p></section>';
  /* record forms */
  const recent = Store.weights(P.pid).slice(-6).reverse();
  const rec = '<section class="card"><h3>' + tr('บันทึกน้ำหนักและสัดส่วน', 'Log weight and measurements') + '</h3><div class="grid2">' +
    '<div class="field"><label for="w_date">' + tr('วันที่', 'Date') + '</label><input id="w_date" type="date" value="' + isoDate() + '" max="' + isoDate() + '"></div>' +
    '<div class="field"><label for="w_w">' + tr('น้ำหนัก (กก.)', 'Weight (kg)') + '</label><input id="w_w" type="number" inputmode="decimal" step="0.1" min="25" max="300" placeholder="' + J.cur + '"></div>' +
    '<div class="field"><label for="w_bf">' + tr('% ไขมัน (ถ้าวัด)', 'Body fat % (if measured)') + '</label><input id="w_bf" type="number" inputmode="decimal" step="0.1" min="3" max="60"></div>' +
    '<div class="field"><label for="w_waist">' + tr('รอบเอว (ซม.)', 'Waist (cm)') + '</label><input id="w_waist" type="number" inputmode="decimal" step="0.1" min="40" max="200"></div></div>' +
    '<div class="formbar sub"><button class="btn" data-act="addweight">' + tr('บันทึก', 'Save') + '</button><span class="err" id="w_err" role="alert"></span></div>' +
    (recent.length ? '<table class="table sub"><thead><tr><th>' + tr('วันที่', 'Date') + '</th><th class="r">' + tr('น้ำหนัก', 'Weight') + '</th><th class="r">' + tr('ไขมัน', 'Body fat') + '</th><th class="r">' + tr('เอว', 'Waist') + '</th><th></th></tr></thead><tbody>' + recent.map(x =>
      '<tr><td>' + fmtDate(x.d) + '</td><td class="r">' + x.w + '</td><td class="r">' + (x.bf != null ? x.bf + '%' : '-') + '</td><td class="r">' + (x.waist != null ? x.waist : '-') + '</td><td class="r"><button class="link" data-act="delweight" data-d="' + x.d + '" aria-label="' + tr('ลบบันทึกวันที่ ', 'Delete the entry for ') + fmtDate(x.d) + '">' + tr('ลบ', 'Delete') + '</button></td></tr>').join('') + '</tbody></table>' : '<p class="hint sub">' + tr('ยังไม่มีบันทึก ชั่งตอนเช้า หลังเข้าห้องน้ำ สัปดาห์ละ 1-2 ครั้งให้ผลน่าเชื่อถือกว่าชั่งทุกวัน', 'No entries yet. Weighing in the morning after using the toilet, 1-2 times a week, is more reliable than every day.') + '</p>') + '</section>';
  /* body-fat / waist trends */
  const bfPts = J.all.filter(x => x.bf != null).map(x => ({ t: parseISO(x.d).getTime(), v: x.bf }));
  const waPts = J.all.filter(x => x.waist != null).map(x => ({ t: parseISO(x.d).getTime(), v: x.waist }));
  let extra = '';
  if (bfPts.length >= 2) extra += '<section class="card"><h3>' + tr('% ไขมันในร่างกาย', 'Body fat %') + '</h3>' + lineChart(bfPts, { h: 180, label: tr('เปอร์เซ็นต์ไขมัน', 'Body fat percentage'), target: F.targetBf != null ? F.targetBf : null }) + '</section>';
  if (waPts.length >= 2) extra += '<section class="card"><h3>' + tr('รอบเอว (ซม.)', 'Waist (cm)') + '</h3>' + lineChart(waPts, { h: 180, label: tr('รอบเอว', 'Waist') }) + '</section>';
  /* weekly check-in */
  const cki = '<section class="card"><h3>' + tr('เช็กอินประจำสัปดาห์นี้', 'This week\'s check-in') + '</h3><p class="hint" style="margin-bottom:8px">' + tr('ใช้เวลา 20 วินาที ข้อมูลนี้ช่วยให้ Claude ปรับแผนตอนทบทวนทุก 4 สัปดาห์', 'Takes 20 seconds. It helps Claude adjust your plan at the 4-week review.') + '</p>' +
    CKQ.map(q => '<div class="field" style="margin-bottom:8px"><span class="lbl">' + q[1] + '</span><div class="chips" role="radiogroup" aria-label="' + q[1] + '">' + q[2].map((t, i) =>
      '<label class="chip"><input type="radio" name="ck_' + q[0] + '" data-ck="' + q[0] + '" value="' + (i + 1) + '"' + (mine[q[0]] === i + 1 ? ' checked' : '') + '><span>' + (i + 1) + ' ' + t + '</span></label>').join('') + '</div></div>').join('') +
    '<div class="field"><label for="ck_note">' + tr('บันทึกสั้นๆ (ไม่บังคับ)', 'Short note (optional)') + '</label><input id="ck_note" type="text" maxlength="120" data-cknote="1" placeholder="' + tr('เช่น ปวดเข่าเล็กน้อย, เดินทางต่างจังหวัด', 'e.g. slight knee pain, travelling') + '" value="' + esc(mine.note || '') + '"></div></section>';
  /* consistency */
  const ad = weekAdherence(P, wk), sess = Store.sessions(P.pid), allDone = Object.keys(sess).filter(d => sess[d].finished);
  let totalVol = 0; allDone.forEach(d => { totalVol += sessionVolume(sess[d]).volume; });
  const cons = '<section class="card"><h3>' + tr('ความสม่ำเสมอ 16 สัปดาห์ล่าสุด', 'Consistency over the last 16 weeks') + '</h3>' + consistencyGrid(P, 16) +
    '<div class="legend"><span><i style="background:var(--green)"></i>' + tr('ทำครบ', 'All done') + '</span><span><i style="background:var(--yellow)"></i>' + tr('ทำบางท่า', 'Partly done') + '</span><span><i style="background:var(--red-soft);border:1.5px solid var(--red)"></i>' + tr('พลาดวันฝึก', 'Missed') + '</span><span><i style="background:var(--line)"></i>' + tr('วันพัก', 'Rest day') + '</span></div>' +
    '<dl class="kv"><dt>' + tr('สัปดาห์นี้', 'This week') + '</dt><dd class="num">' + ad.done + tr(' จาก ', ' of ') + ad.planned + tr(' วัน', ' days') + '</dd><dt>' + tr('ฝึกติดต่อกัน', 'Training streak') + '</dt><dd class="num">' + streakWeeks(P) + tr(' สัปดาห์', ' ' + plural(streakWeeks(P), 'week')) + '</dd><dt>' + tr('ฝึกทั้งหมด', 'Total training') + '</dt><dd class="num">' + allDone.length + tr(' วัน', ' ' + plural(allDone.length, 'day')) + '</dd>' + (totalVol ? '<dt>' + tr('ปริมาณยกรวม', 'Total volume lifted') + '</dt><dd class="num">' + Math.round(totalVol).toLocaleString(LOCALE) + tr(' กก.', ' kg') + '</dd>' : '') + '</dl></section>';
  /* milestones */
  let ms = '';
  if (J.target != null && J.dir) {
    ms = '<section class="card"><h3>' + tr('หลักไมล์', 'Milestones') + '</h3><table class="table"><thead><tr><th>' + tr('ช่วง', 'Stage') + '</th><th class="r">' + tr('น้ำหนัก', 'Weight') + '</th><th>' + tr('สถานะ', 'Status') + '</th></tr></thead><tbody>' + [0.25, 0.5, 0.75, 1].map(f => {
      const v = r1(J.startW + (J.target - J.startW) * f);
      const hit = J.series.find(x => J.dir < 0 ? x.w <= v + 0.01 : x.w >= v - 0.01);
      return '<tr><td>' + Math.round(f * 100) + '%</td><td class="r">' + v + '</td><td>' + (hit ? '<span class="pill r">' + tr('ถึงแล้ว ', 'Reached ') + fmtDate(hit.d) + '</span>' : tr('เหลืออีก ', 'Still ') + r1(Math.abs(J.cur - v)) + tr(' กก.', ' kg to go')) + '</td></tr>';
    }).join('') + '</tbody></table></section>';
  }
  /* strength */
  const lifts = bestLifts(P.pid), lk = Object.keys(lifts).filter(id => EXMAP[id]);
  const st = lk.length ? '<section class="card"><h3>' + tr('ความแข็งแรงที่เพิ่มขึ้น', 'Strength gains') + '</h3><table class="table"><thead><tr><th>' + tr('ท่า', 'Exercise') + '</th><th class="r">' + tr('ดีที่สุด', 'Best') + '</th><th class="r">' + tr('เทียบครั้งแรก', 'Since the first time') + '</th></tr></thead><tbody>' + lk.map(id => {
    const b = lifts[id], pct = b.first ? Math.round((b.best / b.first - 1) * 100) : 0;
    return '<tr><td>' + esc(EXMAP[id].th) + '</td><td class="r">' + b.kg + tr(' กก. x ', ' kg x ') + b.reps + '</td><td class="r">' + (pct > 0 ? '+' + pct + '%' : tr('เริ่มต้น', 'Baseline')) + '</td></tr>';
  }).join('') + '</tbody></table></section>' : '';
  /* reviews */
  const hist = (P.planHistory || []).slice().reverse();
  const rv = '<section class="card"><h3>' + tr('ทบทวนแผนกับ Claude', 'Plan review with Claude') + '</h3><p class="hint" style="margin-bottom:8px">' + tr('ระบบส่งสรุปน้ำหนัก ความสม่ำเสมอ ท่าที่ทำแล้ว และเช็กอินให้ Claude แล้วกำหนดน้ำหนัก เซ็ต และจำนวนครั้งของบล็อกถัดไป แผนเดิมถูกเก็บเป็นประวัติ', 'The app sends Claude a summary of your weight, consistency, finished exercises and check-ins. Claude then sets the weights, sets and reps for the next block. Your old plan is kept in the history.') + '</p><p><b>' + (J.reviewDue ? tr('ถึงเวลาทบทวนแล้ว', 'It is time for a review') : tr('ครั้งถัดไป ', 'Next review: ') + fmtDate(J.nextReview)) + '</b></p>' +
    '<button class="btn' + (J.reviewDue ? ' yellow' : '') + '" data-act="review">' + tr('ทบทวนและปรับแผน', 'Review and update plan') + '</button>' +
    (hist.length ? '<table class="table sub"><thead><tr><th>' + tr('วันที่', 'Date') + '</th><th>' + tr('แผนเดิม', 'Earlier plan') + '</th></tr></thead><tbody>' + hist.map(x => '<tr><td>' + thDate(x.at, true) + '</td><td>' + esc(x.split || tr('แผน', 'Plan')) + ': ' + esc((x.summary || '').slice(0, 90)) + (x.plan ? '<br><button class="btn-ghost sm" data-act="restore" data-at="' + x.at + '">' + tr('กลับไปใช้แผนนี้', 'Use this plan again') + '</button>' : '') + '</td></tr>').join('') + '</tbody></table>' : '') + '</section>';
  /* recent sessions */
  const rs = Object.keys(sess).filter(d => sess[d].finished || sess[d].cardio || doneIds(sess[d]).length).sort().slice(-14).reverse();
  const rsh = '<section class="card"><h3>' + tr('บันทึกว่าวันไหนทำท่าอะไร', 'What you did on each day') + '</h3>' + (rs.length ? '<table class="table hist"><thead><tr><th>' + tr('วันที่', 'Date') + '</th><th>' + tr('ท่าที่ทำแล้ว', 'Exercises done') + '</th></tr></thead><tbody>' + rs.map(d => {
    const names = doneIds(sess[d]).map(id => EXMAP[id].th).concat(sess[d].cardio ? [tr('คาร์ดิโอ / เดิน', 'Cardio / walk')] : []);
    return '<tr><td>' + DS[(parseISO(d).getDay() + 6) % 7] + ' ' + fmtDate(d) + '</td><td>' + (names.length ? esc(names.join(', ')) : tr('ฝึกแล้ว (ไม่ได้ระบุท่า)', 'Trained (exercises not recorded)')) + (sess[d].finished ? ' <span class="pill r">' + tr('ครบ', 'Complete') + '</span>' : '') + '</td></tr>';
  }).join('') + '</tbody></table>' : '<p class="hint">' + tr('ยังไม่มีบันทึก กด "ทำแล้ว" ที่ท่าในแผน 7 วัน แล้วรายการจะขึ้นที่นี่', 'No entries yet. Press “Mark as done” on an exercise in the 7-day plan and it will appear here.') + '</p>') + '</section>';
  const used = loadsUsed(P.pid), uk = Object.keys(used);
  const lu = uk.length ? '<section class="card"><h3>' + tr('น้ำหนักที่ใช้ในแต่ละท่า', 'Weights used for each exercise') + '</h3><table class="table"><thead><tr><th>' + tr('ท่า', 'Exercise') + '</th><th>' + tr('ครั้งแรก', 'First time') + '</th><th>' + tr('ล่าสุด', 'Latest') + '</th></tr></thead><tbody>' + uk.map(id => {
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
    if (M.timeline.mismatch) tl = '<div class="callout red" style="margin-bottom:14px">' + tr('น้ำหนักเป้าหมายอยู่คนละทางกับเป้าหมายหลักที่เลือก ลองตรวจข้อมูลในหน้าแก้ข้อมูล', 'Your target weight goes the other way from your main goal. Check your answers with “Edit answers”.') + '</div>';
    else if (M.timeline.tooFast) tl = '<div class="callout" style="margin-bottom:14px">' + tr('เป้าหมาย ', 'Your goal of ') + (M.timeline.diff > 0 ? '+' : '') + M.timeline.diff + tr(' กก. ใน ', ' kg in ') + F.weeks + tr(' สัปดาห์ ต้องเปลี่ยนประมาณ ', ' weeks needs a change of about ') + Math.abs(M.timeline.perWeek) + tr(' กก./สัปดาห์ ซึ่งเร็วกว่าที่ปลอดภัยและยั่งยืน ควรใช้เวลาอย่างน้อย ', ' kg/week, which is faster than is safe and sustainable. Allow at least ') + M.timeline.recWeeks + tr(' สัปดาห์ ระบบเก็บเส้นทางตามที่ตั้งไว้ และเปลี่ยนระยะเวลาได้ในหน้าแก้ข้อมูล', ' weeks. The app keeps the route you set, and you can change the timeframe with “Edit answers”.') + '</div>';
  }
  const warn = (plan.safety || []).length ? '<div class="callout red" style="margin-bottom:14px"><b>' + tr('ข้อควรระวัง', 'Take care') + '</b><ul style="margin:6px 0 0;padding-left:20px">' + plan.safety.map(x => '<li>' + esc(x) + '</li>').join('') + '</ul></div>' : '';
  return tl + warn + '<div class="cols"><div>' +
    '<section class="card"><h3>' + tr('ค่าร่างกายที่ระบบคำนวณ', 'Your body numbers, worked out by the app') + '</h3><dl class="kv">' +
    kv(tr('ดัชนีมวลกาย (BMI)', 'Body mass index (BMI)'), M.bmi + ' <span class="pill ' + (M.bmiL[1] === 'g' ? 'r' : 'c') + '">' + M.bmiL[0] + '</span> <span class="hint">' + tr('เกณฑ์ชาวเอเชีย', 'Asian range') + '</span>') +
    kv(tr('% ไขมัน', 'Body fat %'), log ? log.bf + '% <span class="pill ' + (bfLabel(log.bf, F.sex === 'm')[1] === 'g' ? 'r' : 'c') + '">' + bfLabel(log.bf, F.sex === 'm')[0] + '</span> <span class="hint">' + tr('บันทึกเมื่อ ', 'Logged on ') + fmtDate(log.d) + '</span>' : M.bf != null ? M.bf + '% <span class="pill ' + (M.bfL[1] === 'g' ? 'r' : 'c') + '">' + M.bfL[0] + '</span> <span class="hint">' + esc(M.bfSrc) + '</span>' : tr('ยังไม่ทราบ (ประเมินได้ในหน้าแก้ข้อมูล)', 'Unknown (estimate it in “Edit answers”)')) +
    (M.lbm ? kv(tr('มวลไร้ไขมัน', 'Lean mass'), M.lbm + tr(' กก.', ' kg')) : '') + kv(tr('พลังงานพื้นฐาน (BMR)', 'Resting energy (BMR)'), M.bmr.toLocaleString(LOCALE) + tr(' กิโลแคลอรี', ' kcal')) +
    kv(tr('พลังงานที่ใช้จริงต่อวัน (TDEE)', 'Energy used per day (TDEE)'), M.tdee.toLocaleString(LOCALE) + tr(' กิโลแคลอรี', ' kcal')) + '</dl><p class="hint sub">' + tr('ค่าทั้งหมดเป็นการประมาณ ปรับตามผลจริงจากน้ำหนักที่เปลี่ยนใน 3-4 สัปดาห์', 'All values are estimates. Adjust them by how your weight really changes over 3-4 weeks.') + '</p></section>' +
    '<section class="card"><h3>' + tr('โภชนาการต่อวัน', 'Daily nutrition') + '</h3><div class="num" style="font:600 28px var(--f-display)">' + M.kcal.toLocaleString(LOCALE) + ' <small style="font-size:14px;font-weight:400" class="muted">' + tr('กิโลแคลอรี', 'kcal') + '</small></div>' +
    '<div class="macro" role="img" aria-label="' + tr('สัดส่วนโปรตีน ', 'Protein ') + pc + tr(' คาร์บ ', ' %, carbs ') + cc + tr(' ไขมัน ', ' %, fat ') + fc + tr(' เปอร์เซ็นต์', ' %') + '"><i style="width:' + pc + '%;background:var(--blue)"></i><i style="width:' + cc + '%;background:var(--yellow)"></i><i style="width:' + fc + '%;background:var(--green)"></i></div>' +
    '<table class="table"><tbody><tr><td><span class="dot" style="background:var(--blue)"></span>' + tr(' โปรตีน', ' Protein') + '</td><td class="r">' + M.protein + tr(' ก.', ' g') + '</td><td class="r muted">' + pc + '%</td></tr><tr><td><span class="dot" style="background:var(--yellow)"></span>' + tr(' คาร์โบไฮเดรต', ' Carbohydrate') + '</td><td class="r">' + M.carb + tr(' ก.', ' g') + '</td><td class="r muted">' + cc + '%</td></tr><tr><td><span class="dot" style="background:var(--green)"></span>' + tr(' ไขมัน', ' Fat') + '</td><td class="r">' + M.fat + tr(' ก.', ' g') + '</td><td class="r muted">' + fc + '%</td></tr></tbody></table>' +
    '<p class="hint sub">' + tr('น้ำดื่มประมาณ ', 'Drink about ') + (M.water / 1000).toFixed(1) + tr(' ลิตรต่อวัน นอนอย่างน้อย 7 ชั่วโมง', ' litres of water a day and sleep at least 7 hours') + '</p></section>' +
    ((plan.nutrition_tips || []).length ? '<section class="card"><h3>' + tr('เคล็ดลับการกิน', 'Eating tips') + '</h3><ul style="margin:0;padding-left:20px">' + plan.nutrition_tips.map(x => '<li>' + esc(x) + '</li>').join('') + '</ul></section>' : '') +
    (plan.progression ? '<section class="card"><h3>' + tr('การปรับความหนักในบล็อกถัดไป', 'How the next block will change') + '</h3><p>' + esc(plan.progression) + '</p><p class="hint sub">' + esc(J.phase) + '</p></section>' : '') +
    '</div><div>' + menuCard(P, M) +
    '<section class="card"><h3>' + tr('ปรับแผนด้วยคำพูดของคุณ', 'Adjust the plan in your own words') + '</h3><div class="field"><label for="adj_note">' + tr('บอก Claude ว่าอยากปรับอะไร', 'Tell Claude what to change') + '</label><textarea id="adj_note" maxlength="300" placeholder="' + tr('เช่น ขอวันศุกร์เป็นวันพัก, เข่าเจ็บ เลี่ยงท่าขา, อยากเน้นหลังมากขึ้น', 'e.g. rest on Friday, sore knee so avoid leg moves, more back work') + '"></textarea></div><div class="formbar sub"><button class="btn" data-act="adjust">' + tr('ปรับแผน', 'Adjust plan') + '</button></div></section>' +
    '<section class="card"><h3>' + tr('ข้อมูลที่ตอบไว้', 'Your answers') + '</h3><dl class="kv">' +
    kv(tr('เพศ / อายุ', 'Sex / age'), (F.sex === 'm' ? tr('ชาย', 'Male,') : tr('หญิง', 'Female,')) + ' ' + F.age + tr(' ปี', '')) + kv(tr('น้ำหนัก / ส่วนสูง', 'Weight / height'), F.weight + tr(' กก. / ', ' kg / ') + F.height + tr(' ซม.', ' cm')) + kv(tr('ไลฟ์สไตล์', 'Lifestyle'), esc(LIFE[F.lifestyle].t)) +
    kv(tr('เป้าหมาย', 'Goal'), esc(GOALS[F.goal].t) + (F.targetWeight ? tr(' ถึง ', ', to ') + F.targetWeight + tr(' กก.', ' kg') : '') + tr(' ใน ', ' in ') + F.weeks + tr(' สัปดาห์', ' weeks')) + kv(tr('แนวการฝึก', 'Training style'), STYLES[liftFirst(F) ? 'weights' : 'mix']) + kv(tr('ประสบการณ์', 'Experience'), esc(EXPS[F.exp])) +
    kv(tr('อุปกรณ์', 'Equipment'), F.equip.length ? esc(F.equip.map(k => EQUIP[k]).join(', ') + (F.dbSet ? tr(' (ดัมเบล ', ' (dumbbells ') + F.dbSet + tr(' กก. ต่อข้าง)', ' kg per hand)') : '')) : tr('น้ำหนักตัว', 'Body weight')) + kv(tr('ข้อจำกัด', 'Limits'), F.cond.length ? esc(F.cond.map(k => CONDS[k]).join(', ')) : tr('ไม่มี', 'None')) + (F.notes ? kv(tr('หมายเหตุ', 'Notes'), esc(F.notes)) : '') +
    kv(tr('สร้างแผนโดย', 'Plan made by'), P.planSource === 'claude' ? 'Claude' : tr('แผนมาตรฐานจากระบบ', 'Standard plan built by the app')) + '</dl>' +
    '<div class="formbar sub"><button class="btn-ghost" data-act="edit">' + tr('แก้ข้อมูล', 'Edit answers') + '</button><button class="btn-ghost danger" data-act="delprof">' + tr('ลบโปรไฟล์นี้', 'Delete this profile') + '</button></div></section>' +
    '</div></div>';
}

/* ============================ render ============================ */
function render() {
  renderTop();
  const app = $('#app');
  let h = '';
  if (S.view === 'loading') h = '<div class="working"><div class="spin" aria-hidden="true"></div><h2>' + tr('กำลังเปิดข้อมูลของคุณ', 'Opening your data') + '</h2></div>';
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
  S.view = 'gen'; S.gen = { msg: tr('กำลังส่งข้อมูลให้ Claude วิเคราะห์', 'Sending your answers to Claude'), pct: 8, fresh: !old }; render(); window.scrollTo(0, 0);
  let plan, src = 'claude', why = '', menu = null;
  const avoid = opts.avoid != null ? opts.avoid : (old && old.menuNote) || '';
  // the same request brings a day of food, unless this is a small change to a plan that already has one
  const withMenu = !(note && old && old.menu && old.menu.note === avoid);
  try {
    const J = old ? journey(old) : null;
    const prev = old && old.plan ? (old.plan.split || tr('แผนเดิม', 'Earlier plan')) + ': ' + String(old.plan.summary || '').slice(0, 160) : '';
    const ctx = [prev, J && old.plan ? progressSummary(old, M, J) : ''].filter(Boolean).join(' | ');
    plan = await askClaude(buildPrompt(F, M, note || (opts.review ? tr('ทบทวนแผนตามผลจริงและออกแบบบล็อก 4 สัปดาห์ถัดไป', 'Review the plan using real results and design the next 4-week block') : ''), ctx, withMenu ? menuRules(F, M, avoid) : ''), {
      modelTier: 'complex', cache: false,
      onText: o => setGen(tr('Claude กำลังเขียนแผน (', 'Claude is writing the plan (') + o.text.length + tr(' ตัวอักษร)', ' characters)'), Math.min(92, 12 + o.text.length / 45))
    }, { title: old ? tr('ให้ Claude ปรับแผนของคุณ', 'Ask Claude to adjust your plan') : tr('ให้ Claude สร้างแผนและเมนู', 'Ask Claude for a plan and menu'), done: old ? tr('ใช้แผนจากคำตอบนี้', 'Use the plan in this answer') : tr('สร้างแผนจากคำตอบนี้', 'Make the plan from this answer'), fresh: !old, again: { kind: 'plan', F: F, pid: pid || null, note: note || '', opts: opts } },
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
      toast(tr('Claude ตอบไม่ได้ในตอนนี้ (', 'Claude cannot answer right now (') + why + tr(') แผนเดิมยังอยู่ครบ ลองใหม่อีกครั้งภายหลัง', '). Your current plan is unchanged. Try again later.'), 7000);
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
  if (src === 'claude' && withMenu) toast(menu ? tr('ได้แผนและเมนูแล้ว ดูเมนูที่แท็บ "ร่างกายและอาหาร"', 'Your plan and menu are ready. See the menu in the “Body and food” tab.') : tr('ได้แผนแล้ว แต่เมนูมาไม่ครบ กด "ให้ AI จัดเมนู" ที่แท็บ "ร่างกายและอาหาร"', 'Your plan is ready, but the menu was incomplete. Press “Ask AI for a menu” in the “Body and food” tab.'), 6000);
  if (src === 'rule') toast(tr('Claude ตอบไม่ได้ในตอนนี้ (', 'Claude cannot answer right now (') + why + tr(') จึงใช้แผนมาตรฐานจากระบบแทน ลองกด "ปรับแผน" อีกครั้งภายหลังได้', '), so the app\'s standard plan is used instead. You can try “Adjust plan” again later.'), 7000);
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
  if (!F.sex || !F.height || !F.waist || !F.neck || (F.sex === 'f' && !F.hip)) { msg.textContent = tr('กรอกเพศ ส่วนสูง รอบเอว รอบคอ', 'Fill in sex, height, waist and neck') + (F.sex === 'f' ? tr(' และรอบสะโพก', ', plus hips,') : '') + tr(' ให้ครบก่อน', ' first'); return; }
  const v = navyBF(F);
  if (v == null || v < 3 || v > 60) { msg.textContent = tr('ค่าที่กรอกให้ผลที่ไม่สมเหตุสมผล ตรวจตัวเลขอีกครั้ง', 'These values give an unrealistic result. Check the numbers again.'); return; }
  S.draft.bf = String(r1(v)); $('#f_bf').value = S.draft.bf;
  keepDraft(); msg.textContent = tr('ประเมินได้ประมาณ ', 'Estimated at about ') + r1(v) + tr('% (คลาดเคลื่อนได้ 3-4%)', '% (may be off by 3-4%)');
}
function addWeight() {
  const P = curP(), d = $('#w_date').value || isoDate(), w = num($('#w_w').value), bf = num($('#w_bf').value), wa = num($('#w_waist').value), err = $('#w_err');
  if (w == null || w < 25 || w > 300) { err.textContent = tr('ใส่น้ำหนัก 25-300 กก.', 'Enter a weight of 25-300 kg'); $('#w_w').focus(); return; }
  if (bf != null && (bf < 3 || bf > 60)) { err.textContent = tr('% ไขมัน 3-60', 'Body fat 3-60%'); return; }
  Store.mutMonth(P.pid, d, l => {
    l.weights = l.weights.filter(x => x.d !== d);
    const e = { d: d, w: r1(w) }; if (bf != null) e.bf = r1(bf); if (wa != null) e.waist = r1(wa);
    l.weights.push(e); l.weights.sort((a, b) => (a.d < b.d ? -1 : 1));
  });
  toast(tr('บันทึกน้ำหนัก ', 'Weight saved: ') + r1(w) + tr(' กก. แล้ว', ' kg'));
  render();
}
function finishSession() {
  setDone(curP().plan.days[S.day].exercises.map(e => e.id), true);
  render();
  toast(tr('บันทึกว่าทำครบทุกท่าแล้ว', 'All exercises saved as done'));
}

function act(a, b) {
  switch (a) {
    case 'start': openPick(); break;
    case 'lang': switchLang(b.dataset.lang); break;
    case 'askaddr': case 'askmsg': case 'asklink': case 'askretry': case 'askcopy': case 'askpaste': case 'askdone': case 'askcancel': askAct(a.slice(3)); break;
    case 'sync': case 'syncon': case 'syncenter': case 'syncyes': case 'synccopy': case 'syncoff': case 'syncwipe': case 'syncscan': case 'synctype': syncAct(a.slice(4), b); break;
    case 'home': S.view = 'home'; render(); window.scrollTo(0, 0); break;
    case 'newprof':
      if (readDraft()) confirmBox(tr('เริ่มตอบใหม่ทั้งหมด', 'Start again from the beginning'), tr('มีคำตอบที่กรอกค้างไว้ ถ้าเริ่มใหม่ คำตอบนั้นจะหายไป', 'You have unfinished answers. If you start again, they will be lost.'), tr('เริ่มใหม่', 'Start again'), () => { lsDel(draftKey()); startForm(null); });
      else startForm(null);
      break;
    case 'resume': { const d = readDraft(); startForm(null); if (d) { S.draft = d.draft; S.step = d.step; S.maxStep = d.maxStep; render(); } break; }
    case 'dropdraft': confirmBox(tr('ลบคำตอบที่ค้างไว้', 'Discard unfinished answers'), tr('คำตอบที่กรอกไว้จะหายไป ไม่กระทบโปรไฟล์ที่มีอยู่', 'The answers you filled in will be lost. Existing profiles are not affected.'), tr('ลบ', 'Discard'), () => { lsDel(draftKey()); render(); }, true); break;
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
    case 'restore': { const at = +b.dataset.at; confirmBox(tr('กลับไปใช้แผนเดิม', 'Use the earlier plan again'), tr('แผนปัจจุบันจะถูกเก็บไว้ในประวัติ เปลี่ยนกลับมาได้ภายหลัง', 'Your current plan will be kept in the history. You can switch back later.'), tr('ใช้แผนนี้', 'Use this plan'), () => restorePlan(at)); break; }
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
        if (left.length) { toast(tr('บันทึก ', 'Saved: ') + EXMAP[e.id].th + tr(' แล้ว เหลืออีก ', '. Exercises left: ') + left.length + tr(' ท่า', '')); }
        else { toast(tr('ทำครบทุกท่าแล้ว เก่งมาก', 'All exercises done. Great work!')); Voice.say([tr('ทำครบทุกท่าแล้ว เก่งมาก', 'All exercises done. Great work!')]); }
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
    case 'finish': finishSession(); Voice.say([tr('ทำครบทุกท่าแล้ว เก่งมาก', 'All exercises done. Great work!')]); break;
    case 'voice': Voice.toggle().then(render); break;
    case 'readsteps': voiceSteps(); break;
    case 'calendar': calendarModal(); break;
    case 'dlcal': downloadCalendar(); break;
    case 'exinfo': exModal(b.dataset.id, b.dataset.sets ? { sets: b.dataset.sets, load: b.dataset.load, reps: b.dataset.reps, rest: b.dataset.rest, note: b.dataset.note } : null); break;
    case 'close': closeModal(); break;
    case 'modal-ok': { const f = $('#ovl')._ok; closeModal(); if (f) f(); break; }
    case 'edit': startForm(S.pid); break;
    case 'addweight': addWeight(); break;
    case 'delweight': confirmBox(tr('ลบบันทึกน้ำหนัก', 'Delete weight entry'), tr('ลบบันทึกวันที่ ', 'Delete the entry for ') + fmtDate(b.dataset.d) + tr(' ใช่หรือไม่', '?'), tr('ลบ', 'Delete'), () => { Store.mutMonth(S.pid, b.dataset.d, l => { l.weights = l.weights.filter(x => x.d !== b.dataset.d); }); render(); }, true); break;
    case 'review': { const P = curP(); generate(P.form, P.pid, '', { review: true, tab: 'plan' }); break; }
    case 'adjust': { const note = ($('#adj_note').value || '').trim(); if (!note) { $('#adj_note').focus(); toast(tr('พิมพ์สิ่งที่อยากปรับก่อน', 'Type what you want to change first')); return; } const P = curP(); generate(P.form, P.pid, note, { tab: 'plan' }); break; }
    case 'newround': {
      const P = curP(), J = journey(P);
      startForm(P.pid, true);
      S.draft.weight = String(J.cur);
      if (b.dataset.mode === 'maintain') { S.draft.goal = 'fit'; S.draft.targetWeight = String(J.cur); S.draft.weeks = '12'; } else S.draft.targetWeight = '';
      render(); break;
    }
    case 'delprof': {
      const P = curP();
      confirmBox(tr('ลบโปรไฟล์ ', 'Delete profile ') + P.nick, tr('ลบโปรไฟล์นี้พร้อมประวัติน้ำหนักและการฝึกทั้งหมด', 'Delete this profile and all its weight and training history') + (S.mode === 'web' && syncGet() ? tr('จากทุกเครื่องที่ซิงก์อยู่', ' from every linked device') : '') + tr(' ไม่สามารถกู้คืนได้', '? This cannot be undone.'), tr('ลบโปรไฟล์', 'Delete profile'), async () => {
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
      if (w) { w.className = bad ? 'callout red sub' : ''; w.textContent = bad ? tr('ควรปรึกษาแพทย์ก่อนเริ่มโปรแกรมนี้ แผนที่ได้จะลดความหนักลงและเป็นเพียงข้อมูลทั่วไป', 'See your doctor before starting this program. Your plan will be made lighter and is general information only.') : ''; }
    }
    return;
  }
  if (d.ck || d.cknote) {
    const P = curP(), wk = weekStart(new Date());
    Store.mutMonth(P.pid, wk, l => {
      const c = l.checkins[wk] || (l.checkins[wk] = {});
      if (d.ck) c[d.ck] = +t.value; else c.note = t.value.slice(0, 120);
    });
    toast(tr('บันทึกเช็กอินแล้ว', 'Check-in saved'), 1800);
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
  if (hot === MOVED && MOVED) {
    S.newRound = !!hot.newRound; S.from = hot.from; S.wk = hot.wk || 0; if (hot.day >= 0) S.day = hot.day;
    if (hot.view === 'home' || (hot.view === 'pick' && S.view === 'home')) S.view = hot.view;
  }
  render();
  if (hot && hot.y) window.scrollTo(0, hot.y);
}
function subscribe(hot) {
  let first = true;
  const timer = setTimeout(() => { if (first) toast(tr('เชื่อมต่อข้อมูลช้ากว่าปกติ รอสักครู่', 'Connecting to your data is slower than usual. Please wait.'), 6000); }, 10000);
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
    else toast(tr('การเชื่อมต่อข้อมูลหลุด ลองเปิดหน้านี้ใหม่', 'The data connection was lost. Try opening this page again.'), 6000);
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
  else if (hot && hot.guest) { Store.docs = hot.guest; S.mode = 'guest'; afterLoad(hot); }
  else { S.mode = 'gate'; S.view = 'gate'; render(); }
}
const whereNow = () => ({ draft: S.view === 'form' ? S.draft : null, step: S.step, maxStep: S.maxStep, view: S.view === 'form' ? 'form' : S.view === 'plan' || S.view === 'work' ? 'plan' : null, editPid: S.editPid, pid: S.pid, tab: S.tab });
if (HOT && HOT.snapshot) HOT.snapshot(whereNow);
// after a change of language the page opens where the user was
function switchLang(lang) {
  const w = whereNow();
  if (S.view !== 'form') w.view = S.view;
  Object.assign(w, { newRound: S.newRound, from: S.from, day: S.day, wk: S.wk, y: window.scrollY });
  if (S.mode === 'guest') w.guest = Store.docs;   // trial mode keeps its data only in memory
  setLang(lang, w);
}
const MOVED = takeMove();
if (HOT && HOT.ready) HOT.ready(d => boot(MOVED || d || {})); else boot(MOVED || (HOT && HOT.data) || {});
