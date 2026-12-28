'use strict';
/* ============================================================
   Core: helpers, options, body metrics, storage, plan generation
   ============================================================ */
const { EX, EXMAP, canDo } = window.FIT;

const esc = s => String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const $ = (s, r) => (r || document).querySelector(s);
const $$ = (s, r) => Array.from((r || document).querySelectorAll(s));
const num = v => { const n = parseFloat(v); return isFinite(n) ? n : null; };
const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
const clone = o => JSON.parse(JSON.stringify(o));
const isoDate = d => { d = d || new Date(); const z = new Date(d.getTime() - d.getTimezoneOffset() * 60000); return z.toISOString().slice(0, 10); };
const parseISO = s => { const p = s.split('-'); return new Date(+p[0], +p[1] - 1, +p[2]); };
const fmtDate = s => parseISO(s).toLocaleDateString(LOCALE, { day: 'numeric', month: 'short' });
const uid = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 6);
const r1 = n => Math.round(n * 10) / 10;
const DAYS = [tr('จันทร์', 'Monday'), tr('อังคาร', 'Tuesday'), tr('พุธ', 'Wednesday'), tr('พฤหัสบดี', 'Thursday'), tr('ศุกร์', 'Friday'), tr('เสาร์', 'Saturday'), tr('อาทิตย์', 'Sunday')];
const DS = [tr('จ.', 'Mon'), tr('อ.', 'Tue'), tr('พ.', 'Wed'), tr('พฤ.', 'Thu'), tr('ศ.', 'Fri'), tr('ส.', 'Sat'), tr('อา.', 'Sun')];
const todayIdx = () => (new Date().getDay() + 6) % 7;
function weekStart(d) {
  const x = new Date(d.getFullYear(), d.getMonth(), d.getDate());
  x.setDate(x.getDate() - ((x.getDay() + 6) % 7));
  return isoDate(x);
}

/* ---------- options ---------- */
const GOALS = {
  fatloss: { t: tr('ลดไขมัน', 'Lose fat'), d: tr('ลดไขมัน รักษากล้ามเนื้อไว้', 'Lose fat while keeping muscle'), adj: -0.18 },
  muscle: { t: tr('เพิ่มกล้ามเนื้อ', 'Build muscle'), d: tr('สร้างกล้ามเนื้อ น้ำหนักขึ้นช้าๆ', 'Gain muscle, with slow weight gain'), adj: 0.08 },
  lose: { t: tr('ลดน้ำหนัก', 'Lose weight'), d: tr('น้ำหนักลง เน้นเผาผลาญพลังงาน', 'Bring weight down by burning more energy'), adj: -0.22 },
  gain: { t: tr('เพิ่มน้ำหนัก', 'Gain weight'), d: tr('กินและฝึกเพื่อเพิ่มมวลร่างกาย', 'Eat and train to add body mass'), adj: 0.15 },
  strength: { t: tr('เพิ่มความแข็งแรง', 'Get stronger'), d: tr('ยกหนักขึ้น พัฒนาท่าหลัก', 'Lift heavier and improve the main lifts'), adj: 0.03 },
  fit: { t: tr('สุขภาพและความฟิต', 'Health and fitness'), d: tr('แข็งแรง คล่องตัว สุขภาพดี', 'Strong, mobile and healthy'), adj: 0 }
};
const LIFE = {
  sedentary: { t: tr('นั่งทำงานเป็นหลัก (เดินน้อยกว่า 5,000 ก้าว/วัน)', 'Mostly sitting (under 5,000 steps/day)'), f: 1.25 },
  light: { t: tr('ยืนหรือเดินบ้าง (5,000-8,000 ก้าว/วัน)', 'Some standing or walking (5,000-8,000 steps/day)'), f: 1.4 },
  active: { t: tr('เคลื่อนไหวมาก หรืองานใช้แรง (มากกว่า 10,000 ก้าว/วัน)', 'Very active or physical work (over 10,000 steps/day)'), f: 1.55 }
};
const SLEEP = { '5': tr('น้อยกว่า 6 ชั่วโมง', 'Less than 6 hours'), '6.5': tr('6-7 ชั่วโมง', '6-7 hours'), '7.5': tr('7-8 ชั่วโมง', '7-8 hours'), '9': tr('มากกว่า 8 ชั่วโมง', 'More than 8 hours') };
const STRESS = { low: tr('น้อย', 'Low'), mid: tr('ปานกลาง', 'Medium'), high: tr('สูง', 'High') };
const EXPS = { beginner: tr('เริ่มต้น (น้อยกว่า 6 เดือน)', 'Beginner (under 6 months)'), mid: tr('ปานกลาง (6 เดือน-2 ปี)', 'Intermediate (6 months to 2 years)'), adv: tr('ชำนาญ (มากกว่า 2 ปี)', 'Advanced (over 2 years)') };
const STYLES = { weights: tr('เน้นเวท', 'Weights first'), mix: tr('เวทผสมคาร์ดิโอ', 'Weights and cardio') };
const liftFirst = F => F.style !== 'mix';   // weight training is the default
const FOCUS = { full: tr('ทั้งตัว', 'Full body'), upper: tr('ช่วงบน', 'Upper body'), lower: tr('ขาและก้น', 'Legs and glutes'), core: tr('หน้าท้อง', 'Abs'), back: tr('หลังและท่าทาง', 'Back and posture') };
const EQUIP = {
  dumbbell: tr('ดัมเบล', 'Dumbbells'), barbell: tr('บาร์เบล + แร็ค', 'Barbell + rack'), bench: tr('ม้านั่ง หรือเก้าอี้ที่มั่นคง', 'Bench or a sturdy chair'), pullup: tr('บาร์โหน', 'Pull-up bar'),
  band: tr('ยางยืด', 'Resistance bands'), kettlebell: tr('เคตเทิลเบล', 'Kettlebells'), cardio: tr('ลู่วิ่ง / จักรยาน', 'Treadmill / bike'), gym: tr('ฟิตเนสเต็มรูปแบบ (มีครบ)', 'Full gym (has everything)')
};
const CONDS = {
  heart: tr('โรคหัวใจ หรือความดันโลหิตสูง', 'Heart disease or high blood pressure'), diabetes: tr('เบาหวาน', 'Diabetes'), back: tr('ปวดหลัง หรือหมอนรองกระดูก', 'Back pain or a slipped disc'),
  knee: tr('ปัญหาข้อเข่า', 'Knee problems'), shoulder: tr('ปัญหาข้อไหล่', 'Shoulder problems'), pregnant: tr('ตั้งครรภ์ หรือหลังคลอดไม่เกิน 6 เดือน', 'Pregnant, or gave birth within 6 months'), surgery: tr('ผ่าตัดภายใน 1 ปี', 'Surgery within the past year')
};

function defaultDraft() {
  return {
    nick: '', sex: '', age: '', weight: '', height: '', bf: '', waist: '', neck: '', hip: '',
    lifestyle: 'sedentary', sleep: '7.5', stress: 'mid', goal: 'fatloss', targetWeight: '', targetBf: '', weeks: '12',
    style: 'weights', focus: ['full'], exp: 'beginner', days: '3', minutes: '45', equip: [], dbSet: '', cond: [], notes: '', avoid: ''
  };
}

/* ---------- body metrics ---------- */
function navyBF(F) {
  const male = F.sex === 'm';
  if (!F.waist || !F.neck || !F.height) return null;
  if (male) {
    if (F.waist <= F.neck) return null;
    return 86.010 * Math.log10(F.waist - F.neck) - 70.041 * Math.log10(F.height) + 36.76;
  }
  if (!F.hip || F.waist + F.hip <= F.neck) return null;
  return 163.205 * Math.log10(F.waist + F.hip - F.neck) - 97.684 * Math.log10(F.height) - 78.387;
}
function bmiLabel(b) {
  if (b < 18.5) return [tr('น้ำหนักน้อย', 'Underweight'), 'y'];
  if (b < 23) return [tr('สมส่วน', 'Healthy weight'), 'g'];
  if (b < 25) return [tr('เริ่มน้ำหนักเกิน', 'Slightly overweight'), 'y'];
  if (b < 30) return [tr('อ้วนระดับ 1', 'Obese, class 1'), 'r'];
  return [tr('อ้วนระดับ 2', 'Obese, class 2'), 'r'];
}
function bfLabel(bf, male) {
  const c = male ? [13, 20, 25] : [20, 30, 35];
  if (bf <= c[0]) return [tr('ต่ำ (แบบนักกีฬา)', 'Low (athlete level)'), 'g'];
  if (bf <= c[1]) return [tr('อยู่ในเกณฑ์ปกติ', 'Normal range'), 'g'];
  if (bf <= c[2]) return [tr('ค่อนข้างสูง', 'Fairly high'), 'y'];
  return [tr('สูง', 'High'), 'r'];
}
function metrics(F) {
  const male = F.sex === 'm';
  const w = F.weight, h = F.height, a = F.age;
  const bmi = w / Math.pow(h / 100, 2);
  let bf = F.bf != null ? F.bf : null, bfSrc = bf != null ? tr('ที่คุณกรอก', 'from your answers') : '';
  if (bf == null) { const n = navyBF(F); if (n != null && n > 2 && n < 60) { bf = r1(n); bfSrc = tr('ประเมินจากรอบเอวและคอ', 'estimated from waist and neck'); } }
  const lbm = bf != null ? w * (1 - bf / 100) : null;
  const bmr = lbm ? 370 + 21.6 * lbm : 10 * w + 6.25 * h - 5 * a + (male ? 5 : -161);
  const life = (LIFE[F.lifestyle] || LIFE.sedentary).f;
  const tdee = bmr * life + (F.days * F.minutes * 6) / 7;
  const g = GOALS[F.goal] || GOALS.fit;
  let kcal = tdee * (1 + g.adj);
  kcal = Math.max(kcal, bmr * 1.05, male ? 1500 : 1200);
  kcal = Math.round(kcal / 10) * 10;
  const perKg = { fatloss: 2.0, lose: 1.9, muscle: 2.0, gain: 1.8, strength: 1.8, fit: 1.6 }[F.goal] || 1.6;
  const protein = Math.round(w * perKg / 5) * 5;
  const fat = Math.round(kcal * 0.27 / 9);
  const carb = Math.max(0, Math.round((kcal - protein * 4 - fat * 9) / 4));
  const weekly = r1((kcal - tdee) * 7 / 7700);
  const water = Math.round(w * 35 / 100) * 100;
  let timeline = null;
  if (F.targetWeight && F.weeks) {
    const diff = F.targetWeight - w;
    const perWeek = diff / F.weeks;
    const safe = diff < 0 ? 0.0075 * w : 0.004 * w;
    timeline = { diff: r1(diff), perWeek: r1(perWeek), tooFast: Math.abs(perWeek) > safe * 1.25 && Math.abs(diff) > 0.5, recWeeks: Math.ceil(Math.abs(diff) / safe) };
    const wrongWay = (diff < 0 && g.adj > 0) || (diff > 0 && g.adj < 0);
    timeline.mismatch = wrongWay;
  }
  return { bmi: r1(bmi), bmiL: bmiLabel(bmi), bf, bfSrc, bfL: bf != null ? bfLabel(bf, male) : null, lbm: lbm ? r1(lbm) : null,
    bmr: Math.round(bmr), tdee: Math.round(tdee), kcal, protein, fat, carb, weekly, water, timeline };
}

