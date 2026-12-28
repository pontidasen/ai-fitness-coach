'use strict';
/* ============================================================
   Motion guide for the large animation: a second view from the front
   or back that moves with the side view, a direction arrow, numbered
   key points and the cue for the current half of the rep.
   The front view is the side-view skeleton (heights) plus the widths in
   FRONT, so both views are always at the same moment of the movement.
   Coaching text should be checked by a trainer.
   ============================================================ */
(function () {
  const NS = 'http://www.w3.org/2000/svg';
  const el = (n, a, p) => { const e = document.createElementNS(NS, n); Object.keys(a || {}).forEach(k => e.setAttribute(k, a[k])); if (p) p.appendChild(e); return e; };
  const f = n => (+n).toFixed(1), mixn = (a, b, e) => a + (b - a) * e;

  /* a / b: cue from start to end, and back. track: joint the arrow follows, off: where to draw it.
     pts: [joint, dx, dy, text]; joints that start with "f" are in the front view */
  const M = {
    squat: { track: 'hip', off: [-26, 0], a: 'ย่อตัวลง ดันสะโพกไปด้านหลังเหมือนนั่งเก้าอี้ (หายใจเข้า)', b: 'ดันพื้นลุกขึ้น สะโพกและเข่าเหยียดพร้อมกัน (หายใจออก)',
      pts: [['mid', -13, -24, '<b>หลังตรง</b> อกเปิด ยื่นแขนไปข้างหน้าถ่วงสมดุล'], ['fkn', -15, -10, '<b>เข่าไปทางเดียวกับปลายเท้า</b> ไม่หุบเข้าหากัน'], ['an', -18, -10, '<b>ส้นเท้าติดพื้น</b> ตลอด']] },
    goblet_squat: { track: 'hip', off: [-26, 0], a: 'ย่อตัวลงตรงๆ ดัมเบลชิดอกตลอด (หายใจเข้า)', b: 'ดันพื้นลุกขึ้นยืน (หายใจออก)',
      pts: [['fdb', -26, -16, 'ตั้งดัมเบลแนวดิ่ง <b>ฝ่ามือสองข้างรองใต้หัวดัมเบลด้านบน</b>'], ['fel', -14, 8, '<b>ศอกชี้ลง</b> แนบใกล้ลำตัว'], ['an', -18, -10, '<b>ส้นเท้าติดพื้น</b> ตลอด']] },
    barbell_squat: { track: 'hip', off: [-26, 0], a: 'ย่อตัวลง ดันสะโพกไปด้านหลัง บาร์อยู่เหนือกลางเท้า (หายใจเข้า)', b: 'ดันพื้นลุกขึ้น อกและสะโพกขึ้นพร้อมกัน (หายใจออก)',
      pts: [['fbar', 14, -24, 'บาร์พาดบน<b>กล้ามเนื้อบ่า</b> ไม่กดบนกระดูกคอ'], ['fh', -6, -17, '<b>กำบาร์กว้างกว่าไหล่</b> นิ้วโป้งอ้อมบาร์'], ['fel', -14, 10, '<b>ศอกชี้ลงพื้น</b> มือแค่ประคองบาร์'], ['an', -18, -10, '<b>ส้นเท้าติดพื้น</b> ตลอด']] },
    lunge: { track: 'hip', off: [46, -34], a: 'ก้าวเท้าไปข้างหน้า แล้วลดตัวลงตรงๆ (หายใจเข้า)', b: 'ดันส้นเท้าหน้ากลับขึ้นยืน (หายใจออก)',
      pts: [['kn', 17, -8, '<b>เข่าหน้าอยู่เหนือข้อเท้า</b>'], ['kn2', -18, -8, '<b>เข่าหลัง</b>ลดลงเกือบแตะพื้น'], ['mid', -20, -6, '<b>ลำตัวตั้งตรง</b> น้ำหนักอยู่ส้นเท้าหน้า']] },
    glute_bridge: { track: 'hip', off: [0, -20], a: 'กดส้นเท้า ยกสะโพกขึ้น บีบก้น (หายใจออก)', b: 'ลดสะโพกลงช้าๆ (หายใจเข้า)',
      pts: [['kn', 16, -6, 'ยกจน<b>ไหล่ สะโพก เข่า เป็นเส้นตรง</b>'], ['an', 18, -8, '<b>ส้นเท้ากดพื้น</b>'], ['wr', 0, 14, '<b>ฝ่ามือคว่ำกดพื้น</b> ข้างลำตัว']] },
    rdl: { still: '-14 34 148 134', track: 'g', off: [22, 0], a: 'ดันสะโพกไปด้านหลัง ดัมเบลเลื่อนลงชิดขา (หายใจเข้า)', b: 'ดันสะโพกกลับมาข้างหน้าจนยืนตรง (หายใจออก)',
      pts: [['g', 17, 12, '<b>คว่ำมือกำกลางด้าม</b> แขนเหยียด ดัมเบลชิดหน้าขา'], ['mid', -20, -12, '<b>หลังตรง</b> พับที่สะโพก ไม่โก่งหลัง'], ['kn', -20, 4, '<b>เข่างอเล็กน้อย</b> แล้วคงไว้']] },
    calf_raise: { track: 'hip', off: [-26, 0], a: 'เขย่งขึ้นให้สูงสุด ค้าง 1 วินาที (หายใจออก)', b: 'ลดส้นเท้าลงช้าๆ (หายใจเข้า)',
      pts: [['an', -18, -8, '<b>ยกส้นเท้า</b>ให้สูงสุด'], ['toe', 14, -10, '<b>น้ำหนักที่โคนนิ้วเท้า</b>'], ['kn', 18, 0, '<b>เข่าเหยียด</b> ไม่ย่อช่วย']] },
    pushup: { track: 'sh', off: [30, -6], a: 'งอศอก ลดอกลงใกล้พื้น (หายใจเข้า)', b: 'ดันพื้น เหยียดแขนขึ้น (หายใจออก)',
      pts: [['wr', 17, -10, '<b>มือกว้างกว่าไหล่เล็กน้อย</b> กดเต็มฝ่ามือ'], ['el', -16, 6, '<b>ศอกเฉียงไปด้านหลัง</b>ประมาณ 45 องศา'], ['hip', 0, -20, '<b>ลำตัวเป็นเส้นตรง</b> สะโพกไม่ตก']] },
    bench_press: { still: '-46 2 212 108', track: 'bar', off: [26, 0], a: 'ลดบาร์ลงช้าๆ แตะอกส่วนล่าง (หายใจเข้า)', b: 'ดันบาร์ขึ้นจนแขนเหยียด บาร์อยู่เหนือไหล่ (หายใจออก)',
      pts: [['bar', -22, -10, '<b>กำบาร์กว้างกว่าไหล่ นิ้วโป้งอ้อมบาร์</b> ข้อมือตรง'], ['el', 20, 9, '<b>ศอกอยู่ใต้ข้อมือ</b>'], ['an', 16, -12, '<b>เท้าวางเต็มพื้น</b> สะบักหนีบติดเบาะ']] },
    overhead_press: { track: 'g', off: [24, 0], a: 'ดันดัมเบลขึ้นเหนือศีรษะจนแขนเหยียด (หายใจออก)', b: 'ลดลงช้าๆ กลับมาระดับไหล่ (หายใจเข้า)',
      pts: [['fh', -17, -13, '<b>กำกลางด้าม</b> ฝ่ามือหันไปข้างหน้า ข้อมือตรง'], ['fel', -15, 8, '<b>ศอกอยู่ใต้ดัมเบล</b>'], ['mid', -20, 6, '<b>เกร็งท้อง</b> ไม่แอ่นหลัง']] },
    bench_dip: { track: 'sh', off: [-26, 0], a: 'งอศอกไปด้านหลัง ลดตัวลงตรงๆ (หายใจเข้า)', b: 'ดันขอบเก้าอี้ เหยียดแขนขึ้น (หายใจออก)',
      pts: [['wr', -18, 14, '<b>จับขอบเก้าอี้ข้างสะโพก</b> นิ้วชี้ไปข้างหน้า'], ['el', -20, -2, '<b>ศอกชี้ไปด้านหลัง</b> ไม่กางออก'], ['hip', 8, 22, '<b>สะโพกอยู่ใกล้เก้าอี้</b>']] },
    pullup: { track: 'hip', off: [-34, 0], a: 'กดสะบักลง แล้วดึงศอกลงหาลำตัว (หายใจออก)', b: 'ลดตัวลงช้าๆ จนแขนเหยียด (หายใจเข้า)',
      pts: [['fh', -14, 13, '<b>คว่ำมือ กำกว้างกว่าไหล่เล็กน้อย</b> นิ้วโป้งอ้อมบาร์'], ['fel', -15, 6, '<b>ดึงศอกลง</b>ไปทางชายโครง'], ['head', 24, 2, 'ดึงจน<b>คางพ้นบาร์</b> ไม่เหวี่ยงตัว']] },
    bent_over_row: { still: '-14 34 148 134', track: 'g', off: [44, 0], a: 'ดึงศอกไปทางสะโพก ดัมเบลมาข้างชายโครง (หายใจออก)', b: 'ลดลงช้าๆ จนแขนเหยียด (หายใจเข้า)',
      pts: [['g', 8, 17, '<b>ฝ่ามือสองข้างหันเข้าหากัน</b> กำกลางด้าม'], ['el', -20, -10, '<b>ศอกนำ</b> ดึงชิดลำตัว'], ['mid', -10, -22, '<b>หลังตรง</b> ค้างมุมลำตัวไว้ ไม่ยืดตัวขึ้น']] },
    bicep_curl: { track: 'g', off: [22, 0], a: 'งอศอก ยกดัมเบลขึ้นหาไหล่ (หายใจออก)', b: 'ลดลงช้าๆ จนแขนเหยียด (หายใจเข้า)',
      pts: [['fh', -17, 12, '<b>หงายมือ กำกลางด้าม</b> ข้อมือตรง'], ['fel', -16, -6, '<b>ศอกแนบลำตัว</b> อยู่กับที่'], ['mid', -20, -8, '<b>ลำตัวนิ่ง</b> ไม่เหวี่ยงช่วย']] },
    plank: { a: 'ค้างท่านี้ เกร็งท้องและก้น หายใจสม่ำเสมอ', pts: [['el', -17, -11, '<b>ศอกอยู่ใต้ไหล่</b> ปลายแขนวางขนานกัน'], ['hip', 0, -20, '<b>สะโพกไม่ตกและไม่ยก</b> ลำตัวเป็นเส้นตรง'], ['head', 18, 0, '<b>มองพื้น</b> คอตรง']] },
    crunch: { track: 'head', off: [-26, -14], a: 'ยกศีรษะและไหล่ขึ้นด้วยแรงท้อง (หายใจออก)', b: 'ลดลงช้าๆ (หายใจเข้า)',
      pts: [['wr', -14, -12, '<b>แตะปลายนิ้วข้างศีรษะ</b> ไม่ดึงคอ'], ['hip', 2, 14, '<b>หลังส่วนล่างติดพื้น</b>'], ['kn', 16, -6, '<b>ชันเข่า</b> เท้าวางเต็มพื้น']] },
    leg_raise: { track: 'an', off: [14, -4], a: 'ยกขาขึ้นจนตั้งฉากกับพื้น (หายใจออก)', b: 'ลดขาลงช้าๆ ใกล้พื้นแต่ไม่แตะ (หายใจเข้า)',
      pts: [['kn', -18, -10, '<b>ขาเหยียดเกือบตรง</b>'], ['mid', 0, 20, '<b>หลังส่วนล่างกดติดพื้น</b>'], ['wr', 0, 14, '<b>ฝ่ามือคว่ำกดพื้น</b>']] },
    mountain_climber: { a: 'ดึงเข่าเข้าหาอกสลับซ้ายขวาต่อเนื่อง หายใจสม่ำเสมอ', pts: [['wr', 17, -10, '<b>มืออยู่ใต้ไหล่</b> กดเต็มฝ่ามือ'], ['kn', -6, 17, '<b>ดึงเข่าเข้าหาอก</b> สลับข้าง'], ['hip', 0, -20, '<b>สะโพกต่ำ</b> ลำตัวตรง']] },
    jog_in_place: { a: 'ยกเข่าสลับซ้ายขวา แกว่งแขนสลับกับขา หายใจสม่ำเสมอ', pts: [['kn', 17, -8, '<b>ยกเข่าถึงระดับสะโพก</b>'], ['wr', 17, -8, '<b>งอศอก 90 องศา</b> แกว่งสลับกับขา'], ['an', -17, 0, '<b>ลงด้วยปลายเท้า</b> เบาๆ']] },
    superman: { track: 'wr', off: [10, -14], a: 'ยกแขน อก และขาขึ้นพร้อมกัน ค้าง 2 วินาที (หายใจออก)', b: 'ลดลงช้าๆ (หายใจเข้า)',
      pts: [['wr', 12, 14, '<b>เหยียดแขนไปข้างหน้า</b> ฝ่ามือคว่ำ'], ['head', 2, -20, '<b>มองพื้น</b> คอตรง'], ['kn', 0, -18, '<b>ยกขาจากสะโพก</b> บีบก้น']] }
  };

  /* front view: half-widths [start, end] of each joint. arm(J, e) places wrist and hand of the left arm. */
  const G = 0.68;                                    // drawing scale of hands and equipment
  const FRONT = {
    squat: { w: 42, kn: [9, 18], an: 11, hand: [null], arm: J => ({ el: [-15, J.el[1]], wr: [-13, J.wr[1]], h: [-12, J.wr[1]] }) },
    goblet_squat: { w: 46, kn: [9, 18], an: 11, hand: ['cup'], arm: J => ({ el: [-15, J.db[1] + 12], wr: [-12, J.db[1] + 2.4], h: [0, J.db[1]] }) },
    barbell_squat: { back: true, w: 74, kn: [9, 18], an: 11, bar: 62, guide: true, hand: [{ hand: 'back', t: 1 }], arm: J => ({ el: [-24, J.bar[1] + 23], wr: [-28, J.bar[1] + 7], h: [-28.5, J.bar[1]] }) },
    overhead_press: { w: 60, kn: [7, 7], an: 8, db: true, hand: [{ hand: 'fingers', t: 1 }], arm: (J, e) => { const h = [mixn(-29, -21, e), J.g[1]]; return { wr: [h[0], h[1] + 7], h: h, ik: [-0.7, 1] }; } },
    pullup: { back: true, w: 56, kn: [6, 6], an: 6, bar: 46, plain: true, guide: true, hand: [{ hand: 'back', t: 1 }], arm: J => ({ wr: [-27, J.bar[1] + 7], h: [-27, J.bar[1]], ik: [-0.5, 1] }) },
    bicep_curl: { w: 58, kn: [7, 7], an: 8, db: true, hand: [{ hand: 'fingers', t: -1, thumb: -1 }, { hand: 'back', t: 1 }], arm: (J, e) => { const s = e < .5 ? 1 : -1; return { el: [-19, J.el[1]], wr: [-23.5, J.wr[1]], h: [-24, J.wr[1] + 6.5 * s * Math.min(1, Math.abs(e - .5) * 4)] }; } }
  };
  const X = 0.55;                                    // front art (120 x 260 box) to drawing units

  function buildFront(svg, id, level) {
    const c = FRONT[id], A = window.FIT_ANATOMY.shapes, GR = window.FIT_GRIP, list = c.back ? A.BACK : A.FRONT;
    const cls = k => 'an-m' + (level[k] ? ' an-' + level[k] : '');
    const has = (b, set) => set.indexOf(b[0]) >= 0;
    const torsoG = el('g', {});
    const half = '<path class="an-skin" d="' + A.smooth(A.OUT.torso) + '"/>' + list.filter(b => has(b, ['upperback', 'chest', 'abs', 'obliques', 'hipflex', 'lats', 'lowerback', 'glutes'])).map(b =>
      '<path class="' + cls(b[0]) + '" d="' + A.smooth(b[1]) + '"/><path class="an-fib" d="' + A.strokes(A.fibres(b[1], 1, 1.6)) + '"/>').join('');
    torsoG.innerHTML = '<g>' + half + '</g><g transform="matrix(-1 0 0 1 120 0)">' + half + '</g>';
    const head = el('g', {}); head.innerHTML = '<path class="an-skin" d="' + A.smooth(A.HEAD) + '"/><path class="an-line" d="' + (c.back ? A.NAPE : A.FACE) + '"/>';
    // limb shapes in segment coordinates
    const loc = (pts, a, b) => { const d = [b[0] - a[0], b[1] - a[1]], L = Math.hypot(d[0], d[1]); return pts.map(p => { const v = [p[0] - a[0], p[1] - a[1]]; return [(v[0] * d[0] + v[1] * d[1]) / L / L, (v[0] * d[1] - v[1] * d[0]) / L * X]; }); };
    const H = [50, 132], K = [48, 188], N = [46, 246];
    const parts = [];
    const both = [el('g', {}), el('g', { transform: 'scale(-1 1)' })], arms = [el('g', {}), el('g', { transform: 'scale(-1 1)' })];
    const add = (gs, seg, pts, k, line) => parts.push({ seg: seg, pts: pts, line: line, els: gs.map(g => el('path', { class: k }, g)) });
    const limb = (gs, seg, skin, bs) => { add(gs, seg, skin, 'an-skin'); bs.forEach(b => { add(gs, seg, b[1], cls(b[0])); add(gs, seg, A.fibres(b[1], 38, 1.1), 'an-fib', true); }); };
    const legB = list.filter(b => has(b, ['quads', 'hams', 'calves', '']));
    limb(both, 'th', loc([[41, 126], [37, 158], [41, 184], [45, 191], [54, 190], [58, 168], [60, 142], [52, 130]], H, K), legB.filter(b => has(b, ['quads', 'hams'])).map(b => [b[0], loc(b[1], H, K)]));
    limb(both, 'sh', loc([[42, 184], [39, 208], [43, 232], [43, 248], [51, 248], [51, 236], [54, 214], [54, 190]], K, N), legB.filter(b => has(b, ['calves', ''])).map(b => [b[0], loc(b[1], K, N)]));
    const feet = both.map(g => el('path', { class: 'an-skin', d: A.smooth([[-2.6, -2], [2.6, -2], [3.4, 3], [2.6, 6.2], [-4, 6.2], [-4.4, 3]]) }, g));
    const wide = p => p.map(q => [q[0], q[1] * 0.85]);
    ['ua', 'fa'].forEach(s => limb(arms, s, wide(A.SKIN[s]), A.BELLY.filter(b => b[0] === s && (c.back ? b[1] !== 'biceps' : b[1] !== 'triceps')).map(b => [b[1], wide(b[2])])));
    (c.back ? both.concat([torsoG, head]) : [torsoG, head].concat(both)).concat(arms).forEach(n => svg.appendChild(n));
    // equipment and hands
    const barG = el('g', {}, svg);
    if (c.bar) {
      barG.innerHTML = '<path class="gp-bo" stroke-width="3.6" d="M' + -c.bar + ' 0H' + c.bar + '"/><path class="gp-bar" stroke-width="2.6" d="M' + -c.bar + ' 0H' + c.bar + '"/>' +
        (c.plain ? '' : [-1, 1].map(s => '<rect class="eq-plate" x="' + (s * 54 - 2.6) + '" y="-15" width="5.200" height="30" rx="2"/><rect class="eq-ring" x="' + (s * 49.5 - 1.2) + '" y="-4" width="2.400" height="8" rx="1"/>').join('')) +
        (c.guide ? '<path class="gp-guide" d="M-13.500 -13V15M13.500 -13V15"/>' : '');
    }
    const handSets = c.hand.map(h => [0, 1].map(m => {
      const g = el('g', {}, m ? el('g', { transform: 'scale(-1 1)' }, svg) : svg);
      if (h === 'cup') g.innerHTML = (m ? '' : GR.gobletDb) + GR.cup;
      else if (h && h.html) g.innerHTML = h.html;
      else if (h) g.innerHTML = (c.db ? GR.dumbbell : '') + GR.hand({ h: [0, 0], wr: [0, 10 * h.t], hand: h.hand, side: h.t, thumb: h.thumb }, true);
      else g.innerHTML = GR.palm;
      return g;
    }));
    const ik = (a, t, side) => { // front-plane elbow
      const l1 = 26, l2 = 24, dx = t[0] - a[0], dy = t[1] - a[1], D0 = Math.hypot(dx, dy) || 1, D = Math.min(l1 + l2 - .1, Math.max(3, D0)), u = [dx / D0, dy / D0];
      const x = (l1 * l1 - l2 * l2 + D * D) / (2 * D), h = Math.sqrt(Math.max(0, l1 * l1 - x * x)); let p = [-u[1], u[0]]; if (p[0] * side[0] + p[1] * side[1] < 0) p = [-p[0], -p[1]];
      return [a[0] + u[0] * x + p[0] * h, a[1] + u[1] * x + p[1] * h];
    };
    return function (J, e) {
      const q = c.arm(J, e), sh = [-12.6, J.sh[1] + 1.5]; if (q.ik) q.el = ik(sh, q.wr, q.ik);
      const hip = [-5.5, J.hip[1]], kn = [-mixn(c.kn[0], c.kn[1], e), J.kn[1]], an = [-c.an, J.an[1]];
      const k = (J.neck[1] - J.hip[1]) / (36 - 130);
      torsoG.setAttribute('transform', 'matrix(' + X + ' 0 0 ' + k.toFixed(3) + ' ' + f(-60 * X) + ' ' + f(J.hip[1] - 130 * k) + ')');
      head.setAttribute('transform', 'matrix(' + X + ' 0 0 ' + X + ' ' + f(-60 * X) + ' ' + f(J.head[1] - 21 * X) + ')');
      const F = { th: A.frame(hip, kn), sh: A.frame(kn, an), ua: A.frame(sh, q.el), fa: A.frame(q.el, q.wr) };
      parts.forEach(p => { const d = p.line ? F[p.seg].at(p.pts) : F[p.seg](p.pts); p.els.forEach(x => x.setAttribute('d', d)); });
      feet.forEach(x => x.setAttribute('transform', 'translate(' + f(an[0]) + ' ' + f(an[1]) + ')'));
      if (c.bar) barG.setAttribute('transform', 'translate(0 ' + f(J.bar[1]) + ')');
      const on = handSets.length > 1 && e >= .5 ? 1 : 0;
      handSets.forEach((s, i) => s.forEach(g => { g.style.display = i === on ? '' : 'none'; g.setAttribute('transform', 'translate(' + f(q.h[0]) + ' ' + f(q.h[1]) + ') scale(' + G + ')'); }));
      J.fh = q.h; J.fel = q.el; J.fkn = kn; J.fbar = [4, c.bar ? J.bar[1] : 0]; J.fdb = [-6, q.h[1] - 12];
    };
  }

  // host: element that holds the side-view svg; sample(e) draws a moment and returns its joints
  function attach(svg, ex, level, sample) {
    const m = M[ex.id]; if (!m) return null;
    const rig = FRONT[ex.id], box = document.createElement('div'), figs = document.createElement('div');
    box.className = 'mo'; figs.className = 'mo-figs';
    svg.parentNode.insertBefore(box, svg); box.appendChild(figs);
    const fig = (node, cap) => { const F = document.createElement('figure'), t = document.createElement('figcaption'); t.textContent = cap; F.appendChild(node); F.appendChild(t); figs.appendChild(F); return F; };
    const sideF = fig(svg, tr('มองจากด้านข้าง', 'Side view'));
    let front = null, fsvg = null, frontF = null;
    if (rig) {
      fsvg = el('svg', { class: 'fig', role: 'img', 'aria-label': ex.th + ' ' + (rig.back ? tr('มองจากด้านหลัง', 'Back view') : tr('มองจากด้านหน้า', 'Front view')) });
      el('line', { x1: -rig.w + 4, x2: rig.w - 4, y1: 158, y2: 158, class: 'sk-ground' }, fsvg);
      front = buildFront(fsvg, ex.id, level); frontF = fig(fsvg, rig.back ? tr('มองจากด้านหลัง', 'Back view') : tr('มองจากด้านหน้า', 'Front view'));
    } else if (m.still && window.FIT_GRIP) {
      const h = document.createElement('div'); h.innerHTML = window.FIT_GRIP.still(ex.id); h.firstChild.setAttribute('viewBox', m.still); frontF = fig(h.firstChild, tr('ท่าจับ ', 'Grip: ') + window.FIT_GRIP.cap(ex.id));
    }
    const pose = e => { const J = sample(e); J.g = J.g || J.g0; J.mid = [J.hip[0] + J.u[0] * 22 - J.n[0] * 7, J.hip[1] + J.u[1] * 22 - J.n[1] * 7]; if (front) front(J, e); return J; };

    // frame both views around everything that moves
    const S = [0, .2, .4, .6, .8, 1].map(pose), xs = [], ys = [158], fy = [];
    S.forEach(J => {
      ['head', 'sh', 'hip', 'kn', 'an', 'toe', 'kn2', 'an2', 'toe2', 'el', 'wr', 'g'].forEach(k => { if (J[k]) { const r = k === 'head' ? 11 : k === 'g' ? (J.bar ? 17 : 14) : 8; xs.push(J[k][0] - r, J[k][0] + r); ys.push(J[k][1] - r); } });
      m.pts.forEach(p => { if (p[0][0] === 'f') fy.push(J[p[0]][1] + p[2] - 7); else { xs.push(J[p[0]][0] + p[1] - 7, J[p[0]][0] + p[1] + 7); ys.push(J[p[0]][1] + p[2] - 7, J[p[0]][1] + p[2] + 7); } });
      if (m.track) { xs.push(J[m.track][0] + m.off[0] - 5, J[m.track][0] + m.off[0] + 5); ys.push(J[m.track][1] + m.off[1] - 5); }
    });
    const st = ex.stat || {}; if (st.bench) xs.push(st.bench[0] - 8, st.bench[1] + 4);
    let x0 = Math.min.apply(null, xs) - 3, x1 = Math.max.apply(null, xs) + 3; const y0 = Math.min.apply(null, ys.concat(fy)) - 3, y1 = Math.max(166, Math.max.apply(null, ys) + 2);
    if (!frontF && (x1 - x0) / (y1 - y0) < 1.5) { const g = (1.5 * (y1 - y0) - (x1 - x0)) / 2; x0 -= g; x1 += g; }
    const vb = (s, a, b) => s.setAttribute('viewBox', [a, y0, b - a, y1 - y0].map(f).join(' '));
    vb(svg, x0, x1);
    const gl = svg.querySelector('.sk-ground'); if (gl) { gl.setAttribute('x1', x0 + 3); gl.setAttribute('x2', x1 - 3); }
    sideF.style.flex = f(x1 - x0) + ' 1 0';
    if (rig) { vb(fsvg, -rig.w, rig.w); frontF.style.flex = f(rig.w * 2) + ' 1 0'; }
    else if (frontF) frontF.style.flex = f((x1 - x0) * (st.bench ? .9 : 1.15)) + ' 1 0';

    // arrow that follows the moving joint; its head sits at the end it is heading to
    const arrows = [];
    const arrow = (s, P) => {
      const n = P.length - 1, L = Math.hypot(P[n][0] - P[0][0], P[n][1] - P[0][1]); if (L < 5) return;
      el('path', { class: 'mo-path', d: 'M' + P.map(p => f(p[0]) + ' ' + f(p[1])).join('L') }, s);
      const tip = (a, b) => { const d = Math.atan2(b[1] - a[1], b[0] - a[0]) * 180 / Math.PI; return el('path', { class: 'mo-tip', d: 'M6 0L-3 -5L-1 0L-3 5Z', transform: 'translate(' + f(b[0]) + ' ' + f(b[1]) + ') rotate(' + f(d) + ')' }, s); };
      arrows.push([tip(P[n - 1], P[n]), tip(P[1], P[0])]);
    };
    if (m.track) {
      arrow(svg, S.map(J => [J[m.track][0] + m.off[0], J[m.track][1] + m.off[1]]));
      if (rig) arrow(fsvg, S.map(J => [rig.w - 7, J[m.track][1]]));
    }
    const marks = m.pts.map((p, i) => {
      const g = el('g', { class: 'gp-n' }, p[0][0] === 'f' ? fsvg : svg), l = el('line', { class: 'gp-lead' }, g), d = el('circle', { class: 'gp-dot', r: 1.4 }, g), c = el('circle', { r: 5.6 }, g), t = el('text', { 'text-anchor': 'middle' }, g);
      t.textContent = i + 1; return { p: p, l: l, d: d, c: c, t: t };
    });

    const cue = document.createElement('p'); cue.className = 'mo-cue'; cue.innerHTML = '<b></b><span></span>'; box.appendChild(cue);
    const ol = document.createElement('ol'); ol.className = 'gp-notes'; ol.innerHTML = m.pts.map(p => '<li><span>' + p[3] + '</span></li>').join(''); box.appendChild(ol);
    let last = -1, dir = 0, shown = -1;
    return {
      controlsBefore: ol, box: box,
      draw(J, e) {
        J.g = J.g || J.g0; J.mid = [J.hip[0] + J.u[0] * 22 - J.n[0] * 7, J.hip[1] + J.u[1] * 22 - J.n[1] * 7];
        if (front) front(J, e);
        if (last >= 0 && e !== last) dir = e > last ? 0 : 1; last = e;
        if (!m.b) dir = 0;
        marks.forEach(k => {
          const a = J[k.p[0]], b = [a[0] + k.p[1], a[1] + k.p[2]], S = (n, o) => Object.keys(o).forEach(q => n.setAttribute(q, f(o[q])));
          S(k.l, { x1: b[0], y1: b[1], x2: a[0], y2: a[1] }); S(k.d, { cx: a[0], cy: a[1] }); S(k.c, { cx: b[0], cy: b[1] }); S(k.t, { x: b[0], y: b[1] + 2.9 });
        });
        if (dir !== shown) {
          shown = dir; arrows.forEach(t => { t[0].style.display = dir ? 'none' : ''; t[1].style.display = dir ? '' : 'none'; });
          cue.firstChild.textContent = m.b ? tr('จังหวะที่ ', 'Phase ') + (dir + 1) : tr('ทำต่อเนื่อง', 'Continuous'); cue.lastChild.textContent = dir ? m.b : m.a; cue.classList.toggle('two', !!dir);
        }
      }
    };
  }
  window.FIT_MOTION = { attach: attach, guides: M, fronts: FRONT };
})();
