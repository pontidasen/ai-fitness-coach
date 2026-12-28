'use strict';
/* Public-facing front page: shown before sign-in and before the first profile exists. */
const HERO_EX = ['barbell_squat', 'bench_press', 'bent_over_row', 'overhead_press', 'barbell_rdl'];
const LIB_CATS = ['ทั้งหมด', 'ขา', 'ก้น', 'ดัน', 'ดึง', 'หลัง', 'แกนกลาง', 'คาร์ดิโอ'];
let heroTimer = 0;

function muscleChips(x) {
  return x.p.map(m => '<span class="m p">' + esc(mus(m)) + '</span>').join('') + x.s.slice(0, 2).map(m => '<span class="m s">' + esc(mus(m)) + '</span>').join('');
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
    '<div class="rx">' + sets + tr(' เซ็ต × ', ' sets × ') + esc(repsLabel(reps)) + ' <span>' + tr('พัก ', 'Rest ') + rest + tr(' วินาที', ' sec') + '</span></div><div class="mus">' + muscleChips(x) + '</div></div></article>';
}
function sampleJourney() {
  const start = addDays(isoDate(), -49), dead = addDays(isoDate(), 63);
  return journeyTrack({ frac: 0.46, startW: 82, target: 72, cur: 77.4, startISO: start, deadline: dead, totalWeeks: 16, week: 8, elapsedFrac: 0.44 });
}
function libGrid() {
  const cat = S.libCat || 'ทั้งหมด', all = EX.filter(x => cat === 'ทั้งหมด' || x.cat === cat).sort((a, b) => (STRENGTH[b.id] ? 1 : 0) - (STRENGTH[a.id] ? 1 : 0)), list = S.libAll ? all : all.slice(0, 8);
  return '<div class="chips lib-f" role="group" aria-label="' + tr('กรองตามกลุ่มท่า', 'Filter by exercise group') + '">' + LIB_CATS.map(c =>
    '<button class="fchip" data-act="libcat" data-cat="' + c + '" aria-pressed="' + (c === cat) + '">' + mus(c) + '</button>').join('') + '</div>' +
    '<div class="lib">' + list.map(x =>
      '<button class="lib-i" data-act="exinfo" data-id="' + x.id + '" aria-label="' + tr('ดูท่า ', 'View ') + esc(x.th) + '"><div class="anim" data-ex="' + x.id + '"></div><b>' + esc(x.th) + '</b><span>' + esc(musList(x.p)) + '</span></button>').join('') + '</div>' +
    (list.length < all.length ? '<p class="sub"><button class="btn-ghost" data-act="liball">' + tr('ดูทั้งหมด ', 'Show all ') + all.length + tr(' ท่า', ' exercises') + '</button></p>' : '');
}