/* ---------- validation / parse ---------- */
function parseDraft(D) {
  const F = {
    nick: (D.nick || '').trim().slice(0, 30), sex: D.sex, age: num(D.age), weight: num(D.weight), height: num(D.height),
    bf: num(D.bf), waist: num(D.waist), neck: num(D.neck), hip: num(D.hip), lifestyle: D.lifestyle, sleep: D.sleep, stress: D.stress,
    goal: D.goal, targetWeight: num(D.targetWeight), targetBf: num(D.targetBf), weeks: num(D.weeks), style: STYLES[D.style] ? D.style : 'weights', focus: D.focus.slice(), exp: D.exp, days: num(D.days), minutes: num(D.minutes),
    equip: D.equip.slice(), dbSet: D.equip.indexOf('dumbbell') >= 0 ? (D.dbSet || '').trim().slice(0, 60) : '', cond: D.cond.slice(), notes: (D.notes || '').trim().slice(0, 300)
  };
  const E = {};
  if (!F.nick) E.nick = tr('ใส่ชื่อเล่นหรือชื่อโปรไฟล์', 'Enter a nickname or profile name');
  if (F.sex !== 'm' && F.sex !== 'f') E.sex = tr('เลือกเพศ', 'Choose a sex');
  if (F.age == null || F.age < 14 || F.age > 80) E.age = tr('อายุ 14-80 ปี', 'Age 14-80');
  if (F.weight == null || F.weight < 30 || F.weight > 250) E.weight = tr('น้ำหนัก 30-250 กก.', 'Weight 30-250 kg');
  if (F.height == null || F.height < 120 || F.height > 230) E.height = tr('ส่วนสูง 120-230 ซม.', 'Height 120-230 cm');
  if (F.bf != null && (F.bf < 3 || F.bf > 60)) E.bf = tr('% ไขมัน 3-60', 'Body fat 3-60%');
  if (F.targetWeight != null && (F.targetWeight < 30 || F.targetWeight > 250)) E.targetWeight = tr('น้ำหนักเป้าหมาย 30-250 กก.', 'Target weight 30-250 kg');
  if (F.targetBf != null && (F.targetBf < 4 || F.targetBf > 50)) E.targetBf = tr('เป้าหมาย % ไขมัน 4-50', 'Target body fat 4-50%');
  if (F.equip.indexOf('dumbbell') >= 0 && F.equip.indexOf('gym') < 0 && !parseDb(F.dbSet)) E.dbSet = tr('ใส่น้ำหนักดัมเบลที่มี เช่น 5, 10 หรือ 2-20', 'Enter the dumbbell weights you have, e.g. 5, 10 or 2-20');
  if (!F.focus.length) F.focus = ['full'];
  return { F: F, E: E };
}

/* ---------- plan helpers ---------- */
// one exact number: a range left in an older plan or an AI answer becomes its midpoint
const RANGE = /(\d+(?:\.\d+)?)\s*(?:-|–|—|~|ถึง|to)\s*(\d+(?:\.\d+)?)/;
const oneNumber = r => String(r == null ? '' : r).replace(RANGE, (m, a, b, i, all) => { const mid = (+a + +b) / 2; return /วินาที/.test(all) ? Math.round(mid / 5) * 5 : Math.round(mid); });
const repsLabel = r => { r = oneNumber(r); if (!/[ก-๙]/.test(r)) r += ' ครั้ง'; return LANG === 'en' ? repsEn(r) : r; };
const hasRange = plan => plan.days.some(d => d.exercises.some(e => RANGE.test(e.reps)));

/* Sets, reps and rest for one person and one exercise. Used by the built-in plan, as the
   reference numbers in the prompt, and to fill in an AI answer that has no usable number. */
const BODY_REPS = { // [beginner, mid, adv] for moves whose load is the body itself
  squat: [12, 15, 20], lunge: [8, 10, 12], glute_bridge: [12, 15, 20], calf_raise: [15, 18, 20], pushup: [8, 12, 18], bench_dip: [8, 10, 15],
  pullup: [4, 6, 10], crunch: [12, 15, 20], leg_raise: [8, 12, 15], superman: [10, 12, 15], plank: [20, 40, 60], mountain_climber: [20, 30, 40], jog_in_place: [30, 40, 45]
};
/* ---------- working weight ----------
   Estimated one-rep max as a share of body weight [beginner, mid, adv] for the TOTAL load, lowered for sex and age,
   then taken down to a weight that leaves a few reps in reserve. Starting estimates only: a trainer should review them. */
const STRENGTH = { barbell_squat: [0.65, 1.0, 1.4], bench_press: [0.5, 0.8, 1.1], rdl: [0.5, 0.8, 1.1], overhead_press: [0.3, 0.48, 0.65], bent_over_row: [0.4, 0.6, 0.85], bicep_curl: [0.2, 0.32, 0.42], goblet_squat: [0.25, 0.38, 0.5],
  db_bench: [0.42, 0.66, 0.9], barbell_row: [0.45, 0.7, 0.95], barbell_rdl: [0.55, 0.9, 1.25], barbell_press: [0.32, 0.5, 0.68], db_lunge: [0.3, 0.5, 0.7],
  lateral_raise: [0.1, 0.2, 0.3], triceps_ext: [0.15, 0.25, 0.35], lat_pulldown: [0.45, 0.7, 0.95], leg_press: [1.2, 1.9, 2.6] };
const BAR_MOVES = ['barbell_squat', 'bench_press', 'barbell_rdl', 'barbell_row', 'barbell_press'], MACHINES = { lat_pulldown: 5, leg_press: 10 };
const LOWER = ['barbell_squat', 'rdl', 'barbell_rdl', 'goblet_squat', 'db_lunge', 'leg_press'], ONE_DB = ['goblet_squat', 'triceps_ext'], SMALL = ['bicep_curl', 'lateral_raise', 'triceps_ext'];
const perSide = (x, r) => String(r) + (/lunge/.test(x.id) ? ' ครั้ง/ข้าง' : '');
const BAR_KG = 20, KETTLE = [4, 6, 8, 10, 12, 16, 20, 24, 28, 32];
// "5, 8, 10" = pairs owned; "2-20" = adjustable; empty = no limit known
function parseDb(s) {
  s = String(s || '').trim(); if (!s) return null;
  const n = (s.match(/\d+(?:\.\d+)?/g) || []).map(Number).filter(v => v >= 0.5 && v <= 80).sort((a, b) => a - b);
  if (!n.length) return null;
  return n.length === 2 && RANGE.test(s) ? { min: n[0], max: n[1] } : { list: n };
}
const dbSteps = (() => { const o = []; for (let k = 1; k < 10; k++) o.push(k); for (let k = 10; k <= 60; k += 2.5) o.push(k); return o; })();
// which tool this person uses for the move, and the weights they can pick from
function toolFor(F, x) {
  const q = F.equip || [], gym = q.indexOf('gym') >= 0, has = k => gym || q.indexOf(k) >= 0, own = gym ? null : parseDb(F.dbSet) || (F.dbKg ? { min: 1, max: F.dbKg } : null);
  if (MACHINES[x.id]) { const st = MACHINES[x.id], mc = { unit: 'mc', opts: [] }; for (let k = st; k <= st * 40; k += st) mc.opts.push(k); return gym ? [mc] : []; }
  const takes = k => x.need.some(n => [].concat(n).indexOf(k) >= 0);
  const db = { unit: ONE_DB.indexOf(x.id) >= 0 ? 'one' : 'db', opts: own && own.list ? own.list : dbSteps.filter(k => !own || (k >= own.min && k <= own.max)) };
  if (own && !own.list && db.opts.indexOf(own.max) < 0) db.opts = db.opts.concat(own.max);
  const bar = { unit: 'bar', opts: [] }; for (let k = BAR_KG; k <= 200; k += 2.5) bar.opts.push(k);
  const kb = { unit: ONE_DB.indexOf(x.id) >= 0 ? 'kb1' : 'kb', opts: KETTLE };
  const out = [];
  // the tool always matches the picture: barbell moves use a barbell, the rest use dumbbells or kettlebells
  if (BAR_MOVES.indexOf(x.id) >= 0) { if (has('barbell')) out.push(bar); }
  else { if (has('dumbbell') && takes('dumbbell')) out.push(db); if (has('kettlebell') && takes('kettlebell')) out.push(kb); }
  return out;
}
/* weight for this person at `reps`: null for body-weight moves; ok:false when even the lightest option is too heavy.
   Reps change only when the weights owned are lighter or heavier than ideal. */
