const DEFAULT_SHEETS_URL = 'https://coop8-api.p02365.workers.dev';
const PROMPTPAY_ID = '0812345678'; // เปลี่ยนเป็นเบอร์พร้อมเพย์จริงของสหกรณ์ได้ที่นี่

/**
 * สร้างเสียง "ติ๊ด" สั้นๆ หลังสแกนบาร์โค้ดสำเร็จ (ไม่ต้องใช้ไฟล์ MP3)
 */
function playScanBeep() {
  try {
    const AudioCtx = window.AudioContext || window.webkitAudioContext;
    if (!AudioCtx) return;
    const ctx = new AudioCtx();
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(1200, ctx.currentTime);
    gain.gain.setValueAtTime(0.15, ctx.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + 0.12);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start();
    osc.stop(ctx.currentTime + 0.12);
  } catch (err) {
    console.warn('Audio beep unavailable:', err);
  }
}

/**
 * แสดงหน้าต่างยืนยันก่อนลบข้อมูล (Custom Modal แทนการใช้ window.confirm)
 * คืนค่า Promise<boolean> (true = กดยืนยัน, false = ยกเลิก)
 */
function confirmActionModal(title, message) {
  return new Promise((resolve) => {
    let modal = document.getElementById('coop-confirm-modal');
    if (!modal) {
      modal = document.createElement('div');
      modal.id = 'coop-confirm-modal';
      modal.className = 'hidden fixed inset-0 z-[60] flex items-center justify-center bg-slate-900/60 backdrop-blur-sm p-4';
      modal.innerHTML = `
        <div class="bg-white rounded-3xl max-w-sm w-full p-6 shadow-2xl space-y-4 text-center">
          <div class="w-12 h-12 mx-auto rounded-2xl bg-rose-100 text-rose-600 flex items-center justify-center text-2xl">⚠️</div>
          <h3 id="coop-confirm-title" class="font-heading font-bold text-lg text-slate-800">ยืนยันการทำรายการ</h3>
          <p id="coop-confirm-msg" class="text-sm text-slate-600"></p>
          <div class="grid grid-cols-2 gap-2 pt-2">
            <button type="button" id="coop-confirm-cancel" class="py-2.5 rounded-xl bg-slate-200 hover:bg-slate-300 text-slate-700 font-heading font-medium text-sm transition">ยกเลิก</button>
            <button type="button" id="coop-confirm-ok" class="py-2.5 rounded-xl bg-rose-600 hover:bg-rose-700 text-white font-heading font-semibold text-sm shadow transition">ยืนยันลบ</button>
          </div>
        </div>
      `;
      document.body.appendChild(modal);
    }
    document.getElementById('coop-confirm-title').textContent = title || 'ยืนยันการลบข้อมูล';
    document.getElementById('coop-confirm-msg').textContent = message || 'ต้องการลบรายการนี้ใช่หรือไม่? (ไม่สามารถกู้คืนได้)';
    modal.classList.remove('hidden');

    const cleanup = (result) => {
      modal.classList.add('hidden');
      okBtn.onclick = null;
      cancelBtn.onclick = null;
      resolve(result);
    };
    const okBtn = document.getElementById('coop-confirm-ok');
    const cancelBtn = document.getElementById('coop-confirm-cancel');
    okBtn.onclick = () => cleanup(true);
    cancelBtn.onclick = () => cleanup(false);
  });
}

let sheetsUrl = localStorage.getItem('coop_sheets_url') || DEFAULT_SHEETS_URL;
let currentUser = JSON.parse(localStorage.getItem('coop_user') || 'null');
let transactions = JSON.parse(localStorage.getItem('coop_tx') || '[]');
let shares = JSON.parse(localStorage.getItem('coop_shares') || '[]');
let inventory = JSON.parse(localStorage.getItem('coop_inventory') || '[]');
let inventoryLots = JSON.parse(localStorage.getItem('coop_inventory_lots') || '[]');
let users = JSON.parse(localStorage.getItem('coop_users') || '[]');

let marketingChart = null;
let categoryChart = null;
let shareChart = null;
let topProductsChart = null;
let html5QrCode = null;
let isScannerRunning = false;
let lastScannedCode = '';
let lastScannedCount = 0;
let barcodeMap = JSON.parse(localStorage.getItem('coop_barcode_map') || '{}');
let editingTxIndex = null;
let editingShareIndex = null;
let editingInvIndex = null;
let posCart = [];
let posHeldBills = JSON.parse(localStorage.getItem('coop_pos_held_bills') || '[]');
let posStartingCash = Number(localStorage.getItem('coop_pos_starting_cash_' + todayStr()) || 0);
let posQrCode = null;
let isPosScannerRunning = false;
let posLastCode = '';
let posLastCount = 0;
let posManualArmed = false;
let posPaymentMethod = 'cash';
let customerDisplayWin = null;
const posBroadcast = (typeof BroadcastChannel !== 'undefined') ? new BroadcastChannel('coop8_pos_display') : null;

function buildPromptPayQrUrl(amount) {
  const cleanId = String(PROMPTPAY_ID || '').replace(/\D/g, '');
  const amt = (Number(amount) || 0).toFixed(2);
  if (!cleanId) return 'https://placehold.co/240x240/f1f5f9/334155?text=Set+PromptPay';
  return `https://promptpay.io/${cleanId}/${amt}.png`;
}

function broadcastCustomerDisplay(extra = {}) {
  const total = posCart.reduce((s, c) => s + (c.qty * c.price), 0);
  const payload = {
    cart: posCart,
    total,
    paymentMethod: posPaymentMethod,
    qrUrl: buildPromptPayQrUrl(total),
    updatedAt: Date.now(),
    ...extra
  };
  if (posBroadcast) {
    try { posBroadcast.postMessage(payload); } catch (err) { console.error(err); }
  }
  if (customerDisplayWin && !customerDisplayWin.closed) {
    try { customerDisplayWin.postMessage(payload, '*'); } catch (err) { console.error(err); }
  }
}

function openPosQrModal() {
  const total = posCart.reduce((s, c) => s + (c.qty * c.price), 0);
  if (total <= 0) {
    showToast('กรุณาเพิ่มสินค้าลงตะกร้าก่อนแสดง QR', true);
    return;
  }
  document.getElementById('pos-qr-modal-total').textContent = fmtMoney(total);
  document.getElementById('pos-qr-modal-img').src = buildPromptPayQrUrl(total);
  document.getElementById('pos-qr-modal').classList.remove('hidden');
  broadcastCustomerDisplay();
}

function closePosQrModal() {
  const modal = document.getElementById('pos-qr-modal');
  if (modal) modal.classList.add('hidden');
}

function openCustomerDisplay() {
  if (customerDisplayWin && !customerDisplayWin.closed) {
    customerDisplayWin.focus();
    broadcastCustomerDisplay();
    return;
  }
  customerDisplayWin = window.open('', 'coop8_customer_display', 'width=960,height=640');
  if (!customerDisplayWin) {
    showToast('เบราว์เซอร์บล็อกหน้าต่างใหม่ กรุณาอนุญาต Pop-up', true);
    return;
  }
  const html = `<!DOCTYPE html>
  <html lang="th">
  <head>
    <meta charset="UTF-8" />
    <meta name="viewport" content="width=device-width, initial-scale=1.0" />
    <title>จอฝั่งลูกค้า - สหกรณ์ชั้น 8</title>
    <script src="https://cdn.tailwindcss.com"><\/script>
    <link href="https://fonts.googleapis.com/css2?family=Noto+Sans+Thai:wght@400;600;700&family=Prompt:wght@600;700&display=swap" rel="stylesheet" />
    <style>body{font-family:'Noto Sans Thai',sans-serif;background:linear-gradient(135deg,#064e3b,#065f46,#022c22);min-height:100vh;}.font-heading{font-family:'Prompt',sans-serif;}</style>
  </head>
  <body class="p-6 text-slate-800 flex items-center justify-center relative">
    <!-- ปุ่มขยายเต็มจอ (Fullscreen) -->
    <button id="fs-btn" onclick="toggleFullscreen()" class="fixed top-4 right-4 z-50 px-3.5 py-2 rounded-xl bg-white/20 hover:bg-white/30 text-white text-xs font-heading font-semibold backdrop-blur border border-white/25 transition cursor-pointer">
      ⛶ ขยายเต็มจอ
    </button>

    <!-- หน้าจอแสดงรายการสินค้า & QR พร้อมเพย์ -->
    <div id="cust-main-card" class="w-full max-w-5xl bg-white/95 rounded-3xl shadow-2xl overflow-hidden grid grid-cols-1 md:grid-cols-5 min-h-[520px]">
      <div class="md:col-span-3 p-6 flex flex-col justify-between border-b md:border-b-0 md:border-r border-slate-200">
        <div>
          <div class="flex items-center justify-between gap-3 pb-4 border-b border-slate-200">
            <div class="flex items-center gap-3">
              <div class="w-11 h-11 rounded-2xl bg-emerald-700 text-white flex items-center justify-center text-2xl">🏦</div>
              <div>
                <h1 class="font-heading font-bold text-xl text-slate-800">สหกรณ์ชั้น 8</h1>
                <p class="text-xs text-slate-500">รายการสินค้าของคุณ</p>
              </div>
            </div>
            <div id="cust-item-count" class="px-3.5 py-1.5 rounded-full bg-emerald-50 border border-emerald-200 text-emerald-800 font-heading font-bold text-sm">
              รวม 0 ชิ้น
            </div>
          </div>
          <div id="cust-items" class="divide-y divide-slate-200 mt-3 max-h-[320px] overflow-y-auto">
            <div class="py-12 text-center text-slate-400 text-lg">ยินดีต้อนรับครับ กำลังรอรายการสินค้า...</div>
          </div>
        </div>
        <div class="pt-4 border-t border-slate-200 flex items-end justify-between">
          <span class="font-heading font-bold text-lg text-slate-600">ยอดรวมสุทธิ</span>
          <span id="cust-total" class="font-heading font-bold text-4xl text-emerald-700">฿0.00</span>
        </div>
      </div>
      <div class="md:col-span-2 p-6 bg-slate-50 flex flex-col items-center justify-center text-center">
        <div id="cust-qr-wrap" class="hidden space-y-3">
          <span class="inline-block px-3 py-1 rounded-full bg-sky-100 text-sky-800 text-xs font-heading font-semibold">📱 สแกนจ่ายพร้อมเพย์</span>
          <img id="cust-qr-img" src="" class="w-60 h-60 mx-auto rounded-2xl border border-slate-200 bg-white p-2 shadow" />
          <p class="text-xs text-slate-500">ยอดเงินถูกล็อกตามรายการอัตโนมัติ</p>
        </div>
        <div id="cust-wait-wrap" class="space-y-2 text-slate-500">
          <div class="text-5xl">🛍️</div>
          <p class="font-heading font-semibold text-lg text-slate-700">ขอบคุณที่อุดหนุนครับ</p>
          <p class="text-xs">เมื่อเลือกชำระแบบโอน QR พร้อมเพย์จะแสดงที่นี่</p>
        </div>
      </div>
    </div>

    <!-- หน้าจอ "ขอบคุณ & เงินทอน" หลังคิดเงินเสร็จ -->
    <div id="cust-thankyou-card" class="hidden w-full max-w-3xl bg-white/95 rounded-3xl shadow-2xl p-10 text-center space-y-5">
      <div class="w-24 h-24 mx-auto rounded-full bg-emerald-100 text-emerald-600 flex items-center justify-center text-5xl">✅</div>
      <div>
        <h2 class="font-heading font-bold text-3xl text-slate-800">ชำระเงินเรียบร้อย!</h2>
        <p class="text-lg text-emerald-700 font-medium mt-1">ขอบคุณที่อุดหนุนสหกรณ์ชั้น 8 ครับ ❤️</p>
      </div>
      <div class="max-w-md mx-auto p-5 rounded-2xl bg-slate-50 border border-slate-200 space-y-3 text-base">
        <div class="flex justify-between items-center">
          <span class="text-slate-500">ยอดชำระรวม</span>
          <span id="ty-total" class="font-heading font-bold text-xl text-slate-800">฿0.00</span>
        </div>
        <div id="ty-cash-row" class="hidden space-y-2 pt-2 border-t border-slate-200">
          <div class="flex justify-between items-center">
            <span class="text-slate-500">รับเงินสด</span>
            <span id="ty-received" class="font-semibold text-slate-700">฿0.00</span>
          </div>
          <div class="flex justify-between items-center pt-1">
            <span class="font-heading font-bold text-lg text-emerald-800">เงินทอน</span>
            <span id="ty-change" class="font-heading font-bold text-3xl text-emerald-700">฿0.00</span>
          </div>
        </div>
        <div id="ty-transfer-row" class="hidden pt-2 border-t border-slate-200 text-sky-700 font-heading font-semibold">
          📱 ชำระด้วยการโอน / พร้อมเพย์เรียบร้อยแล้ว
        </div>
      </div>
    </div>

    <script>
      let tyTimer = null;
      function toggleFullscreen() {
        const btn = document.getElementById('fs-btn');
        if (!document.fullscreenElement) {
          document.documentElement.requestFullscreen().then(() => {
            if (btn) btn.textContent = '🗗 ออกจากเต็มจอ';
          }).catch(() => {});
        } else {
          document.exitFullscreen().then(() => {
            if (btn) btn.textContent = '⛶ ขยายเต็มจอ';
          }).catch(() => {});
        }
      }
      document.addEventListener('fullscreenchange', () => {
        const btn = document.getElementById('fs-btn');
        if (btn) btn.textContent = document.fullscreenElement ? '🗗 ออกจากเต็มจอ' : '⛶ ขยายเต็มจอ';
      });

      function renderCustomerScreen(data) {
        if (!data) return;
        const fmt = (n) => '฿' + (Number(n)||0).toLocaleString('th-TH',{minimumFractionDigits:2,maximumFractionDigits:2});
        const mainCard = document.getElementById('cust-main-card');
        const tyCard = document.getElementById('cust-thankyou-card');

        if (data.status === 'thankyou') {
          clearTimeout(tyTimer);
          document.getElementById('ty-total').textContent = fmt(data.paidTotal || 0);
          const cashRow = document.getElementById('ty-cash-row');
          const trRow = document.getElementById('ty-transfer-row');
          if (data.paidMethod === 'transfer') {
            cashRow.classList.add('hidden');
            trRow.classList.remove('hidden');
          } else {
            trRow.classList.add('hidden');
            if ((Number(data.received) || 0) > 0) {
              document.getElementById('ty-received').textContent = fmt(data.received);
              document.getElementById('ty-change').textContent = fmt(data.change || 0);
              cashRow.classList.remove('hidden');
            } else {
              cashRow.classList.add('hidden');
            }
          }
          mainCard.classList.add('hidden');
          tyCard.classList.remove('hidden');
          tyTimer = setTimeout(() => {
            tyCard.classList.add('hidden');
            mainCard.classList.remove('hidden');
          }, 4000);
          return;
        }

        if (Array.isArray(data.cart) && data.cart.length > 0) {
          clearTimeout(tyTimer);
          tyCard.classList.add('hidden');
          mainCard.classList.remove('hidden');
        }

        const itemsEl = document.getElementById('cust-items');
        const totalEl = document.getElementById('cust-total');
        const countEl = document.getElementById('cust-item-count');
        const qrWrap = document.getElementById('cust-qr-wrap');
        const waitWrap = document.getElementById('cust-wait-wrap');
        const qrImg = document.getElementById('cust-qr-img');
        const cart = Array.isArray(data.cart) ? data.cart : [];
        const totalQty = cart.reduce((s, c) => s + (Number(c.qty) || 0), 0);
        if (countEl) countEl.textContent = 'รวม ' + totalQty + ' ชิ้น';
        totalEl.textContent = fmt(data.total || 0);
        itemsEl.innerHTML = cart.length
          ? cart.map(c => '<div class="py-3 flex justify-between items-center text-base"><div><div class="font-semibold text-slate-800">'+c.name+'</div><div class="text-xs text-slate-500">'+fmt(c.price)+' × '+c.qty+'</div></div><div class="font-heading font-bold text-emerald-700">'+fmt(c.price*c.qty)+'</div></div>').join('')
          : '<div class="py-12 text-center text-slate-400 text-lg">ยินดีต้อนรับครับ กำลังรอรายการสินค้า...</div>';
        if (data.paymentMethod === 'transfer' && (data.total || 0) > 0 && data.qrUrl) {
          qrImg.src = data.qrUrl;
          qrWrap.classList.remove('hidden');
          waitWrap.classList.add('hidden');
        } else {
          qrWrap.classList.add('hidden');
          waitWrap.classList.remove('hidden');
        }
      }
      window.addEventListener('message', (e) => renderCustomerScreen(e.data));
      if (typeof BroadcastChannel !== 'undefined') {
        const ch = new BroadcastChannel('coop8_pos_display');
        ch.onmessage = (e) => renderCustomerScreen(e.data);
      }
    <\/script>
  </body>
  </html>`;
  customerDisplayWin.document.open();
  customerDisplayWin.document.write(html);
  customerDisplayWin.document.close();
  setTimeout(broadcastCustomerDisplay, 250);
}

