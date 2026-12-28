'use strict';
/* SVG charts drawn from the log: weight trend, goal journey track, consistency grid. All colors come from CSS tokens. */

function thDate(t, long) {
  return new Date(t).toLocaleDateString(LOCALE, long ? { day: 'numeric', month: 'short', year: '2-digit' } : { day: 'numeric', month: 'short' });
}

// charts are drawn at the size they are shown, so their text stays readable on a phone
const chartW = () => (window.innerWidth < 640 ? clamp(window.innerWidth - 70, 250, 560) : 640);

function lineChart(pts, o) {
  o = o || {};
  if (!pts.length) return '';
  const W = o.w || chartW(), H = o.h || 240, m = { l: 46, r: 18, t: 18, b: 30 };
  let x0 = Math.min.apply(null, pts.map(p => p.t)), x1 = Math.max.apply(null, pts.map(p => p.t));
  if (o.xmin != null) x0 = Math.min(x0, o.xmin);
  if (o.xmax != null) x1 = Math.max(x1, o.xmax);
  if (x1 - x0 < 7 * DAY_MS) x1 = x0 + 7 * DAY_MS;
  const vals = pts.map(p => p.v);
  if (o.target != null) vals.push(o.target);
  if (o.proj) o.proj.forEach(p => vals.push(p.v));
  let lo = Math.min.apply(null, vals), hi = Math.max.apply(null, vals);
  const pad = Math.max(0.6, (hi - lo) * 0.14);
  lo -= pad; hi += pad;
  const X = t => m.l + (t - x0) / (x1 - x0) * (W - m.l - m.r);
  const Y = v => m.t + (1 - (v - lo) / (hi - lo)) * (H - m.t - m.b);
  const dec = o.dec != null ? o.dec : 1;
  let s = '<svg class="chart" viewBox="0 0 ' + W + ' ' + H + '" role="img" aria-label="' + esc(o.label || tr('กราฟแนวโน้ม', 'Trend chart')) + '">';
  for (let i = 0; i <= 4; i++) {
    const v = lo + (hi - lo) * i / 4, y = Y(v);
    s += '<line class="grid" x1="' + m.l + '" x2="' + (W - m.r) + '" y1="' + y.toFixed(1) + '" y2="' + y.toFixed(1) + '"/>';
    s += '<text x="' + (m.l - 6) + '" y="' + (y + 4).toFixed(1) + '" text-anchor="end">' + v.toFixed(dec) + '</text>';
  }
  const long = (x1 - x0) > 200 * DAY_MS;
  [0, 0.5, 1].forEach((f, i) => {
    const t = x0 + (x1 - x0) * f;
    s += '<text x="' + X(t).toFixed(1) + '" y="' + (H - 8) + '" text-anchor="' + (i === 0 ? 'start' : i === 2 ? 'end' : 'middle') + '">' + thDate(t, long) + '</text>';
  });
  if (o.deadlineT != null && o.deadlineT >= x0 && o.deadlineT <= x1) {
    const x = X(o.deadlineT).toFixed(1);
    s += '<line class="dl" x1="' + x + '" x2="' + x + '" y1="' + m.t + '" y2="' + (H - m.b) + '"/>';
    s += '<text x="' + x + '" y="' + (m.t - 4) + '" text-anchor="end" class="dlt">' + tr('กำหนด', 'Deadline') + '</text>';
  }
  if (o.target != null) {
    const y = Y(o.target).toFixed(1);
    s += '<line class="tg" x1="' + m.l + '" x2="' + (W - m.r) + '" y1="' + y + '" y2="' + y + '"/>';
    s += '<text class="tgt" x="' + (m.l + 4) + '" y="' + (Y(o.target) - 5).toFixed(1) + '">' + tr('เป้าหมาย ', 'Goal ') + o.target + '</text>';
  }
  if (o.proj && o.proj.length === 2) {
    s += '<line class="pj" x1="' + X(o.proj[0].t).toFixed(1) + '" y1="' + Y(o.proj[0].v).toFixed(1) + '" x2="' + X(o.proj[1].t).toFixed(1) + '" y2="' + Y(o.proj[1].v).toFixed(1) + '"/>';
  }
  const path = pts.map((p, i) => (i ? 'L' : 'M') + X(p.t).toFixed(1) + ' ' + Y(p.v).toFixed(1)).join('');
  if (pts.length > 1) {
    s += '<path class="ar" d="' + path + 'L' + X(pts[pts.length - 1].t).toFixed(1) + ' ' + (H - m.b) + 'L' + X(pts[0].t).toFixed(1) + ' ' + (H - m.b) + 'Z"/>';
    s += '<path class="ln" d="' + path + '"/>';
  }
  pts.forEach((p, i) => {
    const last = i === pts.length - 1;
    if (pts.length > 60 && !last) return;
    s += '<circle class="pt' + (last ? ' last' : '') + '" cx="' + X(p.t).toFixed(1) + '" cy="' + Y(p.v).toFixed(1) + '" r="' + (last ? 5 : 3.5) + '"><title>' + thDate(p.t, true) + ' : ' + p.v.toFixed(dec) + '</title></circle>';
  });
  const lp = pts[pts.length - 1];
  s += '<text class="cur" x="' + X(lp.t).toFixed(1) + '" y="' + (Y(lp.v) - 11).toFixed(1) + '" text-anchor="end">' + lp.v.toFixed(dec) + '</text>';
  return s + '</svg>';
}