function loadFor(F, x, reps) {
  const s = STRENGTH[x.id]; if (!s) return null;
  const lv = { beginner: 0, mid: 1, adv: 2 }[F.exp] || 0, gentle = isGentle(F), lower = LOWER.indexOf(x.id) >= 0;
  const bw = Math.min(F.weight, 25 * Math.pow(F.height / 100, 2));       // extra fat mass does not add strength
  const max = bw * s[lv] * (F.sex === 'f' ? (lower ? 0.7 : 0.55) : 1) * (F.age >= 60 ? 0.7 : F.age >= 50 ? 0.85 : F.age < 18 ? 0.85 : 1) * (gentle ? 0.55 : 1);
  const spare = gentle ? 5 : [4, 3, 2][lv];
  for (const t of toolFor(F, x)) {
    const each = t.unit === 'db' || t.unit === 'kb' ? 2 : 1, e1 = max / each, ideal = e1 / (1 + (reps + spare) / 30);
    const fit = t.opts.filter(k => k <= ideal * 1.04), kg = fit.length ? fit[fit.length - 1] : t.opts[0];
    let r = reps;
    const can = Math.floor(30 * (e1 / kg - 1)) - spare;                    // reps this weight allows with the same reserve
    if (kg > ideal * 1.04) { r = Math.min(reps, can); if (r < 5) continue; }
    else if (kg < ideal * 0.85) r = clamp(can, reps, gentle ? 15 : 20);
    return { ok: true, kg: kg, unit: t.unit, reps: r, limit: ideal * 1.15, opts: t.opts };
  }
  return { ok: false };
}
const usable = (F, x) => { if (!canDo(x, F.equip)) return false; const q = prescribe(F, x); return !STRENGTH[x.id] || !!q.kg; };
const kgText = k => String(Math.round(k * 100) / 100);
function loadLabel(e) {
  if (!e.kg) return STRENGTH[e.id] ? '' : tr('น้ำหนักตัว', 'Body weight');
  const k = kgText(e.kg);
  if (e.unit === 'mc') return (e.id === 'leg_press' ? tr('แผ่นน้ำหนักรวม ', 'Plates total ') : tr('ตั้งเครื่องที่ ', 'Set the machine to ')) + k + tr(' กก.', ' kg');
  if (e.unit === 'bar') return e.kg <= BAR_KG ? tr('บาร์เปล่า ', 'Empty bar ') + k + tr(' กก.', ' kg') : tr('บาร์เบลรวม ', 'Barbell total ') + k + tr(' กก.', ' kg');
  return { db: tr('ดัมเบลข้างละ ', '2 dumbbells, each '), one: tr('ดัมเบล 1 อัน ', '1 dumbbell, '), kb: tr('เคตเทิลเบลข้างละ ', '2 kettlebells, each '), kb1: tr('เคตเทิลเบล 1 อัน ', '1 kettlebell, ') }[e.unit] + k + tr(' กก.', ' kg');
}
const plateText = e => (e.unit === 'bar' && e.kg > BAR_KG ? tr('บาร์ ', 'Bar ') + BAR_KG + tr(' กก. + แผ่นข้างละ ', ' kg + plates, each side ') + kgText((e.kg - BAR_KG) / 2) + tr(' กก.', ' kg') : e.id === 'leg_press' && e.kg ? tr('ใส่แผ่นข้างละ ', 'Load each side with ') + kgText(e.kg / 2) + tr(' กก. ไม่รวมตัวเครื่อง', ' kg, not counting the machine itself') : e.unit === 'mc' ? tr('เครื่องแต่ละรุ่นหนักไม่เท่ากัน ถ้าไม่มีเลขนี้ให้ใช้ช่องที่เบากว่า', 'Machines differ. If yours does not have this number, use the next lighter setting.') : '');
const doseLabel = e => (e.kg ? loadLabel(e) + ' · ' : '') + e.sets + tr(' เซ็ต x ', ' ' + plural(e.sets, 'set') + ' x ') + repsLabel(e.reps);
const needsDose = plan => hasRange(plan) || plan.days.some(d => d.exercises.some(e => STRENGTH[e.id] && !e.kg));
const setsNow = (e, J) => (J.blockWeek === 4 ? Math.max(1, Math.ceil(e.sets / 2)) : e.sets);   // lighter week, worked out for the user

const isGentle = F => ['heart', 'pregnant', 'surgery'].some(k => (F.cond || []).indexOf(k) >= 0);
function prescribe(F, x) {
  const lv = { beginner: 0, mid: 1, adv: 2 }[F.exp] || 0, gentle = isGentle(F), bmi = F.weight / Math.pow(F.height / 100, 2);
  const tired = F.sleep === '5' || F.stress === 'high';
  const base = { fatloss: [3, 12, 45], lose: [3, 12, 45], muscle: [3, 10, 75], gain: [3, 10, 90], strength: [4, 5, 120], fit: [3, 10, 60] }[F.goal] || [3, 10, 60];
  let sets = base[0] + (lv === 2 ? 1 : lv === 0 ? -1 : 0), rest = base[2], reps;
  if (F.goal === 'strength' && lv === 0) sets = 3;
  if (x.hold) { sets = 3; rest = 30; }
  if (tired || F.age >= 60) sets--;
  if (F.age >= 60) rest += 30;
  const body = BODY_REPS[x.id];
  if (body) {
    let k = 1;
    if (F.sex === 'f' && (x.id === 'pushup' || x.id === 'pullup')) k *= 0.6;
    if (bmi >= 30) k *= 0.8; else if (bmi >= 25) k *= 0.9;
    if (F.age >= 60) k *= 0.8; else if (F.age >= 50) k *= 0.9;
    if (gentle) k *= 0.85;
    reps = body[lv] * k;
    reps = x.hold ? Math.max(10, Math.round(reps / 5) * 5) + ' วินาที' : Math.max(3, Math.round(reps)) + (x.id === 'lunge' ? ' ครั้ง/ข้าง' : '');
  } else {
    reps = base[1] + (lv === 0 ? (F.goal === 'strength' ? 3 : 2) : 0);
    if (F.age >= 50) reps = Math.max(reps, 10);         // lighter load, kinder to the joints
    if (SMALL.indexOf(x.id) >= 0) reps = Math.max(reps, x.id === 'bicep_curl' ? 8 : 10);
    if (gentle) reps = 12;
    reps = perSide(x, reps);
  }
  const out = { sets: gentle ? 2 : clamp(sets, 2, 5), reps: reps, rest: gentle ? Math.max(90, rest) : rest };
  const w = loadFor(F, x, parseInt(reps, 10));
  if (w && w.ok) { out.kg = w.kg; out.unit = w.unit; out.reps = perSide(x, w.reps); }
  return out;
}
// the AI's weight, kept within what this person should manage and what they own. before: weight in the previous plan
function cleanLoad(e, F, x, before) {
  if (!STRENGTH[x.id]) return e;
  const n = parseInt(e.reps, 10) || 10, w = loadFor(F, x, n);
  if (!w || !w.ok) return null;
  const limit = Math.max(w.limit, before && before.unit === w.unit && !isGentle(F) ? before.kg * 1.1 : 0), v = +e.kg;
  const fit = v > 0 ? w.opts.filter(k => k <= Math.min(v, limit) * 1.001 && k >= w.kg * 0.5) : [];
  if (fit.length) e.kg = fit[fit.length - 1]; else { e.kg = w.kg; e.reps = perSide(x, w.reps); }
  e.unit = w.unit;
  return e;
}
function cleanReps(r, F, x) {
  const s = repsTh(oneNumber(String(r == null ? '' : r).trim())).slice(0, 24), n = parseInt((/\d+/.exec(s) || [])[0], 10);
  if (!n || (!/วินาที|นาที/.test(s) && !x.hold && n > 50)) return prescribe(F, x).reps;
  return x.hold && !/[ก-๙]/.test(s) ? Math.max(5, Math.round(n / 5) * 5) + ' วินาที' : /[ก-๙]/.test(s) ? s : perSide(x, s);
}
const WARM = [tr('เดินอยู่กับที่หรือปั่นเบาๆ 3-5 นาที', 'March on the spot or cycle gently for 3-5 minutes'), tr('หมุนข้อไหล่ สะโพก เข่า ข้อละ 10 ครั้ง', 'Circle your shoulders, hips and knees, 10 times each')];
// warm-up set for the first loaded move of the day: about half the working weight, from what the person owns
function warmSet(F, d) {
  const e = d.exercises.find(q => q.kg); if (!e) return '';
  const x = EXMAP[e.id], t = toolFor(F, x).find(q => q.unit === e.unit), fit = t ? t.opts.filter(k => k <= e.kg * 0.6) : [];
  return tr('ทำ', 'Warm-up set: ') + x.th + tr('แบบเบา 10 ครั้ง 1 เซ็ต ', ', 10 easy reps, 1 set. ') + (fit.length ? tr('ใช้', 'Weight: ') + loadLabel({ id: e.id, unit: e.unit, kg: fit[fit.length - 1] }) : tr('ไม่ต้องใช้น้ำหนัก', 'No weight needed'));
}
// lines that carry a weight or a percentage are dropped: the app works out the exact warm-up weight itself
const warmupOf = (F, d) => (d.warmup.length || d.exercises.length ? d.warmup.filter(s => !/\d\s*(%|กก|กิโล|เปอร์เซ็นต์|kg\b|kilo|lbs?\b|pound|percent)/i.test(s)).concat(warmSet(F, d)).filter(Boolean) : []);
const COOL = [tr('เดินช้าๆ 2-3 นาทีให้หัวใจเต้นช้าลง', 'Walk slowly for 2-3 minutes until your heart rate comes down'), tr('ยืดกล้ามเนื้อที่ใช้ ค้างท่าละ 20-30 วินาที', 'Stretch the muscles you used, 20-30 seconds each')];

// moves the built-in plan leaves out for each condition
const AVOID = {
  knee: ['squat', 'goblet_squat', 'barbell_squat', 'lunge', 'db_lunge', 'leg_press', 'jog_in_place', 'mountain_climber'],
  back: ['barbell_squat', 'rdl', 'barbell_rdl', 'bent_over_row', 'barbell_row', 'barbell_press', 'leg_press', 'superman', 'leg_raise', 'crunch'],
  shoulder: ['overhead_press', 'barbell_press', 'bench_press', 'db_bench', 'lateral_raise', 'triceps_ext', 'lat_pulldown', 'bench_dip', 'pullup', 'pushup', 'mountain_climber'],
  heart: ['barbell_squat', 'barbell_rdl', 'barbell_row', 'barbell_press', 'leg_press', 'triceps_ext', 'jog_in_place', 'mountain_climber'],
  surgery: ['barbell_squat', 'barbell_rdl', 'barbell_row', 'barbell_press', 'leg_press', 'jog_in_place', 'mountain_climber', 'leg_raise'],
  pregnant: ['barbell_squat', 'barbell_rdl', 'barbell_row', 'barbell_press', 'bench_press', 'db_bench', 'leg_press', 'triceps_ext', 'jog_in_place', 'mountain_climber', 'superman', 'crunch', 'leg_raise']
};

const avoidSet = F => new Set([].concat(...(F.cond || []).map(k => AVOID[k] || [])));