function canEditDelete() {
  return Boolean(currentUser && currentUser.isAdmin === true);
}

function setTheme(themeName) {
  document.body.setAttribute('data-theme', themeName);
  localStorage.setItem('coop_theme', themeName);
  const sel = document.getElementById('theme-switcher');
  if (sel) sel.value = themeName;
}

function todayStr() {
  return new Date().toISOString().split('T')[0];
}

function fmtMoney(n) {
  return '฿' + (Number(n) || 0).toLocaleString('th-TH', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
}

function showToast(msg, isError = false) {
  const el = document.getElementById('toast');
  el.textContent = msg;
  el.className = `fixed bottom-5 right-5 z-50 max-w-sm px-4 py-3 rounded-xl shadow-xl text-white text-sm font-medium transition-all ${isError ? 'bg-rose-600' : 'bg-emerald-700'}`;
  el.classList.remove('hidden');
  clearTimeout(window._toastTimer);
  window._toastTimer = setTimeout(() => el.classList.add('hidden'), 3200);
}

async function sendToSheet(params) {
  if (!sheetsUrl) {
    showToast('ยังไม่ได้ตั้งค่า API URL (Cloudflare Worker / Google Sheets)', true);
    return false;
  }
  try {
    const qs = new URLSearchParams(params).toString();
    const isWorker = sheetsUrl.includes('workers.dev');
    if (isWorker) {
      const res = await fetch(`${sheetsUrl}?${qs}`, { method: 'GET' });
      let data = null;
      try { data = await res.json(); } catch (_) {}
      if (!res.ok || (data && (data.status === 'error' || data.status === 'not_found'))) {
        showToast((data && data.message) || 'อัปเดตฐานข้อมูลไม่สำเร็จ (ไม่พบรายการ)', true);
        return false;
      }
      return true;
    }
    await fetch(`${sheetsUrl}?${qs}`, { method: 'GET', mode: 'no-cors' });
    return true;
  } catch (err) {
    console.error(err);
    showToast('ส่งข้อมูลไปยังเซิร์ฟเวอร์ไม่สำเร็จ', true);
    return false;
  }
}

async function syncFromSheets(notify = false) {
  if (!sheetsUrl) return;
  try {
    const [txRes, shareRes, invRes, userRes, lotRes] = await Promise.all([
      fetch(`${sheetsUrl}?sheet=transactions`),
      fetch(`${sheetsUrl}?sheet=shares`),
      fetch(`${sheetsUrl}?sheet=inventory`),
      fetch(`${sheetsUrl}?sheet=users`),
      fetch(`${sheetsUrl}?sheet=inventory_lots`)
    ]);
    const txData = await txRes.json();
    const shareData = await shareRes.json();
    const invData = await invRes.json();
    const userData = await userRes.json();
    const lotData = await lotRes.json().catch(() => []);

    if (Array.isArray(txData)) {
      transactions = txData;
      localStorage.setItem('coop_tx', JSON.stringify(transactions));
    }
    if (Array.isArray(shareData)) {
      shares = shareData;
      localStorage.setItem('coop_shares', JSON.stringify(shares));
    }
    if (Array.isArray(invData)) {
      inventory = invData;
      localStorage.setItem('coop_inventory', JSON.stringify(inventory));
    }
    if (Array.isArray(userData)) {
      users = userData;
      localStorage.setItem('coop_users', JSON.stringify(users));
    }
    if (Array.isArray(lotData)) {
      inventoryLots = lotData;
      localStorage.setItem('coop_inventory_lots', JSON.stringify(inventoryLots));
    }
    renderAll();
    if (notify) showToast('ซิงค์ข้อมูลจาก Google Sheets สำเร็จ');
  } catch (err) {
    console.error(err);
    if (notify) showToast('ซิงค์ข้อมูลจาก Google Sheets ไม่สำเร็จ', true);
  }
}

// Login (เช็กรหัสผ่านที่ Cloudflare Worker แทนหน้าบ้าน)
document.getElementById('login-form').addEventListener('submit', async (e) => {
  e.preventDefault();
  const username = document.getElementById('login-username').value.trim().toLowerCase();
  const password = document.getElementById('login-password').value;

  try {
    const qs = new URLSearchParams({ action: 'login', username, password }).toString();
    const res = await fetch(`${sheetsUrl}?${qs}`, { method: 'GET' });
    const data = await res.json();
    if (!res.ok || data.status !== 'ok' || !data.user) {
      showToast(data.message || 'ชื่อผู้ใช้หรือรหัสผ่านไม่ถูกต้อง', true);
      return;
    }
    currentUser = data.user;
    localStorage.setItem('coop_user', JSON.stringify(currentUser));
    enterApp();
  } catch (err) {
    console.error(err);
    showToast('ไม่สามารถเชื่อมต่อเซิร์ฟเวอร์เข้าสู่ระบบได้', true);
  }
});

function switchAuthTab(mode) {
  const isLogin = mode === 'login';
  document.getElementById('login-form').classList.toggle('hidden', !isLogin);
  document.getElementById('register-form').classList.toggle('hidden', isLogin);
  document.getElementById('auth-tab-login').className = isLogin
    ? 'py-2 rounded-lg text-sm font-heading font-medium bg-white text-emerald-800 shadow-sm transition'
    : 'py-2 rounded-lg text-sm font-heading font-medium text-slate-500 hover:text-slate-700 transition';
  document.getElementById('auth-tab-register').className = !isLogin
    ? 'py-2 rounded-lg text-sm font-heading font-medium bg-white text-emerald-800 shadow-sm transition'
    : 'py-2 rounded-lg text-sm font-heading font-medium text-slate-500 hover:text-slate-700 transition';
}

// Register (ส่งคำขอไปเช็ก INVITE_CODE ที่ Cloudflare Worker)
document.getElementById('register-form').addEventListener('submit', async (e) => {
  e.preventDefault();
  const inviteInput = (document.getElementById('reg-invite')?.value || '').trim();
  const username = document.getElementById('reg-username').value.trim().toLowerCase();
  const role = document.getElementById('reg-role').value;
  const password = document.getElementById('reg-password').value;
  const confirmPwd = document.getElementById('reg-confirm').value;

  if (!username || !password) {
    showToast('กรุณากรอกข้อมูลให้ครบถ้วน', true);
    return;
  }
  if (password !== confirmPwd) {
    showToast('รหัสผ่านและยืนยันรหัสผ่านไม่ตรงกัน', true);
    return;
  }

  try {
    const qs = new URLSearchParams({
      action: 'register',
      inviteCode: inviteInput,
      username,
      password,
      role
    }).toString();
    const res = await fetch(`${sheetsUrl}?${qs}`, { method: 'GET' });
    const data = await res.json();
    if (!res.ok || data.status !== 'registered') {
      showToast(data.message || 'สร้างบัญชีไม่สำเร็จ', true);
      return;
    }
    e.target.reset();
    switchAuthTab('login');
    document.getElementById('login-username').value = username;
    showToast('ส่งคำขอสร้างบัญชีแล้ว กรุณารอ Admin กดอนุมัติก่อนเข้าสู่ระบบ');
  } catch (err) {
    console.error(err);
    showToast('ไม่สามารถส่งคำขอสร้างบัญชีได้', true);
  }
});

function enterApp() {
  document.getElementById('login-screen').classList.add('hidden');
  document.getElementById('app-screen').classList.remove('hidden');
  document.getElementById('user-badge').textContent = `${currentUser.username} (${currentUser.role || 'สมาชิก'}) ${currentUser.isAdmin ? '• Admin' : ''}`;
  document.getElementById('tx-date').value = todayStr();
  document.getElementById('share-date').value = todayStr();
  document.getElementById('tx-member').value = currentUser.username || '';
  document.getElementById('share-member').value = currentUser.username || '';
  document.getElementById('sheets-url-input').value = sheetsUrl;

  const isAdmin = currentUser.isAdmin === true;
  document.getElementById('nav-users').classList.toggle('hidden', !isAdmin);
  document.getElementById('nav-sheets').classList.toggle('hidden', !isAdmin);

  const sharePriceEl = document.getElementById('share-price');
  if (sharePriceEl) {
    sharePriceEl.readOnly = !isAdmin;
    sharePriceEl.className = isAdmin
      ? 'w-full px-3 py-2 rounded-xl border border-slate-300 bg-white text-slate-800 outline-none focus:ring-2 focus:ring-emerald-500'
      : 'w-full px-3 py-2 rounded-xl border border-slate-300 bg-slate-100 text-slate-700 outline-none cursor-not-allowed';
  }
  const shareSubmitBtn = document.getElementById('share-submit-btn');
  if (shareSubmitBtn && editingShareIndex === null) {
    shareSubmitBtn.textContent = isAdmin ? 'บันทึกการซื้อหุ้น' : 'ส่งคำขอซื้อหุ้น (รอ Admin อนุมัติ)';
  }

  renderAll();
  syncFromSheets(false);
}

function logout() {
  currentUser = null;
  localStorage.removeItem('coop_user');
  document.getElementById('app-screen').classList.add('hidden');
  document.getElementById('login-screen').classList.remove('hidden');
  document.getElementById('login-password').value = '';
}

function switchTab(tab) {
  if ((tab === 'users' || tab === 'sheets') && (!currentUser || !currentUser.isAdmin)) {
    showToast('หน้านี้สำหรับ Admin เท่านั้น', true);
    return;
  }
  ['dashboard', 'pos', 'add', 'history', 'shares', 'inventory', 'users', 'sheets'].forEach(t => {
    document.getElementById(`tab-${t}`).classList.toggle('hidden', t !== tab);
  });
  document.querySelectorAll('.tab-btn').forEach(btn => {
    btn.classList.toggle('active', btn.dataset.tab === tab);
  });
  if (tab === 'dashboard') renderDashboard();
  if (tab === 'pos') { renderPosCatalog(); renderPosCart(); renderPosDailySummary(); }
  if (tab === 'shares') renderShares();
  if (tab === 'inventory') renderInventory();
}

// Add / Update Transaction
document.getElementById('tx-form').addEventListener('submit', async (e) => {
  e.preventDefault();
  const item = {
    date: document.getElementById('tx-date').value,
    member: currentUser ? currentUser.username : document.getElementById('tx-member').value.trim(),
    type: document.getElementById('tx-type').value,
    category: document.getElementById('tx-category').value,
    amount: Number(document.getElementById('tx-amount').value),
    note: document.getElementById('tx-note').value.trim()
  };

  if (editingTxIndex !== null) {
    if (!canEditDelete()) { showToast('เฉพาะ Admin เท่านั้นที่แก้ไขรายการได้', true); return; }
    const idx = editingTxIndex;
    const existing = transactions[idx] || {};
    const updatedItem = { ...item, id: existing.id };
    transactions[idx] = updatedItem;
    localStorage.setItem('coop_tx', JSON.stringify(transactions));
    cancelEditTx();
    renderAll();
    const ok = await sendToSheet({ action: 'tx_update', id: existing.id ?? '', rowIndex: idx, ...item });
    if (ok) {
      showToast('แก้ไขรายการแล้ว');
      await syncFromSheets(false);
    }
  } else {
    transactions.push(item);
    localStorage.setItem('coop_tx', JSON.stringify(transactions));
    renderAll();
    document.getElementById('tx-amount').value = '';
    document.getElementById('tx-note').value = '';
    const ok = await sendToSheet({ action: 'tx_add', ...item });
    if (ok) {
      showToast('บันทึกรายการขึ้นฐานข้อมูลแล้ว');
      await syncFromSheets(false);
    }
  }
});

function editTx(index) {
  if (!canEditDelete()) { showToast('เฉพาะ Admin เท่านั้นที่แก้ไขรายการได้', true); return; }
  const t = transactions[index];
  if (!t) return;
  editingTxIndex = index;
  document.getElementById('tx-date').value = t.date || todayStr();
  document.getElementById('tx-member').value = t.member || (currentUser ? currentUser.username : '');
  document.getElementById('tx-type').value = t.type || 'income';
  document.getElementById('tx-category').value = t.category || 'อื่นๆ';
  document.getElementById('tx-amount').value = t.amount || '';
  document.getElementById('tx-note').value = t.note || '';
  document.getElementById('tx-submit-btn').textContent = 'บันทึกการแก้ไข';
  document.getElementById('tx-cancel-edit-btn').classList.remove('hidden');
  switchTab('add');
}

function cancelEditTx() {
  editingTxIndex = null;
  document.getElementById('tx-date').value = todayStr();
  document.getElementById('tx-member').value = currentUser ? currentUser.username : '';
  document.getElementById('tx-amount').value = '';
  document.getElementById('tx-note').value = '';
  document.getElementById('tx-submit-btn').textContent = 'บันทึกรายการ';
  document.getElementById('tx-cancel-edit-btn').classList.add('hidden');
}

async function deleteTx(index) {
  if (!canEditDelete()) { showToast('เฉพาะ Admin เท่านั้นที่ลบรายการได้', true); return; }
  const target = transactions[index];
  if (!target) return;

  // ตรวจสอบว่ารายการนี้ผูกกับคลังสินค้าหรือไม่ (เช่น "คลังสินค้า: น้ำดื่ม x12")
  const txNote = String(target.note || '');
  const txCat = String(target.category || '').trim();
  const txDate = String(target.date || '');
  const invMatch = txNote.match(/คลังสินค้า:\s*(.+?)\s+x(\d+)/);
  const isLinkedInv = target.type === 'expense' && txCat === 'ซื้อสินค้าเข้าร้าน' && Boolean(invMatch);

  const okConfirm = await confirmActionModal(
    'ยืนยันลบประวัติรายการ',
    `ต้องการลบ "${txCat || 'รายการ'}" ยอด ${fmtMoney(target.amount)}${isLinkedInv ? ' และรายการที่ผูกกันในคลังสินค้า' : ''} ใช่หรือไม่?`
  );
  if (!okConfirm) return;

  transactions.splice(index, 1);
  localStorage.setItem('coop_tx', JSON.stringify(transactions));

  // ตามไปลบรายการใน inventory ที่ตรงกัน
  let linkedInvIdx = -1;
  let linkedInvId = '';
  if (isLinkedInv) {
    const matchName = invMatch[1].trim();
    const matchQty = Number(invMatch[2]) || 0;
    for (let i = inventory.length - 1; i >= 0; i--) {
      const it = inventory[i];
      const itDate = String(it.timestamp || '').slice(0, 10);
      if (
        String(it.name || '').trim() === matchName &&
        String(it.category || '').includes('สินค้าเข้า') &&
        Math.abs(Number(it.qty) || 0) === matchQty &&
        (!txDate || !itDate || itDate === txDate)
      ) {
        linkedInvIdx = i;
        linkedInvId = it.id ?? '';
        break;
      }
    }
    if (linkedInvIdx !== -1) {
      inventory.splice(linkedInvIdx, 1);
      localStorage.setItem('coop_inventory', JSON.stringify(inventory));
    }
  }

  renderAll();
  const okTx = await sendToSheet({ action: 'tx_delete', id: target.id ?? '', rowIndex: index });
  const okInv = linkedInvIdx !== -1 ? await sendToSheet({ action: 'inv_delete', id: linkedInvId, rowIndex: linkedInvIdx }) : true;
  if (okTx && okInv) {
    showToast(linkedInvIdx !== -1
      ? 'ลบรายการและข้อมูลที่เกี่ยวข้องในคลังสินค้าเรียบร้อยแล้ว'
      : 'ลบรายการออกจากระบบแล้ว');
  }
}

// Shares
let pendingShareRequest = null;

function isSharePending(s) {
  return String(s && s.note ? s.note : '').includes('[รออนุมัติ]');
}

function calcShareTotal() {
  const q = Number(document.getElementById('share-qty').value) || 0;
  const p = Number(document.getElementById('share-price').value) || 0;
  document.getElementById('share-total-preview').textContent = fmtMoney(q * p);
}

function closeShareConfirmModal() {
  pendingShareRequest = null;
  const modal = document.getElementById('share-confirm-modal');
  if (modal) modal.classList.add('hidden');
}

async function confirmShareSubmit() {
  if (!pendingShareRequest) return;
  const item = pendingShareRequest;
  closeShareConfirmModal();

  shares.push(item);
  localStorage.setItem('coop_shares', JSON.stringify(shares));
  renderAll();
  document.getElementById('share-qty').value = '';
  document.getElementById('share-note').value = '';
  calcShareTotal();

  const ok = await sendToSheet({ action: 'share_add', ...item });
  if (ok) showToast('ส่งคำขอซื้อหุ้นแล้ว กรุณารอ Admin กดอนุมัติ');
}

async function approveShare(index) {
  if (!canEditDelete()) { showToast('เฉพาะ Admin เท่านั้นที่อนุมัติหุ้นได้', true); return; }
  const r = shares[index];
  if (!r) return;
  const cleanNote = String(r.note || '').replace(/\[รออนุมัติ\]\s*/g, '').trim();
  const updated = {
    date: r.date || todayStr(),
    member: r.member || '',
    shares: Number(r.shares) || 0,
    pricePerShare: Number(r.pricePerShare) || 50,
    totalValue: (Number(r.shares) || 0) * (Number(r.pricePerShare) || 50),
    note: cleanNote
  };
  shares[index] = updated;
  localStorage.setItem('coop_shares', JSON.stringify(shares));

  const shareTx = {
    date: updated.date,
    member: updated.member,
    type: 'income',
    category: 'ค่าหุ้น',
    amount: updated.totalValue,
    note: `ซื้อหุ้น ${updated.shares} หุ้น${updated.note ? ' - ' + updated.note : ''}`
  };
  transactions.push(shareTx);
  localStorage.setItem('coop_tx', JSON.stringify(transactions));

  renderAll();
  const ok1 = await sendToSheet({ action: 'share_update', id: r.id ?? '', rowIndex: index, ...updated });
  const ok2 = await sendToSheet({ action: 'tx_add', ...shareTx });
  if (ok1 && ok2) showToast(`อนุมัติหุ้นของ ${updated.member} และลงรายรับเรียบร้อยแล้ว`);
}

document.getElementById('share-form').addEventListener('submit', async (e) => {
  e.preventDefault();
  const sharesQty = Number(document.getElementById('share-qty').value);
  const pricePerShare = Number(document.getElementById('share-price').value);
  const rawNote = document.getElementById('share-note').value.trim();
  const isAdmin = canEditDelete();

  if (sharesQty <= 0 || pricePerShare <= 0) {
    showToast('กรุณากรอกจำนวนหุ้นให้ถูกต้อง', true);
    return;
  }

  const item = {
    date: document.getElementById('share-date').value,
    member: currentUser ? currentUser.username : document.getElementById('share-member').value.trim(),
    shares: sharesQty,
    pricePerShare: pricePerShare,
    totalValue: sharesQty * pricePerShare,
    note: rawNote
  };

  if (editingShareIndex !== null) {
    if (!isAdmin) { showToast('เฉพาะ Admin เท่านั้นที่แก้ไขประวัติการซื้อหุ้นได้', true); return; }
    const idx = editingShareIndex;
    const existingShare = shares[idx] || {};
    const wasPending = isSharePending(existingShare);
    if (wasPending && !item.note.includes('[รออนุมัติ]')) {
      item.note = `[รออนุมัติ] ${item.note}`.trim();
    }
    shares[idx] = { ...item, id: existingShare.id };
    localStorage.setItem('coop_shares', JSON.stringify(shares));
    cancelEditShare();
    renderAll();
    const ok = await sendToSheet({ action: 'share_update', id: existingShare.id ?? '', rowIndex: idx, ...item });
    if (ok) {
      showToast('แก้ไขประวัติการซื้อหุ้นแล้ว');
      await syncFromSheets(false);
    }
  } else if (!isAdmin) {
    item.note = `[รออนุมัติ] ${rawNote}`.trim();
    pendingShareRequest = item;
    document.getElementById('share-confirm-member').textContent = item.member;
    document.getElementById('share-confirm-qty').textContent = `${item.shares.toLocaleString()} หุ้น`;
    document.getElementById('share-confirm-price').textContent = fmtMoney(item.pricePerShare);
    document.getElementById('share-confirm-total').textContent = fmtMoney(item.totalValue);
    document.getElementById('share-confirm-modal').classList.remove('hidden');
  } else {
    shares.push(item);
    localStorage.setItem('coop_shares', JSON.stringify(shares));

    const shareTx = {
      date: item.date,
      member: item.member,
      type: 'income',
      category: 'ค่าหุ้น',
      amount: item.totalValue,
      note: `ซื้อหุ้น ${item.shares} หุ้น${item.note ? ' - ' + item.note : ''}`
    };
    transactions.push(shareTx);
    localStorage.setItem('coop_tx', JSON.stringify(transactions));

    renderAll();
    document.getElementById('share-qty').value = '';
    document.getElementById('share-note').value = '';
    calcShareTotal();
    const ok1 = await sendToSheet({ action: 'share_add', ...item });
    const ok2 = await sendToSheet({ action: 'tx_add', ...shareTx });
    if (ok1 && ok2) {
      showToast('บันทึกการซื้อหุ้นและเพิ่มเป็นรายรับขึ้นฐานข้อมูลแล้ว');
      await syncFromSheets(false);
    }
  }
});

function editShare(index) {
  if (!canEditDelete()) { showToast('เฉพาะ Admin เท่านั้นที่แก้ไขประวัติการซื้อหุ้นได้', true); return; }
  const r = shares[index];
  if (!r) return;
  editingShareIndex = index;
  document.getElementById('share-date').value = r.date || todayStr();
  document.getElementById('share-member').value = r.member || (currentUser ? currentUser.username : '');
  document.getElementById('share-qty').value = r.shares || '';
  document.getElementById('share-price').value = r.pricePerShare || 50;
  document.getElementById('share-note').value = r.note || '';
  calcShareTotal();
  document.getElementById('share-submit-btn').textContent = 'บันทึกการแก้ไขหุ้น';
  document.getElementById('share-cancel-edit-btn').classList.remove('hidden');
  document.getElementById('share-form').scrollIntoView({ behavior: 'smooth', block: 'center' });
}

function cancelEditShare() {
  editingShareIndex = null;
  document.getElementById('share-date').value = todayStr();
  document.getElementById('share-member').value = currentUser ? currentUser.username : '';
  document.getElementById('share-qty').value = '';
  document.getElementById('share-note').value = '';
  calcShareTotal();
  document.getElementById('share-submit-btn').textContent = canEditDelete() ? 'บันทึกการซื้อหุ้น' : 'ส่งคำขอซื้อหุ้น (รอ Admin อนุมัติ)';
  document.getElementById('share-cancel-edit-btn').classList.add('hidden');
}

async function deleteShare(index) {
  if (!canEditDelete()) { showToast('เฉพาะ Admin เท่านั้นที่ลบประวัติการซื้อหุ้นได้', true); return; }
  const target = shares[index];
  if (!target) return;

  const isPending = isSharePending(target);
  const tDate = String(target.date || '');
  const tMember = String(target.member || '').trim();
  const tAmount = Number(target.totalValue) || ((Number(target.shares) || 0) * (Number(target.pricePerShare) || 0));

  const okConfirm = await confirmActionModal(
    'ยืนยันลบประวัติการซื้อหุ้น',
    `ต้องการลบหุ้นของ "${tMember}" (${target.shares} หุ้น / ${fmtMoney(tAmount)})${!isPending ? ' และรายรับค่าหุ้นที่ผูกกัน' : ''} ใช่หรือไม่?`
  );
  if (!okConfirm) return;

  shares.splice(index, 1);
  localStorage.setItem('coop_shares', JSON.stringify(shares));

  let linkedTxIdx = -1;
  let linkedTxId = '';
  if (!isPending && tMember && tAmount > 0) {
    for (let i = transactions.length - 1; i >= 0; i--) {
      const tx = transactions[i];
      if (
        String(tx.date || '') === tDate &&
        String(tx.member || '').trim() === tMember &&
        tx.type === 'income' &&
        String(tx.category || '').trim() === 'ค่าหุ้น' &&
        Number(tx.amount) === tAmount
      ) {
        linkedTxIdx = i;
        linkedTxId = tx.id ?? '';
        break;
      }
    }
    if (linkedTxIdx !== -1) {
      transactions.splice(linkedTxIdx, 1);
      localStorage.setItem('coop_tx', JSON.stringify(transactions));
    }
  }

  renderAll();
  const okShare = await sendToSheet({
    action: 'share_delete',
    id: target.id ?? '',
    rowIndex: index,
    date: tDate,
    member: tMember,
    totalValue: tAmount
  });
  const okTx = linkedTxIdx !== -1 ? await sendToSheet({ action: 'tx_delete', id: linkedTxId, rowIndex: linkedTxIdx }) : true;
  if (okShare && okTx) {
    showToast(linkedTxIdx !== -1
      ? 'ลบประวัติการซื้อหุ้นและรายรับที่เกี่ยวข้องออกจาก Google Sheets แล้ว'
      : 'ลบประวัติการซื้อหุ้นออกจาก Google Sheets แล้ว');
  }
}

// Inventory
function calcInvUnitCost() {
  const totalCost = Number(document.getElementById('inv-total-cost')?.value) || 0;
  const qty = Math.abs(Number(document.getElementById('inv-qty')?.value) || 0);
  if (totalCost > 0 && qty > 0) {
    document.getElementById('inv-cost').value = (totalCost / qty).toFixed(2);
  }
  calcInvProfit();
}

function calcInvProfit() {
  const cost = Number(document.getElementById('inv-cost')?.value) || 0;
  const price = Number(document.getElementById('inv-price')?.value) || 0;
  const profit = price - cost;
  const pct = cost > 0 ? (profit / cost) * 100 : (price > 0 ? 100 : 0);
  const el = document.getElementById('inv-profit-preview');
  if (!el) return;
  el.textContent = `${fmtMoney(profit)} (${pct.toFixed(1)}%)`;
  el.className = profit < 0
    ? 'text-base font-heading font-bold text-rose-600'
    : 'text-base font-heading font-bold text-emerald-700';
}

function lookupBarcode(code) {
  const clean = String(code || '').trim();
  if (!clean) return;
  let mappedName = barcodeMap[clean];

  if (!mappedName) {
    const tag = `[SKU:${clean}]`;
    for (let i = inventory.length - 1; i >= 0; i--) {
      const it = inventory[i];
      if (
        String(it.barcode || '').trim() === clean ||
        String(it.note || '').includes(tag)
      ) {
        mappedName = String(it.name || '').trim();
        if (mappedName) {
          barcodeMap[clean] = mappedName;
          localStorage.setItem('coop_barcode_map', JSON.stringify(barcodeMap));
        }
        break;
      }
    }
  }

  if (mappedName) {
    document.getElementById('inv-name').value = mappedName;
    updateInvPrevQty(true);
    showToast(`พบบาร์โค้ด: ${mappedName}`);
  }
}

async function toggleBarcodeScanner() {
  const wrap = document.getElementById('barcode-reader-wrap');
  const btn = document.getElementById('barcode-toggle-btn');
  if (typeof Html5Qrcode === 'undefined') {
    showToast('ไม่พบไลบรารีสแกนบาร์โค้ด กรุณาตรวจสอบอินเทอร์เน็ต', true);
    return;
  }

  if (isScannerRunning) {
    try {
      await html5QrCode.stop();
      await html5QrCode.clear();
    } catch (err) { console.error(err); }
    isScannerRunning = false;
    wrap.classList.add('hidden');
    btn.textContent = '📷 เปิดกล้องสแกน';
    btn.className = 'px-2.5 py-1 rounded-lg text-xs font-medium bg-indigo-600 hover:bg-indigo-700 text-white transition';
    return;
  }

  wrap.classList.remove('hidden');
  btn.textContent = '⏹ ปิดกล้อง';
  btn.className = 'px-2.5 py-1 rounded-lg text-xs font-medium bg-rose-600 hover:bg-rose-700 text-white transition';

  try {
    const supportedFormats = (typeof Html5QrcodeSupportedFormats !== 'undefined')
      ? [
          Html5QrcodeSupportedFormats.EAN_13,
          Html5QrcodeSupportedFormats.EAN_8,
          Html5QrcodeSupportedFormats.UPC_A,
          Html5QrcodeSupportedFormats.UPC_E,
          Html5QrcodeSupportedFormats.CODE_128,
          Html5QrcodeSupportedFormats.QR_CODE
        ]
      : undefined;
    html5QrCode = new Html5Qrcode('barcode-reader', supportedFormats ? { formatsToSupport: supportedFormats } : undefined);
    lastScannedCode = '';
    lastScannedCount = 0;
    isScannerRunning = true;
    await html5QrCode.start(
      { facingMode: 'environment' },
      { fps: 10, qrbox: { width: 240, height: 110 } },
      (decodedText) => {
        const clean = String(decodedText || '').trim();
        if (!clean) return;
        if (clean === lastScannedCode) {
          lastScannedCount++;
        } else {
          lastScannedCode = clean;
          lastScannedCount = 1;
        }
        if (lastScannedCount < 2) return;

        document.getElementById('inv-barcode').value = clean;
        lookupBarcode(clean);
        playScanBeep();
        if (navigator.vibrate) navigator.vibrate(100);
        toggleBarcodeScanner();
      },
      () => {}
    );
  } catch (err) {
    console.error(err);
    isScannerRunning = false;
    wrap.classList.add('hidden');
    btn.textContent = '📷 เปิดกล้องสแกน';
    btn.className = 'px-2.5 py-1 rounded-lg text-xs font-medium bg-indigo-600 hover:bg-indigo-700 text-white transition';
    showToast('ไม่สามารถเปิดกล้องได้ (กรุณาอนุญาตสิทธิ์กล้อง หรือใช้เครื่องยิงบาร์โค้ดแทน)', true);
  }
}

function updateInvPrevQty(forcePrice = false) {
  const name = (document.getElementById('inv-name').value || '').trim();
  const hint = document.getElementById('inv-prev-hint');
  if (!hint) return;
  if (!name) { hint.textContent = 'ยอดคงเหลือล่าสุดในระบบ: -'; return; }
  let prev = null;
  for (let i = inventory.length - 1; i >= 0; i--) {
    if (String(inventory[i].name || '').trim() === name) {
      prev = inventory[i];
      break;
    }
  }
  if (prev) {
    hint.textContent = `ยอดคงเหลือล่าสุดในระบบ: ${prev.qtyleft} ชิ้น`;
    if (forcePrice || !document.getElementById('inv-cost').value || document.getElementById('inv-cost').value === '0') {
      document.getElementById('inv-cost').value = prev.cost || 0;
    }
    if (forcePrice || !document.getElementById('inv-price').value || document.getElementById('inv-price').value === '0') {
      document.getElementById('inv-price').value = prev.price || 0;
    }
    const typeEl = document.getElementById('inv-product-type');
    const typeMatch = String(prev.note || '').match(/\[TYPE:([^\]]+)\]/);
    if (typeEl) {
      typeEl.value = (prev.product_type && String(prev.product_type).trim())
        || (typeMatch && typeMatch[1] ? typeMatch[1].trim() : 'อาหาร/ขนม');
    }
    calcInvProfit();
  } else {
    hint.textContent = 'สินค้าใหม่ (ยังไม่มียอดในระบบ)';
  }
}

