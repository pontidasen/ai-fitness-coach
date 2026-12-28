'use strict';
/* ============================================================
   Training helpers: rest-timer sound, how-it-felt feedback, swapping a move,
   workout mode, restoring an older plan, sample menu, plan as a file.
   Loaded before app.js; uses app helpers only at call time.
   ============================================================ */

/* ---------- sound and vibration when a countdown ends ---------- */
const Beep = {
  ctx: null,
  // browsers only allow sound after a tap, so this runs inside the tap that starts the timer
  ready() {
    try { this.ctx = this.ctx || new (window.AudioContext || window.webkitAudioContext)(); if (this.ctx.state === 'suspended') this.ctx.resume(); } catch (e) { this.ctx = null; }
  },
  play() {
    try { if (navigator.vibrate) navigator.vibrate([200, 100, 200]); } catch (e) { /* not supported */ }
    const c = this.ctx; if (!c) return;
    try {
      [0, 0.25, 0.5].forEach((t, i) => {
        const o = c.createOscillator(), g = c.createGain(), s = c.currentTime + t;
        o.frequency.value = i === 2 ? 1175 : 880; g.gain.setValueAtTime(0.0001, s);
        g.gain.exponentialRampToValueAtTime(0.3, s + 0.02); g.gain.exponentialRampToValueAtTime(0.0001, s + 0.2);
        o.connect(g); g.connect(c.destination); o.start(s); o.stop(s + 0.22);
      });
    } catch (e) { /* the screen still shows that time is up */ }
  }
};

/* ---------- how it felt: moves next time's weight one step ---------- */
const doneRec = (sess, id) => ((sess && sess.ex && sess.ex[id]) || []).find(z => z && z.done) || null;
// a finished exercise keeps showing what was actually used that day, even after the plan moves on
function shownDose(e, sess, J) {
  const z = doneRec(sess, e.id), q = Object.assign({}, e, { sets: setsNow(e, J) });
  if (z && z.r) { q.reps = z.r; q.sets = z.n || q.sets; q.kg = z.w || null; q.unit = z.u || q.unit; }
  return q;
}
const canFeel = date => date >= weekStart(new Date()) && date <= isoDate();
// puts back the numbers a feedback tap changed, unless something else has changed them since
function undoFeel(P, f) {
  if (!f || f.plan !== P.planAt) return;
  (f.changes || []).forEach(c => {
    const e = P.plan.days[c.i] && P.plan.days[c.i].exercises.find(q => q.id === c.id);
    if (e && e.kg === c.to.kg && e.reps === c.to.reps) { e.kg = c.from.kg; e.reps = c.from.reps; }
  });
}
function setFeel(id, v) {
  const old = curP(), date = dayDate(S.day), P = clone(old), sess = Store.sessions(P.pid)[date];
  if (!canFeel(date) || !exDone(sess, id)) return;
  const was = sess.feel && sess.feel[id], off = v == null || (was && was.v === v);
  undoFeel(P, was);
  const changes = [];
  if (!off && v !== 0) P.plan.days.forEach((d, i) => d.exercises.forEach(e => {
    if (e.id !== id) return;
    const to = shiftDose(P.form, e, v); if (!to) return;
    changes.push({ i: i, id: id, from: { kg: e.kg || null, reps: e.reps }, to: to });
    e.kg = to.kg; e.reps = to.reps;
  }));
  Store.mutMonth(P.pid, date, l => {
    const s = l.sessions[date]; s.feel = s.feel || {};
    if (off) delete s.feel[id]; else s.feel[id] = { v: v, plan: P.planAt, changes: changes };
  });
  P.updatedAt = Date.now();
  Store.save('prof_' + P.pid, P);
  if (v == null) return;
  if (off) toast(tr('ยกเลิกแล้ว กลับไปใช้ตัวเลขเดิม', 'Undone. Back to the earlier numbers.'));
  else if (!v) toast(tr('รับทราบ ครั้งหน้าใช้น้ำหนักเดิม', 'Got it. Same weight next time.'));
  else if (!changes.length) toast(isGentle(P.form) && v > 0 ? tr('บันทึกแล้ว ยังคงความหนักเดิมไว้ตามข้อจำกัดด้านสุขภาพ', 'Saved. The effort stays the same because of your health limits.') : tr('บันทึกแล้ว ตัวเลขถึงขอบเขตของแผนแล้ว จึงคงเดิม', 'Saved. The numbers are already at the limit of the plan, so they stay the same.'));
  else { const c = changes[0].to; toast(tr('ครั้งหน้า ', 'Next time, ') + EXMAP[id].th + tr(' ปรับเป็น ', ' changes to ') + doseLabel({ id: id, kg: c.kg, unit: P.plan.days[changes[0].i].exercises.find(q => q.id === id).unit, sets: P.plan.days[changes[0].i].exercises.find(q => q.id === id).sets, reps: c.reps }), 6000); }
}
function feelRow(id, sess) {
  const f = sess && sess.feel && sess.feel[id];
  return '<div class="feel" role="group" aria-label="' + tr('ความรู้สึกหลังทำ ', 'How it felt: ') + esc(EXMAP[id].th) + '"><span>' + esc(EXMAP[id].th) + tr(' เป็นอย่างไร (ไม่บังคับ)', ': how did it feel? (optional)') + '</span><div>' + FEEL.map(q =>
    '<button class="fchip" data-act="feel" data-ex="' + id + '" data-v="' + q[0] + '" aria-pressed="' + !!(f && f.v === q[0]) + '">' + q[1] + '</button>').join('') + '</div></div>';
}