/* ---------- small changes to a plan the user already has ---------- */
// one step lighter (-1) or heavier (1) for next time; null when nothing should change
function shiftDose(F, e, dir) {
  const x = EXMAP[e.id], n = parseInt(e.reps, 10) || 10, hold = /วินาที/.test(e.reps);
  if (dir > 0 && isGentle(F)) return null;
  const reps = k => String(e.reps).replace(/\d+/, k);
  if (e.kg && STRENGTH[x.id]) {
    const t = toolFor(F, x).find(q => q.unit === e.unit), o = t ? t.opts : [];
    const kg = dir > 0 ? o.find(k => k > e.kg) : o.filter(k => k < e.kg).pop();
    // the next size owned is too far away: change the reps instead
    if (kg && (dir > 0 ? kg <= Math.max(e.kg * 1.25, e.kg + 1) : kg >= e.kg * 0.6 || n <= 7)) return { kg: kg, reps: e.reps };
  }
  const m = hold ? clamp(n + dir * 5, 10, 120) : clamp(n + dir * 2, Math.min(n, 4), Math.max(n, 30));
  return m === n ? null : { kg: e.kg || null, reps: reps(m) };
}
// moves that can stand in for exercise `id` on day d, best match first
function swapOptions(F, d, id) {
  const x = EXMAP[id], skip = avoidSet(F), have = d.exercises.map(e => e.id), lift = liftFirst(F);
  const score = y => (y.p[0] === x.p[0] ? 4 : 0) + y.p.filter(m => x.p.indexOf(m) >= 0).length + (y.cat === x.cat ? 1 : 0) + (lift && STRENGTH[y.id] ? 2 : 0);
  return EX.filter(y => y.id !== id && have.indexOf(y.id) < 0 && !skip.has(y.id) && (y.p.some(m => x.p.indexOf(m) >= 0) || (y.cat === x.cat && y.s.some(m => x.p.indexOf(m) >= 0)) || (y.cat === x.cat && (y.cat === 'แกนกลาง' || y.cat === 'คาร์ดิโอ'))) && usable(F, y))
    .sort((a, b) => score(b) - score(a)).slice(0, 6);
}

function fallbackPlan(F) {
  const cond = F.cond || [];
  const skip = avoidSet(F);
  const gentle = isGentle(F);
  const avail = new Set(EX.filter(x => !skip.has(x.id) && usable(F, x)).map(x => x.id));
  const begin = F.exp === 'beginner';
  const N = clamp(Math.round((F.minutes - 10) / 9), 3, 8);
  const POOL = {
    legsq: begin ? ['goblet_squat', 'leg_press', 'db_lunge', 'squat', 'lunge', 'barbell_squat'] : ['barbell_squat', 'leg_press', 'goblet_squat', 'db_lunge', 'lunge', 'squat'],
    hinge: begin ? ['rdl', 'barbell_rdl', 'glute_bridge'] : ['barbell_rdl', 'rdl', 'glute_bridge'], calf: ['calf_raise'],
    pushh: begin ? ['db_bench', 'bench_press', 'pushup'] : ['bench_press', 'db_bench', 'pushup'], pushv: begin ? ['overhead_press', 'barbell_press', 'pushup'] : ['barbell_press', 'overhead_press', 'pushup'],
    delt: ['lateral_raise'], tri: ['triceps_ext', 'bench_dip'], pullv: ['lat_pulldown', 'pullup', 'bent_over_row', 'barbell_row'],
    pullh: begin ? ['bent_over_row', 'barbell_row', 'superman'] : ['barbell_row', 'bent_over_row', 'superman'], bi: ['bicep_curl'],
    core: ['plank', 'crunch', 'leg_raise'], card: ['mountain_climber', 'jog_in_place']
  };
  const lift = liftFirst(F);
  const TPL = lift ? {
    full: ['legsq', 'pushh', 'pullh', 'hinge', 'pushv', 'core', 'bi', 'calf', 'pullv'],
    upper: ['pushh', 'pullh', 'pushv', 'pullv', 'bi', 'tri', 'delt', 'core'],
    lower: ['legsq', 'hinge', 'legsq', 'calf', 'core', 'hinge'],
    push: ['pushh', 'pushv', 'tri', 'delt', 'pushh', 'core'],
    pull: ['pullh', 'bi', 'pullv', 'hinge', 'core'],
    legs: ['legsq', 'hinge', 'legsq', 'calf', 'core', 'hinge']
  } : {
    full: ['legsq', 'pushh', 'pullh', 'hinge', 'core', 'pullv', 'pushv', 'calf', 'card'],
    upper: ['pushh', 'pullv', 'pushv', 'pullh', 'bi', 'tri', 'core'],
    lower: ['legsq', 'hinge', 'legsq', 'calf', 'core', 'card'],
    push: ['pushh', 'pushv', 'pushh', 'tri', 'core'],
    pull: ['pullv', 'pullh', 'pullv', 'bi', 'core'],
    legs: ['legsq', 'hinge', 'legsq', 'calf', 'core', 'card']
  };
  const NAME = { full: [tr('ฝึกทั้งตัว', 'Full body'), tr('ขา ดัน ดึง แกนกลาง', 'Legs, push, pull, core')], upper: [tr('ช่วงบน', 'Upper body'), tr('อก หลัง ไหล่ แขน', 'Chest, back, shoulders, arms')], lower: [tr('ช่วงล่าง', 'Lower body'), tr('ขา ก้น น่อง', 'Legs, glutes, calves')],
    push: [tr('วันดัน', 'Push day'), tr('อก ไหล่ ไตรเซ็ปส์', 'Chest, shoulders, triceps')], pull: [tr('วันดึง', 'Pull day'), tr('หลัง ไบเซ็ปส์', 'Back, biceps')], legs: [tr('ขาและก้น', 'Legs and glutes'), tr('ขา ก้น แกนกลาง', 'Legs, glutes, core')] };
  const SCHEDULE = {
    2: [[0, 'full'], [3, 'full']], 3: [[0, 'full'], [2, 'full'], [4, 'full']],
    4: [[0, 'upper'], [1, 'lower'], [3, 'upper'], [4, 'lower']],
    5: [[0, 'push'], [1, 'pull'], [2, 'legs'], [4, 'upper'], [5, 'lower']],
    6: [[0, 'push'], [1, 'pull'], [2, 'legs'], [3, 'push'], [4, 'pull'], [5, 'legs']]
  };
  const cut = F.goal === 'fatloss' || F.goal === 'lose';
  const sched = SCHEDULE[clamp(F.days, 2, 6)];
  const days = [], times = {};
  // loaded moves first, then the one used least so far this week, then the order in POOL
  const hard = k => (lift && (STRENGTH[k] || (k === 'pullup' && !begin)) ? 0 : 1);
  const TWIN = { rdl: 'barbell_rdl', bent_over_row: 'barbell_row', overhead_press: 'barbell_press', bench_press: 'db_bench' };   // same movement, other tool: one a day is enough
  const twin = (k, used) => used.has(TWIN[k]) || Object.keys(TWIN).some(a => TWIN[a] === k && used.has(a));
  const pickMove = (slot, used) => POOL[slot].filter(k => avail.has(k) && !used.has(k) && !twin(k, used)).sort((a, b) => hard(a) - hard(b) || (times[a] || 0) - (times[b] || 0) || POOL[slot].indexOf(a) - POOL[slot].indexOf(b))[0];
  for (let i = 0; i < 7; i++) {
    const s = sched.find(x => x[0] === i);
    if (!s) {
      days.push({ title: cut ? tr('เดินเร็วและยืดเหยียด', 'Brisk walk and stretching') : tr('พักฟื้น', 'Rest and recover'), focus: cut ? tr('เผาผลาญเพิ่มโดยไม่เหนื่อยเกินไป', 'Burn a little more without wearing yourself out') : tr('ให้กล้ามเนื้อซ่อมแซม', 'Let your muscles repair'),
        type: cut ? 'active_rest' : 'rest', minutes: cut ? 35 : 0, warmup: [], exercises: [],
        cardio: cut ? (gentle ? tr('เดินสบายๆ 15-20 นาที พูดคุยได้ตลอด', 'Easy walk for 15-20 minutes, able to talk the whole time') : lift ? tr('เดินสบายๆ 20-30 นาที ให้ขามีแรงสำหรับวันเวท', 'Easy walk for 20-30 minutes, saving your legs for weight days') : tr('เดินเร็ว 30-40 นาที พูดคุยได้แต่เหนื่อยเล็กน้อย', 'Brisk walk for 30-40 minutes, able to talk but slightly out of breath')) : '', cooldown: cut ? [tr('ยืดเหยียดตัวเบาๆ 5-10 นาที', 'Gentle stretching for 5-10 minutes')] : [], tip: tr('นอนให้พอและดื่มน้ำให้เพียงพอ', 'Get enough sleep and drink enough water') });
      continue;
    }
    const used = new Set(), ids = [];
    TPL[s[1]].forEach(slot => {
      if (ids.length >= N) return;
      const id = pickMove(slot, used);
      if (id) { used.add(id); ids.push(id); }
    });
    (lift ? TPL[s[1]].filter(k => k !== 'core').concat(['legsq', 'hinge', 'calf', 'core', 'card']) : ['core', 'card', 'legsq', 'hinge', 'calf']).forEach(slot => {
      POOL[slot].forEach(k => { if (ids.length < Math.max(3, N - 1) && avail.has(k) && !used.has(k) && !twin(k, used)) { used.add(k); ids.push(k); } });
    });
    const last = k => (EXMAP[k].cat === 'แกนกลาง' ? 1 : 0);
    ids.sort((a, b) => last(a) - last(b));
    ids.forEach(k => { times[k] = (times[k] || 0) + 1; });
    const exercises = ids.map(id => {
      const q = prescribe(F, EXMAP[id]);
      return { id: id, sets: q.sets, reps: q.reps, rest: q.rest, kg: q.kg || null, unit: q.unit || '', note: gentle ? tr('ใช้แรงระดับเบา ไม่กลั้นหายใจ', 'Light effort, do not hold your breath') : '' };
    });
    days.push({ title: NAME[s[1]][0], focus: NAME[s[1]][1], type: 'strength', minutes: F.minutes, warmup: WARM.slice(), exercises: exercises,
      cardio: gentle || lift ? '' : cut ? tr('เดินเร็วหรือปั่นจักรยาน 10-15 นาทีหลังเวท', 'Brisk walk or cycle for 10-15 minutes after weights') : '', cooldown: COOL.slice(),
      tip: gentle ? tr('น้ำหนักในแผนลดลงให้แล้ว หยุดทันทีถ้าเวียนหัว เจ็บ หรือหายใจไม่ทัน', 'The weights in this plan are already reduced. Stop at once if you feel dizzy, in pain or short of breath.') : tr('ใช้น้ำหนักตามแผน ถ้าคุมท่าไม่ได้ให้ลดลงหนึ่งขนาด', 'Use the weights in the plan. If you cannot control the move, go down one size.') });
  }
  return {
    lang: LANG, summary: tr('แผนมาตรฐานจากระบบ ', 'Standard plan built by the app. ') + (lift ? tr('เน้นเวท ', 'Weights first. ') : '') + tr('ฝึก ', 'Train ') + sched.length + tr(' วัน/สัปดาห์ ปรับตามอุปกรณ์ที่มีและเป้าหมาย "', ' days a week, matched to your equipment and your goal "') + (GOALS[F.goal] || GOALS.fit).t + '"',
    dose: tr('น้ำหนัก เซ็ต และจำนวนครั้ง คำนวณจากน้ำหนักตัวเป้าหมาย ประสบการณ์ อายุ เพศ ดัชนีมวลกาย การนอน ความเครียด และข้อจำกัดด้านสุขภาพที่คุณกรอก', 'Weights, sets and reps are worked out from your body weight, goal, experience, age, sex, BMI, sleep, stress and the health limits you entered.'),
    split: sched.length >= 5 ? 'Push / Pull / Legs' : sched.length === 4 ? tr('ช่วงบน / ช่วงล่าง', 'Upper / Lower') : tr('ฝึกทั้งตัว', 'Full body'),
    principles: [gentle ? tr('ใช้น้ำหนักเบา เน้นท่าที่ถูกต้องและหายใจสม่ำเสมอ', 'Use light weights. Focus on good form and steady breathing.') : tr('ใช้น้ำหนักและจำนวนครั้งตามแผนตลอดบล็อก 4 สัปดาห์', 'Use the weights and reps in the plan for the whole 4-week block'), tr('พักอย่างน้อย 48 ชั่วโมงก่อนฝึกกล้ามเนื้อกลุ่มเดิม', 'Rest at least 48 hours before training the same muscles again'), tr('สัปดาห์ที่ 4 ของทุกบล็อกเป็นสัปดาห์เบา ระบบลดเซ็ตให้เอง', 'Week 4 of every block is a lighter week. The app cuts the sets for you.')],
    nutrition_tips: [tr('กินโปรตีนกระจายทุกมื้อ', 'Spread protein across every meal'), tr('ดื่มน้ำให้พอตลอดวัน', 'Drink enough water through the day'), tr('นอนให้ได้ 7 ชั่วโมงขึ้นไป', 'Sleep 7 hours or more')],
    progression: gentle ? tr('ยังไม่เพิ่มความหนักจนกว่าแพทย์จะอนุญาต', 'Do not train harder until your doctor says you can') : tr('ทำตามตัวเลขในแผนจนครบ 4 สัปดาห์ แล้วกด "ทบทวนและปรับแผน" AI จะกำหนดน้ำหนักและจำนวนครั้งของบล็อกถัดไปให้', 'Follow the numbers in the plan for 4 weeks, then press "Review and update plan". AI will set the weights and reps for the next block.'),
    safety: (gentle ? [tr('ปรึกษาแพทย์ก่อนเริ่มโปรแกรมนี้ แผนถูกลดเซ็ตและความหนักลงแล้ว', 'See your doctor before starting this program. The sets and effort are already reduced.')] : [])
      .concat(skip.size ? [tr('ตัดท่าที่อาจกระทบข้อจำกัดของคุณออกแล้ว ถ้าท่าใดทำแล้วเจ็บให้หยุดทันที', 'Moves that may affect your limits were left out. If any move hurts, stop at once.')] : [])
      .concat(cond.indexOf('diabetes') >= 0 ? [tr('เบาหวาน: ปรึกษาแพทย์เรื่องระดับน้ำตาลก่อนและหลังฝึก เตรียมของว่างไว้', 'Diabetes: ask your doctor about blood sugar before and after training, and keep a snack nearby.')] : []),
    days: days
  };
}