document.getElementById('inv-form').addEventListener('submit', async (e) => {
  e.preventDefault();
  const barcode = (document.getElementById('inv-barcode')?.value || '').trim();
  const name = document.getElementById('inv-name').value.trim();
  const category = document.getElementById('inv-category').value;
  const productType = (document.getElementById('inv-product-type')?.value || 'อาหาร/ขนม').trim();
  let qty = Math.abs(Number(document.getElementById('inv-qty').value) || 0);
  if (category.includes('(-)') || category.includes('เสียหาย')) {
    qty = -qty;
  }
  const qtyleftInput = document.getElementById('inv-qtyleft').value;
  const cost = Number(document.getElementById('inv-cost').value) || 0;
  const price = Number(document.getElementById('inv-price').value) || 0;
  const expiryDate = (document.getElementById('inv-expiry-date')?.value || '').trim();
  const note = (document.getElementById('inv-note')?.value || '').trim();
  // ล้างแท็ก [TYPE:...] และ [SKU:...] ออกจาก note เพื่อให้ช่อง note เก็บเฉพาะหมายเหตุจริงๆ
  const cleanNote = note
    .replace(/\[TYPE:[^\]]+\]\s*/g, '')
    .replace(/\[SKU:[^\]]+\]\s*/g, '')
    .trim();

  if (editingInvIndex !== null) {
    if (!canEditDelete()) { showToast('เฉพาะ Admin เท่านั้นที่แก้ไขรายการคลังสินค้าได้', true); return; }
    const idx = editingInvIndex;
    const oldItem = inventory[idx] || {};
    const qtyleft = qtyleftInput !== '' ? Number(qtyleftInput) : (Number(oldItem.qtyleft) || 0);
    const item = {
      id: oldItem.id,
      timestamp: oldItem.timestamp || new Date().toISOString().replace('T', ' ').slice(0, 19),
      name, category, qty, qtyleft, cost, price,
      note: cleanNote,
      barcode,
      product_type: productType
    };
    inventory[idx] = item;
    localStorage.setItem('coop_inventory', JSON.stringify(inventory));
    cancelEditInv();
    renderAll();
    const ok = await sendToSheet({ action: 'inv_update', id: oldItem.id ?? '', rowIndex: idx, ...item });
    if (ok) {
      showToast('แก้ไขรายการคลังสินค้าแล้ว');
      await syncFromSheets(false);
    }
    return;
  }

  let prevQtyLeft = 0;
  for (let i = inventory.length - 1; i >= 0; i--) {
    if (String(inventory[i].name || '').trim() === name) {
      prevQtyLeft = Number(inventory[i].qtyleft) || 0;
      break;
    }
  }
  const expectedQtyLeft = prevQtyLeft + qty;
  const qtyleft = qtyleftInput !== '' ? Number(qtyleftInput) : expectedQtyLeft;
  const diff = qtyleft - expectedQtyLeft;
  const now = new Date().toISOString().replace('T', ' ').slice(0, 19);
  const totalCostVal = Number(document.getElementById('inv-total-cost')?.value) || 0;
  const expenseAmount = totalCostVal > 0 ? totalCostVal : (Math.abs(qty) * cost);

  const item = {
    timestamp: now, name, category, qty, qtyleft, cost, price,
    note: cleanNote,
    barcode,
    product_type: productType,
    expiry_date: expiryDate
  };
  inventory.push(item);
  localStorage.setItem('coop_inventory', JSON.stringify(inventory));

  let autoTx = null;
  if (category.includes('สินค้าเข้า') && expenseAmount > 0) {
    autoTx = {
      date: todayStr(),
      member: currentUser ? currentUser.username : 'ระบบคลังสินค้า',
      type: 'expense',
      category: 'ซื้อสินค้าเข้าร้าน',
      amount: Number(expenseAmount.toFixed(2)),
      note: `คลังสินค้า: ${name} x${Math.abs(qty)}${cleanNote ? ' (' + cleanNote + ')' : ''}`,
      payment_method: 'cash'
    };
    transactions.push(autoTx);
    localStorage.setItem('coop_tx', JSON.stringify(transactions));
  }

  renderAll();
  e.target.reset();
  document.getElementById('inv-cost').value = 0;
  document.getElementById('inv-price').value = 0;
  document.getElementById('inv-qtyleft').value = '';
  calcInvProfit();
  updateInvPrevQty();

  const ok = await sendToSheet({ action: 'inv_add', ...item });
  const okTx = autoTx ? await sendToSheet({ action: 'tx_add', ...autoTx }) : true;
  if (ok) {
    if (diff !== 0) {
      showToast(`บันทึกแล้ว (คำเตือน: ยอดคงเหลือต่างจากที่คำนวณ ${diff > 0 ? '+' : ''}${diff} ชิ้น)`, true);
    } else if (autoTx && okTx) {
      showToast(`บันทึกคลังสินค้าและลงรายจ่าย "ซื้อสินค้าเข้าร้าน" ${fmtMoney(autoTx.amount)} แล้ว`);
    } else {
      showToast('บันทึกข้อมูลคลังสินค้าขึ้นฐานข้อมูลแล้ว');
    }
    await syncFromSheets(false);
  }
});