/* ---------- swap one move ---------- */
function swapModal() {
  const P = curP(), d = P.plan.days[S.day], e = d.exercises[clamp(S.exIdx || 0, 0, d.exercises.length - 1)], list = swapOptions(P.form, d, e.id);
  openModal('<div class="modal-h"><div><h2 id="mt">' + tr('เปลี่ยนท่า ', 'Swap ') + esc(EXMAP[e.id].th) + '</h2><small>' + tr('ท่าที่ใช้กล้ามเนื้อเดียวกันและตรงกับอุปกรณ์ที่คุณมี เปลี่ยนเฉพาะวัน', 'Exercises for the same muscles that fit your equipment. This only changes ') + DAYS[S.day] + '</small></div><button class="btn-ghost sm" data-act="close">' + tr('ปิด', 'Close') + '</button></div>' +
    (list.length ? '<div class="swaps">' + list.map(x => {
      const q = (e.alt && e.alt[x.id]) || prescribe(P.form, x);
      return '<button class="swap" data-act="swapto" data-ex="' + e.id + '" data-id="' + x.id + '"><div class="anim" data-ex="' + x.id + '"></div><span><b>' + esc(x.th) + '</b><small>' + esc(doseLabel(Object.assign({ id: x.id }, q))) + '</small><small>' + esc(musList(x.p)) + '</small></span></button>';
    }).join('') + '</div>' : '<p>' + tr('ยังไม่มีท่าอื่นที่ใช้กล้ามเนื้อเดียวกันกับอุปกรณ์ที่คุณมี ถ้ามีอุปกรณ์เพิ่ม ให้แก้ข้อมูลก่อน', 'No other exercise works the same muscles with the equipment you have. If you have more equipment, edit your answers first.') + '</p>'));
}
function swapTo(from, to) {
  const P = clone(curP()), d = P.plan.days[S.day], i = d.exercises.findIndex(e => e.id === from);
  closeModal();
  if (i < 0 || !EXMAP[to]) return;
  const q = prescribe(P.form, EXMAP[to]);
  // moves taken out keep their own numbers, so swapping back returns exactly what was there
  const cur = d.exercises[i], alt = Object.assign({}, cur.alt), out = Object.assign({}, cur); delete out.alt; alt[cur.id] = out;
  const kept = alt[to]; delete alt[to];
  d.exercises[i] = kept || { id: to, sets: q.sets, reps: q.reps, rest: q.rest, kg: q.kg || null, unit: q.unit || '', note: isGentle(P.form) ? tr('ใช้แรงระดับเบา ไม่กลั้นหายใจ', 'Light effort, do not hold your breath') : '' };
  d.exercises[i].alt = alt;
  P.updatedAt = Date.now();
  Store.save('prof_' + P.pid, P); render();
  toast(tr('เปลี่ยนเป็น ', 'Changed to ') + EXMAP[to].th + tr(' แล้ว เปลี่ยนกลับได้จากปุ่มเดิม', '. Use the same button to change back.'), 5000);
}

