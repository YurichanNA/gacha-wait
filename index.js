const ctx = () => SillyTavern.getContext();
// [ชื่อสถานที่, ไอคอนฉาก, ของที่ระลึก 4 ชิ้น, ของลิมิเต็ด]
const TRIPS = [
  ['ทางเดินดอกไม้', '🌸🌳⛲🌳🌸', ['🍡 ดังโงะ', '🪁 ว่าว', '📷 กล้องเก่า', '🎐 กระดิ่งลม'], '👗 เดรสกลีบดอก'],
  ['ชายหาดยามเย็น', '🌴🐚🌅⛵🌴', ['🐚 หอยสังข์', '🍧 น้ำแข็งไส', '🦀 เพื่อนปู', '🕶️ แว่นเท่'], '👒 หมวกคลื่นทะเล'],
  ['ตลาดกลางคืน', '🏮🍢🎪🍭🏮', ['🏮 โคมแดง', '🍢 โอเด้ง', '🎭 หน้ากาก', '🐠 ปลาทอง'], '🎀 โบว์แสงดาว'],
  ['เมืองหิมะ', '🌲⛄🏠❄️🌲', ['🧣 ผ้าพันคอ', '☕ โกโก้อุ่น', '⛄ ตุ๊กตาหิมะ', '🔔 กระพรวน'], '🧥 เสื้อคลุมปุย'],
];
const COST = 20;
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const pick = (a) => a[Math.floor(Math.random() * a.length)];
let page = null, view = 'board', busy = false, timer, note = 'แตะกลีบดอกที่ร่วงลงมาเพื่อเก็บ';

function board(n) {
  const [, , things, limited] = TRIPS[n % TRIPS.length];
  const list = [limited, ...things, '🌸 30', '🌸 30', '🌸 30', '🌸 60', '🌸 60', '🌸 120', '🧩 โปสการ์ด', '🧩 โปสการ์ด', '🧩 โปสการ์ด', '🎟️ สุ่มฟรี', '🎟️ สุ่มฟรี'];
  for (let i = list.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [list[i], list[j]] = [list[j], list[i]];
  }
  return list.map((item) => ({ item, done: false }));
}
const state = () => (ctx().extensionSettings.gachaTrip ??= { petals: 100, free: 1, trip: 0, board: board(0), got: {} });
const save = () => ctx().saveSettingsDebounced();

function render() {
  const s = state(), [name, scene] = TRIPS[s.trip % TRIPS.length];
  const g = $('#gt');
  g.find('.gt-title').text(`รอบ ${s.trip + 1} · ${name}`);
  const p = page ?? s.trip % TRIPS.length;
  const seen = s.trip >= p;
  const pieces = s.trip >= TRIPS.length || p < s.trip ? 3 : s.board.filter((c) => c.done && c.item.startsWith('🧩')).length;
  g.find('.gt-place').text(seen ? TRIPS[p][0] : '???');
  g.find('.gt-land').text(seen ? TRIPS[p][1] : '🔒');
  g.find('.gt-cover i').each((i, el) => $(el).toggleClass('off', seen && i < pieces));
  g.find('.gt-dots').text(TRIPS.map((t, i) => (i === p ? '●' : '○')).join(' '));
  g.find('.gt-limit').text(`${s.got[TRIPS[p][3]] ? '✅' : 'LIMITED'} ${TRIPS[p][3]}`);
  g.find('.gt-wallet').text(`🌸 ${s.petals}  🎟️ ${s.free}`);
  g.find('.gt-note').text(note);
  if (view === 'album') {
    const cells = TRIPS.flatMap((t) => [...t[2], t[3]]).map((item) => {
      const [icon, ...n] = item.split(' ');
      return `<div class="gt-cell ${s.got[item] ? '' : 'lock'}"><b>${s.got[item] ? icon : '❔'}</b>${s.got[item] ? n.join(' ') : '???'}</div>`;
    });
    g.find('.gt-grid').html(cells.join(''));
  } else if (view === 'shop') {
    const t = TRIPS[s.trip % TRIPS.length];
    g.find('.gt-grid').html([...t[2], t[3]].map((item, i) => {
      const [icon, ...n] = item.split(' ');
      return `<button class="gt-cell gt-buy ${s.got[item] ? 'done' : ''}" data-item="${item}" data-cost="${i === 4 ? 460 : 150}"><b>${icon}</b>${n.join(' ')}<small>🌸 ${i === 4 ? 460 : 150}</small></button>`;
    }).join(''));
  } else {
    g.find('.gt-grid').html(s.board.map((c, i) => {
      const [icon, ...n] = c.item.split(' ');
      return `<div class="gt-cell ${c.done ? 'done' : ''}" data-i="${i}"><b>${icon}</b>${n.join(' ')}</div>`;
    }).join(''));
  }
  g.find('.gt-draw').prop('disabled', busy).toggle(view === 'board');
  g.find('.gt-tab[data-v="album"]').text(view === 'album' ? '🎲 กลับไปสุ่ม' : '📖 สมุดสะสม');
  g.find('.gt-tab[data-v="shop"]').text(view === 'shop' ? '🎲 กลับไปสุ่ม' : '🎁 แลกของขวัญ');
  adventure();
}