function editInv(index) {
  if (!canEditDelete()) { showToast('เฉพาะ Admin เท่านั้นที่แก้ไขรายการคลังสินค้าได้', true); return; }
  const it = inventory[index];
  if (!it) return;
  editingInvIndex = index;
  const skuMatch = String(it.note || '').match(/\[SKU:([^\]]+)\]/);
  const typeMatch = String(it.note || '').match(/\[TYPE:([^\]]+)\]/);
  document.getElementById('inv-barcode').value = String(it.barcode || '').trim() || (skuMatch ? skuMatch[1] : '');
  document.getElementById('inv-name').value = it.name || '';
  document.getElementById('inv-category').value = it.category || 'สินค้าเข้า (+)';
  const typeEl = document.getElementById('inv-product-type');
  if (typeEl) {
    typeEl.value = String(it.product_type || '').trim()
      || ((typeMatch && typeMatch[1]) ? typeMatch[1].trim() : 'อาหาร/ขนม');
  }
  document.getElementById('inv-qty').value = Math.abs(Number(it.qty) || 0);
  document.getElementById('inv-qtyleft').value = it.qtyleft !== undefined ? it.qtyleft : '';
  document.getElementById('inv-cost').value = it.cost || 0;
  document.getElementById('inv-price').value = it.price || 0;
  const totalCostEl = document.getElementById('inv-total-cost');
  if (totalCostEl) {
    const absQ = Math.abs(Number(it.qty) || 0);
    totalCostEl.value = (absQ > 0 && (Number(it.cost) || 0) > 0) ? (absQ * Number(it.cost)).toFixed(2) : '';
  }
  calcInvProfit();
  document.getElementById('inv-note').value = String(it.note || '').replace(/\[SKU:[^\]]+\]\s*/g, '').replace(/\[TYPE:[^\]]+\]\s*/g, '').trim();
  document.getElementById('inv-submit-btn').textContent = 'บันทึกการแก้ไขคลังสินค้า';
  document.getElementById('inv-cancel-edit-btn').classList.remove('hidden');
  document.getElementById('inv-form').scrollIntoView({ behavior: 'smooth', block: 'center' });
}