/* ---------- older plans ---------- */
const keepPlan = P => ({ at: P.planAt || P.createdAt, summary: String(P.plan.summary || '').slice(0, 200), split: P.plan.split || '', plan: P.plan, src: P.planSource });
// the last three plans are kept whole so they can be used again; older ones keep their summary only.
// A stored document may hold 256 KiB, so whole plans stop at 150 KB together (a usual plan is about 10 KB).
const bytes = o => new TextEncoder().encode(JSON.stringify(o)).length;
function trimHistory(h) {
  let left = 3, room = 150000;
  return h.slice(-8).reverse().map(x => {
    if (x.plan && left > 0 && bytes(x.plan) <= room) { left--; room -= bytes(x.plan); return x; }
    const y = Object.assign({}, x); delete y.plan; return y;
  }).reverse();
}
function restorePlan(at) {
  const P = clone(curP()), h = P.planHistory || [], i = h.findIndex(x => x.at === at && x.plan); if (i < 0) return;
  const old = h[i];
  P.planHistory = trimHistory(h.filter((x, n) => n !== i).concat([keepPlan(P)]));
  P.plan = old.plan; P.planSource = old.src || 'claude'; P.planAt = Date.now(); P.updatedAt = P.planAt;
  Store.save('prof_' + P.pid, P);
  S.tab = 'plan'; S.exIdx = 0; render(); window.scrollTo(0, 0);
  toast(tr('กลับไปใช้แผนเดิมแล้ว แผนล่าสุดถูกเก็บไว้ในประวัติ', 'Back to the earlier plan. Your latest plan is kept in the history.'), 5000);
}

/* ---------- workout mode: one thing on screen at a time ---------- */
let wkInt = 0, wakeLock = null;
async function keepAwake(on) {
  try {
    if (on && !wakeLock && navigator.wakeLock) { wakeLock = await navigator.wakeLock.request('screen'); wakeLock.addEventListener('release', () => { wakeLock = null; }); }
    else if (!on && wakeLock) await wakeLock.release();
  } catch (e) { /* the screen may still dim; nothing else depends on this */ }
}
document.addEventListener('visibilitychange', () => { if (!document.hidden && S.view === 'work') keepAwake(true); });

function startWork() {
  const P = curP(), d = P.plan.days[S.day], date = dayDate(S.day), cur = Store.sessions(P.pid)[date];
  if (date > isoDate() || !d.exercises.length) return;
  const first = d.exercises.findIndex(e => !exDone(cur, e.id));
  Beep.ready(); S.timerEnd = 0; clearInterval(rtInt);
  // date and day are fixed for the whole session, so training past midnight still logs to the right day
  S.work = { date: date, i: first < 0 ? 0 : first, set: 1, mode: first > 0 ? 'set' : 'warm', end: 0, prev: null };
  S.view = 'work'; keepAwake(true); render(); window.scrollTo(0, 0);
}
function endWork() { clearInterval(wkInt); wkInt = 0; keepAwake(false); S.work = null; S.view = 'plan'; S.tab = 'plan'; Voice.stop(); render(); window.scrollTo(0, 0); }
const holdSec = e => (/วินาที/.test(e.reps) ? parseInt(e.reps, 10) : 0);
const mmss = s => Math.floor(s / 60) + ':' + String(s % 60).padStart(2, '0');