function cleanPlan(raw, F, prevPlan) {
  const before = {};
  if (prevPlan) prevPlan.days.forEach(d => d.exercises.forEach(e => { if (e.kg) before[e.id] = e; }));
  if (!raw || !Array.isArray(raw.days)) throw new Error('bad_plan');
  const fb = fallbackPlan(F);
  const strArr = (a, n) => (Array.isArray(a) ? a : []).map(x => String(x || '').slice(0, 180)).filter(Boolean).slice(0, n);
  const days = [];
  for (let i = 0; i < 7; i++) {
    const d = raw.days[i] || {};
    let type = ['strength', 'cardio', 'rest', 'active_rest'].indexOf(d.type) >= 0 ? d.type : 'rest';
    let exs = (Array.isArray(d.exercises) ? d.exercises : []).filter(e => e && EXMAP[e.id] && canDo(EXMAP[e.id], F.equip)).slice(0, 10).map(e => {
      const x = EXMAP[e.id];
      return cleanLoad({ id: e.id, kg: e.kg || null, unit: '', sets: clamp(Math.round(+e.sets) || prescribe(F, x).sets, 1, 6), reps: cleanReps(e.reps, F, x), rest: clamp(Math.round(+e.rest) || 60, 15, 300), note: String(e.note || '').slice(0, 90) }, F, x, before[e.id]);
    }).filter(Boolean);
    const out = { title: String(d.title || '').replace(/^\s*(?:วัน)?(?:จันทร์|อังคาร|พุธ|พฤหัสบดี|พฤหัส|ศุกร์|เสาร์|อาทิตย์)\s*[:：-]\s*/, '').replace(/^\s*(?:mon|tues?|wed(?:nes)?|thu(?:rs)?|fri|sat(?:ur)?|sun)(?:day)?\s*[:：-]\s*/i, '').slice(0, 40), focus: String(d.focus || '').slice(0, 70), type: type, minutes: clamp(Math.round(+d.minutes) || 0, 0, 120),
      warmup: strArr(d.warmup, 4), exercises: exs, cardio: String(d.cardio || '').slice(0, 200), cooldown: strArr(d.cooldown, 3), tip: String(d.tip || '').slice(0, 200) };
    if (type === 'strength' && exs.length < 2) {
      if (fb.days[i].type === 'strength') { days.push(fb.days[i]); continue; }
      out.type = 'rest'; out.exercises = [];
    }
    if ((type === 'rest' || type === 'active_rest') && exs.length) out.exercises = [];
    if (!out.title) out.title = { strength: tr('ฝึกกล้ามเนื้อ', 'Strength training'), cardio: tr('คาร์ดิโอ', 'Cardio'), rest: tr('พักฟื้น', 'Rest and recover'), active_rest: tr('เดินเบาๆ และยืดเหยียด', 'Easy walk and stretching') }[out.type];
    days.push(out);
  }
  if (!days.some(d => d.type === 'strength' || d.type === 'cardio')) return fb;
  return {
    lang: LANG, summary: String(raw.summary || '').slice(0, 500), dose: String(raw.dose || '').slice(0, 400), split: String(raw.split || '').slice(0, 60), principles: strArr(raw.principles, 5),
    nutrition_tips: strArr(raw.nutrition_tips, 5), progression: String(raw.progression || '').slice(0, 300), safety: strArr(raw.safety, 4), days: days
  };
}