function cancelEditInv() {
  editingInvIndex = null;
  document.getElementById('inv-form').reset();
  document.getElementById('inv-cost').value = 0;
  document.getElementById('inv-price').value = 0;
  document.getElementById('inv-qtyleft').value = '';
  const tc = document.getElementById('inv-total-cost');
  if (tc) tc.value = '';
  calcInvProfit();
  document.getElementById('inv-submit-btn').textContent = 'บันทึกคลังสินค้า';
  document.getElementById('inv-cancel-edit-btn').classList.add('hidden');
  updateInvPrevQty();
}

async function deleteInv(index) {
  if (!canEditDelete()) { showToast('เฉพาะ Admin เท่านั้นที่ลบรายการคลังสินค้าได้', true); return; }
  const target = inventory[index];
  if (!target) return;

  const tName = String(target.name || '').trim();
  const tCat = String(target.category || '').trim();
  const tQty = Math.abs(Number(target.qty) || 0);
  const tDate = String(target.timestamp || '').slice(0, 10);

  const okConfirm = await confirmActionModal(
    'ยืนยันลบรายการคลังสินค้า',
    `ต้องการลบ "${tName}" (${tCat} ${tQty} ชิ้น) ออกจากคลังสินค้าใช่หรือไม่?`
  );
  if (!okConfirm) return;

  inventory.splice(index, 1);
  localStorage.setItem('coop_inventory', JSON.stringify(inventory));

  let linkedTxIdx = -1;
  let linkedTxId = '';
  if (tCat.includes('สินค้าเข้า') && tName && tQty > 0) {
    const matchTag = `คลังสินค้า: ${tName} x${tQty}`;
    for (let i = transactions.length - 1; i >= 0; i--) {
      const tx = transactions[i];
      if (
        tx.type === 'expense' &&
        String(tx.category || '').trim() === 'ซื้อสินค้าเข้าร้าน' &&
        String(tx.note || '').includes(matchTag) &&
        (!tDate || String(tx.date || '') === tDate)
      ) {
        linkedTxIdx = i;
        linkedTxId = tx.id ?? '';
        break;
      }
    }
    if (linkedTxIdx !== -1) {
      transactions.splice(linkedTxIdx, 1);
      localStorage.setItem('coop_tx', JSON.stringify(transactions));
    }
  }

  renderAll();
  const okInv = await sendToSheet({ action: 'inv_delete', id: target.id ?? '', rowIndex: index });
  const okTx = linkedTxIdx !== -1 ? await sendToSheet({ action: 'tx_delete', id: linkedTxId, rowIndex: linkedTxIdx }) : true;
  if (okInv && okTx) {
    showToast(linkedTxIdx !== -1
      ? 'ลบรายการคลังสินค้าและรายจ่ายที่เกี่ยวข้องออกจาก Google Sheets แล้ว'
      : 'ลบรายการคลังสินค้าออกจาก Google Sheets แล้ว');
  }
}

// ==================== USERS ====================
document.getElementById('user-form').addEventListener('submit', async (e) => {
  e.preventDefault();
  if (!canEditDelete()) { showToast('เฉพาะ Admin เท่านั้นที่เพิ่มผู้ใช้ได้', true); return; }
  const username = document.getElementById('new-username').value.trim().toLowerCase();
  const password = document.getElementById('new-password').value;
  const role = document.getElementById('new-role').value;
  const isAdmin = document.getElementById('new-isadmin').value === 'true';

  if (users.some(u => String(u.username).trim().toLowerCase() === username)) {
    showToast('มีชื่อผู้ใช้นี้อยู่ในระบบแล้ว', true);
    return;
  }

  const newUser = { username, password, displayName: username, role, isAdmin, isBanned: false };
  users.push(newUser);
  localStorage.setItem('coop_users', JSON.stringify(users));
  renderUsers();
  e.target.reset();
  const ok = await sendToSheet({ action: 'user_add', username, password, displayName: username, role, isAdmin });
  if (ok) showToast('เพิ่มผู้ใช้ขึ้น Google Sheets แล้ว');
});

async function toggleBanUser(index) {
  if (!canEditDelete()) return;
  const u = users[index];
  if (!u) return;
  u.isBanned = !u.isBanned;
  localStorage.setItem('coop_users', JSON.stringify(users));
  renderUsers();
  const ok = await sendToSheet({ action: 'user_ban', username: u.username, banned: u.isBanned });
  if (ok) showToast(u.isBanned ? 'ระงับบัญชีแล้ว' : 'อนุมัติ / ปลดระงับบัญชีแล้ว');
}

async function deleteUser(index) {
  if (!canEditDelete()) return;
  const u = users[index];
  if (!u) return;
  const okConfirm = await confirmActionModal(
    'ยืนยันลบบัญชีผู้ใช้',
    `ต้องการลบบัญชีผู้ใช้ "${u.username}" ออกจากระบบใช่หรือไม่?`
  );
  if (!okConfirm) return;

  users.splice(index, 1);
  localStorage.setItem('coop_users', JSON.stringify(users));
  renderUsers();
  const ok = await sendToSheet({ action: 'user_delete', username: u.username });
  if (ok) showToast('ลบบัญชีผู้ใช้แล้ว');
}

function saveSheetsUrl() {
  const url = document.getElementById('sheets-url-input').value.trim();
  if (!url) { showToast('กรุณากรอก URL ให้ถูกต้อง', true); return; }
  sheetsUrl = url;
  localStorage.setItem('coop_sheets_url', sheetsUrl);
  showToast('บันทึก Google Sheets URL แล้ว');
}

// ==================== RENDER FUNCTIONS ====================
function filterByDateRange(list, range) {
  if (range === 'all') return list;
  const now = new Date();
  const today = todayStr();
  const startOfWeek = new Date(now);
  startOfWeek.setDate(now.getDate() - now.getDay());
  startOfWeek.setHours(0, 0, 0, 0);

  return list.filter(t => {
    if (!t.date) return false;
    const d = new Date(t.date + 'T00:00:00');
    if (range === 'today') return t.date === today;
    if (range === 'week') return d >= startOfWeek && d <= now;
    if (range === '7') {
      const cut = new Date(now); cut.setDate(now.getDate() - 6); cut.setHours(0, 0, 0, 0);
      return d >= cut;
    }
    if (range === '30') {
      const cut = new Date(now); cut.setDate(now.getDate() - 29); cut.setHours(0, 0, 0, 0);
      return d >= cut;
    }
    if (range === 'month') return d.getFullYear() === now.getFullYear() && d.getMonth() === now.getMonth();
    if (range === 'year') return d.getFullYear() === now.getFullYear();
    return true;
  });
}

function renderDashboard() {
  let totalInc = 0, totalExp = 0;
  transactions.forEach(t => {
    if (t.type === 'income') totalInc += Number(t.amount) || 0;
    else totalExp += Number(t.amount) || 0;
  });
  const balance = totalInc - totalExp;
  const margin = totalInc > 0 ? (balance / totalInc) * 100 : 0;

  document.getElementById('kpi-income').textContent = fmtMoney(totalInc);
  document.getElementById('kpi-expense').textContent = fmtMoney(totalExp);
  document.getElementById('kpi-balance').textContent = fmtMoney(balance);
  document.getElementById('kpi-margin').textContent = `อัตรากำไร ${margin.toFixed(1)}%`;

  const range = document.getElementById('dashboard-date-filter')?.value || 'all';
  const filtered = filterByDateRange(transactions, range);
  const byDate = {};
  filtered.forEach(t => {
    if (!t.date) return;
    if (!byDate[t.date]) byDate[t.date] = { income: 0, expense: 0 };
    if (t.type === 'income') byDate[t.date].income += Number(t.amount) || 0;
    else byDate[t.date].expense += Number(t.amount) || 0;
  });
  const dates = Object.keys(byDate).sort();

  if (marketingChart) marketingChart.destroy();
  const ctx1 = document.getElementById('marketingChart');
  if (ctx1) {
    marketingChart = new Chart(ctx1, {
      type: 'line',
      data: {
        labels: dates,
        datasets: [
          { label: 'รายรับ', data: dates.map(d => byDate[d].income), borderColor: '#059669', backgroundColor: 'rgba(5,150,105,0.12)', tension: 0.3, fill: true },
          { label: 'รายจ่าย', data: dates.map(d => byDate[d].expense), borderColor: '#e11d48', backgroundColor: 'rgba(225,29,72,0.1)', tension: 0.3, fill: true }
        ]
      },
      options: { responsive: true, maintainAspectRatio: false }
    });
  }

  const byCat = {};
  transactions.forEach(t => {
    const cat = t.category || 'อื่นๆ';
    if (!byCat[cat]) byCat[cat] = { income: 0, expense: 0 };
    if (t.type === 'income') byCat[cat].income += Number(t.amount) || 0;
    else byCat[cat].expense += Number(t.amount) || 0;
  });
  const cats = Object.keys(byCat);

  if (categoryChart) categoryChart.destroy();
  const ctx2 = document.getElementById('categoryChart');
  if (ctx2) {
    categoryChart = new Chart(ctx2, {
      type: 'bar',
      data: {
        labels: cats,
        datasets: [
          { label: 'รายรับ', data: cats.map(c => byCat[c].income), backgroundColor: '#10b981' },
          { label: 'รายจ่าย', data: cats.map(c => byCat[c].expense), backgroundColor: '#f43f5e' }
        ]
      },
      options: { responsive: true, maintainAspectRatio: false }
    });
  }

  const recent = [...transactions].slice(-5).reverse();
  const recentBody = document.getElementById('recent-tbody');
  if (recentBody) {
    recentBody.innerHTML = recent.length
      ? recent.map(t => `
        <tr class="hover:bg-slate-50">
          <td class="p-3">${t.date || ''}</td>
          <td class="p-3">${t.member || ''}</td>
          <td class="p-3">${t.category || ''}</td>
          <td class="p-3 text-right font-semibold ${t.type === 'income' ? 'text-emerald-700' : 'text-rose-600'}">${t.type === 'income' ? '+' : '-'}${fmtMoney(t.amount)}</td>
          <td class="p-3 text-slate-500">${t.note || '-'}</td>
        </tr>`).join('')
      : '<tr><td colspan="5" class="p-4 text-center text-slate-400">ยังไม่มีรายการ</td></tr>';
  }

  renderTopProductsChart();
}

/**
 * ดึงอันดับสินค้ายอดนิยมจากประวัติการขายออก (-) ในคลังสินค้า
 * คืนค่า Array ของ { name, type, sold } เรียงจากมากไปน้อย
 */