// สุ่มจากช่องที่เหลือ: ไฟวิ่งแล้วค่อย ๆ หยุด
async function draw() {
  const s = state();
  const left = s.board.map((c, i) => i).filter((i) => !s.board[i].done);
  if (!s.free && s.petals < COST) { note = 'กลีบไม่พอ เก็บที่ร่วงในฉากก่อนนะ'; return render(); }
  busy = true;
  page = null;
  if (s.free) s.free--; else s.petals -= COST;
  const win = pick(left), prize = s.board[win];
  prize.done = true;
  // จ่ายรางวัลและบันทึกก่อนเล่นแอนิเมชัน ปิดกลางทางของจะไม่หาย
  const [icon, rest] = prize.item.split(' ');
  if (icon === '🌸') s.petals += Number(rest);
  else if (icon === '🎟️') s.free++;
  else if (icon !== '🧩') s.got[prize.item] = true;
  const cleared = s.board.every((c) => c.done);
  save();
  $('#gt .gt-draw').prop('disabled', true);
  for (let k = 0; k < 14; k++) {
    $('#gt .gt-cell').removeClass('hot').filter(`[data-i="${k === 13 ? win : pick(left)}"]`).addClass('hot');
    await sleep(50 + k * k * 1.5);
  }
  await sleep(350);
  note = `ได้ ${prize.item}!`;
  if (cleared) {
    s.trip++;
    s.board = board(s.trip);
    s.petals += 100;
    note = 'ครบกระดานแล้ว! รับ 🌸 100 ออกเดินทางที่ใหม่';
    save();
  }
  busy = false;
  render();
}

// ส่งแมวออกผจญภัย: นับเวลาจริง ปิดหน้าต่างไปก็ยังเดินต่อ
function adventure() {
  const s = state(), left = Math.ceil(((s.back || 0) - Date.now()) / 1000);
  $('#gt .gt-go').text(!s.back ? '🎒 ส่งเหมียวไปเที่ยว (90 วิ)' : left > 0 ? `🐾 กำลังเดินทาง… ${left} วิ` : '🎁 เหมียวกลับมาแล้ว! รับของฝาก');
  $('#gt .gt-pet').toggle(left <= 0);
}

function go() {
  const s = state();
  if (!s.back) s.back = Date.now() + 90000;
  else if (Date.now() >= s.back) {
    const gain = 30 + Math.floor(Math.random() * 51), ticket = Math.random() < 0.25;
    s.petals += gain;
    if (ticket) s.free++;
    s.back = 0;
    note = `ของฝากจากเหมียว: 🌸 ${gain}${ticket ? ' + 🎟️ 1' : ''}`;
  }
  save();
  render();
}

function pet() {
  note = pick(['เหมียว~ 💕', 'ครืด ครืด… 😽', 'ขอขนมหน่อย 🐟', 'ลูบตรงคางอีกสิ ✨']);
  $('#gt .gt-note').text(note);
  $('<span class="gt-heart">💗</span>').css('left', this.style.left || getComputedStyle(this).left)
    .on('animationend', function () { $(this).remove(); }).appendTo('#gt .gt-sky');
}

