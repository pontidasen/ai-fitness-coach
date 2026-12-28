'use strict';
/* ============================================================
   Grip guide: where the hands go (front/back view with numbered
   points) and a close-up of the hand, right and wrong.
   Uses the body shapes shared by anatomy.js.
   ============================================================ */
(function () {
  const A = window.FIT_ANATOMY.shapes;
  const f = n => (+n).toFixed(1);
  const line = (cls, x1, y1, x2, y2, w) => '<line class="' + cls + '" x1="' + f(x1) + '" y1="' + f(y1) + '" x2="' + f(x2) + '" y2="' + f(y2) + '"' + (w ? ' stroke-width="' + w + '"' : '') + '/>';
  // rounded finger or palm: a dark outline under a light stroke
  const tube = (d, w) => '<path class="gp-o" d="' + d + '" stroke-width="' + (w + 1.2) + '"/><path class="gp-s" d="' + d + '" stroke-width="' + w + '"/>';

  /* view: which side of the body we look at. el / wr / h: elbow, wrist and grip point of the left
     half (the right half is mirrored). hand: 'fingers' = we see fingers closing over the bar,
     'back' = we see the back of the hand. pts: numbered points, in the order of `notes`. */
  const V = {
    barbell_squat: { cap: 'มองจากด้านหลัง', view: 'back', box: '-52 0 224 128', el: [21, 88], wr: [14, 59], h: [13, 49], hand: 'back', bar: 49, pts: [[98, 18, 70, 47], [-12, 24, 9, 45], [2, 104, 20, 90]],
      notes: ['บาร์พาดบน<b>กล้ามเนื้อบ่า</b> ต่ำกว่ากระดูกต้นคอ ไม่กดบนคอ', 'มือกำบาร์<b>กว้างกว่าไหล่</b>ข้างละประมาณ 1 ฝ่ามือ สองข้างห่างเท่ากัน', '<b>ศอกชี้ลงพื้น</b> มือแค่ประคองบาร์ น้ำหนักอยู่บนบ่า'] },
    bench_press: { cap: 'มองจากด้านบนลงมา (นอนหงาย)', view: 'front', box: '-52 0 224 128', el: [15, 84], wr: [13, 75], h: [13, 66], hand: 'back', side: -1, bar: 66, pts: [[98, 34, 66, 64], [-12, 42, 9, 61], [2, 106, 14, 84]],
      notes: ['บาร์ลงมาที่<b>อกส่วนล่าง</b> แนวหัวนม ไม่ใช่ที่คอ', 'มือกำบาร์<b>กว้างกว่าไหล่</b>ข้างละประมาณ 1 ฝ่ามือ นิ้วโป้งอ้อมบาร์', 'ศอกอยู่<b>ใต้ข้อมือ</b> และไม่กางออกเป็นมุมฉากกับลำตัว'] },
    pullup: { cap: 'มองจากด้านหลัง', view: 'back', box: '-52 -48 224 150', el: [13, 14], wr: [15, -20], h: [15, -31], hand: 'back', bar: -31, plain: true, pts: [[-14, -10, 10, -27], [44, -12, 21, -28], [100, 72, 72, 56]],
      notes: ['<b>คว่ำมือ</b> หลังมือหันเข้าหาตัว กำกว้างกว่าไหล่เล็กน้อย', 'นิ้วโป้ง<b>อ้อมใต้บาร์</b> กำให้แน่นก่อนยกเท้าจากพื้น', 'กด<b>สะบักลง</b>ก่อน แล้วค่อยงอศอกดึงตัวขึ้น'] },
    overhead_press: { cap: 'มองจากด้านหน้า', view: 'front', box: '-52 0 224 128', el: [16, 82], wr: [12, 52], h: [11, 42], hand: 'fingers', db: true, pts: [[-26, 20, 7, 38], [-30, 66, 9, 54], [-6, 100, 15, 84]],
      notes: ['กำ<b>กลางด้าม</b> ฝ่ามือหันไปข้างหน้า', '<b>ข้อมือตรง</b> ไม่พับไปด้านหลัง', 'ศอกอยู่<b>ใต้ดัมเบล</b> พอดี'] },
    rdl: { cap: 'มองจากด้านหน้า', view: 'front', box: '-52 30 224 140', el: [26, 94], wr: [30, 128], h: [31, 138], hand: 'back', db: true, pts: [[-8, 158, 28, 141], [-4, 88, 23, 98], [112, 112, 92, 134]],
      notes: ['<b>คว่ำมือ</b> ฝ่ามือหันเข้าหาต้นขา กำกลางด้าม', '<b>แขนเหยียดตรง</b> ไม่ใช้แขนดึง', 'ดัมเบลอยู่<b>ชิดหน้าขา</b> ตลอดทางขึ้นและลง'] },
    bicep_curl: { cap: 'มองจากด้านหน้า', view: 'front', box: '-52 30 224 140', el: [24, 94], wr: [17, 126], h: [16, 136], hand: 'fingers', thumb: -1, db: true, pts: [[-20, 158, 13, 139], [-8, 86, 22, 94], [-30, 116, 14, 125]],
      notes: ['<b>หงายมือ</b> ฝ่ามือหันไปข้างหน้า กำกลางด้าม', '<b>ศอกแนบลำตัว</b> อยู่กับที่ตลอด', '<b>ข้อมือตรง</b> ไม่งอช่วยยก'] },
    bent_over_row: { cap: 'มองจากด้านหน้า (แสดงตอนยืนตรง)', view: 'front', box: '-52 30 224 140', el: [24, 94], wr: [17, 126], h: [16, 135], hand: 'end', pts: [[-20, 156, 12, 142], [-26, 116, 14, 125], [-8, 86, 22, 94]],
      notes: ['<b>ฝ่ามือสองข้างหันเข้าหากัน</b> หัวดัมเบลชี้ไปข้างหน้า', '<b>ข้อมือตรง</b> กำกลางด้าม', 'ตอนดึง ให้<b>ศอกนำ</b>ไปทางสะโพก'] },
    goblet_squat: { cap: 'มองจากด้านหน้า', view: 'front', box: '-52 0 224 128', el: [33, 98], wr: [42, 85], h: [52, 77], hand: 'cup', pts: [[100, 40, 66, 60], [2, 66, 44, 74], [4, 112, 31, 100]],
      notes: ['ตั้งดัมเบล<b>แนวดิ่ง ชิดอก</b>', 'ใช้<b>ฝ่ามือสองข้างรองใต้หัวดัมเบลด้านบน</b> ไม่ใช่กำที่ด้าม', '<b>ศอกชี้ลง</b> แนบใกล้ลำตัว'] }
  };

  const hex = (x, y, w, h) => '<path class="eq-iron" d="M' + [[x - w, y - h + 3], [x - w + 1.5, y - h], [x + w - 1.5, y - h], [x + w, y - h + 3], [x + w, y + h - 3], [x + w - 1.5, y + h], [x - w + 1.5, y + h], [x - w, y + h - 3]].map(p => f(p[0]) + ' ' + f(p[1])).join('L') + 'Z"/><rect class="eq-ring" x="' + f(x - .9) + '" y="' + f(y - h) + '" width="1.8" height="' + f(h * 2) + '"/>';

  function arm(v) {
    const S = [36, 51];
    const seg = (a, b, name) => {
      const wide = pts => pts.map(p => [p[0], p[1] * 1.45]), F = A.frame(a, b);
      return '<path class="an-skin" d="' + F(wide(A.SKIN[name])) + '"/>' + A.BELLY.filter(m => m[0] === name).map(m => {
        const p = wide(m[2]); return '<path class="an-m" d="' + F(p) + '"/><path class="an-fib" d="' + F.at(A.fibres(p, 40, 1.6)) + '"/>';
      }).join('');
    };
    return seg(S, v.el, 'ua') + seg(v.el, v.wr, 'fa');
  }
  function hand(v) {
    const h = v.h, t = v.side || (v.wr[1] > h[1] ? 1 : -1);   // t: side of the bar the wrist is on
    let s = '';
    if (v.hand === 'cup') return tube('M' + f(v.wr[0]) + ' ' + f(v.wr[1]) + 'L' + f(h[0]) + ' ' + f(h[1]), 8) +
      ['M50 77L55.500 71', 'M47 78L50.500 70', 'M43.500 79L46 69.500'].map(d => tube(d, 3)).join('') + tube('M52 79L57.500 80.500', 3);
    if (v.hand === 'end') return tube('M' + f(v.wr[0]) + ' ' + f(v.wr[1]) + 'L' + f(h[0]) + ' ' + f(h[1] - 1), 9) + tube('M' + f(h[0] - 4) + ' ' + f(h[1]) + 'V' + f(h[1] + 7), 3.4) + tube('M' + f(h[0] + 4.500) + ' ' + f(h[1] - 2) + 'V' + f(h[1] + 5), 3.4);
    if (v.hand === 'back') s += tube('M' + f(h[0] - 2.500) + ' ' + f(h[1] + t * 3) + 'L' + f(h[0] + 2.500) + ' ' + f(h[1] + t * 3), 8.500);
    [-5.1, -1.7, 1.7, 5.1].forEach(x => { s += v.hand === 'back' ? tube('M' + f(h[0] + x) + ' ' + f(h[1] + t * 2) + 'L' + f(h[0] + x) + ' ' + f(h[1] - t * 3), 2.7) : tube('M' + f(h[0] + x) + ' ' + f(h[1] - t * 4) + 'L' + f(h[0] + x) + ' ' + f(h[1] + t * 3.200), 2.7); });
    if (v.hand === 'fingers') s += tube('M' + f(h[0] + 7 * (v.thumb || 1)) + ' ' + f(h[1] + t * 7) + 'L' + f(h[0] - .5 * (v.thumb || 1)) + ' ' + f(h[1] + t * 5.200), 3);
    return s;
  }
  function body(v, plainView) {
    const m = '<g transform="matrix(-1 0 0 1 120 0)">', both = x => '<g>' + x + '</g>' + m + x + '</g>';
    const list = (v.view === 'back' ? A.BACK : A.FRONT).filter(b => ['biceps', 'triceps', 'forearms'].indexOf(b[0]) < 0 && !(b[0] === 'delts' || b[0] === 'reardelts'));
    const half = ['torso', 'leg'].map(k => '<path class="an-skin" d="' + A.smooth(A.OUT[k]) + '"/>').join('') + list.map(b => '<path class="an-m" d="' + A.smooth(b[1]) + '"/><path class="an-fib" d="' + A.strokes(A.fibres(b[1], 1, 1.6)) + '"/>').join('');
    const head = '<path class="an-skin" d="' + A.smooth(A.HEAD) + '"/><path class="an-line" d="' + (v.view === 'back' ? A.NAPE : A.FACE) + '"/>';
    const palm = v.hand === 'fingers' ? both(tube('M' + f(v.wr[0]) + ' ' + f(v.wr[1]) + 'L' + f(v.h[0]) + ' ' + f(v.h[1]), 11)) : '';
    let s = head + both(half) + both(arm(v)) + palm;
    if (v.bar != null) {
      const y = v.bar;
      s += line('gp-bo', -48, y, 168, y, 5.4) + line('gp-bar', -48, y, 168, y, 4);
      if (!v.plain) s += both('<rect class="eq-plate" x="-40" y="' + (y - 26) + '" width="8" height="52" rx="3"/><rect class="eq-ring" x="-31" y="' + (y - 7) + '" width="4" height="14" rx="1.5"/>');
      s += [36, 84].map(x => line('gp-guide', x, y - 24, x, y + 24)).join('');   // shoulder width
    }
    if (v.db) s += both(line('gp-bo', v.h[0] - 13, v.h[1], v.h[0] + 13, v.h[1], 5.4) + line('gp-bar', v.h[0] - 13, v.h[1], v.h[0] + 13, v.h[1], 4) + hex(v.h[0] - 14, v.h[1], 4, 9) + hex(v.h[0] + 14, v.h[1], 4, 9));
    if (v.hand === 'cup') s += line('gp-bo', 60, 68, 60, 96, 6.4) + line('gp-bar', 60, 68, 60, 96, 5) + '<g transform="rotate(90 60 64)">' + hex(60, 64, 5, 14) + '</g><g transform="rotate(90 60 100)">' + hex(60, 100, 5, 14) + '</g>';
    s += both(hand(v));
    if (v.hand === 'end') s += both('<path class="eq-iron see" d="M' + [0, 1, 2, 3, 4, 5].map(i => f(v.h[0] + 9 * Math.cos(i * Math.PI / 3)) + ' ' + f(v.h[1] + 4 + 9 * Math.sin(i * Math.PI / 3))).join('L') + 'Z"/><circle class="eq-ring" cx="' + v.h[0] + '" cy="' + (v.h[1] + 4) + '" r="3"/>');
    if (!plainView) s += v.pts.map((p, i) => '<g class="gp-n">' + line('gp-lead', p[0], p[1], p[2], p[3]) + '<circle class="gp-dot" cx="' + p[2] + '" cy="' + p[3] + '" r="1.6"/><circle cx="' + p[0] + '" cy="' + p[1] + '" r="6.5"/><text x="' + p[0] + '" y="' + (p[1] + 3.3) + '" text-anchor="middle">' + (i + 1) + '</text></g>').join('');
    return '<svg class="gp" viewBox="' + v.box + '" role="img" aria-label="' + v.cap + '">' + s + '</svg>';
  }

  /* close-ups in a 100 x 104 box, wrist below the bar; hanging grips are flipped */
  const mark = ok => '<g class="gp-mark ' + (ok ? 'ok' : 'no') + '"><circle cx="88" cy="12" r="9"/><path d="' + (ok ? 'M83.500 12.500l3.200 3.300 6-7' : 'M84.500 8.500l7 7m0-7l-7 7') + '"/></g>';
  const wrap = (inner, flip, m, label) => '<svg class="gp" viewBox="0 0 100 104" role="img" aria-label="' + label + '"><g' + (flip ? ' transform="matrix(1 0 0 -1 0 104)"' : '') + '>' + inner + '</g>' + m + '</svg>';
  const forearm = '<path class="gp-arm" d="M37 104C37 92 40 84 40 74L60 74C60 84 63 92 63 104Z"/>';
  function closeFront(flip) {
    let s = forearm + tube('M50 74L50 52', 36) + line('gp-bo', 0, 38, 100, 38, 14) + line('gp-bar', 0, 38, 100, 38, 12);
    for (let x = 4; x < 100; x += 5) s += line('gp-kn', x, 33, x + 3, 43);
    [33, 44.300, 55.700, 67].forEach(x => { s += tube('M' + x + ' 30L' + x + ' 50', 10) + '<path class="gp-nail" d="M' + (x - 2.500) + ' 50q2.500 -4 5 0v2.500q-2.500 2 -5 0z"/><path class="gp-crease" d="M' + (x - 3.500) + ' 38q3.500 1.500 7 0"/>'; });
    s += tube('M75 68Q72 59 50 59.500', 10.500) + '<path class="gp-nail" d="M47 57q-3.500 2.500 0 5h3v-5z"/>';
    return wrap(s, flip, mark(true), tr('นิ้วทั้งสี่กำรอบบาร์ นิ้วโป้งอ้อมมาทับ', 'All four fingers wrapped around the bar, thumb over them'));
  }
  function closeSide(flip, bad) {
    const grip = tube('M50 72L50 54', 22) + '<circle class="gp-bo2" cx="50" cy="37" r="9.500"/><circle class="gp-bar2" cx="50" cy="37" r="8.300"/><circle class="gp-hole" cx="50" cy="37" r="2.500"/>' +
      tube('M41 58Q31 40 38 28Q48 18 60 25Q66 31 64 40', 8.500) + (bad ? tube('M43 62Q28 54 28 40', 8) : tube('M59 60Q74 52 71 36Q69 28 62 24', 8));
    const s = (bad ? '<g transform="translate(12 0)">' : '<g>') + forearm + (bad ? '<g transform="rotate(-42 50 76)">' + grip + '</g>' : grip + line('gp-guide', 50, 100, 50, 2)) + '</g>';
    return wrap(s, flip, mark(!bad), bad ? tr('ผิด: ข้อมือพับและนิ้วโป้งไม่อ้อมบาร์', 'Wrong: wrist bent and thumb not around the bar') : tr('ถูก: ข้อมือตรงและนิ้วโป้งอ้อมบาร์', 'Right: wrist straight and thumb around the bar'));
  }

  window.FIT_GRIP = {
    views: V, has: id => !!V[id],
    // pieces for the moving front view (motion.js), drawn around 0,0
    hand: hand, still: id => body(V[id], true), cap: id => V[id].cap,
    dumbbell: line('gp-bo', -13, 0, 13, 0, 5.4) + line('gp-bar', -13, 0, 13, 0, 4) + hex(-14, 0, 4, 9) + hex(14, 0, 4, 9),
    gobletDb: '<g transform="translate(-60 -82)">' + line('gp-bo', 60, 68, 60, 96, 6.4) + line('gp-bar', 60, 68, 60, 96, 5) + '<g transform="rotate(90 60 64)">' + hex(60, 64, 5, 14) + '</g><g transform="rotate(90 60 100)">' + hex(60, 100, 5, 14) + '</g></g>',
    cup: '<g transform="translate(-60 -82)">' + hand({ wr: [42, 85], h: [52, 77], hand: 'cup' }) + '</g>',
    palm: tube('M0 -1L1 1', 9) + [-3.6, -1.2, 1.2, 3.6].map(x => tube('M' + x + ' -2V3', 2.4)).join(''),
    html(id) {
      const v = V[id]; if (!v) return '';
      const flip = v.wr[1] < v.h[1], tool = v.bar != null ? tr('บาร์', 'bar') : tr('ด้าม', 'handle');
      const fig = (svg, cap) => '<figure>' + svg + '<figcaption>' + cap + '</figcaption></figure>';
      return '<section class="gripbox"><h4>' + tr('วิธีจับอุปกรณ์', 'How to grip the equipment') + '</h4><div class="gp-main"><div class="gp-pos">' + body(v) + '<p class="hint">' + v.cap + (v.bar != null ? tr(' เส้นประคือความกว้างไหล่', '. The dashed lines show shoulder width.') : '') + '</p></div>' +
        '<ol class="gp-notes">' + v.notes.map(n => '<li><span>' + n + '</span></li>').join('') + '</ol></div>' +
        (v.hand === 'cup' ? '' : '<div class="gp-close">' + fig(closeFront(flip), '<b>' + tr('กำเต็มมือ', 'Full grip') + '</b>' + tr(' นิ้วทั้งสี่กำรอบ', ' All four fingers around the ') + tool + tr(' นิ้วโป้งอ้อมมาทับ (มองฝั่งฝ่ามือ)', ', thumb over them (seen from the palm side)')) +
          fig(closeSide(flip, false), '<b>' + tr('ถูก', 'Right') + '</b>' + tr(' ข้อมือตรงแนวเดียวกับแขน', ' Wrist straight, in line with the forearm')) + fig(closeSide(flip, true), '<b>' + tr('ผิด', 'Wrong') + '</b>' + tr(' ข้อมือพับ นิ้วโป้งไม่อ้อม', ' Wrist bent, thumb not around the ') + tool + tr(' เสี่ยงหลุดมือ', '. The weight may slip.')) + '</div>') + '</section>';
    }
  };
})();
