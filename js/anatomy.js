'use strict';
/* ============================================================
   Anatomical figure (original vector art): side-view animated body
   and front/back muscle map. Muscle keys match MM_MAP in charts.js.
   RIG places hands, feet and equipment for each exercise; GRIP is the
   written version of the same thing.
   ============================================================ */
(function () {
  const NS = 'http://www.w3.org/2000/svg';
  const el = (name, attrs, parent) => {
    const e = document.createElementNS(NS, name);
    Object.keys(attrs || {}).forEach(k => e.setAttribute(k, attrs[k]));
    if (parent) parent.appendChild(e);
    return e;
  };

  // gradients live in one hidden SVG so every figure can share them
  function defs() {
    if (document.getElementById('an-defs')) return;
    const grad = (id, stops) => '<radialGradient id="' + id + '" cx="45%" cy="40%" r="65%">' +
      stops.map(s => '<stop offset="' + s[0] + '" stop-color="' + s[1] + '"/>').join('') + '</radialGradient>';
    const d = document.createElement('div');
    d.innerHTML = '<svg id="an-defs" width="0" height="0" aria-hidden="true" style="position:absolute"><defs>' +
      grad('an-m', [['0%', '#D5DBE4'], ['70%', '#98A3B4'], ['100%', '#6B778C']]) +
      grad('an-f', [['0%', '#8791A3'], ['100%', '#4A556B']]) +
      grad('an-p', [['0%', '#FFB0A6'], ['45%', '#F0524B'], ['100%', '#DA3832']]) +
      grad('an-s', [['0%', '#FFF0BF'], ['45%', '#F9D271'], ['100%', '#F6C24A']]) +
      '</defs></svg>';
    document.body.appendChild(d.firstChild);
  }

  // smooth closed path through points (Catmull-Rom)
  function smooth(p) {
    const n = p.length, f = v => v.toFixed(1);
    let d = 'M' + f(p[0][0]) + ' ' + f(p[0][1]);
    for (let i = 0; i < n; i++) {
      const a = p[(i - 1 + n) % n], b = p[i], c = p[(i + 1) % n], e = p[(i + 2) % n];
      d += 'C' + f(b[0] + (c[0] - a[0]) / 6) + ' ' + f(b[1] + (c[1] - a[1]) / 6) + ' ' +
        f(c[0] - (e[0] - b[0]) / 6) + ' ' + f(c[1] - (e[1] - b[1]) / 6) + ' ' + f(c[0]) + ' ' + f(c[1]);
    }
    return d + 'Z';
  }

  /* Muscle fibres: strands that run from one end of a belly to the other and
     gather at the tendons. `k` scales the first coordinate to drawing units. */
  function sampleChain(c, m) {           // Catmull-Rom samples along an open chain
    const out = [], n = c.length - 1;
    for (let i = 0; i <= m; i++) {
      const x = i / m * n, j = Math.min(n - 1, Math.floor(x)), t = x - j;
      const a = c[Math.max(0, j - 1)], b = c[j], d = c[j + 1], e = c[Math.min(n, j + 2)];
      out.push([0, 1].map(q => 0.5 * (2 * b[q] + (d[q] - a[q]) * t + (2 * a[q] - 5 * b[q] + 4 * d[q] - e[q]) * t * t + (3 * b[q] - a[q] - 3 * d[q] + e[q]) * t * t * t)));
    }
    return out;
  }
  function fibres(pts, k, gap) {
    const n = pts.length, dist = (a, b) => Math.hypot((a[0] - b[0]) * k, a[1] - b[1]);
    let best = 0, I = 0, J = 1;
    for (let i = 0; i < n; i++) for (let j = i + 1; j < n; j++) { const d = dist(pts[i], pts[j]); if (d > best) { best = d; I = i; J = j; } }
    const A = pts.slice(I, J + 1), B = pts.slice(J).concat(pts.slice(0, I + 1)).reverse(), M = 8;
    const a = sampleChain(A, M), b = sampleChain(B, M);
    let wide = 0; for (let i = 0; i <= M; i++) wide = Math.max(wide, dist(a[i], b[i]));
    const count = Math.max(2, Math.min(9, Math.round(wide / gap))), out = [];
    for (let c = 1; c <= count; c++) {
      const f = c / (count + 1), from = c % 2 ? 1 : 0, line = [];  // alternate strand lengths look less mechanical
      for (let i = from; i <= M - from; i++) line.push([a[i][0] + (b[i][0] - a[i][0]) * f, a[i][1] + (b[i][1] - a[i][1]) * f]);
      out.push(line);
    }
    return out;
  }
  const strokes = lines => lines.map(l => 'M' + l.map(p => p[0].toFixed(1) + ' ' + p[1].toFixed(1)).join('L')).join('');

  /* ---------- side view ----------
     points are [along, across]: along 0..1 from the upper joint (torso: from hip to neck),
     across in units, positive = front of the body */
  const SKIN = {
    torso: [[-0.06, 4], [0.2, 7.5], [0.42, 7.6], [0.66, 11.5], [0.86, 10], [1.02, 4], [1.02, -4], [0.84, -10], [0.6, -10.5], [0.36, -6.5], [0.14, -7.5], [-0.08, -6]],
    thigh: [[-0.08, 0], [0.08, 7], [0.4, 8.6], [0.8, 6], [1.04, 3.6], [1.04, -3], [0.75, -5], [0.35, -7.8], [0.05, -8]],
    shin: [[-0.04, 3.6], [0.25, 4], [0.7, 3], [1.02, 2.4], [1.02, -2.4], [0.72, -3], [0.3, -7], [0.06, -4]],
    ua: [[-0.12, 0], [0.08, 5.4], [0.5, 4.8], [1.04, 3], [1.04, -3], [0.55, -4.8], [0.1, -5]],
    fa: [[-0.04, 3], [0.25, 4.2], [1, 2], [1, -2], [0.3, -3.8], [0, -3]]
  };
  // [segment, muscle key or '', points]
  const BELLY = [
    ['torso', 'upperback', [[1.0, -2], [0.92, -8], [0.7, -9.8], [0.62, -6], [0.8, -3]]],
    ['torso', 'lats', [[0.76, -2], [0.66, -8.5], [0.46, -7.8], [0.34, -4.5], [0.54, -1]]],
    ['torso', 'lowerback', [[0.42, -4], [0.3, -6], [0.1, -6.6], [0.12, -3], [0.3, -2.5]]],
    ['torso', 'chest', [[0.9, 3], [0.86, 9], [0.72, 11], [0.63, 8], [0.7, 1], [0.82, 0]]],
    ['torso', 'abs', [[0.62, 7], [0.63, 9.6], [0.52, 8.2], [0.51, 4]]],
    ['torso', 'abs', [[0.49, 4], [0.49, 7.2], [0.39, 6.8], [0.38, 3.6]]],
    ['torso', 'abs', [[0.36, 3.4], [0.37, 6.6], [0.26, 6.8], [0.25, 3.4]]],
    ['torso', 'abs', [[0.23, 3.2], [0.23, 6.8], [0.06, 4.6], [0.08, 2.6]]],
    ['torso', 'obliques', [[0.56, 2.5], [0.34, 2.4], [0.1, 1.5], [0.2, -2.5], [0.44, -1]]],
    ['thigh', 'glutes', [[-0.14, -2], [0.02, -9.4], [0.22, -9], [0.3, -3.5], [0.08, 0]]],
    ['thigh', 'hipflex', [[0.0, 2], [0.1, 6.4], [0.24, 4], [0.1, 0.5]]],
    ['thigh', 'quads', [[0.08, 4], [0.28, 8], [0.56, 7.6], [0.86, 4.6], [0.92, 2.2], [0.6, 2], [0.26, 1]]],
    ['thigh', 'quads', [[0.34, 0.6], [0.62, 1.2], [0.9, 1.4], [0.86, -1.8], [0.56, -1.6]]],
    ['thigh', 'hams', [[0.28, -2.6], [0.48, -6.4], [0.72, -4.8], [0.98, -2.2], [0.7, -1.8], [0.44, -1.8]]],
    ['shin', 'calves', [[0.02, -1.5], [0.18, -6.2], [0.38, -6], [0.66, -2.2], [0.4, -0.6], [0.16, -0.4]]],
    ['shin', '', [[0.08, 2.8], [0.3, 3.2], [0.64, 1.8], [0.9, 1], [0.5, 0.2], [0.16, 0.4]]],
    ['ua', 'biceps', [[0.34, 1], [0.48, 4.2], [0.74, 3.6], [0.92, 1.6], [0.66, 0.4]]],
    ['ua', 'triceps', [[0.28, -1.2], [0.46, -4.4], [0.72, -3.6], [0.96, -1.6], [0.66, -0.4]]],
    ['ua', 'delts', [[-0.14, 0], [0.04, 5.2], [0.3, 3.8], [0.46, 0.4], [0.2, -0.6]]],
    ['ua', 'reardelts', [[-0.1, -1], [0.02, -5], [0.26, -3.8], [0.4, -0.6], [0.14, -0.4]]],
    ['fa', 'forearms', [[0.02, 2], [0.22, 3.5], [0.56, 1.8], [0.82, 0.6], [0.4, -0.2]]],
    ['fa', 'forearms', [[0.04, -1], [0.26, -3], [0.6, -1.6], [0.3, -0.6]]]
  ];
  const LEN = { torso: 44, thigh: 38, shin: 38, ua: 26, fa: 24 };
  // bone and tendon lines, same coordinates as the bellies
  const DETAIL = {
    torso: [[[0.95, 5], [0.92, 0], [0.96, -4]], [[0.68, 1], [0.61, 4.5], [0.62, 7]], [[0.62, -1], [0.55, 2.2], [0.57, 4.4]], [[0.56, -2.4], [0.49, 1], [0.51, 3.2]], [[0.04, 5], [0.1, 1], [0.08, -4]]],
    thigh: [[[0.02, -1], [0.3, -1.6], [0.62, -1.8], [0.96, -1.4]], [[0.9, 4], [0.97, 4.6], [1.03, 3.4]], [[0.92, 1.6], [0.98, 2.2], [1.04, 1.4]]],
    shin: [[[0.02, 3.4], [0.1, 3], [0.2, 2.4]], [[0.62, -2], [0.8, -2.2], [1, -2.2]], [[0.66, -1], [0.84, -1.2], [1, -1.2]], [[0.2, 3.5], [0.6, 2.4], [0.98, 1.6]]],
    ua: [[[0.92, 1.4], [1.02, 1]], [[0.94, -1.8], [1.03, -2]]],
    fa: [[[0.6, 1.4], [0.96, 1]], [[0.62, 0], [0.96, 0]], [[0.6, -1.2], [0.96, -1]]]
  };
  const add = (a, b) => [a[0] + b[0], a[1] + b[1]];
  const mul = (a, k) => [a[0] * k, a[1] * k];
  // a segment frame: maps [along, across] to the drawing
  const frame = (a, b, front) => {
    const d = [b[0] - a[0], b[1] - a[1]], L = Math.hypot(d[0], d[1]) || 1;
    const n = front || [d[1] / L, -d[0] / L];
    const at = p => [a[0] + d[0] * p[0] + n[0] * p[1], a[1] + d[1] * p[0] + n[1] * p[1]];
    const fn = pts => smooth(pts.map(at));
    fn.at = ls => strokes(ls.map(l => l.map(at)));
    fn.lines = ls => strokes(ls.map(l => l.map(at)));
    return fn;
  };

  /* ---------- rig: contact points and equipment ----------
     Angles alone let hands drift off the bar, so each rig moves the joints to
     real contact points with two-bone IK. `e` is 0 at the start, 1 at the end. */
  const lerp = (a, b, e) => [a[0] + (b[0] - a[0]) * e, a[1] + (b[1] - a[1]) * e];
  const unit = (a, b) => { const x = b[0] - a[0], y = b[1] - a[1], L = Math.hypot(x, y) || 1; return [x / L, y / L]; };
  // middle joint of a two-bone chain from A towards T, bent to the side of `side`; returns [middle, end]
  function ik(A, T, l1, l2, side) {
    const d = unit(A, T), D = Math.min(l1 + l2 - 0.05, Math.max(Math.abs(l1 - l2) + 0.5, Math.hypot(T[0] - A[0], T[1] - A[1])));
    const x = (l1 * l1 - l2 * l2 + D * D) / (2 * D), h = Math.sqrt(Math.max(0, l1 * l1 - x * x));
    let p = [-d[1], d[0]]; if (p[0] * side[0] + p[1] * side[1] < 0) p = mul(p, -1);
    return [add(add(A, mul(d, x)), mul(p, h)), add(A, mul(d, D))];
  }
  const armTo = (J, near, far, side) => {
    let r = ik(J.sh, near, LEN.ua, LEN.fa, side); J.el = r[0]; J.wr = r[1];
    r = ik(J.sh, far || near, LEN.ua, LEN.fa, side); J.el2 = r[0]; J.wr2 = r[1];
  };
  const toeOf = (an, deg) => add(an, [12 * Math.sin(deg * Math.PI / 180), 12 * Math.cos(deg * Math.PI / 180)]);
  const legTo = (J, an, side, k, toe) => { const r = ik(J.hip, an, LEN.thigh, LEN.shin, side); J['kn' + k] = r[0]; J['an' + k] = r[1]; J['toe' + k] = toeOf(r[1], toe == null ? 86 : toe); };
  const shift = (J, d) => ['hip', 'neck', 'sh', 'head', 'kn', 'an', 'kn2', 'an2', 'toe', 'toe2', 'el', 'wr', 'el2', 'wr2'].forEach(k => { J[k] = add(J[k], d); });
  const R = [0.9, 0.43], L = [-0.9, 0.43], S = [-0.95, -0.3];   // direction of the near end of a bar, drawn slightly turned so the grip shows

  const RIG = {
    squat: { hand: 'open' },
    goblet_squat: { hand: 'cup', eq: 'dbv', fix(J) { const t = add(J.sh, add(mul(J.n, 17), mul(J.u, -10))); armTo(J, t, add(t, [2, -1]), [0.1, 1]); J.db = add(t, add(mul(J.n, 5), mul(J.u, -4))); } },
    barbell_squat: { hand: 'grip', eq: 'bar', ax: S, fix(J) { const c = add(J.sh, add(mul(J.n, -9), mul(J.u, 2))); J.bar = c; J.g = c; armTo(J, add(c, [1, 4]), null, [-1, 0.6]); } },
    lunge: { hand: 'open', fix(J, e, set) { // step forward first, then sink straight down
      const s = Math.min(1, e / 0.6), k = s * s * (3 - 2 * s), near = [62 + 88 * k, 152 - 12 * Math.sin(Math.PI * k)], far = [62 - 6 * e, 152 - 3.4 * e], x = 62 + 53.5 * (0.75 * k + 0.25 * e);
      const top = q => q[1] - Math.sqrt(Math.max(0, 75.6 * 75.6 - (q[0] - x) * (q[0] - x))), hip = [x, Math.max(76 + 35 * e * e, top(near), top(far))];
      set(J, hip, 4 * e); legTo(J, near, [1, 0.1], '', 86); legTo(J, far, [0.6, 1], '2', 86 - 46 * e); armTo(J, add(J.sh, [3, 48]), null, [-1, 0]);
    } },
    glute_bridge: { hand: 'flat', dir: 1, fix(J, e, set) {
      const a = 30 * e * Math.PI / 180, sh = [120, 147]; set(J, [sh[0] + 40.5 * Math.cos(a), sh[1] - 40.5 * Math.sin(a)], -90 - 30 * e); J.head = [106, 148.5]; J.t = -90;
      ['', '2'].forEach(k => legTo(J, [190, 152], [0, -1], k)); armTo(J, [168, 154], null, [0, 1]);
    } },
    rdl: { hand: 'grip', eq: 'db', ax: R, two: true, fix(J, e) { const t = lerp([129, 83], [131, 115], e); armTo(J, t, add(t, [-8, -3]), [-1, 0]); } },
    calf_raise: { hand: 'open' },
    pushup: { hand: 'flat', dir: 1, fix(J) { armTo(J, [150, 153], null, [-1, -0.3]); } },
    bench_press: { hand: 'grip', eq: 'bar', ax: R, rack: true, fix(J, e) {
      const t = lerp(add(J.sh, [3, -47]), add(J.sh, [17, -17]), e); armTo(J, t, null, [1, 1]); J.bar = add(t, [0, -4]); J.g = J.bar;
    } },
    overhead_press: { hand: 'grip', eq: 'hex', ax: R, vb: '14 -34 232 200', fix(J, e) { const t = lerp(add(J.sh, [13, -1]), add(J.sh, [3, -48.5]), e); t[0] += 9 * Math.sin(Math.PI * e); armTo(J, t, null, [0.8, 0.6]); } },
    bench_dip: { hand: 'flat', dir: 1, fix(J) { ['', '2'].forEach(k => legTo(J, [162, 152], [0.3, -1], k)); } },
    pullup: { hand: 'grip', eq: 'pull', ax: L, fix(J, e) {
      const bar = [130, 20]; shift(J, add(lerp([133, 71], [112, 27], e), mul(J.sh, -1)));
      J.bar = bar; J.g = bar; armTo(J, add(bar, [0, 4]), null, [1, 0.7]);
    } },
    bent_over_row: { hand: 'grip', eq: 'db', ax: [1, 0.08], two: true, fix(J, e) { const t = lerp(add(J.sh, [1, 49]), add(J.sh, [-25, 31]), e); armTo(J, t, add(t, [8, -3]), [-1, -0.6]); } },
    bicep_curl: { hand: 'grip', eq: 'hex', ax: R },
    plank: { hand: 'flat', dir: 1 },
    crunch: { hand: 'open', fix(J) { const t = add(J.head, add(mul(J.u, -2), mul(J.n, -1))); armTo(J, t, null, add(mul(J.n, 1), mul(J.u, -0.3))); } },
    leg_raise: { hand: 'flat', dir: 1 },
    mountain_climber: { hand: 'flat', dir: 1, fix(J, e) {
      const foot = q => { const p = lerp([83, 148], [146, 146], q); return [p[0], p[1] - 10 * Math.sin(Math.PI * q)]; };
      legTo(J, foot(1 - e), [1, 0.6], '', 40); legTo(J, foot(e), [1, 0.6], '2', 40);
    } },
    jog_in_place: { hand: 'fist' },
    superman: { hand: 'open' }
  };

  const GRIP = {
    squat: ['ยื่นแขนไปข้างหน้าระดับไหล่เพื่อถ่วงสมดุล ฝ่ามือคว่ำลง', 'เท้ากว้างเท่าไหล่ ปลายเท้าเฉียงออก 15-30 องศา'],
    goblet_squat: ['ตั้งดัมเบลในแนวดิ่งชิดอก ใช้ฝ่ามือทั้งสองรองใต้หัวดัมเบลด้านบน', 'ศอกชี้ลงและอยู่ใกล้ลำตัว ข้อมือตรง', 'ถ้าใช้เคตเทิลเบล ให้จับหูทั้งสองข้าง'],
    barbell_squat: ['วางบาร์บนกล้ามเนื้อบ่า ไม่วางบนกระดูกคอ', 'กำบาร์กว้างกว่าไหล่เล็กน้อย นิ้วโป้งอ้อมบาร์ ศอกชี้ลง', 'ตั้งแร็คให้บาร์อยู่ระดับกลางอก และตั้งเซฟตี้บาร์ต่ำกว่าจุดต่ำสุดเล็กน้อย'],
    lunge: ['ปล่อยแขนข้างลำตัวหรือเท้าเอว', 'เท้าสองข้างห่างกันเท่าสะโพกเพื่อให้ทรงตัวได้'],
    glute_bridge: ['วางแขนข้างลำตัว ฝ่ามือกดพื้นช่วยทรงตัว', 'ส้นเท้าห่างจากก้นประมาณ 1 ฝ่ามือถึง 1 ฟุต'],
    rdl: ['กำดัมเบลข้างละอัน ฝ่ามือหันเข้าหาต้นขา กว้างเท่าไหล่', 'แขนเหยียดตรงเหมือนตะขอ ไม่งอศอกช่วยดึง', 'ให้น้ำหนักเลื่อนชิดต้นขาและหน้าแข้งตลอดทาง'],
    calf_raise: ['แตะผนังหรือพนักเก้าอี้เบาๆ เพื่อทรงตัว', 'ลงน้ำหนักที่โคนนิ้วโป้งและนิ้วชี้เท้า'],
    pushup: ['วางมือกว้างกว่าไหล่เล็กน้อย นิ้วกางชี้ไปข้างหน้า', 'กดเต็มฝ่ามือ ข้อมืออยู่ใต้ไหล่'],
    bench_press: ['นอนให้ตาอยู่ใต้บาร์ กำบาร์กว้างกว่าไหล่ นิ้วโป้งอ้อมบาร์เสมอ', 'ข้อมือตั้งตรงเหนือศอก บาร์อยู่บนโคนฝ่ามือ', 'ลดบาร์ลงแตะอกส่วนล่าง ดันกลับมาเหนือไหล่ แล้วเก็บเข้าแร็ค'],
    overhead_press: ['กำดัมเบลข้างละอันที่ระดับไหล่ ฝ่ามือหันไปข้างหน้า', 'ข้อมือตรง ศอกอยู่ใต้ดัมเบล', 'ดันขึ้นจนน้ำหนักอยู่เหนือไหล่และกลางเท้า'],
    bench_dip: ['จับขอบเก้าอี้ข้างสะโพก นิ้วชี้ไปข้างหน้า ส้นมืออยู่บนขอบ', 'ใช้เก้าอี้ที่ไม่มีล้อ พิงผนังไว้ไม่ให้เลื่อน'],
    pullup: ['กำบาร์แบบคว่ำมือ กว้างกว่าไหล่เล็กน้อย นิ้วโป้งอ้อมบาร์', 'เริ่มจากแขนเหยียด แล้วดึงสะบักลงก่อนงอศอก', 'ใช้เก้าอี้หรือกล่องช่วยขึ้นและลง ไม่กระโดดลง'],
    bent_over_row: ['กำดัมเบลข้างละอัน ฝ่ามือหันเข้าหากัน', 'ดึงศอกไปทางสะโพก ให้ดัมเบลมาข้างชายโครง', 'ข้อมือตรง ไม่งอข้อมือช่วยดึง'],
    bicep_curl: ['กำดัมเบลกลางด้าม ฝ่ามือหันไปข้างหน้า', 'ศอกแนบข้างลำตัว ข้อมือตรงตลอด'],
    plank: ['วางปลายแขนขนานกัน ศอกอยู่ใต้ไหล่พอดี', 'ฝ่ามือคว่ำกดพื้น หรือกำหลวมๆ'],
    crunch: ['แตะปลายนิ้วข้างศีรษะ ไม่ประสานมือดึงคอ', 'ศอกกางออก คางห่างจากอกประมาณหนึ่งกำปั้น'],
    leg_raise: ['วางฝ่ามือคว่ำข้างลำตัวหรือใต้สะโพก กดพื้นไว้'],
    mountain_climber: ['วางมือใต้ไหล่ นิ้วกางชี้ไปข้างหน้า กดเต็มฝ่ามือ', 'ลงน้ำหนักที่ปลายเท้า'],
    jog_in_place: ['กำมือหลวมๆ งอศอกประมาณ 90 องศา แกว่งสลับกับขา'],
    superman: ['เหยียดแขนไปข้างหน้า ฝ่ามือคว่ำ นิ้วโป้งชี้ขึ้นเล็กน้อยถ้าไหล่ตึง']
  };
  const ids = new Set(Object.keys(RIG));

  // equipment is built in two layers: behind the body and in front of it
  function equipment(rig, ex, back, front) {
    const p = (g, cls) => el('path', { class: cls }, g), ab = (c, a, d) => add(c, mul(a, d));
    const D = (e, d) => e.setAttribute('d', d);
    const seg = (a, b) => 'M' + a[0].toFixed(1) + ' ' + a[1].toFixed(1) + 'L' + b[0].toFixed(1) + ' ' + b[1].toFixed(1);
    // a block of size (w along the axis, h across it) centred at c
    const block = (c, ax, w, h, bev) => { const q = [-ax[1], ax[0]], at = (x, y) => add(c, add(mul(ax, x), mul(q, y))); return 'M' + [[-w, -h + bev], [-w + bev * .5, -h], [w - bev * .5, -h], [w, -h + bev], [w, h - bev], [w - bev * .5, h], [-w + bev * .5, h], [-w, h - bev]].map(v => at(v[0], v[1]).map(z => z.toFixed(1)).join(' ')).join('L') + 'Z'; };
    if (rig.eq === 'db' || rig.eq === 'dbv') {
      const make = (g, cls) => ({ bar: p(g, 'eq-bar' + cls), a: p(g, 'eq-iron' + cls), a2: p(g, 'eq-ring' + cls), b: p(g, 'eq-iron' + cls), b2: p(g, 'eq-ring' + cls) });
      const put = (o, c, ax) => { D(o.bar, seg(ab(c, ax, -9), ab(c, ax, 9))); D(o.a, block(ab(c, ax, 9.5), ax, 3.4, 6.6, 2.4)); D(o.b, block(ab(c, ax, -9.5), ax, 3.4, 6.6, 2.4)); D(o.a2, block(ab(c, ax, 9.5), ax, .9, 6.6, 0)); D(o.b2, block(ab(c, ax, -9.5), ax, .9, 6.6, 0)); };
      const near = make(front, ''), far = rig.two ? make(back, ' far') : null;
      return (J, g, g2) => { if (rig.eq === 'dbv') put(near, J.db, J.u); else { put(near, g, rig.ax); if (far) put(far, g2, rig.ax); } };
    }
    if (rig.eq === 'bar') {
      // seen end-on from the side: a see-through plate with the hand on the sleeve
      const c = (r, cls) => el('circle', { r: r, class: cls }, front), all = [c(15, 'eq-disc'), c(10.5, 'eq-disc-in'), c(4.4, 'eq-ring'), c(2.6, 'eq-hub')];
      return J => all.forEach(q => { q.setAttribute('cx', J.bar[0].toFixed(1)); q.setAttribute('cy', J.bar[1].toFixed(1)); });
    }
    if (rig.eq === 'hex') { // dumbbell seen end-on; the front view shows its full length
      const o = p(front, 'eq-disc'), r = el('circle', { r: 3.4, class: 'eq-ring' }, front), h = el('circle', { r: 2, class: 'eq-hub' }, front);
      return (J, g) => { D(o, 'M' + [0, 1, 2, 3, 4, 5].map(i => (g[0] + 8 * Math.cos(i * Math.PI / 3)).toFixed(1) + ' ' + (g[1] + 8 * Math.sin(i * Math.PI / 3)).toFixed(1)).join('L') + 'Z'); [r, h].forEach(q => { q.setAttribute('cx', g[0].toFixed(1)); q.setAttribute('cy', g[1].toFixed(1)); }); };
    }
    if (rig.eq === 'pull') {
      el('path', { class: 'eq-post', d: 'M130 20V-18M118 -18H142' }, back);
      [[3.6, 'eq-hub'], [1.4, 'eq-ring']].forEach(q => el('circle', { cx: 130, cy: 20, r: q[0], class: q[1] }, front));
      return () => {};
    }
    return null;
  }

  // hands: a closed grip shows four fingers and a thumb around the handle
  function handMaker(g, kind, far) {
    const palm = el('path', { class: 'an-skin' + (far ? ' far' : '') }, g), more = el('path', { class: kind === 'grip' || kind === 'cup' ? 'an-finger' + (far ? ' far' : '') : 'an-line' }, g);
    return function (elb, w, grip, ax) {
      const d = unit(elb, w), f = v => v[0].toFixed(1) + ' ' + v[1].toFixed(1), F = frame(w, add(w, d));
      if (kind === 'grip' || kind === 'cup') {
        const q = [-ax[1], ax[0]], s = q[0] * d[0] + q[1] * d[1] < 0 ? -1 : 1;
        palm.setAttribute('d', smooth([add(w, mul(ax, -2.4)), add(w, mul(ax, 2.4)), add(grip, add(mul(ax, 4), mul(q, .6 * s))), add(grip, add(mul(ax, 2.6), mul(q, 2.6 * s))), add(grip, add(mul(ax, -2.8), mul(q, 2.6 * s))), add(grip, add(mul(ax, -4), mul(q, .4 * s)))]));
        more.setAttribute('d', [-3, -1, 1, 3].map(k => 'M' + f(add(grip, add(mul(ax, k), mul(q, 2.3 * s)))) + 'L' + f(add(grip, add(mul(ax, k), mul(q, -1.8 * s))))).join('') );
      } else if (kind === 'flat') {
        const c = [w[0], w[1]];
        palm.setAttribute('d', smooth([[c[0] - 3, c[1] - 2.4], [c[0] + 2.4, c[1] - 2.6], [c[0] + 7, c[1] - .4], [c[0] + 11.5, c[1] + 1.6], [c[0] + 11, c[1] + 3], [c[0] - 3, c[1] + 3]]));
        more.setAttribute('d', 'M' + f([c[0] + 4, c[1] + .4]) + 'L' + f([c[0] + 10.6, c[1] + 2]) + 'M' + f([c[0] + 1, c[1] + 1]) + 'L' + f([c[0] + 5, c[1] + 2.4]));
      } else {
        const len = kind === 'fist' ? .62 : 1, P = pts => pts.map(v => [v[0] * len, v[1]]);
        palm.setAttribute('d', F(P([[-.6, 2.2], [3.5, 3], [8, 2.4], [11, .6], [10.4, -1.6], [5, -2.6], [-.6, -2.2]])));
        more.setAttribute('d', F.lines([[[4.6, 1.2], [9.6, .9]], [[4.6, -.3], [9.8, -.4]], [[2, 2.4], [4.6, 3.8], [6, 3]]].map(P)));
      }
    };
  }

  // returns a draw(joints, torsoAngle, progress) function; lite leaves out fibres for thumbnails
  function build(svg, ex, level, lite) {
    defs();
    const rig = RIG[ex.id] || {}, st = ex.stat || {};
    if (rig.vb) svg.setAttribute('viewBox', rig.vb);
    const back = el('g', {}, svg);
    if (st.bench) {
      const b = st.bench;
      if (rig.rack) el('path', { class: 'eq-post', d: 'M66 158V70M66 78h7v-6' }, back);
      [b[0] + 8, b[1] - 8].forEach(x => el('path', { class: 'eq-post', d: 'M' + x + ' ' + (b[2] + 6) + 'V158M' + (x - 6) + ' 158h12' }, back));
      el('rect', { x: b[0], y: b[2], width: b[1] - b[0], height: 7, rx: 3, class: 'eq-pad' }, back);
    }
    const paths = [];
    const part = (g, seg, side, pts, cls) => { paths.push({ e: el('path', { class: cls }, g), seg: seg + side, pts: pts }); };
    const strand = (g, seg, lines, cls) => { paths.push({ e: el('path', { class: cls }, g), seg: seg, lines: lines }); };
    const limb = (g, seg, side, far) => {
      part(g, seg, side, SKIN[seg], 'an-skin' + (far ? ' far' : ''));
      BELLY.filter(b => b[0] === seg).forEach(b => {
        part(g, seg, side, b[2], 'an-m' + (far ? ' far' : '') + (!far && level[b[1]] ? ' an-' + level[b[1]] : ''));
        if (!far && !lite) {
          const fb = fibres(b[2], LEN[seg], 1.15);
          strand(g, seg + side, fb, 'an-fib'); strand(g, seg + side, fb.map(l => l.map(p => [p[0], p[1] + 0.35])), 'an-lit');
        }
      });
      if (!far && !lite) strand(g, seg + side, DETAIL[seg], 'an-line');
    };
    const farG = el('g', {}, svg);
    limb(farG, 'ua', '2', true); limb(farG, 'fa', '2', true);
    const farEq = el('g', {}, farG), farHand = handMaker(farG, rig.hand || 'open', true);
    limb(farG, 'thigh', '2', true); limb(farG, 'shin', '2', true);
    const farFoot = el('path', { class: 'an-skin far' }, farG);

    const body = el('g', {}, svg);
    const neck = el('path', { class: 'an-skin' }, body);
    limb(body, 'torso', '', false);
    const headG = el('g', {}, body);
    el('path', { class: 'an-skin', d: smooth([[0, -10], [5.5, -8.4], [7.4, -3.4], [7.2, -1.6], [9.4, 1.6], [7.4, 2.6], [7.6, 4.4], [6.8, 7.6], [2.4, 8.4], [-1.6, 5], [-6.6, 3], [-8, -4], [-5, -9]]) }, headG);
    el('path', { class: 'an-line', d: 'M4.200 -2.600L7 -2.300M4.800 -1.200Q6 -1.800 6.700 -1M4.800 -1.200Q5.800 -.5 6.700 -1M5.200 4.600L7.400 4.400M1.500 2Q2.500 5.500 5.600 6.400M-2 -1.600a1.600 2.400 0 1 0 .1 0M-7 -2Q-3 -7 4 -6.500' }, headG);
    limb(body, 'thigh', '', false); limb(body, 'shin', '', false);
    const foot = el('path', { class: 'an-skin' }, body), sole = el('path', { class: 'an-line' }, body);
    limb(body, 'ua', '', false); limb(body, 'fa', '', false);
    const nearEq = el('g', {}, body), hand = handMaker(body, rig.hand || 'open', false);
    const eq = rig.scene ? rig.scene(back, nearEq, farEq, el, equipment) : rig.eq ? equipment(rig, ex, rig.eq === 'db' ? farEq : back, nearEq) : null;

    const set = (J, hip, t) => { // move the torso: new hip and torso angle
      const a = t * Math.PI / 180, u = [Math.sin(a), -Math.cos(a)]; J.u = u; J.n = [Math.cos(a), Math.sin(a)]; J.t = t;
      J.hip = hip; J.neck = add(hip, mul(u, 44)); J.sh = add(hip, mul(u, 40.5)); J.head = add(hip, mul(u, 55));
    };
    const footPts = [[-0.35, 1.5], [0.15, 2.8], [0.75, -0.5], [1.15, -2], [1, -4.2], [-0.25, -4.2], [-0.42, -1]];
    return function (J, t, e) {
      if (rig.fix) rig.fix(J, e, set);
      if (J.t != null) t = J.t;
      const front = J.n;
      const seg = {
        torso: frame(J.hip, J.neck, front),
        thigh: frame(J.hip, J.kn), shin: frame(J.kn, J.an), ua: frame(J.sh, J.el), fa: frame(J.el, J.wr),
        thigh2: frame(J.hip, J.kn2), shin2: frame(J.kn2, J.an2), ua2: frame(J.sh, J.el2), fa2: frame(J.el2, J.wr2)
      };
      paths.forEach(p => p.e.setAttribute('d', p.lines ? seg[p.seg].lines(p.lines) : seg[p.seg](p.pts)));
      neck.setAttribute('d', frame(add(J.neck, mul(J.u, -5)), J.head, front)([[0, 4], [1, 3.6], [1, -3.6], [0, -5.5]]));
      headG.setAttribute('transform', 'translate(' + J.head[0].toFixed(1) + ' ' + J.head[1].toFixed(1) + ') rotate(' + t.toFixed(1) + ')');
      const F = frame(J.an, J.toe); foot.setAttribute('d', F(footPts)); sole.setAttribute('d', F.lines([[[-0.4, -2.8], [1.1, -2.8]], [[.3, 1.6], [.5, .2]], [[.5, 1], [.7, -.4]]]));
      farFoot.setAttribute('d', frame(J.an2, J.toe2)(footPts));
      const ax = rig.eq === 'dbv' ? J.n : (rig.ax || [1, 0]);
      const g = J.g || add(J.wr, mul(unit(J.el, J.wr), 4)), g2 = J.bar ? add(J.bar, add(J.bar, mul(g, -1))) : add(J.wr2, mul(unit(J.el2, J.wr2), 4));
      J.g0 = g; hand(J.el, J.wr, g, ax); farHand(J.el2, J.wr2, g2, ax);
      if (eq) eq(J, g, g2);
    };
  }
  const gripHtml = id => (window.FIT_GRIP && window.FIT_GRIP.has(id) ? window.FIT_GRIP.html(id) : '') + (GRIP[id] ? '<h4>' + tr('การจับและจัดท่า', 'Grip and setup') + '</h4><ul>' + GRIP[id].map(x => '<li>' + esc(x) + '</li>').join('') + '</ul>' : '');

  /* ---------- front / back map ----------
     left half only, in a 120 x 260 box; the right half is mirrored */
  const OUT = {
    torso: [[60, 34], [50, 38], [36, 44], [38, 62], [44, 88], [45, 108], [40, 130], [46, 142], [60, 140]],
    arm: [[37, 44], [28, 52], [26, 70], [22, 92], [17, 112], [14, 134], [20, 137], [26, 116], [33, 94], [37, 74], [42, 56]],
    hand: [[14, 134], [10, 146], [12, 157], [17, 156], [21, 146], [20, 137]],
    leg: [[41, 128], [37, 158], [41, 186], [39, 208], [43, 232], [43, 246], [38, 254], [52, 254], [51, 240], [54, 214], [54, 190], [58, 168], [60, 142], [52, 132]]
  };
  const FRONT = [
    ['upperback', [[55, 36], [44, 42], [56, 43]]],
    ['chest', [[59, 48], [47, 46], [39, 54], [43, 66], [52, 69], [59, 66]]],
    ['delts', [[40, 44], [30, 49], [27, 60], [31, 66], [38, 56]]],
    ['biceps', [[30, 65], [26, 80], [28, 90], [34, 84], [37, 70]]],
    ['forearms', [[25, 94], [19, 108], [17, 128], [22, 126], [29, 108], [32, 96]]],
    ['abs', [[59, 70], [52, 71], [52, 79], [59, 79]]], ['abs', [[59, 82], [52, 82], [52, 90], [59, 90]]],
    ['abs', [[59, 93], [52, 93], [53, 101], [59, 101]]], ['abs', [[59, 104], [53, 104], [55, 122], [59, 128]]],
    ['obliques', [[50, 72], [43, 70], [46, 90], [47, 108], [43, 124], [52, 122], [50, 98]]],
    ['hipflex', [[53, 126], [45, 128], [55, 142], [58, 134]]],
    ['quads', [[44, 134], [39, 158], [42, 180], [47, 184], [48, 160]]],
    ['quads', [[49, 142], [50, 166], [49, 186], [55, 180], [58, 162], [56, 148]]],
    ['', [[41, 196], [40, 214], [45, 234], [47, 214]]],
    ['calves', [[50, 194], [48, 210], [50, 226], [54, 210], [53, 196]]]
  ];
  const BACK = [
    ['upperback', [[59, 34], [52, 39], [40, 45], [50, 56], [59, 76]]],
    ['reardelts', [[40, 46], [30, 49], [27, 60], [31, 66], [40, 56]]],
    ['lats', [[44, 60], [40, 66], [46, 90], [55, 104], [57, 80], [50, 64]]],
    ['lowerback', [[59, 92], [54, 98], [50, 116], [59, 126]]],
    ['triceps', [[31, 64], [26, 76], [28, 90], [33, 86], [38, 70]]],
    ['forearms', [[25, 94], [19, 108], [17, 128], [22, 126], [29, 108], [32, 96]]],
    ['glutes', [[59, 126], [48, 122], [41, 134], [44, 148], [53, 151], [59, 145]]],
    ['hams', [[45, 152], [40, 168], [43, 188], [48, 182], [49, 164]]],
    ['hams', [[51, 154], [50, 170], [51, 188], [56, 176], [58, 156]]],
    ['calves', [[44, 192], [40, 208], [45, 222], [47, 208]]],
    ['calves', [[49, 194], [48, 210], [50, 222], [54, 208], [53, 196]]]
  ];
  // bones, tendons and creases of the left half
  const F_LINE = 'M59 44Q50 41 41 44M60 46V128M50 71L45 69M49 76L44 74M49 81L45 80M50 86L46 86M43 186Q48 182 54 186Q55 193 49 195Q43 193 43 186M46 196L47 236M52 226L51 246M20 128L18 136M23 128L20 137M44 128Q50 136 58 141M42 250L42 254M45 249L45 254M48 249L48 254M13 147L13 156M15.500 147L15.500 157M18 147L18 155';
  const B_LINE = 'M60 34V126M44 52L53 64L51 74L43 66M58 48L61 48M58 58L61 58M58 68L61 68M58 78L61 78M58 88L61 88M58 98L61 98M58 108L61 108M44 150Q51 155 59 149M43 190Q49 187 55 190M46 222L48 246M50 222L49 246M44 246Q48 249 51 246M20 128L18 136M23 128L20 137M13 147L13 156M15.500 147L15.500 157M18 147L18 155';
  const FACE = 'M52.500 18Q55 16.500 57.500 18M62.500 18Q65 16.500 67.500 18M53.500 20.500Q55.500 19.300 57.500 20.500Q55.500 21.700 53.500 20.500M62.500 20.500Q64.500 19.300 66.500 20.500Q64.500 21.700 62.500 20.500M59.500 19L58.500 25Q60 26 61.500 25M56.500 29Q60 30.500 63.500 29M52 24Q54 28 55 31M68 24Q66 28 65 31M56 34L59 41M64 34L61 41';
  const NAPE = 'M51 22Q60 27 69 22M57 30V40M63 30V40M52 14Q60 9 68 14';
  const HEAD = [[60, 6], [70, 11], [70, 24], [65, 33], [66, 40], [54, 40], [55, 33], [50, 24], [50, 11]];
  function map(x, names) {
    defs();
    const level = levels(x, names);
    const half = (list, lines) => {
      let s = Object.keys(OUT).map(k => '<path class="an-skin" d="' + smooth(OUT[k]) + '"/>').join('');
      s += list.map(m => '<path class="an-m' + (level[m[0]] ? ' an-' + level[m[0]] : '') + '" d="' + smooth(m[1]) + '"/>' + strandsOf(m[1])).join('');
      return s + '<path class="an-line" d="' + lines + '"/>';
    };
    const fig = (list, label, dx, lines, head) => '<g transform="translate(' + dx + ' 0)">' +
      '<path class="an-skin" d="' + smooth(HEAD) + '"/>' +
      '<path class="an-line" d="' + head + '"/><g>' + half(list, lines) + '</g><g transform="matrix(-1 0 0 1 120 0)">' + half(list, lines) + '</g>' +
      '<text x="60" y="269" text-anchor="middle">' + label + '</text></g>';
    return '<svg class="chart mm an-map" viewBox="0 0 260 272" role="img" aria-label="' + tr('แผนที่กล้ามเนื้อ หลัก: ', 'Muscle map. Main: ') + esc(musList(x.p)) + tr(' รอง: ', '. Assisting: ') + esc(musList(x.s)) + '">' +
      fig(FRONT, tr('ด้านหน้า', 'Front'), 0, F_LINE, FACE) + fig(BACK, tr('ด้านหลัง', 'Back'), 140, B_LINE, NAPE) + '</svg>';
  }
  function strandsOf(pts) {
    const fb = fibres(pts, 1, 1.5);
    return '<path class="an-fib" d="' + strokes(fb) + '"/><path class="an-lit" d="' + strokes(fb.map(l => l.map(p => [p[0] + 0.45, p[1]]))) + '"/>';
  }
  function levels(x, names) {
    const out = {};
    x.s.forEach(n => (names[n] || []).forEach(k => { out[k] = 's'; }));
    x.p.forEach(n => (names[n] || []).forEach(k => { out[k] = 'p'; }));
    return out;
  }

  window.FIT_ANATOMY = { rig: RIG, grip: GRIP, tools: { add: add, mul: mul, lerp: lerp, armTo: armTo, legTo: legTo }, ids: ids, build: build, map: map, levels: levels, gripHtml: gripHtml,
    shapes: { smooth: smooth, strokes: strokes, fibres: fibres, frame: frame, SKIN: SKIN, BELLY: BELLY, OUT: OUT, FRONT: FRONT, BACK: BACK, HEAD: HEAD, FACE: FACE, NAPE: NAPE } };
})();