/* The signature element: where you are between start and goal, and where the calendar says you should be. */
function journeyTrack(J) {
  const W = chartW(), pad = W < 640 ? 22 : 44, x0 = pad, x1 = W - pad, L = x1 - x0;
  const hasW = J.frac != null;
  const f = hasW ? clamp(J.frac, 0, 1) : 0;
  const tf = clamp(J.elapsedFrac, 0, 1);
  const yw = 62, yt = 122;
  let s = '<svg class="chart journey" viewBox="0 0 ' + W + ' 168" role="img" aria-label="' +
    esc(hasW ? tr('ความคืบหน้า ', 'Progress ') + Math.round(f * 100) + tr(' เปอร์เซ็นต์ จากน้ำหนัก ', ' percent, from ') + J.startW + tr(' ไป ', ' to ') + J.target + tr(' กิโลกรัม', ' kilograms') : tr('ผ่านไปแล้ว ', 'Time used: ') + Math.round(tf * 100) + tr(' เปอร์เซ็นต์ของเวลาที่ตั้งไว้', ' percent of the planned time')) + '">';
  if (hasW) {
    s += '<text x="' + x0 + '" y="26" text-anchor="start" class="lbl">' + tr('เริ่ม ', 'Start ') + J.startW + '</text>';
    s += '<text x="' + x1 + '" y="26" text-anchor="end" class="lbl goal">' + tr('เป้า ', 'Goal ') + J.target + '</text>';
    s += '<line class="trk" x1="' + x0 + '" x2="' + x1 + '" y1="' + yw + '" y2="' + yw + '"/>';
    s += '<line class="trk-on" x1="' + x0 + '" x2="' + (x0 + L * f).toFixed(1) + '" y1="' + yw + '" y2="' + yw + '"/>';
    [0.25, 0.5, 0.75].forEach(m => {
      const x = x0 + L * m, v = J.startW + (J.target - J.startW) * m, hit = f >= m;
      s += '<circle class="ms' + (hit ? ' hit' : '') + '" cx="' + x.toFixed(1) + '" cy="' + yw + '" r="6"/>';
      s += '<text x="' + x.toFixed(1) + '" y="' + (yw + 24) + '" text-anchor="middle" class="sm">' + v.toFixed(1) + '</text>';
    });
    s += '<circle class="ms start" cx="' + x0 + '" cy="' + yw + '" r="7"/>';
    s += '<path class="flag" d="M' + x1 + ' ' + (yw + 8) + 'V' + (yw - 22) + 'L' + (x1 - 20) + ' ' + (yw - 15) + 'L' + x1 + ' ' + (yw - 8) + '"/>';
    const px = x0 + L * f;
    s += '<circle class="pin" cx="' + px.toFixed(1) + '" cy="' + yw + '" r="11"/>';
    s += '<text class="pin-t" x="' + px.toFixed(1) + '" y="' + (yw - 18) + '" text-anchor="middle">' + J.cur + tr(' กก.', ' kg') + '</text>';
  }
  // time row
  const yy = hasW ? yt : 80;
  s += '<text x="' + x0 + '" y="' + (yy - 14) + '" text-anchor="start" class="sm">' + thDate(parseISO(J.startISO), true) + '</text>';
  s += '<text x="' + x1 + '" y="' + (yy - 14) + '" text-anchor="end" class="sm">' + tr('กำหนด ', 'Deadline ') + thDate(parseISO(J.deadline), true) + '</text>';
  s += '<line class="trk t" x1="' + x0 + '" x2="' + x1 + '" y1="' + yy + '" y2="' + yy + '"/>';
  for (let w = 4; w < J.totalWeeks; w += 4) {
    const x = x0 + L * (w / J.totalWeeks);
    s += '<line class="tick" x1="' + x.toFixed(1) + '" x2="' + x.toFixed(1) + '" y1="' + (yy - 5) + '" y2="' + (yy + 5) + '"/>';
  }
  const tx = x0 + L * tf;
  s += '<path class="now" d="M' + tx.toFixed(1) + ' ' + (yy - 3) + 'l-6 -9h12z"/>';
  s += '<text x="' + tx.toFixed(1) + '" y="' + (yy + 22) + '" text-anchor="' + (tf > 0.85 ? 'end' : tf < 0.12 ? 'start' : 'middle') + '" class="sm now-t">' + tr('วันนี้ สัปดาห์ที่ ', 'Today, week ') + Math.min(J.week, J.totalWeeks) + '/' + J.totalWeeks + '</text>';
  return s + '</svg>';
}