function buy() {
  const s = state(), { item, cost } = this.dataset;
  if (s.got[item]) return;
  if (s.petals < +cost) note = 'กลีบยังไม่พอแลกนะ';
  else {
    s.petals -= +cost;
    s.got[item] = true;
    note = `แลกได้ ${item}!`;
    save();
  }
  render();
}

function petal() {
  const sky = $('#gt .gt-sky');
  if (!sky.length) return clearInterval(timer);
  adventure();
  if (document.hidden || sky.find('.gt-petal').length > 6) return;
  const gold = Math.random() < 0.08;
  $(`<button class="gt-petal" aria-label="เก็บกลีบดอก">${gold ? '🌟' : '🌸'}</button>`)
    .css('left', `${5 + Math.random() * 82}%`)
    .on('pointerdown', function () {
      state().petals += gold ? 30 : 5;
      save();
      $(this).remove();
      $('#gt .gt-wallet').text(`🌸 ${state().petals}  🎟️ ${state().free}`);
    })
    .on('animationend', function () { $(this).remove(); })
    .appendTo(sky);
}

function open() {
  if ($('#gt').length) return;
  $(document.documentElement).append(`<div id="gt">
    <div class="gt-head"><b class="gt-title"></b><span class="gt-wallet"></span><button class="gt-x" aria-label="ปิด">✕</button></div>
    <div class="gt-book">
      <div class="gt-nav"><button class="gt-arrow" data-d="-1" aria-label="ก่อนหน้า">❮</button><b class="gt-place"></b><button class="gt-arrow" data-d="1" aria-label="ถัดไป">❯</button></div>
      <div class="gt-sky"><div class="gt-cover"><i></i><i></i><i></i></div><div class="gt-land"></div><button class="gt-pet" aria-label="ลูบแมว">🐈</button></div>
      <div class="gt-dots"></div><div class="gt-limit"></div>
      <button class="gt-go"></button>
    </div>
    <div class="gt-note" aria-live="polite"></div>
    <div class="gt-grid"></div>
    <button class="gt-draw">🎲 สุ่ม (ฟรี หรือ 🌸 ${COST})</button>
    <div class="gt-tabs"><button class="gt-tab" data-v="album"></button><button class="gt-tab" data-v="shop"></button></div></div>`);
  $('#gt .gt-x').on('click', () => { $('#gt').remove(); clearInterval(timer); });
  $('#gt .gt-draw').on('click', () => { if (!busy) draw(); });
  $('#gt .gt-tab').on('click', function () { if (!busy) { view = view === this.dataset.v ? 'board' : this.dataset.v; render(); } });
  $('#gt .gt-arrow').on('click', function () { if (busy) return; page = ((page ?? state().trip % TRIPS.length) + +this.dataset.d + TRIPS.length) % TRIPS.length; render(); });
  $('#gt .gt-go').on('click', go);
  $('#gt .gt-pet').on('click', pet);
  $('#gt').on('click', '.gt-buy', buy);
  page = null;
  clearInterval(timer);
  timer = setInterval(petal, 800);
  render();
}