const MENU_FORM = tr('{"meals":[{"name":"มื้อเช้า","food":"รายการและปริมาณ","protein":30,"kcal":450}]}', '{"meals":[{"name":"Breakfast","food":"items and amounts","protein":30,"kcal":450}]}');
const menuRules = (F, M, avoid) => [
  tr('จัดเมนูอาหาร 1 วันสำหรับคนไทย วัตถุดิบหาง่ายในซูเปอร์มาร์เก็ตหรือร้านอาหารตามสั่ง', 'Create a one-day menu for someone living in Thailand, using ingredients that are easy to find in supermarkets or made-to-order restaurants.'),
  tr('เป้าหมายรวมทั้งวัน: ', 'Targets for the whole day: ') + M.kcal + tr(' กิโลแคลอรี (คลาดเคลื่อนไม่เกิน 10%) โปรตีน ', ' kcal (within 10%), protein ') + M.protein + tr(' กรัม คาร์โบไฮเดรต ', ' g, carbohydrate ') + M.carb + tr(' กรัม ไขมัน ', ' g, fat ') + M.fat + tr(' กรัม แบ่ง 3 มื้อหลักและของว่าง 1 มื้อ', ' g. Split into 3 main meals and 1 snack.'),
  tr('เป้าหมายของผู้ใช้: ', 'User goal: ') + GOALS[F.goal].t + (F.cond.length ? tr(' ข้อจำกัดด้านสุขภาพ: ', '. Health limits: ') + F.cond.map(k => CONDS[k]).join(', ') : ''),
  avoid ? tr('อาหารที่แพ้หรือไม่กิน (ห้ามใช้รวมถึงส่วนผสมแฝง): ', 'Allergies and foods they do not eat (never use them, including as hidden ingredients): ') + avoid : '',
  tr('ระบุปริมาณแต่ละอย่างเป็นตัวเลขเดียว เช่น "ข้าวสวย 150 กรัม อกไก่ย่าง 120 กรัม" ห้ามให้เป็นช่วง', 'Give each amount as one number, e.g. "150 g cooked rice, 120 g grilled chicken breast". Never give a range.')
].filter(Boolean).join('\n');
// menu: the text of menuRules(), when one request should bring back both the plan and a day of food
function buildPrompt(F, M, note, prev, menu) {
  const avail = EX.filter(x => usable(F, x));
  const list = avail.map(x => { const q = prescribe(F, x); return x.id + ' = ' + x.th + ' [' + mus(x.cat) + tr(', ระดับ ', ', level ') + x.level + '/3' + (x.hold ? tr(', ค้างหรือคาร์ดิโอ', ', hold or cardio') : '') + tr(', ค่าอ้างอิงของคนนี้ ', ', reference for this person: ') + q.sets + tr(' เซ็ต ', ' sets of ') + repsLabel(q.reps) + tr(' พัก ', ', rest ') + q.rest + tr(' วินาที', ' seconds') + (q.kg ? tr(' ', ', ') + loadLabel({ id: x.id, kg: q.kg, unit: q.unit }) : '') + ']'; }).join('\n');
  const N = clamp(Math.round((F.minutes - 10) / 9), 3, 8);
  const eq = F.equip.length ? F.equip.map(k => EQUIP[k]).join(', ') : tr('ไม่มีอุปกรณ์ (ใช้น้ำหนักตัว)', 'no equipment (body weight only)');
  const cond = F.cond.length ? F.cond.map(k => CONDS[k]).join(', ') : tr('ไม่มี', 'none');
  return [
    tr('คุณเป็นโค้ชออกกำลังกายที่ระมัดระวังเรื่องความปลอดภัย (ไม่ใช่แพทย์) ออกแบบแผนออกกำลังกาย 7 วันเฉพาะบุคคลเป็นภาษาไทย', 'You are a fitness coach who is careful about safety (not a doctor). Design a personal 7-day workout plan. Write every text value in English, even if some of the user\'s own notes are in another language. If you send the plan through a connector, also write your short reply to the user and the text of its return link in English.'),
    '',
    tr('ข้อมูลผู้ใช้:', 'About the user:'),
    tr('- เพศ: ', '- Sex: ') + (F.sex === 'm' ? tr('ชาย', 'male') : tr('หญิง', 'female')) + tr(', อายุ ', ', age ') + F.age + tr(' ปี, น้ำหนัก ', ', weight ') + F.weight + tr(' กก., ส่วนสูง ', ' kg, height ') + F.height + tr(' ซม.', ' cm'),
    '- BMI ' + M.bmi + ' (' + M.bmiL[0] + ')' + (M.bf != null ? tr(', ไขมันในร่างกาย ', ', body fat ') + M.bf + '% (' + M.bfSrc + ')' : tr(', ไม่ทราบ % ไขมัน', ', body fat unknown')),
    tr('- ไลฟ์สไตล์: ', '- Lifestyle: ') + LIFE[F.lifestyle].t + tr('; นอน ', '; sleep: ') + SLEEP[F.sleep] + tr('; ความเครียด', '; stress: ') + STRESS[F.stress],
    tr('- เป้าหมาย: ', '- Goal: ') + GOALS[F.goal].t + (F.targetWeight ? tr(' น้ำหนักเป้าหมาย ', ', target weight ') + F.targetWeight + tr(' กก. ใน ', ' kg in ') + F.weeks + tr(' สัปดาห์', ' weeks') : tr(' ระยะเวลา ', ', over ') + F.weeks + tr(' สัปดาห์', ' weeks')) + (F.targetBf ? tr(' เป้าหมายไขมัน ', ', target body fat ') + F.targetBf + '%' : '') + tr('; แนวการฝึก: ', '; training style: ') + STYLES[liftFirst(F) ? 'weights' : 'mix'] + tr('; อยากเน้น: ', '; wants to focus on: ') + F.focus.map(k => FOCUS[k]).join(', '),
    tr('- ประสบการณ์: ', '- Experience: ') + EXPS[F.exp] + tr('; ฝึกได้ ', '; can train ') + F.days + tr(' วัน/สัปดาห์ วันละประมาณ ', ' days a week, about ') + F.minutes + tr(' นาที', ' minutes a day'),
    tr('- อุปกรณ์ที่มี: ', '- Equipment: ') + eq + (F.dbSet ? tr(' (ดัมเบลที่มี กก. ต่อข้าง: ', ' (dumbbells owned, kg per hand: ') + F.dbSet + ')' : F.dbKg ? tr(' (ดัมเบลหนักสุด ', ' (heaviest dumbbell ') + F.dbKg + tr(' กก. ต่อข้าง)', ' kg per hand)') : ''),
    tr('- ข้อจำกัดด้านสุขภาพ: ', '- Health limits: ') + cond + (F.notes ? tr('; หมายเหตุ: ', '; notes: ') + F.notes : ''),
    tr('- ค่าที่คำนวณแล้ว: พลังงานเป้าหมาย ', '- Already calculated: energy target ') + M.kcal + tr(' กิโลแคลอรี/วัน, โปรตีน ', ' kcal/day, protein ') + M.protein + tr(' ก./วัน', ' g/day'),
    note ? tr('- ผู้ใช้ขอปรับแผน: ', '- The user asked for this change: ') + note : '',
    prev ? tr('- แผนก่อนหน้า (สรุป): ', '- Previous plan (summary): ') + prev : '',
    '',
    tr('ท่าที่เลือกได้ (ใช้เฉพาะ id เหล่านี้เท่านั้น):', 'Exercises to choose from (use only these ids):'),
    list,
    '',
    tr('กติกา:', 'Rules:'),
    tr('1. days ต้องมี 7 รายการ เรียงจันทร์ถึงอาทิตย์ วันที่ type เป็น "strength" ให้มีจำนวน ', '1. days must have 7 items, Monday to Sunday. The number of days with type "strength" must be ') + F.days + tr(' วัน วันที่เหลือเป็น "rest" หรือ "active_rest" (เดินเบา/ยืดเหยียด) หรือ "cardio" ถ้าเหมาะกับเป้าหมาย', '. The other days are "rest" or "active_rest" (easy walk/stretching), or "cardio" if it suits the goal.'),
    liftFirst(F) ? tr('   ผู้ใช้ต้องการเน้นเวทเทรนนิ่ง: ', '   The user wants weight training first: ') + (avail.some(x => STRENGTH[x.id]) ? tr('ทุกวัน strength ให้ท่าที่ใช้น้ำหนัก (มี กก. ในค่าอ้างอิง) เป็นท่าหลักและเป็นส่วนใหญ่ของวัน ท่าน้ำหนักตัวใช้เสริมเฉพาะกล้ามเนื้อที่ไม่มีท่าเวทให้เลือก', 'on every strength day, moves with a weight (kg in the reference) are the main moves and make up most of the day. Use body-weight moves only for muscles that have no weighted move in the list.') : tr('คนนี้ไม่มีอุปกรณ์เวท ให้ใช้ท่าน้ำหนักตัวที่ฝึกแรงต้านเป็นหลัก', 'this person has no weights, so rely on body-weight resistance moves.')) + tr(' ท่าแกนกลางไม่เกินวันละ 1 ท่า ไม่ใส่ท่าหมวดคาร์ดิโอและไม่ใส่คาร์ดิโอในวัน strength (ช่อง cardio เว้นว่าง) วันที่เหลือเป็น "rest" หรือ "active_rest" เดินเบาๆ เท่านั้น ไม่ใช้ "cardio" ยกเว้นผู้ใช้ขอปรับแผนเป็นอย่างอื่น', ' At most 1 core move a day. Do not use moves from the cardio group and do not add cardio on strength days (leave the cardio field empty). The other days are only "rest" or "active_rest" with an easy walk, not "cardio", unless the user asked for something else.') : '',
    tr('2. วัน strength ใส่ท่า ', '2. Put ') + N + tr(' ท่า (± 1) เรียงท่าใหญ่ก่อนท่าเล็ก ไม่ฝึกกล้ามเนื้อกลุ่มเดิมติดกันสองวัน', ' exercises in each strength day (± 1), larger moves before smaller ones. Do not train the same muscle group two days in a row.'),
    tr('3. วิเคราะห์ข้อมูลทั้งหมดของคนนี้ (เป้าหมายและระยะเวลา ประสบการณ์ อายุ เพศ BMI/ไขมัน การนอน ความเครียด ข้อจำกัด และผลการฝึกที่ผ่านมาถ้ามี) แล้วกำหนด sets และ reps ของแต่ละท่าเป็นตัวเลขเดียวที่คนนี้ต้องทำ เช่น "10" หรือ "40 วินาที" หรือ "10 ครั้ง/ข้าง" ห้ามให้เป็นช่วงอย่าง "8-12" ทั้งใน reps และข้อความช่องอื่น ค่าอ้างอิงในรายการท่ามาจากสูตรพื้นฐาน ปรับได้ตามการวิเคราะห์ rest เป็นวินาที', '3. Analyse everything about this person (goal and timeframe, experience, age, sex, BMI/body fat, sleep, stress, limits, and past results if any), then set the sets and reps of each exercise as one exact number this person must do, such as "10", "40 seconds" or "10 reps/side". Never use a range like "8-12", in reps or in any other text. The references in the exercise list come from a basic formula and may be adjusted by your analysis. rest is in seconds.'),
    tr('   ท่าที่ใช้อุปกรณ์ต้องกำหนด kg เป็นตัวเลขเดียวตามหน่วยในรายการท่า (ข้างละ = ต่อมือหนึ่งข้าง, บาร์เบลรวม = รวมบาร์ 20 กก., ตั้งเครื่อง และแผ่นน้ำหนักรวม = ตัวเลขบนเครื่อง) เลือกเฉพาะน้ำหนักที่คนนี้มี ให้เหมาะกับจำนวนครั้งและเหลือแรงเล็กน้อย ท่าน้ำหนักตัวใส่ kg เป็น 0 ถ้ามีผลการฝึกที่ผ่านมาและทำสม่ำเสมอให้เพิ่มทีละน้อย ถ้าทำไม่ครบให้คงหรือลด', '   Exercises with equipment must have kg as one number in the unit shown in the list (each = per hand, barbell total = including the 20 kg bar, machine setting and plates total = the number on the machine). Choose only weights this person has, suited to the reps and leaving a little in reserve. For body-weight moves set kg to 0. If past results show steady training, increase a little; if it was not completed, keep or reduce.'),
    tr('   ผู้ใช้ต้องทำตามได้ทันทีโดยไม่ต้องเลือกหรือคำนวณเอง ห้ามเขียนว่าให้เลือกน้ำหนักเอง และอย่าใส่ตัวเลขน้ำหนัก เซ็ต หรือครั้งซ้ำใน note, tip', '   The user must be able to follow the plan at once without choosing or calculating. Never tell them to pick their own weight, and do not repeat weights, sets or reps in note or tip.'),
    tr('   warmup เขียนเฉพาะการเคลื่อนไหวและยืดเหยียด ห้ามใส่น้ำหนักหรือเปอร์เซ็นต์ ระบบคำนวณเซ็ตวอร์มอัพด้วยน้ำหนักให้เอง ใช้ท่าให้หลากหลายตลอดสัปดาห์เมื่อมีท่าที่ฝึกกล้ามเนื้อเดียวกันให้เลือก', '   warmup lists only movements and stretches, with no weights or percentages. The app works out the weighted warm-up set itself. Vary the moves through the week when several train the same muscle.'),
    tr('   อธิบายใน dose 1-2 ประโยคว่าใช้ข้อมูลใดของคนนี้กำหนดน้ำหนัก เซ็ต และครั้ง โดยไม่ระบุตัวเลขน้ำหนัก', '   In dose, explain in 1-2 sentences which facts about this person set the weights, sets and reps, without naming any weight.'),
    tr('4. ถ้ามีโรคหัวใจ ความดัน เบาหวาน ตั้งครรภ์ หรือผ่าตัด ให้ลดความหนักและใส่คำเตือนให้ปรึกษาแพทย์ใน safety; ถ้าปวดหลัง เข่า ไหล่ ให้เลี่ยงท่าที่กดดันบริเวณนั้น', '4. For heart disease, high blood pressure, diabetes, pregnancy or surgery, lower the intensity and add advice to see a doctor in safety. For back, knee or shoulder pain, avoid moves that load that area.'),
    tr('5. ข้อความทุกช่องสั้น กระชับ ไม่เกินหนึ่งบรรทัด ห้ามใส่ markdown ผู้ใช้บันทึกในแอปแค่ว่าทำท่านั้นแล้ว ห้ามแนะนำให้จดน้ำหนัก จำนวนครั้ง หรือเซ็ต', '5. Keep every text short, one line at most, with no markdown. In the app the user only marks a move as done, so never tell them to write down weights, reps or sets.'),
    '',
    menu ? tr('6. จัดเมนูอาหาร 1 วันใส่ในช่อง menu ด้วย\n', '6. Also put a one-day menu in the menu field, written in English.\n') + menu : '',
    tr('ตอบเป็น JSON อย่างเดียว รูปแบบ:', 'Answer with JSON only, in this form:'),
    tr('{"summary":"เหตุผลที่ออกแบบแผนนี้ 2-3 ประโยค","dose":"เหตุผลของน้ำหนัก เซ็ต และครั้ง","split":"ชื่อโครงสร้าง","principles":["หลักการ 3 ข้อ"],"days":[{"title":"","focus":"","type":"strength","minutes":45,"warmup":["2-3 ข้อ"],"exercises":[{"id":"squat","sets":3,"reps":"10","kg":0,"rest":60,"note":"คำแนะนำสั้นๆ"}],"cardio":"","cooldown":["1-2 ข้อ"],"tip":""}],"nutrition_tips":["3-4 ข้อ"],"progression":"แนวทางที่จะปรับในบล็อก 4 สัปดาห์ถัดไป","safety":["ข้อควรระวัง"]', '{"summary":"why the plan is designed this way, 2-3 sentences","dose":"why these weights, sets and reps","split":"name of the structure","principles":["3 principles"],"days":[{"title":"","focus":"","type":"strength","minutes":45,"warmup":["2-3 items"],"exercises":[{"id":"squat","sets":3,"reps":"10","kg":0,"rest":60,"note":"short cue"}],"cardio":"","cooldown":["1-2 items"],"tip":""}],"nutrition_tips":["3-4 items"],"progression":"how to adjust in the next 4-week block","safety":["cautions"]') + (menu ? ',"menu":' + MENU_FORM : '') + '}'
  ].filter(x => x !== '').join('\n');
}