function consistencyGrid(P, weeks) {
  weeks = weeks || 16;
  const cell = 14, gap = 4, left = 22, top = 4;
  const W = left + weeks * (cell + gap), H = top + 7 * (cell + gap);
  const start = addDays(weekStart(new Date()), -(weeks - 1) * 7);
  const today = isoDate(), began = isoDate(new Date(P.createdAt));
  const sess = Store.sessions(P.pid);
  let s = '<svg class="chart grid-c" viewBox="0 0 ' + W + ' ' + H + '" role="img" aria-label="' + tr('ปฏิทินการฝึกย้อนหลัง ', 'Training calendar, last ') + weeks + tr(' สัปดาห์', ' weeks') + '">';
  [0, 2, 4, 6].forEach(d => { s += '<text x="0" y="' + (top + d * (cell + gap) + 11) + '" class="sm">' + tr(DS[d].replace('.', ''), DS[d][0]) + '</text>'; });
  for (let w = 0; w < weeks; w++) {
    for (let d = 0; d < 7; d++) {
      const date = addDays(start, w * 7 + d);
      const x = left + w * (cell + gap), y = top + d * (cell + gap);
      const pd = P.plan.days[d], planned = pd && (pd.type === 'strength' || pd.type === 'cardio');
      let cls = 'c-none', tip = '';
      const done = sess[date] && sess[date].finished;
      if (date < began && !done && !doneIds(sess[date]).length) cls = 'c-pre';
      else if (done) { cls = 'c-done'; tip = tr('ทำครบ', 'All done'); }
      else if (doneIds(sess[date]).length) { cls = 'c-part'; tip = tr('ทำบางท่า', 'Partly done'); }
      else if (date > today) cls = 'c-fut';
      else if (date === today) cls = 'c-today';
      else if (planned) { cls = 'c-miss'; tip = tr('พลาดวันฝึก', 'Missed'); }
      else cls = 'c-rest';
      s += '<rect class="' + cls + (date === today ? ' c-now' : '') + '" x="' + x + '" y="' + y + '" width="' + cell + '" height="' + cell + '" rx="3"><title>' + thDate(parseISO(date).getTime(), true) + (tip ? ' : ' + tip : '') + '</title></rect>';
    }
  }
  return s + '</svg>';
}


/* Front / back muscle map. Regions light up for the selected exercise. */
const MM_MAP = {
  'ต้นขาหน้า': ['quads'], 'ก้น': ['glutes'], 'ต้นขาหลัง': ['hams'], 'แกนกลางลำตัว': ['abs', 'obliques'], 'น่อง': ['calves'], 'หลังส่วนบน': ['upperback'],
  'แขน': ['biceps', 'forearms'], 'หลังส่วนล่าง': ['lowerback'], 'ปลายแขน': ['forearms'], 'อก': ['chest'], 'อกส่วนบน': ['chest'], 'ไหล่หน้า': ['delts'],
  'ไหล่': ['delts', 'reardelts'], 'ไหล่หลัง': ['reardelts'], 'ไตรเซ็ปส์': ['triceps'], 'กล้ามเนื้อปีก (Lats)': ['lats'], 'หลังส่วนกลาง': ['upperback'],
  'ไบเซ็ปส์': ['biceps'], 'กล้ามเนื้อหน้าท้อง': ['abs'], 'หน้าท้องส่วนล่าง': ['abs'], 'กล้ามเนื้อท้องด้านข้าง': ['obliques'], 'กล้ามเนื้องอสะโพก': ['hipflex']
};
const MM_F = { chest: [[50, 58, 10, 7], [70, 58, 10, 7]], delts: [[34, 51, 7, 8], [86, 51, 7, 8]], biceps: [[30.5, 74, 5, 12], [89.5, 74, 5, 12]], forearms: [[24.5, 118, 4.5, 14], [95.5, 118, 4.5, 14]],
  abs: [[60, 93, 8.5, 20]], obliques: [[46.5, 97, 3.8, 13], [73.5, 97, 3.8, 13]], hipflex: [[52, 130, 5, 5], [68, 130, 5, 5]], quads: [[49, 166, 8, 22], [71, 166, 8, 22]], calves: [[47.7, 216, 5, 15], [72.3, 216, 5, 15]] };