const CSS = `
#gt{position:fixed;left:8px;right:8px;top:calc(48px + env(safe-area-inset-top,0px));height:max-content;max-height:calc(100dvh - 130px);overflow-y:auto;max-width:400px;margin:auto;z-index:31000;box-sizing:border-box;padding:10px;border-radius:22px;text-align:center;background:var(--SmartThemeBlurTintColor,#2b2230);border:3px double var(--SmartThemeQuoteColor,#d9a0b5);color:var(--SmartThemeBodyColor,#eee)}
#gt button{color:inherit;cursor:pointer}
.gt-head{display:flex;align-items:center;justify-content:space-between;gap:6px;font-size:14px;white-space:pre}
.gt-x{background:none;border:0;font-size:20px}
.gt-sky{position:relative;height:130px;overflow:hidden;margin:6px 0;border-radius:16px;border:1px solid var(--SmartThemeBorderColor,#765);background:linear-gradient(color-mix(in srgb,var(--SmartThemeQuoteColor,#d9a0b5) 45%,transparent),transparent)}
.gt-land{position:absolute;bottom:6px;width:100%;font-size:32px;letter-spacing:10px;white-space:nowrap}
.gt-pet{position:absolute;bottom:0;font-size:36px;animation:gt-walk 9s linear infinite alternate}
@keyframes gt-walk{from{left:4%;transform:scaleX(-1)}49%{transform:scaleX(-1)}50%{transform:scaleX(1)}to{left:84%}}
#gt .gt-petal{position:absolute;top:-30px;background:none;border:0;padding:6px;font-size:26px;animation:gt-fall 4s linear forwards}
@keyframes gt-fall{to{top:130px;rotate:220deg}}
.gt-note{font-size:13px;min-height:1.4em}
.gt-grid{display:grid;grid-template-columns:repeat(4,1fr);gap:6px;margin:6px 0}
.gt-cell{aspect-ratio:1;display:flex;flex-direction:column;justify-content:center;font-size:10px;line-height:1.2;border-radius:12px;background:color-mix(in srgb,var(--SmartThemeQuoteColor,#d9a0b5) 18%,transparent);border:2px solid transparent}
.gt-cell b{font-size:24px}
.gt-cell.done,.gt-cell.lock{opacity:.35}
.gt-cell.done b::after{content:'✔';font-size:14px}
.gt-cell.hot{border-color:var(--SmartThemeQuoteColor,#d9a0b5);transform:scale(1.08);opacity:1}
#gt .gt-draw,#gt .gt-tab,#gt .gt-go{width:100%;margin-top:6px;padding:10px;border-radius:24px;border:1px solid var(--SmartThemeQuoteColor,#d9a0b5);background:transparent}
#gt .gt-draw{background:color-mix(in srgb,var(--SmartThemeQuoteColor,#d9a0b5) 40%,transparent)}
.gt-book{position:relative;margin:8px 0;padding:8px 8px 8px 20px;border-radius:16px;border:2px solid var(--SmartThemeQuoteColor,#d9a0b5)}
.gt-book::before{content:'';position:absolute;left:-7px;top:12px;bottom:12px;width:18px;background:repeating-linear-gradient(transparent 0 9px,var(--SmartThemeBodyColor,#eee) 9px 14px,transparent 14px 20px);opacity:.7}
.gt-nav{display:flex;justify-content:space-between;align-items:center}
.gt-arrow{background:none;border:0;font-size:22px}
.gt-cover{position:absolute;inset:0;display:flex;z-index:1;pointer-events:none}
.gt-cover i{flex:1;background:var(--SmartThemeBlurTintColor,#2b2230);opacity:.75;border-right:1px dashed var(--SmartThemeQuoteColor,#d9a0b5);transition:opacity .6s}
.gt-cover i.off{opacity:0}
#gt .gt-pet{z-index:2;background:none;border:0;padding:0}
#gt .gt-petal{z-index:3}
.gt-heart{position:absolute;bottom:36px;z-index:3;font-size:22px;animation:gt-up 1s ease-out forwards}
@keyframes gt-up{to{translate:0 -60px;opacity:0}}
.gt-dots,.gt-limit{font-size:12px;margin:3px 0}
.gt-tabs{display:flex;gap:6px}
#gt .gt-buy{padding:0;background:color-mix(in srgb,var(--SmartThemeQuoteColor,#d9a0b5) 18%,transparent)}
`;

jQuery(() => {
  const c = ctx();
  let waiting = false;
  $('head').append(`<style>${CSS}</style>`);
  $('#extensionsMenu').append('<div id="gt_open" class="list-group-item flex-container flexGap5 interactable" tabindex="0">🎰 <span>ตู้กาชา</span></div>');
  $('#gt_open').on('click', () => setTimeout(open, 50));
  c.eventSource.on(c.eventTypes.GENERATION_STARTED, (type, opts, dryRun) => {
    if (dryRun || type === 'quiet') return;
    waiting = true;
    state().petals += 40;
    save();
    note = 'ระหว่างรอบอท เก็บกลีบดอกกัน (รับแล้ว 🌸 40)';
    open();
    render();
  });
  const done = () => {
    if (!waiting) return;
    waiting = false;
    note = '💌 บอทตอบแล้ว! กด ✕ เพื่อกลับไปอ่าน';
    navigator.vibrate?.(150);
    $('#gt .gt-note').text(note);
  };
  c.eventSource.on(c.eventTypes.GENERATION_ENDED, done);
  c.eventSource.on(c.eventTypes.GENERATION_STOPPED, done);
});
