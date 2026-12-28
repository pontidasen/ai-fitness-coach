'use strict';
/* ============================================================
   Exercise library + stick-figure animation engine.
   Angles: 0 = pointing down, 90 = forward (right), 180 = up, -90 = backward.
   Torso angle t: 0 = upright, 90 = leaning forward to horizontal (head to the right).
   ============================================================ */
(function () {
  const SEG = { torso: 44, thigh: 38, shin: 38, ua: 26, fa: 24 };
  const GROUND = 158;
  const VB = { x: 14, y: -18, w: 232, h: 184 };
  const rad = d => d * Math.PI / 180;
  const vec = (len, a) => [len * Math.sin(rad(a)), len * Math.cos(rad(a))];
  const add = (a, b) => [a[0] + b[0], a[1] + b[1]];
  const sub = (a, b) => [a[0] - b[0], a[1] - b[1]];
  const mul = (a, k) => [a[0] * k, a[1] * k];

  // pose: anchor joint ('an' ankle, 'hip', 'wr' wrist) pinned at (x,y), then angles
  function P(a, x, y, t, th, sh, ua, fa, o) {
    return Object.assign({ a: a, p: [x, y], t: t, th: th, sh: sh, ua: ua, fa: fa }, o || {});
  }
  function resolve(p) {
    const r = Object.assign({}, p);
    r.th2 = p.th2 != null ? p.th2 : p.th;
    r.sh2 = p.sh2 != null ? p.sh2 : p.sh;
    r.ua2 = p.ua2 != null ? p.ua2 : p.ua;
    r.fa2 = p.fa2 != null ? p.fa2 : p.fa;
    r.ft = p.ft != null ? p.ft : 86;
    r.ft2 = p.ft2 != null ? p.ft2 : r.ft;
    return r;
  }
  function lerpPose(A, B, e) {
    const a = resolve(A), b = resolve(B), o = { a: a.a };
    o.p = [a.p[0] + (b.p[0] - a.p[0]) * e, a.p[1] + (b.p[1] - a.p[1]) * e];
    ['t', 'th', 'sh', 'ua', 'fa', 'th2', 'sh2', 'ua2', 'fa2', 'ft', 'ft2'].forEach(k => {
      o[k] = a[k] + (b[k] - a[k]) * e;
    });
    return o;
  }
  function solve(p) {
    const u = [Math.sin(rad(p.t)), -Math.cos(rad(p.t))];
    const tv = mul(u, SEG.torso);
    const J = { hip: [0, 0], neck: tv, sh: mul(tv, 0.92) };
    J.head = add(tv, mul(u, 11));
    const leg = (th, sh) => { const k = vec(SEG.thigh, th); return [k, add(k, vec(SEG.shin, sh))]; };
    const l1 = leg(p.th, p.sh), l2 = leg(p.th2, p.sh2);
    J.kn = l1[0]; J.an = l1[1]; J.kn2 = l2[0]; J.an2 = l2[1];
    J.toe = add(J.an, vec(12, p.ft)); J.toe2 = add(J.an2, vec(12, p.ft2));
    const arm = (ua, fa) => { const e = add(J.sh, vec(SEG.ua, ua)); return [e, add(e, vec(SEG.fa, fa))]; };
    const a1 = arm(p.ua, p.fa), a2 = arm(p.ua2, p.fa2);
    J.el = a1[0]; J.wr = a1[1]; J.el2 = a2[0]; J.wr2 = a2[1];
    const off = sub(p.p, J[p.a]);
    const out = {};
    Object.keys(J).forEach(k => { out[k] = add(J[k], off); });
    out.n = [Math.cos(rad(p.t)), Math.sin(rad(p.t))]; // front-facing normal of torso
    out.u = u;
    return out;
  }

  /* ---------------- exercise data ----------------
     need: any-of list; each item is a key or an array of keys that are all required.
     p / s: primary / secondary muscles (Thai). hp / hs: body segments to highlight.
  */
  const EX = [
    {
      id: 'squat', th: 'สควอตน้ำหนักตัว', en: 'Bodyweight Squat', cat: 'ขา', level: 1, need: ['none'],
      p: ['ต้นขาหน้า', 'ก้น'], s: ['ต้นขาหลัง', 'แกนกลางลำตัว', 'น่อง'], hp: ['thigh', 'glute'], hs: ['core', 'shin'],
      def: [3, '12-15'],
      steps: ['ยืนแยกเท้าเท่าความกว้างไหล่ ปลายเท้าเฉียงออกเล็กน้อย ยื่นแขนไปข้างหน้า', 'ดันสะโพกไปด้านหลังพร้อมงอเข่า เหมือนนั่งเก้าอี้', 'ลงจนต้นขาขนานพื้น หลังตรง อกเปิด', 'ดันส้นเท้าลงพื้นเพื่อลุกขึ้น เกร็งก้นตอนยืดสุด'],
      tips: ['เข่าชี้ไปทางเดียวกับปลายเท้า', 'น้ำหนักอยู่ที่ส้นเท้าและกลางเท้า'],
      mistakes: ['เข่าชิดเข้าด้านใน', 'ส้นเท้ายกขึ้นจากพื้น', 'หลังงอเป็นตัวซี']
    },
    {
      id: 'goblet_squat', th: 'โกเบลตสควอต', en: 'Goblet Squat', cat: 'ขา', level: 1, need: ['dumbbell', 'kettlebell', 'gym'],
      p: ['ต้นขาหน้า', 'ก้น'], s: ['แกนกลางลำตัว', 'หลังส่วนบน', 'แขน'], hp: ['thigh', 'glute'], hs: ['core', 'ua'],
      def: [3, '10-12'], prop: { k: 'db', at: 'wr' },
      steps: ['ถือดัมเบลหรือเคตเทิลเบลแนบอก ศอกชี้ลง', 'แยกเท้าเท่าไหล่ เกร็งท้อง', 'ย่อลงช้าๆ ให้ศอกอยู่ระหว่างเข่า', 'ดันตัวขึ้นด้วยส้นเท้า'],
      tips: ['น้ำหนักที่แนบอกช่วยให้ลำตัวตั้งตรงขึ้น', 'ลงช้า 2-3 วินาที ขึ้นเร็วขึ้นเล็กน้อย'],
      mistakes: ['ปล่อยน้ำหนักห่างลำตัว', 'โน้มตัวไปข้างหน้ามาก']
    },
    {
      id: 'barbell_squat', th: 'บาร์เบลสควอต', en: 'Barbell Back Squat', cat: 'ขา', level: 3, need: ['barbell', 'gym'],
      p: ['ต้นขาหน้า', 'ก้น'], s: ['ต้นขาหลัง', 'หลังส่วนล่าง', 'แกนกลางลำตัว'], hp: ['thigh', 'glute'], hs: ['back', 'core'],
      def: [4, '6-10'], prop: { k: 'plate', at: 'sh' },
      steps: ['วางบาร์บนกล้ามเนื้อหลังส่วนบน (ไม่ใช่บนกระดูกคอ) ก้าวออกจากแร็ค', 'เกร็งท้อง หายใจเข้าลึก', 'ย่อลงจนต้นขาขนานพื้นหรือลึกกว่าเท่าที่หลังยังตรง', 'ดันส้นเท้าขึ้นพร้อมหายใจออก'],
      tips: ['ตั้งเซฟตี้บาร์ของแร็คไว้เสมอ', 'เริ่มจากน้ำหนักที่คุมท่าได้ดีก่อน'],
      mistakes: ['หลังโค้งตอนลงลึก', 'สะโพกพุ่งขึ้นก่อนอก']
    },
    {
      id: 'lunge', th: 'ลันจ์', en: 'Lunge', cat: 'ขา', level: 1, need: ['none'],
      p: ['ต้นขาหน้า', 'ก้น'], s: ['ต้นขาหลัง', 'น่อง', 'แกนกลางลำตัว'], hp: ['thigh', 'glute'], hs: ['shin', 'core'],
      def: [3, '10 ครั้ง/ข้าง'],
      steps: ['ยืนตรง ก้าวเท้าข้างหนึ่งไปข้างหน้ายาวพอประมาณ', 'ย่อลงจนเข่าหน้างอราว 90 องศา เข่าหลังเกือบแตะพื้น', 'ให้เข่าหน้าอยู่เหนือข้อเท้า ลำตัวตั้งตรง', 'ดันส้นเท้าหน้ากลับสู่ท่ายืน แล้วสลับข้าง'],
      tips: ['ก้าวยาวขึ้นถ้าเข่าเลยปลายเท้ามาก', 'จับผนังช่วยทรงตัวได้ตอนเริ่มต้น'],
      mistakes: ['เข่าหน้าเลยปลายเท้ามาก', 'ลำตัวเอนไปข้างหน้า']
    },
    {
      id: 'glute_bridge', th: 'กลูทบริดจ์', en: 'Glute Bridge', cat: 'ก้น', level: 1, need: ['none'],
      p: ['ก้น', 'ต้นขาหลัง'], s: ['แกนกลางลำตัว', 'หลังส่วนล่าง'], hp: ['glute', 'thigh'], hs: ['core'],
      def: [3, '12-15'],
      steps: ['นอนหงาย งอเข่า วางเท้าราบกับพื้นกว้างเท่าสะโพก', 'เกร็งท้องและก้น ดันสะโพกขึ้น', 'ยกจนไหล่ สะโพก เข่าเป็นเส้นตรง ค้าง 1-2 วินาที', 'ลดสะโพกลงช้าๆ'],
      tips: ['ดันด้วยส้นเท้า', 'ไม่แอ่นหลังเกินไปตอนยกสุด'],
      mistakes: ['ใช้หลังส่วนล่างแทนก้น', 'ปล่อยสะโพกตกเร็ว']
    },
    {
      id: 'rdl', th: 'ดัมเบลรูมาเนียนเดดลิฟต์', en: 'Romanian Deadlift', cat: 'ขา', level: 2, need: ['dumbbell', 'kettlebell', 'gym'],
      p: ['ต้นขาหลัง', 'ก้น', 'หลังส่วนล่าง'], s: ['ปลายแขน', 'แกนกลางลำตัว'], hp: ['thigh', 'glute', 'back'], hs: ['fa', 'core'],
      def: [3, '8-12'], prop: { k: 'db', at: 'wr' },
      steps: ['ยืนถือน้ำหนักที่หน้าต้นขา เข่างอเล็กน้อย', 'ดันสะโพกไปข้างหลัง ให้น้ำหนักไถลลงใกล้ขา', 'หลังตรง ลงจนรู้สึกตึงต้นขาหลัง (ประมาณใต้เข่า)', 'เกร็งก้นดันสะโพกไปข้างหน้ากลับสู่ท่ายืน'],
      tips: ['คิดว่าเป็นการ "ดันสะโพกถอยหลัง" ไม่ใช่การก้ม', 'มองพื้นไปข้างหน้า ไม่เงยหรือก้มคอ'],
      mistakes: ['หลังโค้ง', 'งอเข่ามากจนกลายเป็นสควอต']
    },
    {
      id: 'calf_raise', th: 'ยกส้นเท้า', en: 'Calf Raise', cat: 'ขา', level: 1, need: ['none'],
      p: ['น่อง'], s: ['กล้ามเนื้อเท้า'], hp: ['shin'], hs: [],
      def: [3, '15-20'],
      steps: ['ยืนตรง เท้าชิดหรือกว้างเท่าสะโพก', 'ยกส้นเท้าขึ้นสูงที่สุด ค้าง 1 วินาที', 'ลดส้นเท้าลงช้าๆ 2-3 วินาที'],
      tips: ['ยืนยกบนขั้นบันไดจะลงได้ลึกกว่า', 'จับผนังช่วยทรงตัว'],
      mistakes: ['เด้งเร็วโดยไม่ควบคุม']
    },
    {
      id: 'pushup', th: 'วิดพื้น', en: 'Push-up', cat: 'ดัน', level: 2, need: ['none'],
      p: ['อก', 'ไหล่หน้า', 'ไตรเซ็ปส์'], s: ['แกนกลางลำตัว'], hp: ['chest', 'shoulder', 'ua'], hs: ['core'],
      def: [3, '8-15'],
      steps: ['วางมือกว้างกว่าไหล่เล็กน้อย ตัวเป็นเส้นตรงจากศีรษะถึงส้นเท้า', 'เกร็งท้องและก้น งอศอกลดตัวลงจนอกเกือบถึงพื้น', 'ศอกทำมุมประมาณ 45 องศากับลำตัว', 'ดันพื้นกลับขึ้นจนแขนเหยียด'],
      tips: ['ยากไปให้เริ่มวางเข่าบนพื้นหรือวิดกับโต๊ะ', 'หายใจเข้าตอนลง หายใจออกตอนดัน'],
      mistakes: ['สะโพกตกหรือยกสูง', 'ศอกกางออกด้านข้าง 90 องศา']
    },
    {
      id: 'bench_press', th: 'บาร์เบลเบนช์เพรส', en: 'Bench Press', cat: 'ดัน', level: 2,
      need: [['bench', 'barbell'], 'gym'],
      p: ['อก', 'ไตรเซ็ปส์'], s: ['ไหล่หน้า'], hp: ['chest', 'ua'], hs: ['shoulder'],
      def: [4, '6-10'], prop: { k: 'plate', at: 'wr' }, stat: { bench: [60, 165, 135] },
      steps: ['นอนบนม้านั่ง เท้าวางพื้น สะบักหนีบเข้าหากัน', 'จับบาร์เหนืออก แขนเหยียด', 'ลดลงช้าๆ จนถึงระดับอกล่าง', 'ดันขึ้นตรงๆ เหนืออก'],
      tips: ['ควรมีคนช่วยดูแลเมื่อยกหนัก', 'ฝ่าเท้าแนบพื้นตลอดเพื่อความมั่นคง'],
      mistakes: ['ก้นลอยจากม้านั่ง', 'ศอกกางเป็นมุม 90 องศา']
    },
    {
      id: 'overhead_press', th: 'ดัมเบลชอล์เดอร์เพรส', en: 'Overhead Press', cat: 'ดัน', level: 2,
      need: ['dumbbell', 'kettlebell', 'gym'],
      p: ['ไหล่', 'ไตรเซ็ปส์'], s: ['อกส่วนบน', 'แกนกลางลำตัว'], hp: ['shoulder', 'ua'], hs: ['chest', 'core'],
      def: [3, '8-12'], prop: { k: 'db', at: 'wr' },
      steps: ['ยืนเท้าชิดไหล่ ถือน้ำหนักที่ระดับไหล่ ศอกอยู่ใต้ข้อมือ', 'เกร็งท้องและก้น', 'ดันขึ้นเหนือศีรษะจนแขนเหยียด', 'ลดลงช้าๆ สู่ระดับไหล่'],
      tips: ['ไม่แอ่นหลังตอนดันขึ้น', 'ศีรษะเลื่อนผ่านระหว่างแขนเมื่อน้ำหนักผ่านหน้า'],
      mistakes: ['แอ่นหลังมาก', 'ใช้ขาเด้งช่วยโดยไม่ตั้งใจ']
    },
    {
      id: 'bench_dip', th: 'ดิปเก้าอี้', en: 'Bench Dip', cat: 'ดัน', level: 2, need: ['bench'],
      p: ['ไตรเซ็ปส์'], s: ['อก', 'ไหล่หน้า'], hp: ['ua'], hs: ['chest', 'shoulder'],
      def: [3, '8-12'], stat: { bench: [60, 108, 121] },
      steps: ['นั่งขอบเก้าอี้มั่นคง มือจับขอบข้างสะโพก', 'เลื่อนสะโพกออกจากเก้าอี้ แขนเหยียด', 'งอศอกไปด้านหลังจนต้นแขนเกือบขนานพื้น', 'ดันกลับขึ้น เกร็งหลังแขน'],
      tips: ['ศอกชี้ไปด้านหลัง ไม่กางออกข้าง', 'ไม่ลงลึกถ้าไหล่รู้สึกเจ็บ'],
      mistakes: ['ไหล่ยกขึ้นถึงหู', 'ลงลึกเกินจนไหล่ถูกดึง']
    },
    {
      id: 'pullup', th: 'พูลอัพ', en: 'Pull-up', cat: 'ดึง', level: 3, need: ['pullup', 'gym'],
      p: ['กล้ามเนื้อปีก (Lats)', 'ไบเซ็ปส์'], s: ['หลังส่วนกลาง', 'ไหล่หลัง', 'แกนกลางลำตัว'], hp: ['back', 'ua'], hs: ['fa', 'shoulder', 'core'],
      def: [3, '4-8'], stat: { pullbar: [90, 170, 22] },
      steps: ['จับบาร์กว้างกว่าไหล่เล็กน้อย ห้อยตัว สะบักตึง', 'ดึงสะบักลงและงอศอกดึงตัวขึ้น', 'ขึ้นจนคางพ้นบาร์', 'ลดตัวลงช้าๆ จนแขนเหยียด'],
      tips: ['ยังไม่ไหว ให้ใช้ยางยืดช่วยหรือกระโดดขึ้นแล้วลงช้าๆ', 'อย่าเหวี่ยงตัว'],
      mistakes: ['เหวี่ยงตัวใช้แรงเหวี่ยง', 'ลงไม่สุดจนแขนไม่เหยียด']
    },
    {
      id: 'bent_over_row', th: 'ดัมเบลโรว์', en: 'Bent-over Row', cat: 'ดึง', level: 2,
      need: ['dumbbell', 'kettlebell', 'gym'],
      p: ['กล้ามเนื้อปีก (Lats)', 'หลังส่วนกลาง'], s: ['ไหล่หลัง', 'ไบเซ็ปส์', 'หลังส่วนล่าง'], hp: ['back', 'shoulder'], hs: ['ua', 'core'],
      def: [3, '8-12'], prop: { k: 'db', at: 'wr' },
      steps: ['ย่อเข่าเล็กน้อย โน้มลำตัวไปข้างหน้าราว 45 องศา หลังตรง', 'ปล่อยแขนห้อยลง ถือน้ำหนักไว้', 'ดึงศอกไปด้านหลังชิดลำตัว หนีบสะบักเข้าหากัน', 'ลดลงช้าๆ จนแขนเหยียด'],
      tips: ['คิดว่าเป็น "ดึงศอก" ไม่ใช่ดึงมือ', 'คอเป็นแนวเดียวกับหลัง'],
      mistakes: ['หลังโค้ง', 'ยกลำตัวขึ้นช่วยดึง']
    },
    {
      id: 'bicep_curl', th: 'ไบเซ็ปส์เคิร์ล', en: 'Biceps Curl', cat: 'ดึง', level: 1, need: ['dumbbell', 'kettlebell', 'gym'],
      p: ['ไบเซ็ปส์'], s: ['ปลายแขน'], hp: ['ua'], hs: ['fa'],
      def: [3, '10-12'], prop: { k: 'db', at: 'wr' },
      steps: ['ยืนตรง ถือดัมเบลข้างลำตัว ฝ่ามือหันไปข้างหน้า', 'ศอกแนบลำตัว งอข้อศอกยกน้ำหนักขึ้น', 'บีบกล้ามเนื้อไบเซ็ปส์ที่จุดสูงสุด', 'ลดลงช้าๆ ใช้เวลา 2-3 วินาที'],
      tips: ['ให้ศอกอยู่กับที่', 'ใช้น้ำหนักที่ไม่ต้องแกว่งตัวช่วย'],
      mistakes: ['แกว่งลำตัวช่วยยก', 'ศอกลอยไปข้างหน้า']
    },
    {
      id: 'plank', th: 'แพลงก์', en: 'Plank', cat: 'แกนกลาง', level: 1, need: ['none'], hold: true,
      p: ['กล้ามเนื้อหน้าท้อง', 'แกนกลางลำตัว'], s: ['ไหล่', 'ก้น'], hp: ['core'], hs: ['shoulder', 'glute'],
      def: [3, '30-45 วินาที'],
      steps: ['วางปลายแขนบนพื้น ศอกอยู่ใต้ไหล่', 'ยืดตัวเป็นเส้นตรงจากศีรษะถึงส้นเท้า', 'เกร็งท้องและก้น มองพื้นเบื้องหน้า', 'ค้างตามเวลา หายใจปกติ'],
      tips: ['ยากไปให้วางเข่าบนพื้น', 'คิดว่ากำลังดึงศอกเข้าหาปลายเท้า'],
      mistakes: ['สะโพกตกหรือยกสูง', 'กลั้นหายใจ']
    },
    {
      id: 'crunch', th: 'ครันช์', en: 'Crunch', cat: 'แกนกลาง', level: 1, need: ['none'],
      p: ['กล้ามเนื้อหน้าท้อง'], s: ['กล้ามเนื้อท้องด้านข้าง'], hp: ['core'], hs: [],
      def: [3, '15-20'],
      steps: ['นอนหงาย งอเข่า วางเท้าราบ', 'วางมือไว้ข้างศีรษะหรือไขว้หน้าอก', 'ม้วนไหล่ขึ้นจากพื้นโดยเกร็งหน้าท้อง', 'ลดลงช้าๆ ไม่ปล่อยทิ้ง'],
      tips: ['ไม่ดึงคอ', 'ยกเพียงช่วงไหล่ก็พอ'],
      mistakes: ['ดึงคอด้วยมือ', 'ใช้แรงเหวี่ยง']
    },
    {
      id: 'leg_raise', th: 'ยกขานอนหงาย', en: 'Lying Leg Raise', cat: 'แกนกลาง', level: 2, need: ['none'],
      p: ['หน้าท้องส่วนล่าง', 'กล้ามเนื้องอสะโพก'], s: ['ต้นขาหน้า'], hp: ['core', 'thigh'], hs: [],
      def: [3, '10-15'],
      steps: ['นอนหงาย มือวางข้างลำตัวหรือใต้สะโพก', 'เหยียดขาตรง ยกขึ้นจนตั้งฉากกับพื้น', 'ลดลงช้าๆ จนใกล้พื้นแต่ไม่แตะ', 'หลังส่วนล่างแนบพื้นตลอด'],
      tips: ['งอเข่าเล็กน้อยถ้าหลังแอ่น', 'ลดลงช้ากว่าตอนยก'],
      mistakes: ['หลังแอ่นลอยจากพื้น', 'เหวี่ยงขา']
    },
    {
      id: 'mountain_climber', th: 'เมาน์เทนไคลเมอร์', en: 'Mountain Climber', cat: 'คาร์ดิโอ', level: 2, need: ['none'], hold: true, speed: 1.4,
      p: ['แกนกลางลำตัว', 'กล้ามเนื้องอสะโพก'], s: ['ไหล่', 'ต้นขาหน้า'], hp: ['core', 'thigh'], hs: ['shoulder'],
      def: [3, '30-40 วินาที'],
      steps: ['เริ่มท่าวิดพื้น แขนเหยียดตรง มือใต้ไหล่', 'ดึงเข่าข้างหนึ่งเข้าหาอก', 'สลับขาอย่างรวดเร็วเป็นจังหวะ', 'สะโพกต่ำ ท้องเกร็งตลอด'],
      tips: ['เริ่มช้าก่อนแล้วค่อยเร่งจังหวะ', 'หายใจสม่ำเสมอ'],
      mistakes: ['สะโพกสูงเป็นรูปภูเขา', 'ไหล่ไม่อยู่เหนือมือ']
    },
    {
      id: 'jog_in_place', th: 'วิ่งยกเข่าสูง', en: 'High Knees', cat: 'คาร์ดิโอ', level: 1, need: ['none'], hold: true, speed: 1.6,
      p: ['ต้นขาหน้า', 'น่อง'], s: ['แกนกลางลำตัว', 'ระบบหัวใจและหลอดเลือด'], hp: ['thigh', 'shin'], hs: ['core'],
      def: [3, '30-45 วินาที'],
      steps: ['ยืนตรง เกร็งท้อง', 'ยกเข่าขึ้นสูงระดับสะโพกสลับข้าง', 'แกว่งแขนสลับกับขา', 'ลงเท้าเบาๆ ด้วยปลายเท้า'],
      tips: ['ลดแรงกระแทกด้วยการเดินยกเข่าถ้าข้อเข่าไม่ดี', 'ลำตัวตั้งตรง'],
      mistakes: ['ลงเท้าหนักเสียงดัง', 'เอนตัวไปด้านหลัง']
    },
    {
      id: 'superman', th: 'ซูเปอร์แมน', en: 'Superman', cat: 'หลัง', level: 1, need: ['none'],
      p: ['หลังส่วนล่าง', 'ก้น'], s: ['ไหล่หลัง'], hp: ['back', 'glute'], hs: ['shoulder'],
      def: [3, '10-12'],
      steps: ['นอนคว่ำ เหยียดแขนไปข้างหน้า', 'ยกแขน อก และขาขึ้นพร้อมกันเล็กน้อย', 'ค้าง 2 วินาที เกร็งหลังและก้น', 'ลดลงช้าๆ'],
      tips: ['มองพื้นเพื่อไม่เงยคอ', 'ยกพอรู้สึกเกร็ง ไม่ต้องสูงมาก'],
      mistakes: ['เงยหน้าสูงเกิน', 'ยกสูงจนหลังแอ่นมาก']
    }
  ];

  // Poses [start, end]
  const POSES = {
    squat: [P('an', 118, 152, 0, 0, 0, 90, 90), P('an', 118, 152, 35, 82, -22, 90, 90)],
    goblet_squat: [P('an', 118, 152, 0, 0, 0, 25, 150), P('an', 118, 152, 35, 82, -22, 25, 150)],
    barbell_squat: [P('an', 118, 152, 0, 0, 0, -30, 120), P('an', 118, 152, 35, 82, -22, -30, 120)],
    lunge: [P('an', 150, 152, 0, 0, 0, 0, 0), P('an', 150, 152, 5, 85, -5, 0, 0, { th2: -35, sh2: -80, ft2: 40 })],
    glute_bridge: [P('an', 190, 152, -90, 148, 10, 95, 95), P('an', 190, 152, -112, 107, 10, 95, 95)],
    rdl: [P('an', 118, 152, 0, 0, 0, 5, 5), P('an', 118, 152, 75, 28, -4, 0, 0)],
    calf_raise: [P('an', 118, 152, 0, 0, 0, 0, 0, { ft: 86 }), P('an', 123, 142, 0, 0, 0, 0, 0, { ft: 35 })],
    pushup: [P('an', 40, 148, 67, -67, -67, 0, 0, { ft: 40 }), P('an', 40, 148, 80, -80, -80, -60, 70, { ft: 40 })],
    bench_press: [P('hip', 130, 126, -90, 110, 15, 180, 180), P('hip', 130, 126, -90, 110, 15, 100, 170)],
    overhead_press: [P('an', 118, 152, 0, 0, 0, 10, 170), P('an', 118, 152, 0, 0, 0, 175, 180)],
    bench_dip: [P('wr', 102, 118, 5, 90, 0, -16, -12), P('wr', 102, 118, 5, 106, 0, -70, -5)],
    pullup: [P('wr', 130, 22, -5, 5, -100, 180, 180), P('wr', 130, 22, -12, 5, -100, 20, 165)],
    bent_over_row: [P('an', 118, 152, 62, 30, -8, 0, 0), P('an', 118, 152, 62, 30, -8, -110, -10)],
    bicep_curl: [P('an', 118, 152, 0, 0, 0, 0, 0), P('an', 118, 152, 0, 0, 0, 8, 150)],
    plank: [P('an', 40, 148, 78, -78, -78, 0, 90, { ft: 40 }), P('an', 40, 148, 80, -80, -80, 0, 90, { ft: 40 })],
    crunch: [P('an', 190, 152, -90, 148, 10, 95, 95), P('an', 190, 152, -62, 148, 10, 60, 60)],
    leg_raise: [P('hip', 110, 147, -90, 88, 88, 95, 95), P('hip', 110, 147, -90, 172, 172, 95, 95)],
    mountain_climber: [
      P('wr', 190, 152, 75, -75, -75, 0, 0, { th2: 60, sh2: -145, ft: 40 }),
      P('wr', 190, 152, 75, 60, -145, 0, 0, { th2: -75, sh2: -75, ft: 40 })
    ],
    jog_in_place: [
      P('hip', 120, 76, 4, 85, 0, 35, 130, { th2: 0, sh2: 0, ua2: -55, fa2: 35 }),
      P('hip', 120, 76, 4, 0, 0, -55, 35, { th2: 85, sh2: 0, ua2: 35, fa2: 130 })
    ],
    superman: [P('hip', 140, 146, 90, -90, -90, 90, 90, { ft: -90 }), P('hip', 140, 146, 72, -100, -100, 100, 100, { ft: -90 })]
  };
  EX.forEach(x => { x.pose = POSES[x.id]; });
  const EXMAP = {};
  EX.forEach(x => { EXMAP[x.id] = x; });

  function has(eq, key) {
    if (key === 'none') return true;
    if (eq.indexOf(key) >= 0) return true;
    return eq.indexOf('gym') >= 0 && ['dumbbell', 'barbell', 'bench', 'pullup', 'kettlebell', 'band', 'cardio'].indexOf(key) >= 0;
  }
  function canDo(ex, eq) {
    return ex.need.some(alt => (Array.isArray(alt) ? alt : [alt]).every(k => has(eq || [], k)));
  }

  /* ---------------- SVG animation ---------------- */
  const NS = 'http://www.w3.org/2000/svg';
  function el(name, attrs, parent) {
    const e = document.createElementNS(NS, name);
    if (attrs) Object.keys(attrs).forEach(k => e.setAttribute(k, attrs[k]));
    if (parent) parent.appendChild(e);
    return e;
  }
  function setLine(e, a, b) {
    e.setAttribute('x1', a[0].toFixed(1)); e.setAttribute('y1', a[1].toFixed(1));
    e.setAttribute('x2', b[0].toFixed(1)); e.setAttribute('y2', b[1].toFixed(1));
  }
  function setDot(e, c) { e.setAttribute('cx', c[0].toFixed(1)); e.setAttribute('cy', c[1].toFixed(1)); }

  const reduceMotion = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  const ANIMS = new Set();
  let raf = 0;
  function tick(ts) {
    ANIMS.forEach(a => {
      if (!a.svg.isConnected) { ANIMS.delete(a); return; }
      if (a.seen !== false) a.step(ts);
    });
    raf = ANIMS.size ? requestAnimationFrame(tick) : 0;
  }
  const watcher = window.IntersectionObserver ? new IntersectionObserver(es => es.forEach(x => { const a = x.target._anim; if (a) { a.seen = x.isIntersecting; a.last = 0; } if (!x.target.isConnected) watcher.unobserve(x.target); })) : null;
  function register(a) { a.svg._anim = a; if (watcher) watcher.observe(a.svg); ANIMS.add(a); if (!raf) raf = requestAnimationFrame(tick); }

  const f1 = n => n.toFixed(1);
  // tapered limb with round ends
  function capsule(a, b, wa, wb) {
    const dx = b[0] - a[0], dy = b[1] - a[1], L = Math.hypot(dx, dy) || 1;
    const px = -dy / L, py = dx / L, ra = wa / 2, rb = wb / 2;
    return 'M' + f1(a[0] + px * ra) + ' ' + f1(a[1] + py * ra) + 'L' + f1(b[0] + px * rb) + ' ' + f1(b[1] + py * rb) +
      'A' + f1(rb) + ' ' + f1(rb) + ' 0 0 0 ' + f1(b[0] - px * rb) + ' ' + f1(b[1] - py * rb) +
      'L' + f1(a[0] - px * ra) + ' ' + f1(a[1] - py * ra) + 'A' + f1(ra) + ' ' + f1(ra) + ' 0 0 0 ' + f1(a[0] + px * ra) + ' ' + f1(a[1] + py * ra) + 'Z';
  }
  const mix = (a, b, f) => [a[0] + (b[0] - a[0]) * f, a[1] + (b[1] - a[1]) * f];
  const TORSO = [[0, 9], [0.3, 10], [0.7, 11.5], [0.96, 7], [1, -6], [0.8, -9.5], [0.4, -7.5], [0, -9]];
  const ss = x => x * x * (3 - 2 * x);

  class Anim {
    constructor(host, ex, opt) {
      opt = opt || {};
      this.ex = ex; this.big = !!opt.controls;
      this.period = (opt.period || 3.8) / (ex.speed || 1);
      this.t = 0; this.last = 0; this.e = -1; this.playing = !reduceMotion;
      host.textContent = '';
      const svg = el('svg', { viewBox: VB.x + ' ' + VB.y + ' ' + VB.w + ' ' + VB.h, role: 'img', 'aria-label': tr('อนิเมชันท่า ', 'Animation: ') + ex.th, class: 'fig' }, host);
      this.svg = svg;
      el('line', { x1: 8, x2: VB.w - 8, y1: GROUND, y2: GROUND, class: 'sk-ground' }, svg);
      this.shadow = el('ellipse', { cy: GROUND, ry: 3.5, class: 'fg-shadow' }, svg);
      const an = window.FIT_ANATOMY;
      if (an && an.ids.has(ex.id)) {
        this.custom = an.build(svg, ex, an.levels(ex, MM_MAP), this.lite = !!host.closest('.lib-i'));
        if (this.big && window.FIT_MOTION) this.motion = window.FIT_MOTION.attach(svg, ex, an.levels(ex, MM_MAP), e => { const q = lerpPose(ex.pose[0], ex.pose[1], e), J = solve(q); this.custom(J, q.t, e); return J; });
        if (this.big) this.buildControls(this.motion ? this.motion.box : host, this.motion && this.motion.controlsBefore);
        this.draw(0);
        register(this);
        return;
      }
      const st = ex.stat || {};
      if (st.bench) {
        const b = st.bench;
        el('rect', { x: b[0], y: b[2], width: b[1] - b[0], height: 7, rx: 3.5, class: 'sk-bench' }, svg);
        [b[0] + 6, b[1] - 6].forEach(x => el('line', { x1: x, x2: x, y1: b[2] + 7, y2: GROUND, class: 'sk-bench-leg' }, svg));
      }
      if (st.pullbar) {
        const b = st.pullbar;
        [b[0], b[1]].forEach(x => el('line', { x1: x, x2: x, y1: b[2], y2: GROUND, class: 'sk-bench-leg' }, svg));
        el('line', { x1: b[0], x2: b[1], y1: b[2], y2: b[2], class: 'sk-bar' }, svg);
      }
      const pth = (cls, g) => el('path', { class: cls }, g);
      const gFar = el('g', {}, svg);
      this.far = { ua: pth('fg-far', gFar), fa: pth('fg-far', gFar), hand: el('circle', { r: 3.6, class: 'fg-far' }, gFar), th: pth('fg-far', gFar), sh: pth('fg-far', gFar), ft: pth('fg-shoe far', gFar) };
      const gHlFar = el('g', { class: 'hl far' }, svg);
      const gB = el('g', {}, svg);
      this.b = { neck: pth('fg', gB), tor: pth('fg tor', gB), head: el('ellipse', { rx: 8, ry: 9.6, class: 'fg' }, gB), nose: el('circle', { r: 1.8, class: 'fg' }, gB),
        th: pth('fg', gB), sh: pth('fg', gB), pel: el('circle', { r: 9.6, class: 'fg-kit' }, gB), kit: pth('fg-kit', gB), ft: pth('fg-shoe', gB) };
      const gHl = el('g', { class: 'hl' }, svg);
      const gA = el('g', {}, svg);
      this.a = { ua: pth('fg arm', gA), fa: pth('fg arm', gA), hand: el('circle', { r: 4.2, class: 'fg' }, gA) };
      const gHlA = el('g', { class: 'hl' }, svg);
      this.hl = [];
      const mk = (seg, cls) => {
        const arm = seg === 'ua' || seg === 'fa' || seg === 'shoulder';
        const g = arm ? gHlA : gHl;
        const item = { seg: seg, els: [] };
        if (seg === 'glute' || seg === 'shoulder') item.els.push(el('circle', { r: seg === 'glute' ? 6.6 : 5.2, class: cls }, g));
        else {
          item.els.push(pth(cls, g));
          if (seg === 'thigh' || seg === 'shin') item.els.push(pth(cls, gHlFar));
        }
        this.hl.push(item);
      };
      (ex.hs || []).forEach(s => mk(s, 'hl-s'));
      (ex.hp || []).forEach(s => mk(s, 'hl-p'));
      this.prop = null;
      if (ex.prop) {
        const k = ex.prop.k;
        this.prop = { at: ex.prop.at, els: [] };
        this.prop.els.push(el('circle', { r: k === 'db' ? 6 : 10, class: 'sk-weight' }, svg));
        this.prop.els.push(el('circle', { r: k === 'db' ? 2 : 3, class: 'sk-weight-core' }, svg));
      }
      if (this.big) this.buildControls(host);
      this.draw(0);
      register(this);
    }
    buildControls(host, before) {
      const bar = document.createElement('div');
      bar.className = 'anim-ctl';
      this.btn = document.createElement('button');
      this.btn.type = 'button';
      this.btn.className = 'btn-ghost sm';
      this.btn.addEventListener('click', () => { this.playing = !this.playing; this.last = 0; this.syncBtn(); });
      this.slider = document.createElement('input');
      this.slider.type = 'range'; this.slider.min = 0; this.slider.max = 100; this.slider.value = 0;
      this.slider.setAttribute('aria-label', tr('เลื่อนดูท่าตั้งแต่ท่าเริ่มต้นถึงท่าสุดท้าย', 'Slide from the starting position to the end position'));
      this.slider.addEventListener('input', () => {
        const v = this.slider.value / 100;
        this.playing = false; this.syncBtn(); this.draw(v);
        this.t = this.ex.hold ? Math.acos(1 - 2 * v) / (2 * Math.PI) * this.period : v * 0.42 * this.period;
      });
      const l1 = document.createElement('span'); l1.textContent = tr('เริ่ม', 'Start'); l1.className = 'ctl-end';
      const l2 = document.createElement('span'); l2.textContent = tr('สุด', 'End'); l2.className = 'ctl-end';
      bar.appendChild(this.btn); bar.appendChild(l1); bar.appendChild(this.slider); bar.appendChild(l2);
      host.insertBefore(bar, before || null);
      this.syncBtn();
    }
    syncBtn() { if (this.btn) this.btn.textContent = this.playing ? tr('หยุดชั่วคราว', 'Pause') : tr('เล่นต่อ', 'Play'); }
    ease() {
      const p = (this.t / this.period) % 1;
      if (this.ex.hold) return 0.5 - 0.5 * Math.cos(2 * Math.PI * p);
      // controlled lowering, short pause, drive back, short pause: the tempo of a real rep
      if (p < 0.42) return ss(p / 0.42);
      if (p < 0.5) return 1;
      if (p < 0.9) return 1 - ss((p - 0.5) / 0.4);
      return 0;
    }
    step(ts) {
      if (!this.playing) return;
      if (!this.last) this.last = ts;
      else if (this.custom && ts - this.last < (this.lite ? 64 : 30)) return; // detailed figure: ~30 fps, thumbnails ~15
      const dt = Math.min(0.1, (ts - this.last) / 1000);
      this.last = ts; this.t += dt;
      const e = this.ease();
      this.draw(e);
      if (this.slider) this.slider.value = Math.round(e * 100);
    }
    draw(e) {
      if (Math.abs(e - this.e) < 0.002) return;
      this.e = e;
      const pose = lerpPose(this.ex.pose[0], this.ex.pose[1], e);
      const J = solve(pose);
      if (this.custom) {
        this.custom(J, pose.t, e);
        if (this.motion) this.motion.draw(J, e);
        const X = [J.hip[0], J.head[0], J.an[0], J.an2[0]], lo = Math.min.apply(null, X), hi = Math.max.apply(null, X);
        this.shadow.setAttribute('cx', f1((lo + hi) / 2)); this.shadow.setAttribute('rx', f1(Math.min(84, Math.max(24, (hi - lo) / 2 + 12))));
        return;
      }
      const D = (x, d) => x.setAttribute('d', d);
      const at = (f, off) => add(mix(J.hip, J.neck, f), mul(J.n, off));
      const foot = (an, toe) => { const d = sub(toe, an); return capsule(add(sub(an, mul(d, 0.3)), [0, 1.5]), add(toe, [0, 1.5]), 7.5, 5.5); };
      const f = this.far, b = this.b, a = this.a;
      D(f.ua, capsule(J.sh, J.el2, 10, 8)); D(f.fa, capsule(J.el2, J.wr2, 8, 5.6)); setDot(f.hand, J.wr2);
      D(f.th, capsule(J.hip, J.kn2, 14.5, 10.5)); D(f.sh, capsule(J.kn2, J.an2, 10.5, 6.2)); D(f.ft, foot(J.an2, J.toe2));
      D(b.tor, 'M' + TORSO.map(p => { const q = at(p[0], p[1]); return f1(q[0]) + ' ' + f1(q[1]); }).join('L') + 'Z');
      D(b.neck, capsule(at(0.94, 0), J.head, 8, 7));
      setDot(b.head, J.head); b.head.setAttribute('transform', 'rotate(' + f1(pose.t) + ' ' + f1(J.head[0]) + ' ' + f1(J.head[1]) + ')');
      setDot(b.nose, add(add(J.head, mul(J.n, 8)), mul(J.u, -1)));
      D(b.th, capsule(J.hip, J.kn, 15.5, 11)); D(b.sh, capsule(J.kn, J.an, 11, 6.5)); D(b.ft, foot(J.an, J.toe));
      setDot(b.pel, J.hip); D(b.kit, capsule(J.hip, mix(J.hip, J.kn, 0.42), 17, 14.5));
      D(a.ua, capsule(J.sh, J.el, 11, 8.6)); D(a.fa, capsule(J.el, J.wr, 8.6, 6)); setDot(a.hand, J.wr);
      this.hl.forEach(h => {
        const E = h.els;
        switch (h.seg) {
          case 'thigh': D(E[0], capsule(mix(J.hip, J.kn, 0.3), mix(J.hip, J.kn, 0.9), 9, 6)); D(E[1], capsule(mix(J.hip, J.kn2, 0.3), mix(J.hip, J.kn2, 0.9), 8, 5.5)); break;
          case 'shin': D(E[0], capsule(mix(J.kn, J.an, 0.1), mix(J.kn, J.an, 0.62), 6, 3.5)); D(E[1], capsule(mix(J.kn2, J.an2, 0.1), mix(J.kn2, J.an2, 0.62), 5.5, 3)); break;
          case 'glute': setDot(E[0], add(J.hip, mul(J.n, -2.5))); break;
          case 'core': D(E[0], capsule(at(0.1, 4.5), at(0.52, 5), 7, 8)); break;
          case 'back': D(E[0], capsule(at(0.32, -3.5), at(0.86, -4.5), 6, 8.5)); break;
          case 'chest': D(E[0], capsule(at(0.6, 6), at(0.84, 5.5), 9.5, 8.5)); break;
          case 'shoulder': setDot(E[0], J.sh); break;
          case 'ua': D(E[0], capsule(mix(J.sh, J.el, 0.22), mix(J.sh, J.el, 0.88), 7.5, 6)); break;
          case 'fa': D(E[0], capsule(mix(J.el, J.wr, 0.1), mix(J.el, J.wr, 0.8), 6, 4)); break;
        }
      });
      const xs = [J.hip[0], J.head[0], J.an[0], J.an2[0]], x0 = Math.min.apply(null, xs), x1 = Math.max.apply(null, xs);
      this.shadow.setAttribute('cx', f1((x0 + x1) / 2)); this.shadow.setAttribute('rx', f1(Math.min(84, Math.max(24, (x1 - x0) / 2 + 12))));
      if (this.prop) { const c = this.prop.at === 'sh' ? J.sh : J.wr; this.prop.els.forEach(x => setDot(x, c)); }
    }
  }

  window.FIT = { EX: EX, EXMAP: EXMAP, canDo: canDo, has: has, Anim: Anim, solve: solve, lerpPose: lerpPose, GROUND: GROUND, VB: VB };
})();