function viewLanding() {
  const gate = S.mode === 'gate', web = S.mode === 'web';
  const cta = gate ? '<button class="btn yellow big" data-act="guest">' + tr('ลองสร้างแผนแบบไม่บันทึก', 'Try making a plan without saving') + '</button>' : '<button class="btn yellow big" data-act="start">' + (web ? tr('เริ่มใช้งาน', 'Get started') : tr('เข้าสู่ระบบ', 'Sign in')) + '</button>';
  return '' +
  '<section class="hero"><div class="wrap hero-in"><div class="hero-t">' +
    '<h1>' + tr('โค้ชเวทเทรนนิ่ง', 'Your ') + '<span style="white-space:nowrap">' + tr('ส่วนตัว', 'personal') + '</span>' + tr(' ที่รู้จักร่างกายและชีวิตจริงของคุณ', ' weight-training coach that knows your body and your real life') + '</h1>' +
    '<p>' + tr('ตอบคำถามประมาณ 3 นาที ได้ตารางเวท 7 วันตามอุปกรณ์ที่มี บอกน้ำหนัก เซ็ต และจำนวนครั้งให้ครบ พร้อมอนิเมชันบอกว่าแต่ละท่าโดนกล้ามเนื้อตรงไหน แล้วติดตามผลต่อเนื่องจนถึงเป้าหมาย', 'Answer questions for about 3 minutes and get a 7-day weights plan for the equipment you have, complete with weights, sets and reps. Animations show which muscles each move works, and you can track your progress all the way to your goal.') + '</p>' +
    '<div class="hero-cta">' + cta + '<button class="btn-line" data-act="scroll" data-to="lib">' + tr('ดูคลังท่า', 'See the exercises') + '</button></div>' +
    (gate ? '<p class="hero-note">' + tr('เปิดหน้านี้จาก claude.ai ขณะเข้าสู่ระบบ เพื่อบันทึกโปรไฟล์ไว้ในบัญชีของคุณ โหมดทดลองจะไม่บันทึกข้อมูล', 'Open this page from claude.ai while signed in to save profiles to your account. Trial mode does not save anything.') + '</p>' : web ? '<p class="hero-note">' + tr('ใช้ฟรี ต้องมีบัญชี Claude ของคุณเองเพื่อให้ AI วิเคราะห์และสร้างแผน', 'Free to use. You need your own Claude account so AI can analyse your answers and make the plan.') + '</p>' : '<p class="hero-note">' + tr('ไม่มีอุปกรณ์ก็เริ่มได้ ระบบเลือกท่าให้ตรงกับสิ่งที่คุณมี', 'You can start with no equipment. The app picks moves that match what you have.') + '</p>') +
  '</div>' +
  '<div class="stage-card"><div class="anim" id="heroAnim" aria-live="off"></div>' +
    '<div class="stage-meta"><div><b id="heroName"></b><div class="mus" id="heroMus"></div></div>' +
    '<div class="legend"><span><i style="background:var(--red)"></i>' + tr('หลัก', 'Main') + '</span><span><i style="background:var(--yellow)"></i>' + tr('รอง', 'Assisting') + '</span></div></div>' +
    '<div class="picks" role="group" aria-label="' + tr('เลือกท่าตัวอย่าง', 'Choose a sample exercise') + '">' + HERO_EX.map(id => '<button class="pick" data-act="heroex" data-id="' + id + '" aria-pressed="false">' + esc(EXMAP[id].th) + '</button>').join('') + '</div></div>' +
  '</div></section>' +

  '<section class="sec" id="how"><div class="wrap"><h2>' + tr('เริ่มจากตัวคุณ ไม่ใช่โปรแกรมสำเร็จรูป', 'Built around you, not a ready-made program') + '</h2>' +
    '<ol class="steps">' +
    (web ? '<li><b>' + tr('เลือกโปรไฟล์', 'Choose a profile') + '</b><p>' + tr('สร้างโปรไฟล์ของคุณ หนึ่งเครื่องใช้ได้หลายคน แผนและประวัติแยกกัน', 'Create your profile. Several people can share one device, each with their own plan and history.') + '</p></li>' +
    '<li><b>' + tr('ตอบคำถาม', 'Answer questions') + '</b><p>' + tr('เพศ อายุ น้ำหนัก ส่วนสูง % ไขมัน ไลฟ์สไตล์ เป้าหมาย เวลาที่มี อุปกรณ์ที่บ้าน และข้อจำกัดด้านสุขภาพ', 'Sex, age, weight, height, body fat, lifestyle, goal, available time, equipment at home and health limits') + '</p></li>' +
    '<li><b>' + tr('ให้ Claude ของคุณวิเคราะห์', 'Let your Claude analyse') + '</b><p>' + (LINK_URL ? tr('ครั้งแรกกดเพิ่มตัวเชื่อมต่อใน Claude หลังจากนั้นแค่กดส่งข้อความที่เตรียมไว้ แผนจะกลับมาที่เว็บเอง', 'The first time, add the connector in Claude. After that, just send the message that is ready for you, and the plan comes back to this site by itself.') : tr('คัดลอกคำสั่งที่เว็บเตรียมไว้ไปวางใน Claude ที่เข้าสู่ระบบแล้ว จากนั้นคัดลอกคำตอบกลับมาวาง', 'Copy the request this site prepares, paste it into Claude while signed in, then copy the answer back here.')) + '</p></li>' :
    '<li><b>' + tr('เชื่อมต่อ Claude', 'Connect Claude') + '</b><p>' + tr('เปิดเว็บจาก claude.ai ระบบใช้บัญชี Claude ของคุณให้เอง ไม่ต้องตั้งรหัสผ่านใหม่', 'Open this site from claude.ai. It uses your Claude account, with no new password to set.') + '</p></li>' +
    '<li><b>' + tr('เข้าสู่ระบบ', 'Sign in') + '</b><p>' + tr('เลือกโปรไฟล์ของคุณหรือสร้างใหม่ หนึ่งบัญชีใช้ได้หลายคน แผนและประวัติแยกกัน', 'Choose your profile or create one. Several people can share one account, each with their own plan and history.') + '</p></li>' +
    '<li><b>' + tr('ตอบคำถามให้ AI วิเคราะห์', 'Answer questions for AI to analyse') + '</b><p>' + tr('เพศ อายุ น้ำหนัก ส่วนสูง % ไขมัน ไลฟ์สไตล์ เป้าหมาย เวลาที่มี อุปกรณ์ที่บ้าน และข้อจำกัดด้านสุขภาพ', 'Sex, age, weight, height, body fat, lifestyle, goal, available time, equipment at home and health limits') + '</p></li>') +
    '<li><b>' + tr('ฝึกตามแผนของคุณ', 'Train with your plan') + '</b><p>' + tr('เห็นว่าวันไหนฝึกท่าอะไร น้ำหนัก เซ็ต และจำนวนครั้งเท่าไร พร้อมภาพเคลื่อนไหว แล้ว Claude ทบทวนแผนจากผลจริงทุก 4 สัปดาห์', 'See which exercises to do each day, with weights, sets, reps and animations. Claude then reviews the plan from your real results every 4 weeks.') + '</p></li></ol></div></section>' +

  '<section class="sec alt"><div class="wrap feat"><div class="feat-t"><h2>' + tr('ตารางที่ใช้ได้จริงกับอุปกรณ์ของคุณ', 'A plan that really works with your equipment') + '</h2>' +
    '<p>' + tr('มีแค่เสื่อกับดัมเบลหนึ่งคู่ ก็ได้แผนที่เลือกเฉพาะท่าที่ทำได้ ถ้ามีบาร์โหนหรือฟิตเนสเต็มรูปแบบ แผนก็ยกระดับตามไปด้วย', 'With just a mat and a pair of dumbbells, you get a plan that uses only moves you can do. Add a pull-up bar or a full gym, and the plan steps up with you.') + '</p>' +
    '<ul class="ticks"><li>' + tr('เลือกจำนวนวันฝึก 2-6 วันต่อสัปดาห์', 'Choose 2-6 training days a week') + '</li><li>' + tr('ปรับตามประสบการณ์ อายุ และอาการบาดเจ็บ', 'Adapts to your experience, age and injuries') + '</li><li>' + tr('มีวอร์มอัพ คูลดาวน์ และวันพักครบ', 'Includes warm-ups, cool-downs and rest days') + '</li></ul></div>' +
    '<div class="feat-v"><div class="mock-h"><b>' + tr('วันพุธ: ช่วงบน', 'Wednesday: Upper body') + '</b><span class="pill s">' + tr('ตัวอย่าง', 'Example') + '</span></div><div class="exs">' +
    sampleEx('bench_press', 4, '8', 90, 1) + sampleEx('bent_over_row', 3, '10', 75, 2) + '</div></div></div></section>' +

  '<section class="sec" id="lib"><div class="wrap"><h2>' + tr('คลังท่าพร้อมอนิเมชัน', 'Animated exercise library') + '</h2><p class="lead">' + tr('กดที่ท่าเพื่อดูขั้นตอน เคล็ดลับ ข้อผิดพลาดที่พบบ่อย และเลื่อนดูช่วงกลางของการเคลื่อนไหวได้', 'Press an exercise to see the steps, tips and common mistakes, and slide through the middle of the movement.') + '</p>' +
    '<div id="libwrap">' + libGrid() + '</div></div></section>' +

  '<section class="sec alt"><div class="wrap feat rev"><div class="feat-t"><h2>' + tr('ติดตามได้นานหลายเดือนจนถึงเป้าหมาย', 'Track for months, all the way to your goal') + '</h2>' +
    '<p>' + tr('เส้นทางแสดงว่าคุณอยู่ตรงไหนระหว่างจุดเริ่มกับเป้าหมาย เทียบกับเวลาที่ผ่านไป และคาดการณ์วันถึงเป้าจากแนวโน้มจริงของน้ำหนัก', 'The route shows where you are between start and goal compared with the time that has passed, and predicts your finish date from your real weight trend.') + '</p>' +
    '<ul class="ticks"><li>' + tr('บันทึกน้ำหนัก % ไขมัน และรอบเอว', 'Log weight, body fat and waist') + '</li><li>' + tr('ปฏิทินความสม่ำเสมอและน้ำหนักที่ใช้ในแต่ละท่า', 'See a consistency calendar and the weight used for each exercise') + '</li><li>' + tr('ทบทวนแผนกับ Claude ทุกสี่สัปดาห์', 'Review the plan with Claude every four weeks') + '</li></ul></div>' +
    '<div class="feat-v"><div class="mock-h"><b>' + tr('เส้นทางสู่เป้าหมาย', 'Road to your goal') + '</b><span class="pill s">' + tr('ตัวอย่าง', 'Example') + '</span></div>' + sampleJourney() + '<p class="status on"><b>' + tr('เป็นไปตามแผน', 'On track') + '</b>' + tr(' ลงมาแล้ว 4.6 กก. จาก 10 กก.', ' Down 4.6 kg of 10 kg so far') + '</p></div></div></section>' +

  '<section class="sec" id="faq"><div class="wrap narrow"><h2>' + tr('คำถามที่พบบ่อย', 'Frequently asked questions') + '</h2>' +
    '<details><summary>' + tr('ไม่มีอุปกรณ์เลยใช้ได้ไหม', 'Can I use it with no equipment?') + '</summary><p>' + tr('ได้ ระบบเลือกท่าที่ใช้น้ำหนักตัว เช่น สควอต วิดพื้น แพลงก์ ลันจ์ และกลูทบริดจ์ เมื่อมีอุปกรณ์เพิ่ม แก้ข้อมูลแล้วสร้างแผนใหม่ได้', 'Yes. The app picks body-weight moves such as squats, push-ups, planks, lunges and glute bridges. When you get more equipment, edit your answers and make a new plan.') + '</p></details>' +
    '<details><summary>' + tr('ข้อมูลของฉันเก็บไว้ที่ไหน', 'Where is my data kept?') + '</summary><p>' + (web ? tr('โปรไฟล์ แผน และประวัติเก็บในเบราว์เซอร์ที่คุณใช้สร้าง ไม่ได้อยู่ในบัญชี Claude ถ้าเปิด "เชื่อมเครื่อง" ในหน้าโปรไฟล์ ข้อมูลจะเก็บบนเซิร์ฟเวอร์ของเว็บแบบเข้ารหัสด้วย และเห็นได้ทุกเครื่องที่มีรหัสของคุณ ', 'Your profile, plan and history are kept in the browser you used to create them, not in your Claude account. If you turn on “Link devices” on the profile page, your data is also kept, encrypted, on this site\'s server and is visible on every device that has your code. ') + (LINK_URL ? tr('เมื่อขอแผนผ่านตัวเชื่อมต่อ คำตอบของคุณจะพักที่เซิร์ฟเวอร์ของเว็บให้ Claude มาอ่าน และลบเมื่อได้ผลแล้วหรือครบ 1 ชั่วโมง ', 'When you ask for a plan through the connector, your answers wait on this site\'s server for Claude to read, and are deleted once the result arrives or after 1 hour. ') : tr('เว็บไม่ได้ส่งไปที่เซิร์ฟเวอร์ ', 'This site does not send them to a server. ')) + tr('ถ้าไม่ได้เชื่อมเครื่อง ข้อมูลจะไม่ตามไปเครื่องอื่น และจะหายถ้าล้างข้อมูลเบราว์เซอร์ ส่วนคำขอที่ส่งให้ Claude จะอยู่ในประวัติแชตของบัญชีคุณ', 'If you do not link devices, your data will not follow you to another device and will be lost if you clear your browser data. Requests you send to Claude stay in your account\'s chat history.') : tr('เก็บในบัญชี Claude ของคุณ แยกเป็นส่วนตัวต่อผู้ใช้ คนอื่นที่เปิดเว็บเดียวกันมองไม่เห็นโปรไฟล์หรือผลการฝึกของคุณ', 'It is kept in your Claude account, private to each user. Other people who open this site cannot see your profile or training results.')) + tr(' ลบโปรไฟล์ได้เองจากแท็บ "ร่างกายและอาหาร"', ' You can delete a profile yourself in the “Body and food” tab.') + '</p></details>' +
    (web ? '<details><summary>' + tr('ทำไมต้องใช้บัญชี Claude', 'Why do I need a Claude account?') + '</summary><p>' + tr('Claude เป็น AI ที่วิเคราะห์คำตอบและออกแบบแผน การใช้งานนับตามโควตาในบัญชีของคุณเอง เว็บนี้ไม่เห็นรหัสผ่านหรือบัญชีของคุณ และไม่ใช่ผลิตภัณฑ์ของ Anthropic ผู้พัฒนา Claude', 'Claude is the AI that analyses your answers and designs the plan. Usage counts toward your own account\'s limits. This site never sees your password or account, and it is not a product of Anthropic, the maker of Claude.') + '</p></details>' : '') +
    '<details><summary>' + tr('ใช้ร่วมกับคนในครอบครัวได้ไหม', 'Can my family use it too?') + '</summary><p>' + tr('ได้ ', 'Yes. ') + (web ? tr('หนึ่งเครื่อง', 'One device') : tr('หนึ่งบัญชี', 'One account')) + tr('มีได้หลายโปรไฟล์ สลับจากเมนูมุมขวาบน แต่ละโปรไฟล์มีแผนและประวัติแยกกัน', ' can hold several profiles. Switch between them from the menu at the top right. Each profile has its own plan and history.') + '</p></details>' +
    '<details><summary>' + tr('แผนนี้ปลอดภัยแค่ไหน', 'How safe is this plan?') + '</summary><p>' + tr('เป็นคำแนะนำทั่วไป ไม่ใช่คำแนะนำทางการแพทย์ ถ้ามีโรคหัวใจ ความดัน เบาหวาน ตั้งครรภ์ หรือผ่าตัดมาไม่นาน ระบบลดความหนักและเตือนให้ปรึกษาแพทย์ก่อนเริ่ม', 'It is general advice, not medical advice. If you have heart disease, high blood pressure or diabetes, are pregnant, or had surgery recently, the app lowers the intensity and reminds you to see a doctor before starting.') + '</p></details>' +
    '<details><summary>' + tr('ต้องบันทึกบ่อยแค่ไหน', 'How often do I need to log?') + '</summary><p>' + tr('ชั่งน้ำหนักสัปดาห์ละ 1-2 ครั้งและกด "ทำแล้ว" ที่ท่าที่ทำเสร็จก็พอ ข้อมูลครบ 3 จุดในช่วงหนึ่งสัปดาห์ขึ้นไป ระบบจะเริ่มคาดการณ์ให้', 'Weigh yourself 1-2 times a week and press “Mark as done” on the exercises you finish. With 3 entries over a week or more, the app starts to make predictions.') + '</p></details></div></section>' +

  '<section class="cta-band"><div class="wrap"><h2>' + tr('เริ่มจากคำถาม 3 นาที', 'Start with 3 minutes of questions') + '</h2>' + cta + '</div></section>';
}
