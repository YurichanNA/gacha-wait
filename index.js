const ctx = () => SillyTavern.getContext();
// [ชื่อ, สี, โอกาส %, ของในระดับนี้]
const TIERS = [
  ['ธรรมดา', '#9aa5b1', 60, ['🍬 ลูกอมรสนม', '🧦 ถุงเท้าข้างเดียว', '🍙 ข้าวปั้น', '🖇️ คลิปหนีบความหวัง', '🌱 ต้นอ่อน', '🧋 ชานมหวานน้อย']],
  ['หายาก', '#5aa9ff', 28, ['🎀 โบว์ของเขา', '🗝️ กุญแจห้องลับ', '🐈 แมวส้มจอมป่วน', '💌 จดหมายยังไม่ส่ง', '🧸 หมีกอดแน่น']],
  ['หายากมาก', '#b57bff', 10, ['🌙 เสี้ยวจันทร์', '🔮 ลูกแก้วรู้ใจ', '🦊 จิ้งจอกเก้าหาง', '💍 แหวนคำสัญญา']],
  ['ตำนาน', '#ffb627', 2, ['👑 มงกุฎจอมใจ', '🐉 มังกรจิ๋ว', '💘 ศรกามเทพ']],
];
const PITY = 30; // ครบจำนวนนี้โดยไม่ออกตำนาน จะการันตี
let hideTimer;
const state = () => (ctx().extensionSettings.gachaWait ??= { tickets: 3, pity: 0, got: {} });

function roll() {
  const s = state();
  if (s.tickets < 1) return null;
  s.tickets--;
  s.pity++;
  let r = Math.random() * 100;
  let tier = TIERS.findIndex((t) => (r -= t[2]) < 0);
  if (tier < 0) tier = 0;
  if (s.pity >= PITY) tier = TIERS.length - 1;
  if (tier === TIERS.length - 1) s.pity = 0;
  const list = TIERS[tier][3], item = list[Math.floor(Math.random() * list.length)];
  s.got[item] = (s.got[item] || 0) + 1;
  ctx().saveSettingsDebounced();
  return { item, tier, fresh: s.got[item] === 1 };
}

const status = () => `ตั๋ว ${state().tickets} ใบ · การันตีตำนานใน ${PITY - state().pity} ครั้ง`;

function open() {
  clearTimeout(hideTimer);
  if ($('#gw').length) return $('#gw small').text(status());
  $(document.documentElement).append(`<div id="gw"><button class="gw-ball" aria-label="หมุนกาชา"></button>
    <div class="gw-text" aria-live="polite"><div>แตะแคปซูลเพื่อสุ่ม</div><small>${status()}</small></div>
    <button class="gw-book" aria-label="สมุดสะสม">📖</button><button class="gw-x" aria-label="ปิด">✕</button></div>`);
}

function spin() {
  clearTimeout(hideTimer);
  const got = roll(), box = $('#gw');
  if (!got) return box.find('.gw-text div').text('ตั๋วหมดแล้ว ส่งข้อความเพื่อรับเพิ่ม');
  const [name, color] = TIERS[got.tier];
  const ball = box.find('.gw-ball').removeClass('spin').css('--gw', color);
  void ball[0].offsetWidth;
  ball.addClass('spin');
  box.find('.gw-text div').text(`${got.item} (${name})${got.fresh ? ' ใหม่!' : ''}`);
  box.find('small').text(status());
}

function book() {
  const s = state();
  const all = TIERS.flatMap(([, color, , list]) => list.map((item) => [item, color]));
  const cells = all.map(([item, color]) => {
    const [icon, ...name] = item.split(' '), n = s.got[item];
    return `<div class="gw-cell" style="--gw:${color}"><b>${n ? icon : '❔'}</b>${n ? `${name.join(' ')} ×${n}` : '???'}</div>`;
  }).join('');
  const have = all.filter(([item]) => s.got[item]).length;
  ctx().callGenericPopup(`<h3>สมุดสะสม ${have}/${all.length}</h3><p>${status()}</p><div class="gw-grid">${cells}</div>
    <small>โอกาสออก: ${TIERS.map((t) => `${t[0]} ${t[2]}%`).join(' · ')}</small>`,
    ctx().POPUP_TYPE.TEXT, '', { allowVerticalScrolling: true });
}

// ฝังสไตล์ไว้ในไฟล์นี้ เผื่อ style.css ไม่ถูกโหลด
const CSS = `
#gw{position:fixed;left:8px;right:8px;top:calc(60px + env(safe-area-inset-top,0px));bottom:auto;height:max-content;max-width:420px;margin:auto;z-index:31000;display:flex;align-items:center;gap:12px;padding:10px 12px;border-radius:40px 16px 16px 40px;background:var(--SmartThemeBlurTintColor,#2b2230);border:1px solid var(--SmartThemeBorderColor,#765);color:var(--SmartThemeBodyColor,#eee)}
.gw-ball{flex:none;width:52px;height:52px;padding:0;border-radius:50%;border:2px solid #fff;cursor:pointer;background:linear-gradient(var(--gw,#ff7fab) 0 48%,#fff 48% 100%)}
.gw-ball.spin{animation:gw .5s ease-in-out}
@keyframes gw{30%{transform:rotate(-30deg)}65%{transform:rotate(30deg) scale(1.12)}}
@media (prefers-reduced-motion:reduce){.gw-ball.spin{animation:none}}
.gw-text{flex:1;min-width:0;line-height:1.35}
.gw-x,.gw-book{background:none;border:0;color:inherit;font-size:20px;padding:6px;cursor:pointer}
.gw-grid{display:grid;grid-template-columns:repeat(4,1fr);gap:8px;margin:8px 0}
.gw-cell{border:2px solid var(--gw);border-radius:14px;padding:8px 2px;font-size:12px}
.gw-cell b{display:block;font-size:28px}
`;

jQuery(() => {
  const c = ctx();
  $('head').append(`<style>${CSS}</style>`);
  let waiting = false;
  $('#extensionsMenu').append('<div id="gw_open" class="list-group-item flex-container flexGap5 interactable" tabindex="0">🎰 <span>ตู้กาชา</span></div>');
  $('#gw_open').on('click', open);
  $(document).on('click', '.gw-ball', spin);
  $(document).on('click', '.gw-book', book);
  $(document).on('click', '.gw-x', () => $('#gw').remove());
  c.eventSource.on(c.eventTypes.GENERATION_STARTED, (type, opts, dryRun) => {
    if (dryRun || type === 'quiet') return;
    waiting = true;
    state().tickets++;
    c.saveSettingsDebounced();
    open();
  });
  const done = () => {
    if (!waiting) return;
    waiting = false;
    navigator.vibrate?.(150);
    $('#gw .gw-text div').append(' · บอทตอบแล้ว');
    hideTimer = setTimeout(() => $('#gw').remove(), 5000);
  };
  c.eventSource.on(c.eventTypes.GENERATION_ENDED, done);
  c.eventSource.on(c.eventTypes.GENERATION_STOPPED, done);
});