const MM_B = { upperback: [[60, 56, 15, 10]], reardelts: [[34, 51, 7, 8], [86, 51, 7, 8]], lats: [[48.5, 81, 7.5, 15], [71.5, 81, 7.5, 15]], lowerback: [[60, 108, 9, 10]], triceps: [[30.5, 74, 5, 12], [89.5, 74, 5, 12]],
  forearms: [[24.5, 118, 4.5, 14], [95.5, 118, 4.5, 14]], glutes: [[50.5, 134, 9, 9], [69.5, 134, 9, 9]], hams: [[49, 166, 8, 22], [71, 166, 8, 22]], calves: [[47.7, 214, 6, 16], [72.3, 214, 6, 16]] };
function mmBody() {
  let s = '<circle class="mm-b" cx="60" cy="20" r="13"/><rect class="mm-b" x="54" y="30" width="12" height="14" rx="4"/>' +
    '<path class="mm-b" d="M40 42Q60 36 80 42L79 100Q78 120 80 138L40 138Q42 120 41 100Z"/>';
  [1, -1].forEach(m => {
    const X = x => (m === 1 ? x : 120 - x);
    s += '<line class="mm-l" stroke-width="13" x1="' + X(34) + '" y1="50" x2="' + X(29) + '" y2="92"/><line class="mm-l" stroke-width="10" x1="' + X(28) + '" y1="97" x2="' + X(22) + '" y2="138"/><circle class="mm-b" cx="' + X(21) + '" cy="146" r="5"/>' +
      '<line class="mm-l" stroke-width="20" x1="' + X(50) + '" y1="138" x2="' + X(48.5) + '" y2="190"/><line class="mm-l" stroke-width="13" x1="' + X(48) + '" y1="197" x2="' + X(47.5) + '" y2="236"/><ellipse class="mm-b" cx="' + X(47) + '" cy="246" rx="7" ry="4"/>';
  });
  return s;
}
function muscleMap(x) {
  if (window.FIT_ANATOMY && window.FIT_ANATOMY.ids.has(x.id)) return window.FIT_ANATOMY.map(x, MM_MAP);
  const lvl = {};
  x.s.forEach(n => (MM_MAP[n] || []).forEach(k => { lvl[k] = 's'; }));
  x.p.forEach(n => (MM_MAP[n] || []).forEach(k => { lvl[k] = 'p'; }));
  const regs = R => Object.keys(R).map(k => R[k].map(e => '<ellipse class="mm-r' + (lvl[k] ? ' mm-' + lvl[k] : '') + '" cx="' + e[0] + '" cy="' + e[1] + '" rx="' + e[2] + '" ry="' + e[3] + '"/>').join('')).join('');
  return '<svg class="chart mm" viewBox="0 0 260 272" role="img" aria-label="' + tr('แผนที่กล้ามเนื้อ หลัก: ', 'Muscle map. Main: ') + esc(musList(x.p)) + tr(' รอง: ', '. Assisting: ') + esc(musList(x.s)) + '">' +
    '<g>' + mmBody() + regs(MM_F) + '<text x="60" y="268" text-anchor="middle">' + tr('ด้านหน้า', 'Front') + '</text></g>' +
    '<g transform="translate(140 0)">' + mmBody() + regs(MM_B) + '<text x="60" y="268" text-anchor="middle">' + tr('ด้านหลัง', 'Back') + '</text></g></svg>';
}


/* Real photos (Pexels, free licence). Shown beside the animation where one exists. */
const PHOTOS = { plank: 'Klaus Nielsen', squat: 'MART PRODUCTION', mountain_climber: 'Polina Tankilevitch', pullup: 'Ketut Subiyanto' };
function photoFig(x) {
  if (!PHOTOS[x.id]) return '';
  return '<figure class="photo"><img src="img/' + x.id + '.jpg" alt="' + tr('ภาพคนจริงทำท่า ', 'Photo of a person doing ') + esc(x.th) + '" loading="lazy"><figcaption>' + tr('ภาพ: ', 'Photo: ') + esc(PHOTOS[x.id]) + ' / Pexels</figcaption></figure>';
}
