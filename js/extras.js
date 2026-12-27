'use strict';
/* ============================================================
   Extras: calendar export (.ics) and voice coach.
   Loaded before app.js; uses app helpers only at call time.
   Inside claude.ai the page must declare the `downloads` and `tts`
   capabilities; elsewhere the browser's own features are used.
   ============================================================ */

/* ---------- calendar ---------- */
const icsEsc = s => String(s == null ? '' : s).replace(/\\/g, '\\\\').replace(/;/g, '\\;').replace(/,/g, '\\,').replace(/\r?\n/g, '\\n');

// RFC 5545: lines are at most 75 octets; never split a multi-byte (Thai) character
function icsFold(line) {
  const enc = new TextEncoder();
  let out = '', len = 0;
  for (const ch of line) {
    const n = enc.encode(ch).length;
    if (len + n > 75) { out += '\r\n '; len = 1; }
    out += ch; len += n;
  }
  return out;
}

// One weekly event per training day, from its next occurrence to the goal deadline.
// Times are "floating" (no time zone), so 18:00 stays 18:00 on the viewer's calendar.
function buildICS(P, time, today) {
  today = today || isoDate();
  let until = journey(P).deadline;
  if (until < addDays(today, 7)) until = addDays(today, 27); // deadline passed or about to: give 4 more weeks
  const day = s => s.replace(/-/g, '');
  const hm = /^\d\d:\d\d$/.test(time) ? time.replace(':', '') + '00' : '180000';
  const stamp = new Date().toISOString().replace(/[-:]/g, '').slice(0, 15) + 'Z';
  const monday = weekStart(parseISO(today));
  const L = ['BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//AI Fitness Coach//TH', 'CALSCALE:GREGORIAN'];
  let count = 0;
  P.plan.days.forEach((d, i) => {
    if (d.type !== 'strength' && d.type !== 'cardio') return;
    let first = addDays(monday, i);
    if (first < today) first = addDays(first, 7);
    if (first > until) return;
    const lines = d.exercises.map((e, n) => (n + 1) + '. ' + EXMAP[e.id].th + ' ' + doseLabel(e));
    if (d.cardio) lines.push('คาร์ดิโอ: ' + d.cardio);
    const min = d.minutes || P.form.minutes || 45;
    L.push('BEGIN:VEVENT', 'UID:' + P.pid + '-d' + i + '@ai-fitness-coach', 'DTSTAMP:' + stamp,
      'DTSTART:' + day(first) + 'T' + hm, 'DURATION:PT' + min + 'M',
      'RRULE:FREQ=WEEKLY;UNTIL=' + day(until) + 'T235959',
      'SUMMARY:' + icsEsc('ออกกำลังกาย: ' + d.title), 'DESCRIPTION:' + icsEsc(lines.join('\n')),
      'BEGIN:VALARM', 'ACTION:DISPLAY', 'DESCRIPTION:' + icsEsc(d.title), 'TRIGGER:-PT30M', 'END:VALARM',
      'END:VEVENT');
    count++;
  });
  L.push('END:VCALENDAR');
  return { text: L.map(icsFold).join('\r\n') + '\r\n', count: count, until: until };
}

function calendarModal() {
  openModal('<div class="modal-h"><h2 id="mt">บันทึกแผนลงปฏิทิน</h2><button class="btn-ghost sm" data-act="close">ปิด</button></div>' +
    '<p>ดาวน์โหลดไฟล์ .ics แล้วเปิดด้วย Google Calendar, Outlook หรือปฏิทินในมือถือ ระบบสร้างนัดซ้ำทุกสัปดาห์เฉพาะวันฝึก จนถึงวันครบกำหนดเป้าหมาย พร้อมเตือนก่อน 30 นาที</p>' +
    '<div class="field sub"><label for="cal_time">เวลาเริ่มฝึก</label><input id="cal_time" type="time" value="' + esc(lsGet('fit_time') || '18:00') + '"></div>' +
    '<div class="formbar sub"><button class="btn" data-act="dlcal">ดาวน์โหลดไฟล์ปฏิทิน</button></div>' +
    '<p class="hint sub">ถ้าแก้แผนภายหลัง ให้ลบนัดเดิมในปฏิทินก่อนนำเข้าใหม่ เพื่อไม่ให้ซ้ำกัน</p>');
}