function workCount(sec, mode) { Beep.ready(); S.work.mode = mode; S.work.end = Date.now() + sec * 1000; clearInterval(wkInt); wkInt = setInterval(workTick, 200); }
function workTick() {
  const w = S.work; if (!w || !w.end) { clearInterval(wkInt); return; }
  const left = Math.max(0, Math.ceil((w.end - Date.now()) / 1000)), el = $('#wt');
  if (el) el.textContent = mmss(left);
  if (left) return;
  clearInterval(wkInt); w.end = 0; Beep.play();
  if (w.mode === 'hold') workSetDone(); else { w.mode = 'set'; render(); workSay(); }
}
function workSay() {
  const w = S.work, P = curP(), e = P.plan.days[S.day].exercises[w.i];
  if (w.mode === 'set') Voice.say([EXMAP[e.id].th, tr('เซ็ตที่ ', 'Set ') + w.set, repsLabel(e.reps)].concat(w.set === 1 && e.kg ? [tr('ใช้', 'Weight: ') + loadLabel(e)] : []));
}
function workSetDone() {
  const w = S.work, P = curP(), d = P.plan.days[S.day], e = d.exercises[w.i], n = setsNow(e, journey(P));
  if (w.set < n) { w.set++; w.prev = null; workCount(e.rest, 'rest'); render(); Voice.say([tr('พัก ', 'Rest for ') + e.rest + tr(' วินาที', ' seconds')]); return; }
  setDone([e.id], true);
  const cur = Store.sessions(P.pid)[dayDate(S.day)], open = d.exercises.map((q, i) => i).filter(i => !exDone(cur, d.exercises[i].id));
  w.prev = e.id; w.set = 1;
  if (!open.length) { w.mode = 'end'; w.end = 0; clearInterval(wkInt); render(); window.scrollTo(0, 0); Voice.say([tr('ทำครบทุกท่าแล้ว เก่งมาก', 'All exercises done. Great work!')]); return; }
  const next = open.find(i => i > w.i); w.i = next == null ? open[0] : next;
  workCount(e.rest, 'rest'); render(); window.scrollTo(0, 0); Voice.say([tr('พัก ', 'Rest for ') + e.rest + tr(' วินาที', ' seconds'), tr('ท่าต่อไป ', 'Next exercise: ') + EXMAP[d.exercises[w.i].id].th]);
}
function workAct(a) {
  const w = S.work; if (!w) return;
  const n = curP().plan.days[S.day].exercises.length;
  Beep.ready();
  if (a === 'begin') { w.mode = 'set'; w.prev = null; }
  else if (a === 'setdone') { workSetDone(); return; }
  else if (a === 'hold') workCount(holdSec(curP().plan.days[S.day].exercises[w.i]), 'hold');
  else if (a === 'skip') { clearInterval(wkInt); w.end = 0; w.mode = 'set'; w.prev = null; }
  else if (a === 'more') { w.end += 15000; workTick(); return; }
  else if (a === 'next' || a === 'prev') { clearInterval(wkInt); w.end = 0; w.i = clamp(w.i + (a === 'next' ? 1 : -1), 0, n - 1); w.set = 1; w.mode = 'set'; w.prev = null; }
  render(); if (a !== 'hold') { window.scrollTo(0, 0); workSay(); }
}
function viewWork() {
  const P = curP(), w = S.work, J = journey(P), d = P.plan.days[S.day], cur = Store.sessions(P.pid)[dayDate(S.day)], pr = dayProgress(d, cur);
  const top = '<div class="wo-top"><div><b>' + esc(d.title) + '</b><span class="num muted">' + tr('ทำแล้ว ', 'Done ') + pr.done + tr(' จาก ', ' of ') + pr.total + tr(' ท่า', ' exercises') + '</span></div><button class="btn-ghost" data-act="workexit">' + tr('ออก', 'Exit') + '</button></div><div class="pbar"><i style="width:' + pr.pct + '%"></i></div>';
  const wrap = h => '<div class="wo">' + top + h + '</div>';
  if (w.mode === 'warm') return wrap('<section class="panel active"><h1>' + tr('วอร์มอัพก่อน', 'Warm up first') + '</h1><ol class="wo-list">' + warmupOf(P.form, d).map(x => '<li>' + esc(x) + '</li>').join('') + '</ol><button class="btn green bigdone" data-act="work" data-w="begin">' + tr('วอร์มเสร็จ เริ่มท่าแรก', 'Warm-up done, start the first exercise') + '</button></section>');
  if (w.mode === 'end') return wrap('<section class="panel active"><h1>' + tr('ทำครบทุกท่าแล้ว', 'All exercises done') + '</h1><p>' + tr('บันทึกวัน', 'Saved for ') + DAYS[S.day] + tr('ที่ ', ', ') + fmtDate(dayDate(S.day)) + tr(' ให้แล้ว', '.') + '</p>' + (w.prev && canFeel(dayDate(S.day)) ? feelRow(w.prev, cur) : '') +
    (d.cooldown.length ? '<h3 class="sub">' + tr('คูลดาวน์', 'Cool-down') + '</h3><ol class="wo-list">' + d.cooldown.map(x => '<li>' + esc(x) + '</li>').join('') + '</ol>' : '') + (d.cardio ? '<p class="sub">' + tr('คาร์ดิโอ: ', 'Cardio: ') + esc(d.cardio) + '</p>' : '') + '<button class="btn bigdone" data-act="workexit">' + tr('กลับไปหน้าแผน', 'Back to the plan') + '</button></section>');
  const e = d.exercises[w.i], x = EXMAP[e.id], q = shownDose(e, cur, J), hold = holdSec(e), left = w.end ? Math.max(0, Math.ceil((w.end - Date.now()) / 1000)) : 0;
  const info = '<h1>' + esc(x.th) + '</h1><p class="wo-set">' + tr('เซ็ต ', 'Set ') + '<b>' + w.set + '</b>' + tr(' จาก ', ' of ') + setsNow(e, J) + '</p><div class="wo-num">' + (e.kg ? '<span><small>' + tr('น้ำหนัก', 'Weight') + '</small><b>' + esc(loadLabel(q)) + '</b></span>' : '') + '<span><small>' + tr('จำนวน', 'Target') + '</small><b>' + esc(repsLabel(q.reps)) + '</b></span></div>' + (plateText(q) ? '<p class="hint">' + esc(plateText(q)) + '</p>' : '');
  const pic = '<div class="stage"><div class="anim" data-ex="' + x.id + '" data-big="1"></div></div>';
  if (w.mode === 'rest') return wrap('<section class="panel active wo-rest"><div class="eyebrow">' + tr('พัก', 'Rest') + '</div><div class="wo-clock num" id="wt" role="timer">' + mmss(left) + '</div><div class="actrow"><button class="btn" data-act="work" data-w="skip">' + tr('ข้ามการพัก', 'Skip rest') + '</button><button class="btn-ghost" data-act="work" data-w="more">' + tr('พักเพิ่ม 15 วินาที', 'Rest 15 more seconds') + '</button></div>' + (w.prev && canFeel(dayDate(S.day)) ? feelRow(w.prev, cur) : '') + '</section>' +
    '<section class="panel"><div class="eyebrow">' + tr('ต่อไป', 'Up next') + '</div>' + info.replace(/h1>/g, 'h3>') + pic + '</section>');
  return wrap('<section class="panel active"><div class="eyebrow">' + tr('ท่าที่ ', 'Exercise ') + (w.i + 1) + tr(' จาก ', ' of ') + d.exercises.length + '</div>' + info +
    (hold ? (w.mode === 'hold' ? '<div class="wo-clock num" id="wt" role="timer">' + mmss(left) + '</div><button class="btn green bigdone" data-act="work" data-w="setdone">' + tr('จบเซ็ตนี้เลย', 'End this set now') + '</button>' : '<button class="btn green bigdone" data-act="work" data-w="hold">' + tr('เริ่มจับเวลา ', 'Start the ') + hold + tr(' วินาที', '-second timer') + '</button>') : '<button class="btn green bigdone" data-act="work" data-w="setdone">' + tr('จบเซ็ต', 'Finish set') + '</button>') +
    pic + (e.note ? '<p class="note">' + esc(e.note) + '</p>' : '') + '<div class="actrow"><button class="btn-ghost" data-act="work" data-w="prev"' + (w.i ? '' : ' disabled') + '>' + tr('ท่าก่อนหน้า', 'Previous') + '</button><button class="btn-ghost" data-act="work" data-w="next"' + (w.i === d.exercises.length - 1 ? ' disabled' : '') + '>' + tr('ข้ามท่านี้', 'Skip this exercise') + '</button></div></section>');
}