function getRankedProducts(filterType = 'all') {
  const typeMap = {};
  const soldMap = {};

  inventory.forEach(it => {
    const name = String(it.name || '').trim();
    if (!name) return;

    const pType = String(it.product_type || '').trim();
    const typeMatch = String(it.note || '').match(/\[TYPE:([^\]]+)\]/);
    if (pType) {
      typeMap[name] = pType;
    } else if (typeMatch && typeMatch[1]) {
      typeMap[name] = typeMatch[1].trim();
    }

    const cat = String(it.category || '');
    const qty = Number(it.qty) || 0;
    if (cat.includes('ขายออก') || (qty < 0 && String(it.note || '').includes('POS'))) {
      soldMap[name] = (soldMap[name] || 0) + Math.abs(qty);
    }
  });

  let list = Object.keys(soldMap).map(name => ({
    name,
    type: typeMap[name] || 'ไม่ระบุ',
    sold: soldMap[name]
  }));

  if (filterType && filterType !== 'all') {
    list = list.filter(p => p.type === filterType);
  }

  list.sort((a, b) => b.sold - a.sold);
  return list;
}

/**
 * วาดกราฟแท่งแนวนอน "สินค้ายอดนิยม" 10 อันดับแรกบนหน้าแดชบอร์ด
 */
function renderTopProductsChart() {
  const ctx = document.getElementById('topProductsChart');
  if (!ctx) return;

  const filterType = document.getElementById('top-products-filter')?.value || 'all';
  const top10 = getRankedProducts(filterType).slice(0, 10);

  if (topProductsChart) topProductsChart.destroy();
  topProductsChart = new Chart(ctx, {
    type: 'bar',
    data: {
      labels: top10.length ? top10.map(p => p.name) : ['ยังไม่มีข้อมูลการขาย'],
      datasets: [{
        label: 'จำนวนที่ขายได้ (ชิ้น)',
        data: top10.length ? top10.map(p => p.sold) : [0],
        backgroundColor: '#059669',
        borderRadius: 6
      }]
    },
    options: {
      indexAxis: 'y',
      responsive: true,
      maintainAspectRatio: false,
      plugins: {
        legend: { display: false }
      },
      scales: {
        x: {
          beginAtZero: true,
          ticks: { precision: 0 }
        }
      }
    }
  });
}

function openAllTopProductsModal() {
  const modal = document.getElementById('top-products-modal');
  const mainFilter = document.getElementById('top-products-filter')?.value || 'all';
  const modalFilter = document.getElementById('top-products-modal-filter');
  if (modalFilter) modalFilter.value = mainFilter;
  renderAllTopProductsTable();
  if (modal) modal.classList.remove('hidden');
}

function closeAllTopProductsModal() {
  const modal = document.getElementById('top-products-modal');
  if (modal) modal.classList.add('hidden');
}

function renderAllTopProductsTable() {
  const tbody = document.getElementById('top-products-modal-tbody');
  if (!tbody) return;

  const filterType = document.getElementById('top-products-modal-filter')?.value || 'all';
  const list = getRankedProducts(filterType);

  tbody.innerHTML = list.length
    ? list.map((p, idx) => `
      <tr class="hover:bg-slate-50">
        <td class="p-3 text-center font-heading font-bold text-slate-700">${idx + 1}</td>
        <td class="p-3 font-medium text-slate-800">${p.name}</td>
        <td class="p-3">
          <span class="px-2 py-0.5 rounded-full text-xs ${p.type === 'เครื่องเขียน' ? 'bg-sky-50 text-sky-700 border border-sky-200' : p.type === 'อาหาร/ขนม' ? 'bg-amber-50 text-amber-700 border border-amber-200' : 'bg-slate-100 text-slate-600'}">${p.type}</span>
        </td>
        <td class="p-3 text-right font-heading font-bold text-emerald-700">${p.sold.toLocaleString()}</td>
      </tr>`).join('')
    : '<tr><td colspan="4" class="p-6 text-center text-slate-400">ยังไม่มีข้อมูลการขายในหมวดนี้</td></tr>';
}

function renderHistory() {
  const q = (document.getElementById('history-search')?.value || '').trim().toLowerCase();
  const isAdmin = canEditDelete();
  const tbody = document.getElementById('history-tbody');
  if (!tbody) return;

  const rows = transactions
    .map((t, i) => ({ t, i }))
    .filter(({ t }) => !q || `${t.date} ${t.member} ${t.category} ${t.note}`.toLowerCase().includes(q))
    .reverse();

  tbody.innerHTML = rows.length
    ? rows.map(({ t, i }) => `
      <tr class="hover:bg-slate-50">
        <td class="p-3">${t.date || ''}</td>
        <td class="p-3">${t.member || ''}</td>
        <td class="p-3">${t.category || ''}</td>
        <td class="p-3 text-right font-semibold ${t.type === 'income' ? 'text-emerald-700' : 'text-rose-600'}">${t.type === 'income' ? '+' : '-'}${fmtMoney(t.amount)}</td>
        <td class="p-3 text-slate-500">${t.note || '-'}</td>
        <td class="p-3 text-center whitespace-nowrap">
          ${isAdmin ? `
            <button onclick="editTx(${i})" class="px-2 py-1 mr-1 rounded-lg bg-amber-100 text-amber-800 hover:bg-amber-200 text-xs">แก้ไข</button>
            <button onclick="deleteTx(${i})" class="px-2 py-1 rounded-lg bg-rose-100 text-rose-700 hover:bg-rose-200 text-xs">ลบ</button>
          ` : '<span class="text-xs text-slate-400">-</span>'}
        </td>
      </tr>`).join('')
    : '<tr><td colspan="6" class="p-4 text-center text-slate-400">ไม่พบรายการ</td></tr>';
}

function renderShares() {
  let totalQty = 0, totalVal = 0;
  const byMember = {};
  shares.forEach(s => {
    if (isSharePending(s)) return;
    const q = Number(s.shares) || 0;
    const v = Number(s.totalValue) || q * (Number(s.pricePerShare) || 0);
    totalQty += q;
    totalVal += v;
    const m = String(s.member || 'ไม่ระบุ').trim();
    byMember[m] = (byMember[m] || 0) + v;
  });
  const members = Object.keys(byMember);

  document.getElementById('share-kpi-qty').textContent = `${totalQty.toLocaleString()} หุ้น`;
  document.getElementById('share-kpi-value').textContent = fmtMoney(totalVal);
  document.getElementById('share-kpi-members').textContent = `${members.length} คน`;

  if (shareChart) shareChart.destroy();
  const ctx = document.getElementById('shareChart');
  if (ctx) {
    shareChart = new Chart(ctx, {
      type: 'doughnut',
      data: {
        labels: members.map(m => `${m} (${totalVal > 0 ? ((byMember[m] / totalVal) * 100).toFixed(1) : 0}%)`),
        datasets: [{
          data: members.map(m => byMember[m]),
          backgroundColor: ['#059669', '#2563eb', '#7c3aed', '#d97706', '#e11d48', '#0891b2', '#65a30d']
        }]
      },
      options: { responsive: true, maintainAspectRatio: false }
    });
  }

  const isAdmin = canEditDelete();
  const tbody = document.getElementById('share-history-tbody');
  if (tbody) {
    const sq = (document.getElementById('share-history-search')?.value || '').trim().toLowerCase();
    const filteredShares = shares
      .map((s, i) => ({ s, i }))
      .filter(({ s }) => !sq || `${s.date || ''} ${s.member || ''} ${s.note || ''}`.toLowerCase().includes(sq))
      .reverse();

    tbody.innerHTML = filteredShares.length
      ? filteredShares.map(({ s, i }) => {
        const pending = isSharePending(s);
        const cleanNote = String(s.note || '').replace(/\[รออนุมัติ\]\s*/g, '').trim();
        const statusBadge = pending
          ? '<span class="ml-1.5 px-2 py-0.5 rounded-full text-[11px] bg-amber-100 text-amber-800 font-medium">รออนุมัติ</span>'
          : '<span class="ml-1.5 px-2 py-0.5 rounded-full text-[11px] bg-emerald-100 text-emerald-700 font-medium">อนุมัติแล้ว</span>';
        return `
        <tr class="hover:bg-slate-50 ${pending ? 'bg-amber-50/40' : ''}">
          <td class="p-3">${s.date || ''}</td>
          <td class="p-3 font-medium">${s.member || ''}${statusBadge}</td>
          <td class="p-3 text-right">${Number(s.shares || 0).toLocaleString()}</td>
          <td class="p-3 text-right">${fmtMoney(s.pricePerShare)}</td>
          <td class="p-3 text-right font-semibold ${pending ? 'text-amber-700' : 'text-emerald-700'}">${fmtMoney(s.totalValue)}</td>
          <td class="p-3 text-slate-500">${cleanNote || '-'}</td>
          <td class="p-3 text-center whitespace-nowrap">
            ${isAdmin ? `
              ${pending ? `<button onclick="approveShare(${i})" class="px-2 py-1 mr-1 rounded-lg bg-emerald-600 text-white hover:bg-emerald-700 text-xs font-medium">อนุมัติ</button>` : ''}
              <button onclick="editShare(${i})" class="px-2 py-1 mr-1 rounded-lg bg-amber-100 text-amber-800 hover:bg-amber-200 text-xs">แก้ไข</button>
              <button onclick="deleteShare(${i})" class="px-2 py-1 rounded-lg bg-rose-100 text-rose-700 hover:bg-rose-200 text-xs">ลบ</button>
            ` : (pending ? '<span class="text-xs text-amber-700">รอ Admin อนุมัติ</span>' : '<span class="text-xs text-slate-400">-</span>')}
          </td>
        </tr>`;
      }).join('')
      : '<tr><td colspan="7" class="p-4 text-center text-slate-400">ไม่พบประวัติการซื้อหุ้น</td></tr>';
  }
}