async function downloadCalendar() {
  const P = curP(), time = $('#cal_time').value || '18:00';
  const cal = buildICS(P, time);
  if (!cal.count) { toast('แผนนี้ยังไม่มีวันฝึก'); return; }
  lsSet('fit_time', time);
  if (await saveFile('fitness-plan.ics', cal.text, 'text/calendar;charset=utf-8')) { closeModal(); toast('สร้างไฟล์ปฏิทินแล้ว ' + cal.count + ' วันฝึกต่อสัปดาห์ เปิดไฟล์เพื่อนำเข้าปฏิทิน', 6000); }
}
// true when the file was handed over; a "no" from the viewer is not an error
async function saveFile(filename, data, type) {
  try {
    if (window.claude && window.claude.use) {
      const dl = await withTimeout(useCap('downloads'), 8000);
      if (!dl) throw { code: 'unavailable' };
      await dl.save({ filename: filename, data: data });
    } else {
      const a = document.createElement('a');
      a.href = URL.createObjectURL(new Blob([data], { type: type }));
      a.download = filename;
      document.body.appendChild(a); a.click(); a.remove();
      setTimeout(() => URL.revokeObjectURL(a.href), 4000);
    }
    return true;
  } catch (e) {
    if (!e || e.code !== 'declined') toast('ดาวน์โหลดไม่สำเร็จในหน้านี้ ลองเปิดในเบราว์เซอร์บนคอมพิวเตอร์', 6000);
    return false;
  }
}

/* ---------- voice coach ---------- */
const Voice = {
  on: false, tts: null, run: 0, key: '',
  synth: () => window.speechSynthesis || null,
  async init() { // claude.ai voice, when the page has it
    if (!this.tts) this.tts = await withTimeout(useCap('tts'), 8000);
  },
  thaiVoice() {
    const s = this.synth();
    return s ? s.getVoices().find(v => /^th([-_]|$)/i.test(v.lang)) || null : null;
  },
  stop() {
    this.run++;
    if (this.tts) { try { this.tts.stop(); } catch (e) { /* nothing playing */ } }
    const s = this.synth(); if (s) s.cancel();
  },
  // lines: array of short sentences; a new call replaces whatever is being said
  say(lines) {
    if (!this.on) return;
    this.stop();
    const run = this.run;
    const native = () => {
      const s = this.synth(); if (!s || run !== this.run) return;
      const v = this.thaiVoice();
      lines.forEach(t => {
        const u = new SpeechSynthesisUtterance(t);
        u.lang = 'th-TH'; if (v) u.voice = v;
        s.speak(u);
      });
    };
    if (this.tts) this.tts.speak(lines.join('\n').slice(0, 2000), { language: 'th' }).catch(e => { if (e && (e.code === 'not_granted' || e.code === 'unavailable')) { this.tts = null; native(); } });
    else native();
  },
  async toggle() {
    this.on = !this.on;
    lsSet('fit_voice', this.on ? '1' : '0');
    if (!this.on) { this.stop(); return; }
    await this.init();
    const s = this.synth();
    if (!this.tts && !s) { this.on = false; toast('เบราว์เซอร์นี้ไม่รองรับเสียงพูด'); return; }
    // voices can load late: an empty list is not proof that Thai is missing
    if (!this.tts && s.getVoices().length && !this.thaiVoice()) toast('เครื่องนี้ยังไม่มีเสียงภาษาไทย ติดตั้งได้ในการตั้งค่าเสียงพูดของระบบ', 7000);
    this.key = '';
  }
};
Voice.on = lsGetSafe('fit_voice') === '1';
function lsGetSafe(k) { try { return localStorage.getItem(k); } catch (e) { return null; } }
if (Voice.on) setTimeout(() => Voice.init(), 0);
if (window.speechSynthesis) window.speechSynthesis.getVoices(); // start loading the voice list

// Called after each render: announce the active exercise when it changes, go quiet on leaving it.
function voiceSync() {
  const P = S.view === 'plan' && S.tab === 'plan' ? curP() : null;
  const d = P && P.plan.days[S.day];
  if (!d || !d.exercises.length) { if (Voice.key) { Voice.key = ''; Voice.stop(); } return; }
  const i = clamp(S.exIdx || 0, 0, d.exercises.length - 1), e = d.exercises[i];
  const key = [S.pid, S.day, i, e.id].join('|');
  if (key === Voice.key) return;
  Voice.key = key;
  Voice.say(['ท่าที่ ' + (i + 1) + ' ' + EXMAP[e.id].th, 'ใช้' + (loadLabel(e) || 'น้ำหนักตามแผน'), setsNow(e, journey(P)) + ' เซ็ต เซ็ตละ ' + repsLabel(e.reps), 'พัก ' + e.rest + ' วินาที']);
}
function voiceSteps() {
  const d = curP().plan.days[S.day], x = EXMAP[d.exercises[clamp(S.exIdx || 0, 0, d.exercises.length - 1)].id];
  if (!Voice.on) { toast('เปิดเสียงโค้ชก่อน'); return; }
  Voice.say([x.th].concat(x.steps));
}