/* ---------- sample menu built around the protein target ---------- */
// rounded, typical values per serving; brands and cooking change them
const PROTEIN = [[tr('อกไก่สุก 100 กรัม', 'Cooked chicken breast, 100 g'), 30], [tr('หมูสันในสุก 100 กรัม', 'Cooked pork loin, 100 g'), 27], [tr('ปลาสุก 100 กรัม', 'Cooked fish, 100 g'), 22], [tr('ไข่ไก่ 1 ฟอง', '1 egg'), 6], [tr('เต้าหู้แข็ง 100 กรัม', 'Firm tofu, 100 g'), 12], [tr('นมจืด 1 แก้ว (240 มล.)', 'Plain milk, 1 glass (240 ml)'), 8], [tr('นมถั่วเหลือง 1 แก้ว (240 มล.)', 'Soy milk, 1 glass (240 ml)'), 7], [tr('เวย์โปรตีน 1 สกู๊ป', 'Whey protein, 1 scoop'), 24]];
function menuCard(P, M) {
  // a menu made for other allergies is never shown; one made for other targets is marked
  const m = P.menu && P.menu.note === (P.menuNote || '') ? P.menu : null, old = m && (m.goalKcal !== M.kcal || m.goalProtein !== M.protein);
  return '<section class="card"><h3>' + tr('ตัวอย่างเมนู 1 วัน', 'Sample one-day menu') + '</h3><p class="hint" style="margin-bottom:8px">' + tr('AI จัดเมนูให้ใกล้ ', 'AI builds a menu close to ') + M.kcal.toLocaleString(LOCALE) + tr(' กิโลแคลอรี และโปรตีน ', ' kcal and ') + M.protein + tr(' กรัม', ' g of protein') + '</p>' +
    '<div class="field"><label for="menu_note">' + tr('แพ้อาหารหรือไม่กินอะไร', 'Food allergies or foods you do not eat') + '</label><input id="menu_note" type="text" maxlength="120" placeholder="' + tr('เช่น แพ้กุ้ง ไม่กินเนื้อวัว', 'e.g. allergic to shrimp, no beef') + '" value="' + esc(P.menuNote || '') + '"></div>' +
    '<div class="formbar sub"><button class="btn" data-act="menu"' + (S.menuBusy ? ' disabled' : '') + '>' + (S.menuBusy ? tr('กำลังจัดเมนู', 'Making the menu') : m ? tr('จัดเมนูใหม่', 'Make a new menu') : tr('ให้ AI จัดเมนู', 'Ask AI for a menu')) + '</button></div>' +
    (old ? '<div class="callout sub">' + tr('เมนูนี้จัดไว้ก่อนเป้าหมายพลังงานหรือโปรตีนเปลี่ยน กด "จัดเมนูใหม่" เพื่อให้ตรงกับตอนนี้', 'This menu was made before your energy or protein target changed. Press “Make a new menu” to match it.') + '</div>' : '') +
    (m ? langNote(m) + '<table class="table sub"><thead><tr><th>' + tr('มื้อ', 'Meal') + '</th><th class="r">' + tr('โปรตีน', 'Protein') + '</th><th class="r">' + tr('พลังงาน', 'Energy') + '</th></tr></thead><tbody>' + m.meals.map(x => '<tr><td><b>' + esc(x.name) + '</b><br>' + esc(x.food) + '</td><td class="r">' + x.protein + tr(' ก.', ' g') + '</td><td class="r">' + x.kcal + '</td></tr>').join('') +
      '<tr><td><b>' + tr('รวม', 'Total') + '</b></td><td class="r"><b>' + m.meals.reduce((a, x) => a + x.protein, 0) + tr(' ก.', ' g') + '</b></td><td class="r"><b>' + m.meals.reduce((a, x) => a + x.kcal, 0).toLocaleString(LOCALE) + '</b></td></tr></tbody></table>' + '<p class="hint sub">' + tr('ค่าโดยประมาณจาก AI ถ้าแพ้อาหาร ตรวจส่วนผสมเองทุกครั้ง', 'AI estimates. If you have a food allergy, always check the ingredients yourself.') + '</p>' : '') +
    '<details class="sub"' + (S.menuFail ? ' open' : '') + '><summary>' + tr('อาหารที่ให้โปรตีน', 'Foods with protein') + '</summary><table class="table"><tbody>' + PROTEIN.map(x => '<tr><td>' + x[0] + '</td><td class="r">' + tr('ประมาณ ', 'About ') + x[1] + tr(' ก.', ' g') + '</td></tr>').join('') + '</tbody></table></details></section>';
}
function cleanMenu(raw) {
  const meals = (raw && Array.isArray(raw.meals) ? raw.meals : []).slice(0, 6).map(x => ({ name: String((x && x.name) || '').slice(0, 30), food: String((x && x.food) || '').slice(0, 320), protein: Math.round(+(x && x.protein)), kcal: Math.round(+(x && x.kcal)) }))
    .filter(x => x.name && x.food && x.protein >= 0 && x.protein <= 120 && x.kcal > 0 && x.kcal <= 2500);
  if (meals.length < 2) throw new Error('bad_menu');
  return { at: Date.now(), lang: LANG, meals: meals };
}
async function makeMenu() {
  const pid = S.pid, F = curP().form, M = metrics(F), note = ($('#menu_note').value || '').trim().slice(0, 120);
  if (S.menuBusy) return;
  Store.save('prof_' + pid, Object.assign(clone(curP()), { menuNote: note, updatedAt: Date.now() }));
  S.menuBusy = true; S.menuFail = false; render();
  try {
    const got = await askClaude(menuRules(F, M, note) + tr('\nตอบเป็น JSON อย่างเดียว: ', '\nWrite every text value in English. If you send the menu through a connector, also write your short reply to the user and the text of its return link in English. Answer with JSON only: ') + MENU_FORM, { cache: false },
      { title: tr('ให้ Claude จัดเมนู 1 วัน', 'Ask Claude for a one-day menu'), done: tr('ใช้เมนูจากคำตอบนี้', 'Use the menu in this answer'), again: { kind: 'menu', pid: pid } }, t => cleanMenu(parseJSONText(t)));
    const menu = Object.assign(got, { note: note, goalKcal: M.kcal, goalProtein: M.protein }), P = Store.profile(pid);
    if (P) Store.save('prof_' + pid, Object.assign(clone(P), { menu: menu, menuNote: note, updatedAt: Date.now() }));
    toast(tr('จัดเมนูแล้ว', 'Menu ready'));
  } catch (e) { if (!e || e.code !== 'cancelled') { S.menuFail = true; toast(tr('AI จัดเมนูไม่ได้ในตอนนี้ ดูรายการอาหารที่ให้โปรตีนไปก่อนได้', 'AI cannot make a menu right now. Use the list of foods with protein for now.'), 6000); } }
  S.menuBusy = false;
  if (S.view === 'plan') render();
}