function renderInventory() {
  const latestMap = {};
  inventory.forEach(item => {
    const name = String(item.name || '').trim();
    if (!name) return;
    latestMap[name] = item;
  });
  const allItems = Object.values(latestMap);

  const dl = document.getElementById('inv-name-list');
  if (dl) {
    dl.innerHTML = allItems.map(it => `<option value="${it.name}">`).join('');
  }

  let lowCount = 0, totalCost = 0, totalProfit = 0;
  allItems.forEach(it => {
    const q = Number(it.qtyleft) || 0;
    const c = Number(it.cost) || 0;
    const p = Number(it.price) || 0;
    if (q <= 5) lowCount++;
    totalCost += q * c;
    totalProfit += q * (p - c);
  });

  document.getElementById('inv-kpi-sku').textContent = allItems.length;
  document.getElementById('inv-kpi-low').textContent = lowCount;
  document.getElementById('inv-kpi-cost').textContent = fmtMoney(totalCost);
  document.getElementById('inv-kpi-profit').textContent = fmtMoney(totalProfit);

  const q = (document.getElementById('inv-search')?.value || '').trim().toLowerCase();
  const filtered = allItems.filter(it => !q || String(it.name || '').toLowerCase().includes(q));
  const sumBody = document.getElementById('inv-summary-tbody');
  if (sumBody) {
    const todayMs = new Date(todayStr() + 'T00:00:00').getTime();
    const expiringLots = [];

    // รวมล็อตของสินค้าแต่ละตัว (เรียงตามวันหมดอายุเร็วสุดก่อน - FEFO)
    const lotsByName = {};
    inventoryLots.forEach(lot => {
      if ((Number(lot.qty_remaining) || 0) <= 0 || !lot.expiry_date) return;
      const ln = String(lot.name || '').trim();
      if (!lotsByName[ln]) lotsByName[ln] = [];
      lotsByName[ln].push(lot);
      const diffDays = Math.ceil((new Date(lot.expiry_date + 'T00:00:00').getTime() - todayMs) / 86400000);
      if (diffDays <= 14) {
        expiringLots.push({ ...lot, diffDays });
      }
    });
    expiringLots.sort((a, b) => a.diffDays - b.diffDays);

    // แสดงการ์ดแจ้งเตือนสินค้าใกล้หมดอายุ / หมดอายุแล้ว
    const alertCard = document.getElementById('inv-expiry-alert-card');
    const alertCount = document.getElementById('inv-expiry-alert-count');
    const alertList = document.getElementById('inv-expiry-alert-list');
    if (alertCard && alertCount && alertList) {
      if (expiringLots.length > 0) {
        alertCard.classList.remove('hidden');
        alertCount.textContent = `${expiringLots.length} ล็อต`;
        alertList.innerHTML = expiringLots.map(l => {
          const isExp = l.diffDays <= 0;
          const badgeTxt = isExp ? 'หมดอายุแล้ว!' : `อีก ${l.diffDays} วัน`;
          return `
            <div class="p-2 rounded-xl bg-white border ${isExp ? 'border-rose-300' : 'border-amber-300'} flex items-center justify-between gap-2">
              <div class="min-w-0">
                <div class="font-semibold text-slate-800 truncate">${l.name}</div>
                <div class="text-[11px] text-slate-500">ล็อต ${l.expiry_date} • เหลือ ${l.qty_remaining} ชิ้น</div>
              </div>
              <span class="shrink-0 px-2 py-0.5 rounded-full text-[10px] font-bold ${isExp ? 'bg-rose-600 text-white' : 'bg-amber-100 text-amber-800'}">${badgeTxt}</span>
            </div>`;
        }).join('');
      } else {
        alertCard.classList.add('hidden');
      }
    }

    sumBody.innerHTML = filtered.length
      ? filtered.map(it => {
        const left = Number(it.qtyleft) || 0;
        const badge = left <= 0
          ? '<span class="px-2 py-0.5 rounded-full text-xs bg-rose-100 text-rose-700 font-medium">หมดสต็อก</span>'
          : left <= 5
            ? '<span class="px-2 py-0.5 rounded-full text-xs bg-amber-100 text-amber-700 font-medium">ใกล้หมด</span>'
            : '<span class="px-2 py-0.5 rounded-full text-xs bg-emerald-100 text-emerald-700 font-medium">ปกติ</span>';
        const prodLots = (lotsByName[String(it.name || '').trim()] || [])
          .map(l => `<div class="text-[10px] text-slate-500 mt-0.5">ล็อต ${l.expiry_date} (${l.qty_remaining})</div>`)
          .join('');
        const safeName = String(it.name || '').replace(/'/g, "\\'");
        const safeCode = String(it.barcode || '').trim().replace(/'/g, "\\'");
        return `
          <tr class="hover:bg-slate-50">
            <td class="p-3 font-medium">${it.name}${prodLots}</td>
            <td class="p-3 text-right font-semibold">${left}</td>
            <td class="p-3 text-right">${fmtMoney(it.cost)}</td>
            <td class="p-3 text-right">${fmtMoney(it.price)}</td>
            <td class="p-3 text-right">${fmtMoney(left * (Number(it.cost) || 0))}</td>
            <td class="p-3 text-center">${badge}</td>
            <td class="p-3 text-center whitespace-nowrap">
              <button type="button" onclick="openBarcodePrintModal('${safeName}', ${Number(it.price) || 0}, '${safeCode}')" class="px-2 py-1 rounded-lg bg-indigo-50 hover:bg-indigo-100 text-indigo-700 border border-indigo-200 text-xs font-medium transition">🏷️ พิมพ์</button>
            </td>
          </tr>`;
      }).join('')
      : '<tr><td colspan="7" class="p-4 text-center text-slate-400">ยังไม่มีข้อมูลสินค้า</td></tr>';
  }

  const histBody = document.getElementById('inv-history-tbody');
  const isAdmin = canEditDelete();
  if (histBody) {
    const hq = (document.getElementById('inv-history-search')?.value || '').trim().toLowerCase();
    const filteredInv = inventory
      .map((it, i) => ({ it, i }))
      .filter(({ it }) => !hq || `${it.timestamp || ''} ${it.name || ''} ${it.category || ''} ${it.note || ''}`.toLowerCase().includes(hq))
      .reverse();

    histBody.innerHTML = filteredInv.length
      ? filteredInv.map(({ it, i }) => {
        const typeMatch = String(it.note || '').match(/\[TYPE:([^\]]+)\]/);
        const typeVal = String(it.product_type || '').trim() || (typeMatch && typeMatch[1] ? typeMatch[1].trim() : '');
        const typeBadge = typeVal
          ? `<span class="ml-1.5 px-2 py-0.5 rounded-full text-[11px] ${typeVal === 'เครื่องเขียน' ? 'bg-sky-50 text-sky-700 border border-sky-200' : 'bg-amber-50 text-amber-700 border border-amber-200'}">${typeVal}</span>`
          : '';
        return `
        <tr class="hover:bg-slate-50">
          <td class="p-3 text-xs text-slate-500">${it.timestamp || ''}</td>
          <td class="p-3 font-medium">${it.name || ''}${typeBadge}</td>
          <td class="p-3">${it.category || ''}</td>
          <td class="p-3 text-right font-semibold ${(Number(it.qty) || 0) >= 0 ? 'text-emerald-700' : 'text-rose-600'}">${(Number(it.qty) || 0) >= 0 ? '+' : ''}${it.qty}</td>
          <td class="p-3 text-right">${it.qtyleft}</td>
          <td class="p-3 text-slate-500">${it.note || '-'}</td>
          <td class="p-3 text-center whitespace-nowrap">
            ${isAdmin ? `
              <button onclick="editInv(${i})" class="px-2 py-1 mr-1 rounded-lg bg-amber-100 text-amber-800 hover:bg-amber-200 text-xs">แก้ไข</button>
              <button onclick="deleteInv(${i})" class="px-2 py-1 rounded-lg bg-rose-100 text-rose-700 hover:bg-rose-200 text-xs">ลบ</button>
            ` : '<span class="text-xs text-slate-400">-</span>'}
          </td>
        </tr>`;
      }).join('')
      : '<tr><td colspan="7" class="p-4 text-center text-slate-400">ไม่พบประวัติคลังสินค้า</td></tr>';
  }
}

function renderUsers() {
  const tbody = document.getElementById('users-tbody');
  if (!tbody) return;
  tbody.innerHTML = users.length
    ? users.map((u, i) => `
      <tr class="hover:bg-slate-50">
        <td class="p-3 font-medium">${u.username}</td>
        <td class="p-3">${u.role || 'สมาชิกทั่วไป'}</td>
        <td class="p-3">${u.isAdmin ? '<span class="px-2 py-0.5 rounded-full text-xs bg-indigo-100 text-indigo-700">Admin</span>' : 'สมาชิก'}</td>
        <td class="p-3">${u.isBanned ? '<span class="px-2 py-0.5 rounded-full text-xs bg-amber-100 text-amber-800 font-medium">รออนุมัติ / ถูกระงับ</span>' : '<span class="px-2 py-0.5 rounded-full text-xs bg-emerald-100 text-emerald-700">ปกติ</span>'}</td>
        <td class="p-3 text-center whitespace-nowrap">
          <button onclick="toggleBanUser(${i})" class="px-2 py-1 mr-1 rounded-lg ${u.isBanned ? 'bg-emerald-100 text-emerald-800 hover:bg-emerald-200' : 'bg-amber-100 text-amber-800 hover:bg-amber-200'} text-xs font-medium">${u.isBanned ? 'อนุมัติ / ปลดระงับ' : 'ระงับ'}</button>
          <button onclick="deleteUser(${i})" class="px-2 py-1 rounded-lg bg-rose-100 text-rose-700 hover:bg-rose-200 text-xs">ลบ</button>
        </td>
      </tr>`).join('')
    : '<tr><td colspan="5" class="p-4 text-center text-slate-400">ยังไม่มีผู้ใช้เพิ่มเติม</td></tr>';
}

function renderAll() {
  renderDashboard();
  renderPosCatalog();
  renderPosCart();
  renderPosDailySummary();
  renderHistory();
  renderShares();
  renderInventory();
  renderUsers();
}

// ==================== POS (หน้าร้านค้า) ====================
function setPosPaymentMethod(method) {
  posPaymentMethod = method === 'transfer' ? 'transfer' : 'cash';
  const cashBtn = document.getElementById('pos-pay-cash-btn');
  const trBtn = document.getElementById('pos-pay-transfer-btn');
  const cashSection = document.getElementById('pos-cash-section');
  const transferSection = document.getElementById('pos-transfer-section');
  if (posPaymentMethod === 'cash') {
    if (cashBtn) cashBtn.className = 'py-2 rounded-xl text-xs font-heading font-semibold border-2 border-emerald-600 bg-emerald-50 text-emerald-800 transition';
    if (trBtn) trBtn.className = 'py-2 rounded-xl text-xs font-heading font-semibold border-2 border-slate-200 bg-white text-slate-600 hover:bg-slate-50 transition';
    if (cashSection) cashSection.classList.remove('hidden');
    if (transferSection) transferSection.classList.add('hidden');
  } else {
    if (trBtn) trBtn.className = 'py-2 rounded-xl text-xs font-heading font-semibold border-2 border-sky-600 bg-sky-50 text-sky-800 transition';
    if (cashBtn) cashBtn.className = 'py-2 rounded-xl text-xs font-heading font-semibold border-2 border-slate-200 bg-white text-slate-600 hover:bg-slate-50 transition';
    if (cashSection) cashSection.classList.add('hidden');
    if (transferSection) transferSection.classList.remove('hidden');
  }
  broadcastCustomerDisplay();
}

function renderPosDailySummary() {
  const today = todayStr();
  const dateEl = document.getElementById('pos-daily-date');
  if (dateEl) dateEl.textContent = today;
  let bills = 0, total = 0, cashTotal = 0, transferTotal = 0;
  transactions.forEach(t => {
    if (t.date === today && t.type === 'income' && String(t.note || '').includes('POS:')) {
      const amt = Number(t.amount) || 0;
      bills++;
      total += amt;
      const pm = String(t.payment_method || '').toLowerCase();
      if (pm === 'transfer' || String(t.note || '').includes('[โอน]')) transferTotal += amt;
      else cashTotal += amt;
    }
  });
  const bEl = document.getElementById('pos-daily-bills');
  const tEl = document.getElementById('pos-daily-total');
  const cEl = document.getElementById('pos-daily-cash');
  const trEl = document.getElementById('pos-daily-transfer');
  const startEl = document.getElementById('pos-starting-cash');
  const drawerEl = document.getElementById('pos-daily-drawer-total');

  posStartingCash = Number(localStorage.getItem('coop_pos_starting_cash_' + today) || 0);
  if (startEl && document.activeElement !== startEl) {
    startEl.value = posStartingCash > 0 ? posStartingCash : '';
  }

  if (bEl) bEl.textContent = `${bills} บิล`;
  if (tEl) tEl.textContent = fmtMoney(total);
  if (cEl) cEl.textContent = fmtMoney(cashTotal);
  if (trEl) trEl.textContent = fmtMoney(transferTotal);
  if (drawerEl) drawerEl.textContent = fmtMoney(cashTotal + posStartingCash);
}

/**
 * บันทึกเงินทอนตั้งต้นตอนเช้าแยกตามวัน และอัปเดตยอดเงินสดสุทธิในลิ้นชักทันที
 */
function savePosStartingCash(val) {
  const amt = Math.max(0, Number(val) || 0);
  posStartingCash = amt;
  localStorage.setItem('coop_pos_starting_cash_' + todayStr(), String(amt));
  renderPosDailySummary();
}

/**
 * พักบิลปัจจุบันไว้ชั่วคราว (Hold Bill) เพื่อให้คิดเงินลูกค้าคิวถัดไปได้ทันที
 */
function holdPosBill() {
  if (posCart.length === 0) {
    showToast('ยังไม่มีสินค้าในตะกร้าให้พักบิล', true);
    return;
  }
  posHeldBills.push({
    savedAt: new Date().toLocaleTimeString('th-TH', { hour: '2-digit', minute: '2-digit' }),
    items: JSON.parse(JSON.stringify(posCart))
  });
  localStorage.setItem('coop_pos_held_bills', JSON.stringify(posHeldBills));
  clearPosCart();
  updatePosResumeBtn();
  showToast(`พักบิลเรียบร้อยแล้ว (มีบิลที่พักไว้ ${posHeldBills.length} บิล)`);
}

function updatePosResumeBtn() {
  const btn = document.getElementById('pos-resume-btn');
  if (!btn) return;
  if (posHeldBills.length > 0) {
    btn.classList.remove('hidden');
    btn.textContent = `▶️ เรียกบิล (${posHeldBills.length})`;
  } else {
    btn.classList.add('hidden');
  }
}

function resumePosBill() {
  if (posHeldBills.length === 0) return;
  const held = posHeldBills.pop();
  if (posCart.length > 0) {
    posHeldBills.unshift({
      savedAt: new Date().toLocaleTimeString('th-TH', { hour: '2-digit', minute: '2-digit' }),
      items: JSON.parse(JSON.stringify(posCart))
    });
  }
  posCart = held.items || [];
  localStorage.setItem('coop_pos_held_bills', JSON.stringify(posHeldBills));
  updatePosResumeBtn();
  renderPosCart();
  showToast(`เรียกบิลที่พักไว้เมื่อ ${held.savedAt} กลับมาแล้ว`);
}

function getLatestInventoryMap() {
  const map = {};
  inventory.forEach(it => {
    const name = String(it.name || '').trim();
    if (!name) return;
    map[name] = it;
  });
  return map;
}

function renderPosCatalog() {
  const el = document.getElementById('pos-catalog');
  if (!el) return;
  const q = (document.getElementById('pos-search-input')?.value || '').trim().toLowerCase();
  const items = Object.values(getLatestInventoryMap()).filter(it => {
    if (!q) return true;
    return String(it.name || '').toLowerCase().includes(q) || String(it.barcode || '').toLowerCase().includes(q);
  });

  el.innerHTML = items.length
    ? items.map(it => {
        const left = Number(it.qtyleft) || 0;
        const safeName = String(it.name || '').replace(/'/g, "\\'");
        return `
          <button type="button" onclick="addToPosCart('${safeName}')" class="p-3 rounded-2xl bg-white border border-slate-200 hover:border-emerald-500 hover:shadow-md text-left transition flex flex-col justify-between">
            <div>
              <div class="font-semibold text-sm text-slate-800 line-clamp-2">${it.name}</div>
              <div class="text-xs text-slate-500 mt-0.5">คงเหลือ: <span class="${left <= 0 ? 'text-rose-600 font-bold' : left <= 5 ? 'text-amber-600 font-bold' : 'text-emerald-700 font-semibold'}">${left}</span></div>
            </div>
            <div class="mt-2 font-heading font-bold text-base text-emerald-700">${fmtMoney(it.price)}</div>
          </button>`;
      }).join('')
    : '<div class="col-span-full py-10 text-center text-slate-400 text-sm">ไม่พบสินค้า</div>';
}

function addToPosCart(name) {
  const latest = getLatestInventoryMap()[name];
  if (!latest) return;
  const left = Number(latest.qtyleft) || 0;
  const existing = posCart.find(c => c.name === name);
  if (existing) {
    existing.qty++;
  } else {
    posCart.push({
      name,
      price: Number(latest.price) || 0,
      cost: Number(latest.cost) || 0,
      qty: 1,
      barcode: String(latest.barcode || ''),
      product_type: String(latest.product_type || 'อาหาร/ขนม')
    });
  }
  if (left <= 0) {
    showToast(`⚠️ "${name}" หมดสต็อกในระบบ (ยังขายต่อได้)`, true);
  }
  renderPosCart();
}

function changePosQty(idx, delta) {
  if (!posCart[idx]) return;
  posCart[idx].qty += delta;
  if (posCart[idx].qty <= 0) posCart.splice(idx, 1);
  renderPosCart();
}

function clearPosCart() {
  posCart = [];
  const cashEl = document.getElementById('pos-cash-received');
  if (cashEl) cashEl.value = '';
  renderPosCart();
}

function renderPosCart() {
  const listEl = document.getElementById('pos-cart-list');
  const countEl = document.getElementById('pos-cart-count');
  const totalEl = document.getElementById('pos-cart-total');
  if (!listEl || !countEl || !totalEl) return;

  const totalQty = posCart.reduce((s, c) => s + c.qty, 0);
  const total = posCart.reduce((s, c) => s + c.qty * c.price, 0);
  countEl.textContent = `${totalQty} ชิ้น`;
  totalEl.textContent = fmtMoney(total);

  listEl.innerHTML = posCart.length
    ? posCart.map((c, i) => `
        <div class="py-2.5 flex items-center justify-between gap-2 text-sm">
          <div class="min-w-0">
            <div class="font-medium text-slate-800 truncate">${c.name}</div>
            <div class="text-xs text-slate-500">${fmtMoney(c.price)} × ${c.qty} = ${fmtMoney(c.price * c.qty)}</div>
          </div>
          <div class="flex items-center gap-1 shrink-0">
            <button type="button" onclick="changePosQty(${i}, -1)" class="w-6 h-6 rounded-lg bg-slate-200 hover:bg-slate-300 font-bold">-</button>
            <span class="w-6 text-center font-semibold">${c.qty}</span>
            <button type="button" onclick="changePosQty(${i}, 1)" class="w-6 h-6 rounded-lg bg-emerald-100 hover:bg-emerald-200 text-emerald-800 font-bold">+</button>
          </div>
        </div>`).join('')
    : '<div class="py-8 text-center text-slate-400 text-sm">ยังไม่มีสินค้าในตะกร้า</div>';

  updatePosChange();
  updatePosResumeBtn();
  broadcastCustomerDisplay();
}

function updatePosChange() {
  const changeEl = document.getElementById('pos-change');
  if (!changeEl) return;
  const total = posCart.reduce((s, c) => s + c.qty * c.price, 0);
  const received = Number(document.getElementById('pos-cash-received')?.value) || 0;
  if (received <= 0) {
    changeEl.textContent = '฿0.00';
    changeEl.className = 'w-full px-3 py-2 rounded-xl bg-slate-100 border border-slate-200 text-sm font-heading font-bold text-sky-700';
    return;
  }
  const diff = received - total;
  changeEl.textContent = diff >= 0 ? fmtMoney(diff) : `ขาด ${fmtMoney(Math.abs(diff))}`;
  changeEl.className = diff >= 0
    ? 'w-full px-3 py-2 rounded-xl bg-emerald-50 border border-emerald-200 text-sm font-heading font-bold text-emerald-700'
    : 'w-full px-3 py-2 rounded-xl bg-rose-50 border border-rose-200 text-sm font-heading font-bold text-rose-600';
}

function posScanOrSearch() {
  const input = document.getElementById('pos-search-input');
  const q = String(input?.value || '').trim();
  if (!q) return;
  const latestItems = Object.values(getLatestInventoryMap());
  const match = latestItems.find(it => String(it.barcode || '').trim() === q || String(it.name || '').trim().toLowerCase() === q.toLowerCase())
    || latestItems.find(it => String(it.name || '').toLowerCase().includes(q.toLowerCase()));
  if (match) {
    addToPosCart(match.name);
    if (input) input.value = '';
    renderPosCatalog();
  } else {
    showToast(`ไม่พบสินค้า "${q}"`, true);
  }
}

async function togglePosScanner() {
  const wrap = document.getElementById('pos-scanner-wrap');
  const btn = document.getElementById('pos-scanner-btn');
  if (typeof Html5Qrcode === 'undefined') {
    showToast('ไม่พบไลบรารีสแกนบาร์โค้ด', true);
    return;
  }
  if (isPosScannerRunning) {
    try { await posQrCode.stop(); await posQrCode.clear(); } catch (_) {}
    isPosScannerRunning = false;
    posManualArmed = false;
    wrap.classList.add('hidden');
    btn.textContent = '📷 เปิดกล้องสแกนขาย';
    btn.className = 'px-3.5 py-2 rounded-xl text-sm font-medium bg-indigo-600 hover:bg-indigo-700 text-white shadow transition';
    return;
  }
  wrap.classList.remove('hidden');
  btn.textContent = '⏹ ปิดกล้องขาย';
  btn.className = 'px-3.5 py-2 rounded-xl text-sm font-medium bg-rose-600 hover:bg-rose-700 text-white shadow transition';
  try {
    posQrCode = new Html5Qrcode('pos-barcode-reader');
    isPosScannerRunning = true;
    await posQrCode.start(
      { facingMode: 'environment' },
      { fps: 10, qrbox: { width: 240, height: 110 } },
      (decodedText) => {
        if (!posManualArmed) return;
        const clean = String(decodedText || '').trim();
        if (!clean) return;
        posManualArmed = false;
        const st = document.getElementById('pos-scan-status');
        if (st) st.textContent = `สแกนได้: ${clean}`;
        playScanBeep();
        if (navigator.vibrate) navigator.vibrate(100);
        const match = Object.values(getLatestInventoryMap()).find(it => String(it.barcode || '').trim() === clean);
        if (match) addToPosCart(match.name);
        else showToast(`ไม่พบบาร์โค้ด ${clean} ในคลังสินค้า`, true);
      },
      () => {}
    );
  } catch (err) {
    console.error(err);
    isPosScannerRunning = false;
    wrap.classList.add('hidden');
    btn.textContent = '📷 เปิดกล้องสแกนขาย';
    showToast('เปิดกล้องสแกนไม่สำเร็จ', true);
  }
}

function triggerPosManualScan() {
  if (!isPosScannerRunning) {
    showToast('กรุณากดเปิดกล้องสแกนขายก่อน', true);
    return;
  }
  posManualArmed = true;
  const st = document.getElementById('pos-scan-status');
  if (st) st.textContent = 'กำลังอ่านบาร์โค้ด... เล็งให้อยู่ในกรอบ';
}

async function checkoutPos() {
  if (posCart.length === 0) {
    showToast('ยังไม่มีสินค้าในตะกร้า', true);
    return;
  }
  const total = posCart.reduce((s, c) => s + c.qty * c.price, 0);
  const received = Number(document.getElementById('pos-cash-received')?.value) || 0;
  if (posPaymentMethod === 'cash' && received > 0 && received < total) {
    showToast(`เงินสดไม่พอ ขาดอีก ${fmtMoney(total - received)}`, true);
    return;
  }

  const now = new Date().toISOString().replace('T', ' ').slice(0, 19);
  const summaryNote = `POS: [${posPaymentMethod === 'transfer' ? 'โอน' : 'เงินสด'}] ` +
    posCart.map(c => `${c.name} x${c.qty}`).join(', ');

  const saleTx = {
    date: todayStr(),
    member: currentUser ? currentUser.username : 'POS',
    type: 'income',
    category: 'ขายสินค้า',
    amount: Number(total.toFixed(2)),
    payment_method: posPaymentMethod,
    note: summaryNote
  };
  transactions.push(saleTx);
  localStorage.setItem('coop_tx', JSON.stringify(transactions));

  const latestMap = getLatestInventoryMap();
  const invRequests = [];
  posCart.forEach(c => {
    const prevLeft = Number((latestMap[c.name] || {}).qtyleft) || 0;
    const invItem = {
      timestamp: now,
      name: c.name,
      category: 'ขายออก (-)',
      qty: -Math.abs(c.qty),
      qtyleft: prevLeft - Math.abs(c.qty),
      cost: c.cost,
      price: c.price,
      note: 'ขายหน้าร้าน POS',
      barcode: c.barcode,
      product_type: c.product_type
    };
    inventory.push(invItem);
    invRequests.push(invItem);
  });
  localStorage.setItem('coop_inventory', JSON.stringify(inventory));

  broadcastCustomerDisplay({
    status: 'thankyou',
    paidTotal: total,
    paidMethod: posPaymentMethod,
    received,
    change: received > total ? received - total : 0
  });

  clearPosCart();
  renderAll();

  const okTx = await sendToSheet({ action: 'tx_add', ...saleTx });
  for (const it of invRequests) {
    await sendToSheet({ action: 'inv_add', ...it });
  }
  if (okTx) {
    showToast(`คิดเงินสำเร็จ ${fmtMoney(total)} และบันทึกเข้าฐานข้อมูลแล้ว`);
    await syncFromSheets(false);
  }
}

/**
 * สร้างรหัสบาร์โค้ดเฉพาะของสหกรณ์ชั้น 8 (ขึ้นต้นด้วย C8 + เลขเวลา 6 หลัก)
 */
function generateCoopBarcode() {
  const code = 'C8' + String(Date.now()).slice(-8);
  const el = document.getElementById('inv-barcode');
  if (el) {
    el.value = code;
    showToast(`สร้างรหัสบาร์โค้ด ${code} แล้ว`);
  }
}

let currentPrintBarcode = { name: '', price: 0, code: '' };

function openBarcodePrintModal(name, price, code) {
  const finalCode = code || ('C8' + String(name).split('').reduce((a, c) => a + c.charCodeAt(0), 100000));
  currentPrintBarcode = { name, price: Number(price) || 0, code: finalCode };
  document.getElementById('bc-label-name').textContent = name;
  document.getElementById('bc-label-price').textContent = fmtMoney(price);
  if (typeof JsBarcode !== 'undefined') {
    JsBarcode('#bc-label-svg', finalCode, {
      format: 'CODE128',
      width: 2,
      height: 55,
      displayValue: true,
      fontSize: 13
    });
  }
  document.getElementById('barcode-print-modal').classList.remove('hidden');
}

function closeBarcodePrintModal() {
  const modal = document.getElementById('barcode-print-modal');
  if (modal) modal.classList.add('hidden');
}

function printBarcodeLabels() {
  const qty = Math.min(40, Math.max(1, Number(document.getElementById('bc-print-qty')?.value) || 4));
  const svgHtml = document.getElementById('bc-label-svg')?.outerHTML || '';
  const win = window.open('', '_blank', 'width=800,height=600');
  if (!win) {
    showToast('เบราว์เซอร์บล็อกหน้าต่างพิมพ์ กรุณาอนุญาต Pop-up', true);
    return;
  }
  const labels = Array.from({ length: qty }).map(() => `
    <div style="border:1px dashed #94a3b8;border-radius:10px;padding:12px;text-align:center;page-break-inside:avoid;">
      <div style="font-weight:700;font-size:14px;color:#0f172a;">${currentPrintBarcode.name}</div>
      <div style="font-weight:700;font-size:18px;color:#047857;margin:2px 0;">${fmtMoney(currentPrintBarcode.price)}</div>
      <div style="display:flex;justify-content:center;">${svgHtml}</div>
      <div style="font-size:9px;color:#64748b;">สหกรณ์ชั้น 8</div>
    </div>
  `).join('');
  win.document.write(`<!DOCTYPE html><html lang="th"><head><meta charset="UTF-8"><title>พิมพ์ป้ายราคา - ${currentPrintBarcode.name}</title>
    <style>body{font-family:'Noto Sans Thai',sans-serif;padding:16px;} .grid{display:grid;grid-template-columns:repeat(3,1fr);gap:12px;} @media print{button{display:none;}}</style>
    </head><body><button onclick="window.print()" style="margin-bottom:12px;padding:8px 16px;background:#4f46e5;color:#fff;border:none;border-radius:8px;cursor:pointer;">🖨️ กดพิมพ์หน้านี้</button>
    <div class="grid">${labels}</div></body></html>`);
  win.document.close();
}

// Init
(function init() {
  const savedTheme = localStorage.getItem('coop_theme') || 'emerald';
  setTheme(savedTheme);
  if (currentUser) {
    enterApp();
  }
})();
