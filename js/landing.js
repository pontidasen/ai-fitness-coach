'use strict';
/* Public-facing front page: shown before sign-in and before the first profile exists. */
const HERO_EX = ['barbell_squat', 'bench_press', 'bent_over_row', 'overhead_press', 'barbell_rdl'];
const LIB_CATS = ['ทั้งหมด', 'ขา', 'ก้น', 'ดัน', 'ดึง', 'หลัง', 'แกนกลาง', 'คาร์ดิโอ'];
let heroTimer = 0;

function muscleChips(x) {
  return x.p.map(m => '<span class="m p">' + esc(m) + '</span>').join('') + x.s.slice(0, 2).map(m => '<span class="m s">' + esc(m) + '</span>').join('');
}
function setHero(id) {
  const x = EXMAP[id]; if (!x) return;
  const host = $('#heroAnim'); if (!host) return;
  new window.FIT.Anim(host, x, {});
  $('#heroName').textContent = x.th;
  $('#heroMus').innerHTML = muscleChips(x);
  $$('.pick').forEach(b => b.setAttribute('aria-pressed', String(b.dataset.id === id)));
  S.hero = id;
}
function mountHero() {
  clearInterval(heroTimer);
  if (!$('#heroAnim')) return;
  setHero(S.hero || HERO_EX[0]);
  if (window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
  heroTimer = setInterval(() => {
    if (!$('#heroAnim')) { clearInterval(heroTimer); return; }
    const i = HERO_EX.indexOf(S.hero);
    setHero(HERO_EX[(i + 1) % HERO_EX.length]);
  }, 7000);
}

function sampleEx(id, sets, reps, rest, n) {
  const x = EXMAP[id];
  return '<article class="ex"><div class="thumb"><div class="anim" data-ex="' + id + '"></div></div><div><h3><span class="no">' + n + '.</span>' + esc(x.th) + '</h3>' +
    '<div class="rx">' + sets + ' เซ็ต × ' + esc(repsLabel(reps)) + ' <span>พัก ' + rest + ' วินาที</span></div><div class="mus">' + muscleChips(x) + '</div></div></article>';
}
function sampleJourney() {
  const start = addDays(isoDate(), -49), dead = addDays(isoDate(), 63);
  return journeyTrack({ frac: 0.46, startW: 82, target: 72, cur: 77.4, startISO: start, deadline: dead, totalWeeks: 16, week: 8, elapsedFrac: 0.44 });
}
function libGrid() {
  const cat = S.libCat || 'ทั้งหมด', all = EX.filter(x => cat === 'ทั้งหมด' || x.cat === cat).sort((a, b) => (STRENGTH[b.id] ? 1 : 0) - (STRENGTH[a.id] ? 1 : 0)), list = S.libAll ? all : all.slice(0, 8);
  return '<div class="chips lib-f" role="group" aria-label="กรองตามกลุ่มท่า">' + LIB_CATS.map(c =>
    '<button class="fchip" data-act="libcat" data-cat="' + c + '" aria-pressed="' + (c === cat) + '">' + c + '</button>').join('') + '</div>' +
    '<div class="lib">' + list.map(x =>
      '<button class="lib-i" data-act="exinfo" data-id="' + x.id + '" aria-label="ดูท่า ' + esc(x.th) + '"><div class="anim" data-ex="' + x.id + '"></div><b>' + esc(x.th) + '</b><span>' + esc(x.p.join(', ')) + '</span></button>').join('') + '</div>' +
    (list.length < all.length ? '<p class="sub"><button class="btn-ghost" data-act="liball">ดูทั้งหมด ' + all.length + ' ท่า</button></p>' : '');
}

function viewLanding() {
  const gate = S.mode === 'gate', web = S.mode === 'web';
  const cta = gate ? '<button class="btn yellow big" data-act="guest">ลองสร้างแผนแบบไม่บันทึก</button>' : '<button class="btn yellow big" data-act="start">' + (web ? 'เริ่มใช้งาน' : 'เข้าสู่ระบบ') + '</button>';
  return '' +
  '<section class="hero"><div class="wrap hero-in"><div class="hero-t">' +
    '<h1>โค้ชเวทเทรนนิ่ง<span style="white-space:nowrap">ส่วนตัว</span> ที่รู้จักร่างกายและชีวิตจริงของคุณ</h1>' +
    '<p>ตอบคำถามประมาณ 3 นาที ได้ตารางเวท 7 วันตามอุปกรณ์ที่มี บอกน้ำหนัก เซ็ต และจำนวนครั้งให้ครบ พร้อมอนิเมชันบอกว่าแต่ละท่าโดนกล้ามเนื้อตรงไหน แล้วติดตามผลต่อเนื่องจนถึงเป้าหมาย</p>' +
    '<div class="hero-cta">' + cta + '<button class="btn-line" data-act="scroll" data-to="lib">ดูคลังท่า</button></div>' +
    (gate ? '<p class="hero-note">เปิดหน้านี้จาก claude.ai ขณะเข้าสู่ระบบ เพื่อบันทึกโปรไฟล์ไว้ในบัญชีของคุณ โหมดทดลองจะไม่บันทึกข้อมูล</p>' : web ? '<p class="hero-note">ใช้ฟรี ต้องมีบัญชี Claude ของคุณเองเพื่อให้ AI วิเคราะห์และสร้างแผน</p>' : '<p class="hero-note">ไม่มีอุปกรณ์ก็เริ่มได้ ระบบเลือกท่าให้ตรงกับสิ่งที่คุณมี</p>') +
  '</div>' +
  '<div class="stage-card"><div class="anim" id="heroAnim" aria-live="off"></div>' +
    '<div class="stage-meta"><div><b id="heroName"></b><div class="mus" id="heroMus"></div></div>' +
    '<div class="legend"><span><i style="background:var(--red)"></i>หลัก</span><span><i style="background:var(--yellow)"></i>รอง</span></div></div>' +
    '<div class="picks" role="group" aria-label="เลือกท่าตัวอย่าง">' + HERO_EX.map(id => '<button class="pick" data-act="heroex" data-id="' + id + '" aria-pressed="false">' + esc(EXMAP[id].th) + '</button>').join('') + '</div></div>' +
  '</div></section>' +

  '<section class="sec" id="how"><div class="wrap"><h2>เริ่มจากตัวคุณ ไม่ใช่โปรแกรมสำเร็จรูป</h2>' +
    '<ol class="steps">' +
    (web ? '<li><b>เลือกโปรไฟล์</b><p>สร้างโปรไฟล์ของคุณ หนึ่งเครื่องใช้ได้หลายคน แผนและประวัติแยกกัน</p></li>' +
    '<li><b>ตอบคำถาม</b><p>เพศ อายุ น้ำหนัก ส่วนสูง % ไขมัน ไลฟ์สไตล์ เป้าหมาย เวลาที่มี อุปกรณ์ที่บ้าน และข้อจำกัดด้านสุขภาพ</p></li>' +
    '<li><b>ให้ Claude ของคุณวิเคราะห์</b><p>' + (LINK_URL ? 'ครั้งแรกกดเพิ่มตัวเชื่อมต่อใน Claude หลังจากนั้นแค่กดส่งข้อความที่เตรียมไว้ แผนจะกลับมาที่เว็บเอง' : 'คัดลอกคำสั่งที่เว็บเตรียมไว้ไปวางใน Claude ที่เข้าสู่ระบบแล้ว จากนั้นคัดลอกคำตอบกลับมาวาง') + '</p></li>' :
    '<li><b>เชื่อมต่อ Claude</b><p>เปิดเว็บจาก claude.ai ระบบใช้บัญชี Claude ของคุณให้เอง ไม่ต้องตั้งรหัสผ่านใหม่</p></li>' +
    '<li><b>เข้าสู่ระบบ</b><p>เลือกโปรไฟล์ของคุณหรือสร้างใหม่ หนึ่งบัญชีใช้ได้หลายคน แผนและประวัติแยกกัน</p></li>' +
    '<li><b>ตอบคำถามให้ AI วิเคราะห์</b><p>เพศ อายุ น้ำหนัก ส่วนสูง % ไขมัน ไลฟ์สไตล์ เป้าหมาย เวลาที่มี อุปกรณ์ที่บ้าน และข้อจำกัดด้านสุขภาพ</p></li>') +
    '<li><b>ฝึกตามแผนของคุณ</b><p>เห็นว่าวันไหนฝึกท่าอะไร น้ำหนัก เซ็ต และจำนวนครั้งเท่าไร พร้อมภาพเคลื่อนไหว แล้ว Claude ทบทวนแผนจากผลจริงทุก 4 สัปดาห์</p></li></ol></div></section>' +

  '<section class="sec alt"><div class="wrap feat"><div class="feat-t"><h2>ตารางที่ใช้ได้จริงกับอุปกรณ์ของคุณ</h2>' +
    '<p>มีแค่เสื่อกับดัมเบลหนึ่งคู่ ก็ได้แผนที่เลือกเฉพาะท่าที่ทำได้ ถ้ามีบาร์โหนหรือฟิตเนสเต็มรูปแบบ แผนก็ยกระดับตามไปด้วย</p>' +
    '<ul class="ticks"><li>เลือกจำนวนวันฝึก 2-6 วันต่อสัปดาห์</li><li>ปรับตามประสบการณ์ อายุ และอาการบาดเจ็บ</li><li>มีวอร์มอัพ คูลดาวน์ และวันพักครบ</li></ul></div>' +
    '<div class="feat-v"><div class="mock-h"><b>วันพุธ: ช่วงบน</b><span class="pill s">ตัวอย่าง</span></div><div class="exs">' +
    sampleEx('bench_press', 4, '8', 90, 1) + sampleEx('bent_over_row', 3, '10', 75, 2) + '</div></div></div></section>' +

  '<section class="sec" id="lib"><div class="wrap"><h2>คลังท่าพร้อมอนิเมชัน</h2><p class="lead">กดที่ท่าเพื่อดูขั้นตอน เคล็ดลับ ข้อผิดพลาดที่พบบ่อย และเลื่อนดูช่วงกลางของการเคลื่อนไหวได้</p>' +
    '<div id="libwrap">' + libGrid() + '</div></div></section>' +

  '<section class="sec alt"><div class="wrap feat rev"><div class="feat-t"><h2>ติดตามได้นานหลายเดือนจนถึงเป้าหมาย</h2>' +
    '<p>เส้นทางแสดงว่าคุณอยู่ตรงไหนระหว่างจุดเริ่มกับเป้าหมาย เทียบกับเวลาที่ผ่านไป และคาดการณ์วันถึงเป้าจากแนวโน้มจริงของน้ำหนัก</p>' +
    '<ul class="ticks"><li>บันทึกน้ำหนัก % ไขมัน และรอบเอว</li><li>ปฏิทินความสม่ำเสมอและน้ำหนักที่ใช้ในแต่ละท่า</li><li>ทบทวนแผนกับ Claude ทุกสี่สัปดาห์</li></ul></div>' +
    '<div class="feat-v"><div class="mock-h"><b>เส้นทางสู่เป้าหมาย</b><span class="pill s">ตัวอย่าง</span></div>' + sampleJourney() + '<p class="status on"><b>เป็นไปตามแผน</b> ลงมาแล้ว 4.6 กก. จาก 10 กก.</p></div></div></section>' +

  '<section class="sec" id="faq"><div class="wrap narrow"><h2>คำถามที่พบบ่อย</h2>' +
    '<details><summary>ไม่มีอุปกรณ์เลยใช้ได้ไหม</summary><p>ได้ ระบบเลือกท่าที่ใช้น้ำหนักตัว เช่น สควอต วิดพื้น แพลงก์ ลันจ์ และกลูทบริดจ์ เมื่อมีอุปกรณ์เพิ่ม แก้ข้อมูลแล้วสร้างแผนใหม่ได้</p></details>' +
    '<details><summary>ข้อมูลของฉันเก็บไว้ที่ไหน</summary><p>' + (web ? 'โปรไฟล์ แผน และประวัติเก็บในเบราว์เซอร์ที่คุณใช้สร้าง ไม่ได้อยู่ในบัญชี Claude ถ้าเปิด "เชื่อมเครื่อง" ในหน้าโปรไฟล์ ข้อมูลจะเก็บบนเซิร์ฟเวอร์ของเว็บแบบเข้ารหัสด้วย และเห็นได้ทุกเครื่องที่มีรหัสของคุณ ' + (LINK_URL ? 'เมื่อขอแผนผ่านตัวเชื่อมต่อ คำตอบของคุณจะพักที่เซิร์ฟเวอร์ของเว็บให้ Claude มาอ่าน และลบเมื่อได้ผลแล้วหรือครบ 1 ชั่วโมง ' : 'เว็บไม่ได้ส่งไปที่เซิร์ฟเวอร์ ') + 'ถ้าไม่ได้เชื่อมเครื่อง ข้อมูลจะไม่ตามไปเครื่องอื่น และจะหายถ้าล้างข้อมูลเบราว์เซอร์ ส่วนคำขอที่ส่งให้ Claude จะอยู่ในประวัติแชตของบัญชีคุณ' : 'เก็บในบัญชี Claude ของคุณ แยกเป็นส่วนตัวต่อผู้ใช้ คนอื่นที่เปิดเว็บเดียวกันมองไม่เห็นโปรไฟล์หรือผลการฝึกของคุณ') + ' ลบโปรไฟล์ได้เองจากแท็บ "ร่างกายและอาหาร"</p></details>' +
    (web ? '<details><summary>ทำไมต้องใช้บัญชี Claude</summary><p>Claude เป็น AI ที่วิเคราะห์คำตอบและออกแบบแผน การใช้งานนับตามโควตาในบัญชีของคุณเอง เว็บนี้ไม่เห็นรหัสผ่านหรือบัญชีของคุณ และไม่ใช่ผลิตภัณฑ์ของ Anthropic ผู้พัฒนา Claude</p></details>' : '') +
    '<details><summary>ใช้ร่วมกับคนในครอบครัวได้ไหม</summary><p>ได้ ' + (web ? 'หนึ่งเครื่อง' : 'หนึ่งบัญชี') + 'มีได้หลายโปรไฟล์ สลับจากเมนูมุมขวาบน แต่ละโปรไฟล์มีแผนและประวัติแยกกัน</p></details>' +
    '<details><summary>แผนนี้ปลอดภัยแค่ไหน</summary><p>เป็นคำแนะนำทั่วไป ไม่ใช่คำแนะนำทางการแพทย์ ถ้ามีโรคหัวใจ ความดัน เบาหวาน ตั้งครรภ์ หรือผ่าตัดมาไม่นาน ระบบลดความหนักและเตือนให้ปรึกษาแพทย์ก่อนเริ่ม</p></details>' +
    '<details><summary>ต้องบันทึกบ่อยแค่ไหน</summary><p>ชั่งน้ำหนักสัปดาห์ละ 1-2 ครั้งและกด "ทำแล้ว" ที่ท่าที่ทำเสร็จก็พอ ข้อมูลครบ 3 จุดในช่วงหนึ่งสัปดาห์ขึ้นไป ระบบจะเริ่มคาดการณ์ให้</p></details></div></section>' +

  '<section class="cta-band"><div class="wrap"><h2>เริ่มจากคำถาม 3 นาที</h2>' + cta + '</div></section>';
}