/* ---------- the plan as one file that opens anywhere and prints on paper ---------- */
function planHtml(P) {
  const J = journey(P), F = P.form, M = metrics(F);
  return '<!DOCTYPE html><html lang="' + LANG + '"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><title>' + tr('แผนฝึก ', 'Workout plan ') + esc(P.nick) + '</title><style>' +
    'body{font:15px/1.5 "Leelawadee UI","Noto Sans Thai",Tahoma,sans-serif;color:#16233C;max-width:820px;margin:24px auto;padding:0 16px}h1{color:#306FC7;margin:0 0 4px}h2{font-size:18px;margin:22px 0 6px;border-left:6px solid #F6C24A;padding-left:10px}table{width:100%;border-collapse:collapse}td,th{border-bottom:1px solid #DCE4F1;padding:6px;text-align:left;vertical-align:top}th{color:#306FC7}.box{width:20px;height:20px;border:2px solid #43938F;border-radius:4px;display:inline-block}section{break-inside:avoid}.warn{border-left:6px solid #DA3832;padding:6px 10px}p{margin:4px 0}</style></head><body>' +
    '<h1>' + tr('แผนฝึกของ ', 'Workout plan for ') + esc(P.nick) + '</h1><p>' + tr('เป้าหมาย: ', 'Goal: ') + esc(GOALS[F.goal].t) + tr(' พลังงานวันละ ', '. Energy per day: ') + M.kcal + tr(' กิโลแคลอรี โปรตีน ', ' kcal, protein ') + M.protein + tr(' กรัม', ' g') + '</p>' +
    ((P.plan.safety || []).length ? '<div class="warn">' + P.plan.safety.map(esc).join('<br>') + '</div>' : '') +
    P.plan.days.map((d, i) => '<section><h2>' + tr('วัน', '') + DAYS[i] + ': ' + esc(d.title) + '</h2>' + (d.exercises.length ?
      '<p>' + tr('วอร์มอัพ: ', 'Warm-up: ') + esc(warmupOf(F, d).join(' / ')) + '</p><table><thead><tr><th>' + tr('ท่า', 'Exercise') + '</th><th>' + tr('น้ำหนัก', 'Weight') + '</th><th>' + tr('เซ็ต', 'Sets') + '</th><th>' + tr('จำนวน', 'Reps') + '</th><th>' + tr('พัก', 'Rest') + '</th><th>' + tr('ทำแล้ว', 'Done') + '</th></tr></thead><tbody>' + d.exercises.map(e =>
        '<tr><td>' + esc(EXMAP[e.id].th) + '</td><td>' + esc(loadLabel(e) || '-') + '</td><td>' + setsNow(e, J) + '</td><td>' + esc(repsLabel(e.reps)) + '</td><td>' + e.rest + tr(' วินาที', ' sec') + '</td><td><span class="box"></span></td></tr>').join('') + '</tbody></table>' : '<p>' + esc(d.cardio || tr('พักเต็มวัน', 'Full rest day')) + '</p>') +
      (d.exercises.length && d.cooldown.length ? '<p>' + tr('คูลดาวน์: ', 'Cool-down: ') + esc(d.cooldown.join(' / ')) + '</p>' : '') + '</section>').join('') +
    '<p>' + tr('ข้อมูลนี้เป็นคำแนะนำทั่วไป ไม่ใช่คำแนะนำทางการแพทย์ หยุดทันทีเมื่อเจ็บแปลบ เวียนหัว หรือเจ็บหน้าอก', 'This is general advice, not medical advice. Stop at once if you feel sharp pain, dizziness or chest pain.') + '</p></body></html>';
}
async function savePlan() {
  if (await saveFile('fitness-plan.html', planHtml(curP()), 'text/html;charset=utf-8')) toast(tr('สร้างไฟล์แผนแล้ว เปิดไฟล์แล้วสั่งพิมพ์ได้', 'Plan file created. Open it to print.'), 6000);
}
