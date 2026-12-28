'use strict';
/* ============================================================
   Languages: Thai (written in the code) and English.
   tr('ไทย', 'English') returns the text for the language in use; put both next to each other wherever text is shown.
   Text about each exercise in English is in en.js.
   Some Thai text is also data and must stay Thai in the code and in saved plans: muscle and group names
   (show them with mus()) and reps such as '40 วินาที' or '10 ครั้ง/ข้าง' (show them with repsLabel()).
   Changing language reloads the page, so constants made at load time are always in the right language. Loads first.
   ============================================================ */
const LANG = (() => {
  let v = (/[?&]lang=(th|en)\b/.exec(location.search) || [])[1];
  if (!v) { try { v = localStorage.getItem('fit_lang'); } catch (e) { /* storage may be unavailable */ } }
  return v === 'en' ? 'en' : 'th';
})();
const LOCALE = LANG === 'en' ? 'en-GB' : 'th-TH';
const tr = (th, en) => (LANG === 'en' ? en : th);
const plural = (n, word) => (Number(n) === 1 ? word : word + 's');   // English only

const NAMES_EN = {
  // muscles
  'ต้นขาหน้า': 'Quads', 'ก้น': 'Glutes', 'ต้นขาหลัง': 'Hamstrings', 'แกนกลางลำตัว': 'Core', 'น่อง': 'Calves', 'กล้ามเนื้อเท้า': 'Foot muscles', 'หลังส่วนบน': 'Upper back', 'แขน': 'Arms',
  'หลังส่วนล่าง': 'Lower back', 'ปลายแขน': 'Forearms', 'อก': 'Chest', 'อกส่วนบน': 'Upper chest', 'ไหล่หน้า': 'Front shoulders', 'ไหล่': 'Shoulders', 'ไหล่หลัง': 'Rear shoulders', 'ไตรเซ็ปส์': 'Triceps',
  'กล้ามเนื้อปีก (Lats)': 'Lats', 'หลังส่วนกลาง': 'Mid back', 'ไบเซ็ปส์': 'Biceps', 'กล้ามเนื้อหน้าท้อง': 'Abs', 'หน้าท้องส่วนล่าง': 'Lower abs', 'กล้ามเนื้อท้องด้านข้าง': 'Obliques', 'กล้ามเนื้องอสะโพก': 'Hip flexors',
  'ระบบหัวใจและหลอดเลือด': 'Heart and lungs',
  // exercise groups
  'ทั้งหมด': 'All', 'ขา': 'Legs', 'ดัน': 'Push', 'ดึง': 'Pull', 'หลัง': 'Back', 'แกนกลาง': 'Core', 'คาร์ดิโอ': 'Cardio'
};
const mus = m => (LANG === 'en' && NAMES_EN[m]) || m;
const musList = a => a.map(mus).join(', ');

// reps are saved in Thai; English answers from Claude are turned into the same form, and back when shown
const repsEn = r => r.replace(/\s*วินาที/g, ' seconds').replace(/\s*นาที/g, ' minutes').replace(/\s*ครั้ง\s*(?:\/|ต่อ)\s*ข้าง/g, ' reps/side').replace(/\s*ครั้ง\s*(?:\/|ต่อ)\s*ขา/g, ' reps/leg').replace(/\s*ครั้ง/g, ' reps').replace(/\s*(?:\/|ต่อ)\s*ข้าง/g, ' per side').trim();
const repsTh = s => (/[a-z]/i.test(s) ? s.replace(/(\d+(?:\.\d+)?)\s*-?\s*min(?:ute)?s?\b\.?/i, (m, n) => Math.round(n * 60) + ' วินาที').replace(/(\d)\s*-?\s*s(?:ec(?:ond)?s?)?\b\.?/i, '$1 วินาที')
  .replace(/(\d)\s*(?:reps?|times)?\s*(?:\/|per|on each|each|a)\s*(?:side|leg|arm)s?\b/i, '$1 ครั้ง/ข้าง').replace(/(\d)\s*(?:reps?|times)\b\.?/i, '$1').trim() : s);

/* ---------- the parts of the page that are plain HTML ---------- */
document.documentElement.lang = LANG;
if (LANG === 'en') document.querySelectorAll('[data-en]').forEach(e => { if (e.tagName === 'META') e.content = e.dataset.en; else e.textContent = e.dataset.en; });
document.querySelectorAll('#lang button').forEach(b => b.setAttribute('aria-pressed', String(b.dataset.lang === LANG)));

/* ---------- changing language ---------- */
const MOVE_KEY = 'fit_move';
// what: where the user is now, so the reloaded page opens at the same place
function setLang(lang, what) {
  if (lang === LANG) return;
  let kept = false;
  try { localStorage.setItem('fit_lang', lang); kept = true; } catch (e) { /* the address carries it instead */ }
  try { sessionStorage.setItem(MOVE_KEY, JSON.stringify(what)); } catch (e) { /* opens at the first page */ }
  try {
    const u = new URL(location.href);
    u.searchParams.delete('lang'); if (!kept) u.searchParams.set('lang', lang);
    if (u.href !== location.href) history.replaceState(null, '', u);
  } catch (e) { /* the address cannot be changed in some frames */ }
  location.reload();
}
function takeMove() {
  try { const m = JSON.parse(sessionStorage.getItem(MOVE_KEY)); sessionStorage.removeItem(MOVE_KEY); return m; } catch (e) { return null; }
}