function parseJSONText(t) {
  t = String(t || '').replace(/```(?:json)?/g, '');
  const a = t.indexOf('{'), b = t.lastIndexOf('}');
  if (a < 0 || b <= a) throw new Error('no_json');
  return JSON.parse(t.slice(a, b + 1));
}

/* ---------- storage: private Claude-account database, with an in-memory fallback ----------
   One doc per profile ("prof_<pid>") and one log doc per profile per month ("log_<pid>_<yyyymm>"),
   so a journey that lasts a year never approaches the per-document size cap. */
const ym = d => d.slice(0, 4) + d.slice(5, 7);
const Store = {
  db: null, local: null, uid: null, docs: {}, queue: {}, onFail: null,   // local: this browser's storage, set by web.js
  profiles() {
    return Object.keys(this.docs).map(k => this.docs[k]).filter(d => d && d.kind === 'profile').sort((a, b) => a.createdAt - b.createdAt);
  },
  profile(pid) { return this.docs['prof_' + pid] || null; },
  months(pid) {
    const pre = 'log_' + pid + '_';
    return Object.keys(this.docs).filter(k => k.indexOf(pre) === 0).map(k => this.docs[k]);
  },
  sessions(pid) {
    const out = {};
    this.months(pid).forEach(m => Object.keys(m.sessions || {}).forEach(d => { out[d] = m.sessions[d]; }));
    return out;
  },
  weights(pid) {
    const by = {};
    this.months(pid).forEach(m => (m.weights || []).forEach(x => { by[x.d] = x; }));
    return Object.keys(by).sort().map(d => by[d]);
  },
  checkins(pid) {
    const out = {};
    this.months(pid).forEach(m => Object.keys(m.checkins || {}).forEach(w => { out[w] = m.checkins[w]; }));
    return out;
  },
  save(id, data) {
    this.docs[id] = data;
    if (this.local) { try { this.local.set(id, data); } catch (e) { if (this.onFail) this.onFail(e); } return Promise.resolve(); }
    if (!this.db || !this.uid) return Promise.resolve();
    const slot = this.queue[id] || (this.queue[id] = { running: false, next: null });
    slot.next = data;
    if (slot.running) return Promise.resolve();
    slot.running = true;
    const self = this;
    return (async function () {
      while (slot.next) {
        const d = slot.next; slot.next = null;
        try { await self.db.doc('data/users/' + self.uid + '/' + id).set(d); }
        catch (e) { if (self.onFail) self.onFail(e); }
      }
      slot.running = false;
    })();
  },
  async remove(id) {
    delete this.docs[id];
    if (this.local) { try { this.local.remove(id); } catch (e) { if (this.onFail) this.onFail(e); } return; }
    if (this.db && this.uid) { try { await this.db.doc('data/users/' + this.uid + '/' + id).delete(); } catch (e) { if (this.onFail) this.onFail(e); } }
  },
  // change the month document that holds `date`
  mutMonth(pid, date, fn) {
    const id = 'log_' + pid + '_' + ym(date);
    const l = this.docs[id] ? clone(this.docs[id]) : { kind: 'log', pid: pid, ym: ym(date), weights: [], sessions: {}, checkins: {} };
    l.weights = l.weights || []; l.sessions = l.sessions || {}; l.checkins = l.checkins || {};
    fn(l);
    return this.save(id, l);
  },
  async removeProfile(pid) {
    const ids = ['prof_' + pid].concat(this.months(pid).map(m => 'log_' + pid + '_' + m.ym));
    for (const id of ids) await this.remove(id);
  }
};

/* ---------- long-term journey ---------- */
const DAY_MS = 86400000;
function addDays(iso, n) { const d = parseISO(iso); d.setDate(d.getDate() + n); return isoDate(d); }
function daysBetween(a, b) { return Math.round((parseISO(b) - parseISO(a)) / DAY_MS); }

function weightSeries(P, all) {
  const start = isoDate(new Date(P.createdAt));
  const pts = [{ d: start, w: P.startWeight != null ? P.startWeight : P.form.weight, start: true }];
  Store.weights(P.pid).forEach(x => { if (x.w && (all || x.d >= start)) pts.push({ d: x.d, w: x.w, bf: x.bf, waist: x.waist }); });
  const by = {};
  pts.forEach(x => { if (!by[x.d] || !x.start) by[x.d] = x; });
  return Object.keys(by).sort().map(d => by[d]);
}
function regression(pts) {
  // slope in kg per week, from points in the last 28 days (needs 3 points over 7+ days)
  if (pts.length < 3) return null;
  const last = pts[pts.length - 1].d, from = addDays(last, -28);
  const q = pts.filter(x => x.d >= from);
  if (q.length < 3 || daysBetween(q[0].d, last) < 7) return null;
  const x0 = parseISO(q[0].d).getTime();
  const xs = q.map(x => (parseISO(x.d).getTime() - x0) / DAY_MS), ys = q.map(x => x.w);
  const n = xs.length, mx = xs.reduce((a, b) => a + b) / n, my = ys.reduce((a, b) => a + b) / n;
  let nu = 0, de = 0;
  for (let i = 0; i < n; i++) { nu += (xs[i] - mx) * (ys[i] - my); de += (xs[i] - mx) * (xs[i] - mx); }
  if (!de) return null;
  const slope = nu / de;
  return { perWeek: slope * 7, at: function (iso) { return my + slope * ((parseISO(iso).getTime() - x0) / DAY_MS - mx); }, q: q };
}
function journey(P) {
  const F = P.form, today = isoDate();
  const series = weightSeries(P);
  const startW = series[0].w, cur = series[series.length - 1].w;
  const target = F.targetWeight != null ? F.targetWeight : null;
  const startISO = series[0].d;
  const deadline = P.deadline || addDays(startISO, Math.round((F.weeks || 12) * 7));
  const totalDays = Math.max(7, daysBetween(startISO, deadline));
  const elapsed = Math.max(0, daysBetween(startISO, today));
  const week = Math.floor(elapsed / 7) + 1, totalWeeks = Math.ceil(totalDays / 7);
  const reg = regression(series);
  const J = { series: series, all: weightSeries(P, true), startW: startW, cur: cur, target: target, startISO: startISO, deadline: deadline, week: week, totalWeeks: totalWeeks,
    elapsedFrac: clamp(elapsed / totalDays, 0, 1), reg: reg, change: r1(cur - startW), status: 'nodata', frac: null, projected: null, dir: 0 };
  if (target != null && Math.abs(target - startW) >= 0.5) {
    J.dir = target < startW ? -1 : 1;
    J.frac = clamp((cur - startW) / (target - startW), 0, 1.2);
    J.achieved = J.dir < 0 ? cur <= target + 0.05 : cur >= target - 0.05;
    J.left = r1(Math.abs(target - cur));
    if (J.achieved) J.status = 'achieved';
    else if (reg) {
      const toward = J.dir < 0 ? reg.perWeek < -0.02 : reg.perWeek > 0.02;
      if (!toward) J.status = 'wrongdir';
      else {
        const weeks = Math.abs(target - cur) / Math.abs(reg.perWeek);
        J.projected = addDays(today, Math.round(weeks * 7));
        J.status = J.projected <= addDays(deadline, 3) ? (J.projected <= addDays(deadline, -10) ? 'ahead' : 'on') : 'behind';
      }
    } else J.status = series.length < 3 ? 'nodata' : 'nodata';
  }
  // pace
  J.pace = reg ? r1(reg.perWeek) : null;
  J.pacePct = reg ? Math.round(reg.perWeek / cur * 1000) / 10 : null;
  // phase inside 4-week blocks: weeks 1-3 build, week 4 lighter
  const wk = ((week - 1) % 4) + 1;
  J.block = Math.floor((week - 1) / 4) + 1;
  J.blockWeek = wk;
  J.phase = wk === 4 ? tr('สัปดาห์เบา: ระบบลดเซ็ตลงครึ่งหนึ่งให้แล้วเพื่อฟื้นตัว', 'Lighter week: the app has halved the sets so you can recover') : wk === 1 ? tr('สัปดาห์เริ่มบล็อก: ทำตามน้ำหนักและจำนวนในแผน', 'First week of the block: follow the weights and reps in the plan') : tr('สัปดาห์สร้าง: ทำตามน้ำหนักและจำนวนในแผนให้ครบทุกวันฝึก', 'Building week: follow the weights and reps in the plan on every training day');
  J.reviewDue = J.block > 1 && !(P.reviewedBlock >= J.block);   // stays until it is done, even if the first week was missed
  J.nextReview = addDays(startISO, J.block * 28);
  return J;
}
function weekAdherence(P, wkStart) {
  const planned = P.plan.days.filter(d => d.type === 'strength' || d.type === 'cardio').length || 1;
  const s = Store.sessions(P.pid);
  let done = 0;
  Object.keys(s).forEach(d => { if (s[d].finished && weekStart(parseISO(d)) === wkStart) done++; });
  return { done: done, planned: planned };
}
function streakWeeks(P) {
  let n = 0, w = weekStart(new Date());
  const cur = weekAdherence(P, w);
  if (cur.done < cur.planned) w = addDays(w, -7);   // current week still in progress
  for (let i = 0; i < 104; i++) {
    const a = weekAdherence(P, w);
    if (a.done >= Math.max(1, a.planned - 1)) { n++; w = addDays(w, -7); } else break;
  }
  return n;
}
function bestLifts(pid) {
  const s = Store.sessions(pid), best = {};
  Object.keys(s).sort().forEach(d => {
    Object.keys(s[d].ex || {}).forEach(id => (s[d].ex[id] || []).forEach(x => {
      if (!x || !x.done || !x.reps || !x.kg) return;
      const e1 = x.kg * (1 + Math.min(+x.reps, 20) / 30);
      const b = best[id] || (best[id] = { first: e1, firstD: d, best: e1, bestD: d, kg: x.kg, reps: x.reps });
      if (e1 > b.best) { b.best = e1; b.bestD = d; b.kg = x.kg; b.reps = x.reps; }
    }));
  });
  return best;
}
const exDone = (sess, id) => !!(sess && sess.ex && (sess.ex[id] || []).some(z => z && z.done));
const doneIds = sess => Object.keys((sess && sess.ex) || {}).filter(id => EXMAP[id] && exDone(sess, id));
// what was used the first and the latest time for each loaded move, from the done marks
function loadsUsed(pid) {
  const s = Store.sessions(pid), out = {};
  Object.keys(s).sort().forEach(d => Object.keys(s[d].ex || {}).forEach(id => (s[d].ex[id] || []).forEach(z => {
    if (!z || !z.done || !z.w || !EXMAP[id]) return;
    const o = out[id]; if (!o || o.last.u !== z.u) out[id] = { first: z, last: z, n: 1 }; else { o.last = z; o.n++; }
  })));
  return out;
}
const FEEL = [[1, tr('เบาไป', 'Too light')], [0, tr('พอดี', 'Just right')], [-1, tr('หนักไป', 'Too heavy')]];   // value = direction the weight should move next time
function sessionVolume(sess) {
  let v = 0, n = 0;
  Object.keys(sess.ex || {}).forEach(id => (sess.ex[id] || []).forEach(x => { if (x && x.done) { n++; v += (+x.kg || 0) * (+x.reps || 0); } }));
  return { volume: Math.round(v), sets: n };
}
function adviceFor(P, M, J) {
  const out = [], F = P.form;
  const a = weekAdherence(P, addDays(weekStart(new Date()), -7));
  const adh = a.done / a.planned;
  if (J.status === 'achieved') return [tr('ถึงเป้าหมายแล้ว เลือกตั้งเป้าหมายใหม่ หรือเข้าช่วงรักษาน้ำหนักเพื่อให้ร่างกายคงที่', 'You reached your goal. Set a new one, or move to a maintenance phase to keep your weight steady.')];
  if (J.reg && J.dir < 0 && J.pacePct != null && J.pacePct < -1) out.push(tr('น้ำหนักลงเร็วกว่า 1% ต่อสัปดาห์ ควรเพิ่มพลังงานอีกวันละ 100-200 กิโลแคลอรี เพื่อรักษากล้ามเนื้อ', 'Your weight is dropping faster than 1% a week. Eat 100-200 kcal more a day to protect your muscle.'));
  if (J.status === 'wrongdir') out.push(J.dir < 0 ? tr('น้ำหนักยังไม่ลดใน 4 สัปดาห์ล่าสุด ตรวจปริมาณที่กินจริง ก้าวเดินต่อวัน และการนอนก่อน แล้วค่อยลดพลังงานลงราว 5%', 'Your weight has not gone down in the last 4 weeks. Check how much you really eat, your daily steps and your sleep first, then cut energy by about 5%.') : tr('น้ำหนักยังไม่ขึ้นใน 4 สัปดาห์ล่าสุด เพิ่มพลังงานอีกวันละ 150-250 กิโลแคลอรี', 'Your weight has not gone up in the last 4 weeks. Eat 150-250 kcal more a day.'));
  if (J.status === 'behind' && adh >= 0.75) out.push(tr('ฝึกสม่ำเสมอแล้วแต่ยังช้ากว่าแผน ', 'You train consistently but are still behind the plan. ') + (J.dir > 0 ? tr('ลองเพิ่มพลังงานอีกเล็กน้อย', 'Try eating a little more') : liftFirst(F) ? tr('ลองตรวจปริมาณที่กินจริง และเดินเบาๆ วันละ 20-30 นาทีในวันพัก โดยไม่ลดวันเวท', 'Check how much you really eat, and take an easy 20-30 minute walk on rest days without cutting weight days') : tr('ลองปรับพลังงานหรือเพิ่มคาร์ดิโอเบา 2 ครั้งต่อสัปดาห์', 'Try adjusting your energy intake or adding light cardio twice a week')) + tr(' หรือขยายเวลาเป้าหมาย', ', or give your goal more time.'));
  if (adh < 0.6 && P.plan && weekStart(new Date(P.createdAt)) < weekStart(new Date())) out.push(tr('สัปดาห์ที่แล้วฝึกได้ ', 'Last week you trained ') + a.done + tr(' จาก ', ' of ') + a.planned + tr(' วัน ลองลดเวลาต่อวันหรือย้ายวันฝึกให้เข้ากับตารางจริง', ' days. Try shorter sessions, or move training days to fit your real schedule.'));
  if (J.reviewDue) out.push(tr('ครบบล็อกที่ ', 'You finished block ') + (J.block - 1) + tr(' แล้ว ควรให้ Claude ทบทวนแผนตามผลที่เกิดขึ้นจริง', '. Ask Claude to review the plan using your real results.'));
  if (!out.length) out.push(J.series.length < 3 ? tr('ชั่งน้ำหนักสัปดาห์ละ 1-2 ครั้ง (ตอนเช้า หลังเข้าห้องน้ำ) ครบ 3 ครั้งจะเริ่มเห็นแนวโน้ม', 'Weigh yourself 1-2 times a week (in the morning, after using the toilet). After 3 entries you will start to see a trend.') : tr('ทำต่อเนื่องตามแผน ยังไม่มีอะไรต้องปรับ', 'Keep following the plan. Nothing needs to change yet.'));
  return out;
}
function progressSummary(P, M, J) {
  const F = P.form, s = Store.sessions(P.pid);
  const wkA = [];
  const first = weekStart(new Date(P.createdAt)), fresh = first >= weekStart(new Date());   // weeks before the profile existed are not missed weeks
  for (let i = 1; i <= 4; i++) { if (addDays(weekStart(new Date()), -7 * i) < first) break; const a = weekAdherence(P, addDays(weekStart(new Date()), -7 * i)); wkA.push(a.done + '/' + a.planned); }
  const ck = Store.checkins(P.pid), cks = Object.keys(ck).sort().slice(-4).map(w => tr('พลังงาน ', 'energy ') + ck[w].energy + tr(', การนอน ', ', sleep ') + ck[w].sleep + tr(', กินตามแผน ', ', followed the food plan ') + ck[w].diet + (ck[w].note ? ' (' + ck[w].note.slice(0, 60) + ')' : ''));
  const lifts = bestLifts(P.pid), ls = Object.keys(lifts).slice(0, 6).map(id => EXMAP[id] ? EXMAP[id].th + ' ' + lifts[id].kg + tr('กก.x', ' kg x ') + lifts[id].reps : '').filter(Boolean);
  const since = addDays(isoDate(), -28), cnt = {};
  Object.keys(s).filter(d => d >= since).forEach(d => doneIds(s[d]).forEach(id => { cnt[id] = (cnt[id] || 0) + 1; }));
  const fl = {};
  Object.keys(s).filter(d => d >= since).forEach(d => Object.keys(s[d].feel || {}).forEach(id => { const v = s[d].feel[id].v; (fl[id] = fl[id] || {})[v] = (fl[id][v] || 0) + 1; }));
  const felt = Object.keys(fl).filter(id => EXMAP[id]).map(id => EXMAP[id].th + ' ' + FEEL.filter(f => fl[id][f[0]]).map(f => f[1] + ' ' + fl[id][f[0]] + tr(' ครั้ง', ' times')).join(' ')).join(', ');
  const plan = {};
  P.plan.days.forEach(d => d.exercises.forEach(e => { plan[e.id] = doseLabel(e); }));
  const did = Object.keys(plan).map(id => EXMAP[id].th + ' (' + plan[id] + tr(') ทำแล้ว ', ') done on ') + (cnt[id] || 0) + tr(' วัน', ' ' + plural(cnt[id] || 0, 'day')));
  return tr('สัปดาห์ที่ ', 'Week ') + J.week + '/' + J.totalWeeks + tr('; น้ำหนักเริ่ม ', '; starting weight ') + J.startW + tr(' ตอนนี้ ', ', now ') + J.cur + (J.target ? tr(' เป้า ', ', target ') + J.target : '') + (J.pace != null ? tr('; แนวโน้ม ', '; trend ') + J.pace + tr(' กก./สัปดาห์', ' kg/week') : '') +
    tr('; สถานะ ', '; status ') + J.status + (fresh ? tr('; เพิ่งเริ่มโปรแกรมในสัปดาห์นี้ ยังไม่มีสถิติย้อนหลัง (ไม่ได้แปลว่าหยุดฝึก)', '; only started this week, so there is no history yet (this does not mean training stopped)') : tr('; วันที่ฝึกครบ/วันตามแผน ของแต่ละสัปดาห์ที่ผ่านมา (ล่าสุดก่อน) ', '; days completed/days planned for each past week (latest first) ') + wkA.join(', ')) + tr('; ท่าในแผนเดิมและจำนวนวันที่ทำแล้ว', '; exercises in the current plan and days each was done ') + (fresh ? tr('สัปดาห์นี้', 'this week') : tr('ใน 4 สัปดาห์ล่าสุด', 'in the last 4 weeks')) + ': ' + did.join(', ') + (felt ? tr('; ความรู้สึกหลังทำใน 4 สัปดาห์ล่าสุด (น้ำหนักในแผนปรับตามแล้ว): ', '; how it felt in the last 4 weeks (the weights in the plan are already adjusted): ') + felt : '') + (cks.length ? tr('; เช็กอิน: ', '; check-ins: ') + cks.join(' | ') : '') + (ls.length ? tr('; ท่าที่ทำได้ดี: ', '; strong exercises: ') + ls.join(', ') : '');
}
