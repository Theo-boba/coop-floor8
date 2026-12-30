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
let auditLogs = JSON.parse(localStorage.getItem('coop_audit_logs') || '[]');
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
    const payload = { ...params };
    if (currentUser && currentUser.username && !payload.actor) {
      payload.actor = currentUser.username;
    }
    const qs = new URLSearchParams(payload).toString();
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
    const [txRes, shareRes, invRes, userRes, lotRes, auditRes] = await Promise.all([
      fetch(`${sheetsUrl}?sheet=transactions`),
      fetch(`${sheetsUrl}?sheet=shares`),
      fetch(`${sheetsUrl}?sheet=inventory`),
      fetch(`${sheetsUrl}?sheet=users`),
      fetch(`${sheetsUrl}?sheet=inventory_lots`),
      fetch(`${sheetsUrl}?sheet=audit_logs`)
    ]);
    const txData = await txRes.json();
    const shareData = await shareRes.json();
    const invData = await invRes.json();
    const userData = await userRes.json();
    const lotData = await lotRes.json().catch(() => []);
    const auditData = await auditRes.json().catch(() => []);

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
    if (Array.isArray(auditData)) {
      auditLogs = auditData;
      localStorage.setItem('coop_audit_logs', JSON.stringify(auditLogs));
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
  const navAudit = document.getElementById('nav-audit');
  if (navAudit) navAudit.classList.toggle('hidden', !isAdmin);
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
  if ((tab === 'users' || tab === 'audit' || tab === 'sheets') && (!currentUser || !currentUser.isAdmin)) {
    showToast('หน้านี้สำหรับ Admin เท่านั้น', true);
    return;
  }
  ['dashboard', 'pos', 'add', 'history', 'shares', 'inventory', 'users', 'audit', 'sheets'].forEach(t => {
    const el = document.getElementById(`tab-${t}`);
    if (el) el.classList.toggle('hidden', t !== tab);
  });
  document.querySelectorAll('.tab-btn').forEach(btn => {
    btn.classList.toggle('active', btn.dataset.tab === tab);
  });
  if (tab === 'dashboard') renderDashboard();
  if (tab === 'pos') { renderPosCatalog(); renderPosCart(); renderPosDailySummary(); }
  if (tab === 'shares') renderShares();
  if (tab === 'inventory') renderInventory();
  if (tab === 'audit') renderAuditLogs();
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

  // ตรวจสอบว่ารายการนี้ผูกกับคลังสินค้าหรือไม่
  const txNote = String(target.note || '');
  const txCat = String(target.category || '').trim();
  const txDate = String(target.date || '');
  const invMatch = txNote.match(/คลังสินค้า:\s*(.+?)\s+x(\d+)/);
  const isLinkedInv = target.type === 'expense' && txCat === 'ซื้อสินค้าเข้าร้าน' && Boolean(invMatch);
  const isLinkedPos = target.type === 'income' && txNote.includes('POS:');

  const okConfirm = await confirmActionModal(
    'ยืนยันลบประวัติรายการ',
    `ต้องการลบ "${txCat || 'รายการ'}" ยอด ${fmtMoney(target.amount)}${(isLinkedInv || isLinkedPos) ? ' และรายการที่ผูกกันในคลังสินค้า' : ''} ใช่หรือไม่?`
  );
  if (!okConfirm) return;

  transactions.splice(index, 1);
  localStorage.setItem('coop_tx', JSON.stringify(transactions));

  // ตามไปลบรายการใน inventory ที่ตรงกัน
  const invToDelete = [];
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
        invToDelete.push({ idx: i, id: it.id ?? '' });
        break;
      }
    }
  } else if (isLinkedPos) {
    // กรณีลบบิลขาย POS (เช่น "POS: [เงินสด] น้ำดื่ม x2, ขนมปัง x1")
    const cleanItemsStr = txNote.replace(/.*POS:\s*(\[[^\]]+\]\s*)?/, '');
    const pairs = cleanItemsStr.split(',').map(s => s.trim()).filter(Boolean);
    pairs.forEach(pair => {
      const m = pair.match(/^(.+?)\s+x(\d+)$/);
      if (!m) return;
      const pName = m[1].trim();
      const pQty = Number(m[2]) || 0;
      for (let i = inventory.length - 1; i >= 0; i--) {
        if (invToDelete.some(d => d.idx === i)) continue;
        const it = inventory[i];
        const itDate = String(it.timestamp || '').slice(0, 10);
        if (
          String(it.name || '').trim() === pName &&
          String(it.category || '').includes('ขายออก') &&
          Math.abs(Number(it.qty) || 0) === pQty &&
          (!txDate || !itDate || itDate === txDate)
        ) {
          invToDelete.push({ idx: i, id: it.id ?? '' });
          break;
        }
      }
    });
  }

  // ลบออกจาก array inventory หน้าบ้าน (เรียงจาก index มากไปน้อยเพื่อไม่ให้ index เลื่อน)
  invToDelete.sort((a, b) => b.idx - a.idx);
  invToDelete.forEach(d => inventory.splice(d.idx, 1));
  if (invToDelete.length > 0) {
    localStorage.setItem('coop_inventory', JSON.stringify(inventory));
  }

  renderAll();
  const okTx = await sendToSheet({ action: 'tx_delete', id: target.id ?? '', rowIndex: index });
  let okInv = true;
  for (const d of invToDelete) {
    const res = await sendToSheet({ action: 'inv_delete', id: d.id, rowIndex: d.idx });
    if (!res) okInv = false;
  }
  if (okTx && okInv) {
    showToast(invToDelete.length > 0
      ? `ลบรายการและข้อมูลคลังสินค้าที่เกี่ยวข้อง (${invToDelete.length} รายการ) เรียบร้อยแล้ว`
      : 'ลบรายการออกจากระบบแล้ว');
    await syncFromSheets(false);
  }
}

/**
 * เรนเดอร์ทุกหน้าหลักของแอป
 */
function renderAll() {
  renderDashboard();
  renderHistory();
  renderShares();
  renderInventory();
  renderUsers();
  renderAuditLogs();
  renderPosCatalog();
  renderPosCart();
  renderPosDailySummary();
}

/**
 * วาดหน้าแดชบอร์ด: KPI + กราฟเส้นการตลาด + กราฟแท่งหมวดหมู่ + กราฟสินค้ายอดนิยม + 5 รายการล่าสุด
 */
function renderDashboard() {
  const totalInc = transactions.filter(t => t.type === 'income').reduce((s, t) => s + (Number(t.amount) || 0), 0);
  const totalExp = transactions.filter(t => t.type === 'expense').reduce((s, t) => s + (Number(t.amount) || 0), 0);
  const bal = totalInc - totalExp;
  const margin = totalInc > 0 ? ((bal / totalInc) * 100) : 0;

  const kpiInc = document.getElementById('kpi-income');
  const kpiExp = document.getElementById('kpi-expense');
  const kpiBal = document.getElementById('kpi-balance');
  const kpiMargin = document.getElementById('kpi-margin');
  if (kpiInc) kpiInc.textContent = fmtMoney(totalInc);
  if (kpiExp) kpiExp.textContent = fmtMoney(totalExp);
  if (kpiBal) kpiBal.textContent = fmtMoney(bal);
  if (kpiMargin) kpiMargin.textContent = `อัตรากำไร ${margin.toFixed(1)}%`;

  // กรองตามช่วงวันที่
  const filter = document.getElementById('dashboard-date-filter')?.value || 'all';
  const now = new Date();
  const today = todayStr();
  const filteredTx = transactions.filter(t => {
    if (!t.date || filter === 'all') return true;
    const d = new Date(t.date + 'T00:00:00');
    if (filter === 'today') return t.date === today;
    if (filter === 'week') {
      const diff = (now - d) / (1000 * 60 * 60 * 24);
      return diff >= 0 && diff <= 7;
    }
    if (filter === '7') return ((now - d) / (1000 * 60 * 60 * 24)) <= 7;
    if (filter === '30') return ((now - d) / (1000 * 60 * 60 * 24)) <= 30;
    if (filter === 'month') return t.date.slice(0, 7) === today.slice(0, 7);
    if (filter === 'year') return t.date.slice(0, 4) === today.slice(0, 4);
    return true;
  });

  // กราฟเส้นแนวโน้มการเงิน
  const byDate = {};
  filteredTx.forEach(t => {
    const d = t.date || 'ไม่ระบุ';
    if (!byDate[d]) byDate[d] = { inc: 0, exp: 0 };
    if (t.type === 'income') byDate[d].inc += Number(t.amount) || 0;
    else byDate[d].exp += Number(t.amount) || 0;
  });
  const dates = Object.keys(byDate).sort();
  const mCtx = document.getElementById('marketingChart');
  if (mCtx && typeof Chart !== 'undefined') {
    if (marketingChart) marketingChart.destroy();
    marketingChart = new Chart(mCtx, {
      type: 'line',
      data: {
        labels: dates.length ? dates : ['ไม่มีข้อมูล'],
        datasets: [
          {
            label: 'รายรับ',
            data: dates.length ? dates.map(d => byDate[d].inc) : [0],
            borderColor: '#059669',
            backgroundColor: 'rgba(5,150,105,0.12)',
            fill: true,
            tension: 0.35
          },
          {
            label: 'รายจ่าย',
            data: dates.length ? dates.map(d => byDate[d].exp) : [0],
            borderColor: '#e11d48',
            backgroundColor: 'rgba(225,29,72,0.10)',
            fill: true,
            tension: 0.35
          }
        ]
      },
      options: { responsive: true, maintainAspectRatio: false }
    });
  }

  // กราฟแท่งเปรียบเทียบตามหมวดหมู่
  const byCat = {};
  filteredTx.forEach(t => {
    const c = t.category || 'อื่นๆ';
    if (!byCat[c]) byCat[c] = { inc: 0, exp: 0 };
    if (t.type === 'income') byCat[c].inc += Number(t.amount) || 0;
    else byCat[c].exp += Number(t.amount) || 0;
  });
  const cats = Object.keys(byCat);
  const cCtx = document.getElementById('categoryChart');
  if (cCtx && typeof Chart !== 'undefined') {
    if (categoryChart) categoryChart.destroy();
    categoryChart = new Chart(cCtx, {
      type: 'bar',
      data: {
        labels: cats.length ? cats : ['ไม่มีข้อมูล'],
        datasets: [
          { label: 'รายรับ', data: cats.length ? cats.map(c => byCat[c].inc) : [0], backgroundColor: '#10b981', borderRadius: 6 },
          { label: 'รายจ่าย', data: cats.length ? cats.map(c => byCat[c].exp) : [0], backgroundColor: '#f43f5e', borderRadius: 6 }
        ]
      },
      options: { responsive: true, maintainAspectRatio: false }
    });
  }

  // รายการล่าสุด 5 รายการ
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

function getRankedProducts(filterType = 'all') {
  const typeMap = {};
  const soldMap = {};
  inventory.forEach(it => {
    const name = String(it.name || '').trim();
    if (!name) return;
    if (it.product_type) typeMap[name] = it.product_type;
    const typeMatch = String(it.note || '').match(/\[TYPE:([^\]]+)\]/);
    if (typeMatch && typeMatch[1]) typeMap[name] = typeMatch[1].trim();
    const cat = String(it.category || '');
    const qty = Number(it.qty) || 0;
    if (cat.includes('ขายออก') || (qty < 0 && String(it.note || '').includes('POS'))) {
      soldMap[name] = (soldMap[name] || 0) + Math.abs(qty);
    }
  });
  let list = Object.keys(soldMap).map(name => ({ name, type: typeMap[name] || 'ไม่ระบุ', sold: soldMap[name] }));
  if (filterType && filterType !== 'all') list = list.filter(p => p.type === filterType);
  list.sort((a, b) => b.sold - a.sold);
  return list;
}

function renderTopProductsChart() {
  const ctx = document.getElementById('topProductsChart');
  if (!ctx || typeof Chart === 'undefined') return;
  const filterType = document.getElementById('top-products-filter')?.value || 'all';
  const top10 = getRankedProducts(filterType).slice(0, 10);
  if (topProductsChart) topProductsChart.destroy();
  topProductsChart = new Chart(ctx, {
    type: 'bar',
    data: {
      labels: top10.length ? top10.map(p => p.name) : ['ยังไม่มีข้อมูลการขาย'],
      datasets: [{ label: 'จำนวนที่ขายได้ (ชิ้น)', data: top10.length ? top10.map(p => p.sold) : [0], backgroundColor: '#059669', borderRadius: 6 }]
    },
    options: { indexAxis: 'y', responsive: true, maintainAspectRatio: false, plugins: { legend: { display: false } }, scales: { x: { beginAtZero: true, ticks: { precision: 0 } } } }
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
        <td class="p-3"><span class="px-2 py-0.5 rounded-full text-xs ${p.type === 'เครื่องเขียน' ? 'bg-sky-50 text-sky-700 border border-sky-200' : 'bg-amber-50 text-amber-700 border border-amber-200'}">${p.type}</span></td>
        <td class="p-3 text-right font-heading font-bold text-emerald-700">${p.sold.toLocaleString()}</td>
      </tr>`).join('')
    : '<tr><td colspan="4" class="p-6 text-center text-slate-400">ยังไม่มีข้อมูลการขายในหมวดนี้</td></tr>';
}

function renderHistory() {
  const tbody = document.getElementById('history-tbody');
  if (!tbody) return;
  const q = (document.getElementById('history-search')?.value || '').trim().toLowerCase();
  const isAdmin = canEditDelete();
  const rows = transactions.map((t, i) => ({ t, i })).filter(({ t }) => {
    if (!q) return true;
    return `${t.date || ''} ${t.member || ''} ${t.category || ''} ${t.note || ''}`.toLowerCase().includes(q);
  }).reverse();
  tbody.innerHTML = rows.length
    ? rows.map(({ t, i }) => `
      <tr class="hover:bg-slate-50">
        <td class="p-3 whitespace-nowrap">${t.date || ''}</td>
        <td class="p-3">${t.member || ''}</td>
        <td class="p-3">${t.category || ''}</td>
        <td class="p-3 text-right font-semibold ${t.type === 'income' ? 'text-emerald-700' : 'text-rose-600'}">${t.type === 'income' ? '+' : '-'}${fmtMoney(t.amount)}</td>
        <td class="p-3 text-slate-500">${t.note || '-'}</td>
        <td class="p-3 text-center whitespace-nowrap">
          ${isAdmin ? `<button onclick="editTx(${i})" class="px-2 py-1 text-xs rounded-lg bg-amber-100 text-amber-800 hover:bg-amber-200 mr-1">แก้ไข</button><button onclick="deleteTx(${i})" class="px-2 py-1 text-xs rounded-lg bg-rose-100 text-rose-700 hover:bg-rose-200">ลบ</button>` : '-'}
        </td>
      </tr>`).join('')
    : '<tr><td colspan="6" class="p-6 text-center text-slate-400">ไม่พบรายการ</td></tr>';
}

// ==================== SHARES ====================
function calcShareTotal() {
  const qty = Number(document.getElementById('share-qty')?.value) || 0;
  const price = Number(document.getElementById('share-price')?.value) || 0;
  const el = document.getElementById('share-total-preview');
  if (el) el.textContent = fmtMoney(qty * price);
}

function renderShares() {
  const totalQty = shares.reduce((s, r) => s + (Number(r.shares) || 0), 0);
  const totalVal = shares.reduce((s, r) => s + (Number(r.totalValue) || 0), 0);
  const byMember = {};
  shares.forEach(r => {
    const m = String(r.member || 'ไม่ระบุ').trim();
    byMember[m] = (byMember[m] || 0) + (Number(r.shares) || 0);
  });
  const members = Object.keys(byMember);
  const qEl = document.getElementById('share-kpi-qty');
  const vEl = document.getElementById('share-kpi-value');
  const mEl = document.getElementById('share-kpi-members');
  if (qEl) qEl.textContent = `${totalQty.toLocaleString()} หุ้น`;
  if (vEl) vEl.textContent = fmtMoney(totalVal);
  if (mEl) mEl.textContent = `${members.length} คน`;

  const sCtx = document.getElementById('shareChart');
  if (sCtx && typeof Chart !== 'undefined') {
    if (shareChart) shareChart.destroy();
    shareChart = new Chart(sCtx, {
      type: 'doughnut',
      data: {
        labels: members.length ? members : ['ยังไม่มีหุ้น'],
        datasets: [{ data: members.length ? members.map(m => byMember[m]) : [1], backgroundColor: ['#059669', '#0284c7', '#6366f1', '#f59e0b', '#e11d48', '#14b8a6'] }]
      },
      options: { responsive: true, maintainAspectRatio: false }
    });
  }

  const tbody = document.getElementById('share-history-tbody');
  if (!tbody) return;
  const q = (document.getElementById('share-history-search')?.value || '').trim().toLowerCase();
  const isAdmin = canEditDelete();
  const rows = shares.map((r, i) => ({ r, i })).filter(({ r }) => {
    if (!q) return true;
    return `${r.date || ''} ${r.member || ''} ${r.note || ''}`.toLowerCase().includes(q);
  }).reverse();
  tbody.innerHTML = rows.length
    ? rows.map(({ r, i }) => `
      <tr class="hover:bg-slate-50">
        <td class="p-3">${r.date || ''}</td>
        <td class="p-3 font-medium">${r.member || ''}</td>
        <td class="p-3 text-right">${Number(r.shares) || 0}</td>
        <td class="p-3 text-right">${fmtMoney(r.pricePerShare)}</td>
        <td class="p-3 text-right font-semibold text-emerald-700">${fmtMoney(r.totalValue)}</td>
        <td class="p-3 text-slate-500">${r.note || '-'}</td>
        <td class="p-3 text-center whitespace-nowrap">
          ${isAdmin ? `<button onclick="deleteShare(${i})" class="px-2 py-1 text-xs rounded-lg bg-rose-100 text-rose-700 hover:bg-rose-200">ลบ</button>` : '-'}
        </td>
      </tr>`).join('')
    : '<tr><td colspan="7" class="p-6 text-center text-slate-400">ยังไม่มีประวัติการซื้อหุ้น</td></tr>';
  renderDividendCalc();
}

/**
 * คำนวณเงินปันผลอัตโนมัติตามสัดส่วนหุ้นและ % ของกำไรสุทธิ
 */
function renderDividendCalc() {
  const tbody = document.getElementById('dividend-tbody');
  if (!tbody) return;
  const pct = Math.min(100, Math.max(0, Number(document.getElementById('dividend-pct')?.value) || 0));
  const totalInc = transactions.filter(t => t.type === 'income').reduce((s, t) => s + (Number(t.amount) || 0), 0);
  const totalExp = transactions.filter(t => t.type === 'expense').reduce((s, t) => s + (Number(t.amount) || 0), 0);
  const netProfit = Math.max(0, totalInc - totalExp);
  const pool = netProfit * (pct / 100);

  const byMember = {};
  let totalShares = 0;
  shares.forEach(r => {
    const m = String(r.member || 'ไม่ระบุ').trim();
    const q = Number(r.shares) || 0;
    byMember[m] = (byMember[m] || 0) + q;
    totalShares += q;
  });
  const perShare = totalShares > 0 ? pool / totalShares : 0;

  if (document.getElementById('div-net-profit')) document.getElementById('div-net-profit').textContent = fmtMoney(netProfit);
  if (document.getElementById('div-pool-amount')) document.getElementById('div-pool-amount').textContent = fmtMoney(pool);
  if (document.getElementById('div-per-share')) document.getElementById('div-per-share').textContent = fmtMoney(perShare);

  const members = Object.keys(byMember);
  tbody.innerHTML = members.length
    ? members.map(m => {
      const q = byMember[m];
      const ratio = totalShares > 0 ? (q / totalShares) * 100 : 0;
      const amt = q * perShare;
      return `<tr class="hover:bg-slate-50">
        <td class="p-3 font-medium text-slate-800">${m}</td>
        <td class="p-3 text-right">${q.toLocaleString()}</td>
        <td class="p-3 text-right">${ratio.toFixed(1)}%</td>
        <td class="p-3 text-right font-heading font-bold text-emerald-700">${fmtMoney(amt)}</td>
      </tr>`;
    }).join('')
    : '<tr><td colspan="4" class="p-4 text-center text-slate-400">ยังไม่มีข้อมูลผู้ถือหุ้น</td></tr>';
}

/**
 * แสดงตาราง Audit Log สำหรับ Admin
 */
function renderAuditLogs() {
  const tbody = document.getElementById('audit-tbody');
  if (!tbody) return;
  const q = (document.getElementById('audit-search')?.value || '').trim().toLowerCase();
  const rows = auditLogs.filter(a => {
    if (!q) return true;
    return `${a.timestamp || ''} ${a.actor || ''} ${a.action || ''} ${a.target || ''} ${a.detail || ''}`.toLowerCase().includes(q);
  });
  tbody.innerHTML = rows.length
    ? rows.map(a => `
      <tr class="hover:bg-slate-50">
        <td class="p-3 whitespace-nowrap text-xs text-slate-500">${a.timestamp || ''}</td>
        <td class="p-3 font-medium text-slate-800">${a.actor || '-'}</td>
        <td class="p-3"><span class="px-2 py-0.5 rounded-full text-xs bg-indigo-50 text-indigo-700 border border-indigo-200">${a.action || '-'}</span></td>
        <td class="p-3 text-slate-700">${a.target || '-'}</td>
        <td class="p-3 text-slate-500 text-xs">${a.detail || '-'}</td>
      </tr>`).join('')
    : '<tr><td colspan="5" class="p-6 text-center text-slate-400">ยังไม่มีประวัติการทำงานของ Admin</td></tr>';
}

/**
 * ฟังก์ชันช่วยดาวน์โหลดไฟล์ CSV (รองรับภาษาไทยใน Microsoft Excel ด้วย UTF-8 BOM)
 */
function downloadCsv(filename, headers, rows) {
  const escapeCell = (v) => `"${String(v ?? '').replace(/"/g, '""')}"`;
  const csvContent = '\uFEFF' + [headers.map(escapeCell).join(','), ...rows.map(r => r.map(escapeCell).join(','))].join('\r\n');
  const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
  showToast(`ดาวน์โหลด ${filename} เรียบร้อยแล้ว`);
}

function exportTransactionsCsv() {
  downloadCsv(
    `coop8-transactions-${todayStr()}.csv`,
    ['วันที่', 'ผู้บันทึก', 'ประเภท', 'หมวดหมู่', 'จำนวนเงิน', 'หมายเหตุ'],
    transactions.map(t => [t.date, t.member, t.type === 'income' ? 'รายรับ' : 'รายจ่าย', t.category, t.amount, t.note])
  );
}

function exportInventoryCsv() {
  const items = getLatestInventoryProducts();
  downloadCsv(
    `coop8-inventory-${todayStr()}.csv`,
    ['ชื่อสินค้า', 'บาร์โค้ด', 'ประเภทสินค้า', 'คงเหลือ', 'ทุนต่อชิ้น', 'ราคาขาย', 'มูลค่าทุนรวม'],
    items.map(x => [x.name, x.barcode, x.product_type, x.qtyleft, x.cost, x.price, Math.max(0, x.qtyleft) * x.cost])
  );
}

function exportSharesCsv() {
  downloadCsv(
    `coop8-shares-${todayStr()}.csv`,
    ['วันที่', 'ผู้ถือหุ้น', 'จำนวนหุ้น', 'ราคาต่อหุ้น', 'มูลค่ารวม', 'หมายเหตุ'],
    shares.map(r => [r.date, r.member, r.shares, r.pricePerShare, r.totalValue, r.note])
  );
}

async function deleteShare(index) {
  if (!canEditDelete()) return;
  const r = shares[index];
  if (!r) return;
  const ok = await confirmActionModal('ยืนยันลบหุ้น', `ต้องการลบรายการหุ้นของ "${r.member}" จำนวน ${r.shares} หุ้น ใช่หรือไม่?`);
  if (!ok) return;
  shares.splice(index, 1);
  localStorage.setItem('coop_shares', JSON.stringify(shares));
  renderAll();
  const res = await sendToSheet({ action: 'share_delete', id: r.id ?? '', rowIndex: index });
  if (res) { showToast('ลบรายการหุ้นแล้ว'); await syncFromSheets(false); }
}

function cancelEditShare() {
  editingShareIndex = null;
  const form = document.getElementById('share-form');
  if (form) form.reset();
  if (document.getElementById('share-date')) document.getElementById('share-date').value = todayStr();
  if (document.getElementById('share-member')) document.getElementById('share-member').value = currentUser ? currentUser.username : '';
  const cancelBtn = document.getElementById('share-cancel-edit-btn');
  if (cancelBtn) cancelBtn.classList.add('hidden');
  calcShareTotal();
}

function closeShareConfirmModal() {
  const modal = document.getElementById('share-confirm-modal');
  if (modal) modal.classList.add('hidden');
}

function confirmShareSubmit() {
  closeShareConfirmModal();
  const form = document.getElementById('share-form');
  if (form) form.dispatchEvent(new Event('submit', { cancelable: true, bubbles: true }));
}

// ==================== INVENTORY & COST CALC ====================
function calcInvUnitCost() {
  const totalCost = Number(document.getElementById('inv-total-cost')?.value) || 0;
  const qty = Number(document.getElementById('inv-qty')?.value) || 0;
  const costEl = document.getElementById('inv-cost');
  if (costEl && totalCost > 0 && qty > 0) {
    costEl.value = (totalCost / qty).toFixed(2);
  }
  calcInvProfit();
}

function calcInvProfit() {
  const cost = Number(document.getElementById('inv-cost')?.value) || 0;
  const price = Number(document.getElementById('inv-price')?.value) || 0;
  const profit = price - cost;
  const pct = cost > 0 ? ((profit / cost) * 100) : 0;
  const el = document.getElementById('inv-profit-preview');
  if (el) {
    el.textContent = `${fmtMoney(profit)} (${pct.toFixed(1)}%)`;
    el.className = `text-base font-heading font-bold ${profit >= 0 ? 'text-emerald-700' : 'text-rose-600'}`;
  }
}

function updateInvPrevQty() {
  const name = (document.getElementById('inv-name')?.value || '').trim();
  const hint = document.getElementById('inv-prev-hint');
  if (!hint) return;
  if (!name) { hint.textContent = 'ยอดคงเหลือล่าสุดในระบบ: -'; return; }
  let last = null;
  for (let i = inventory.length - 1; i >= 0; i--) {
    if (String(inventory[i].name || '').trim() === name) { last = inventory[i]; break; }
  }
  hint.textContent = last ? `ยอดคงเหลือล่าสุดในระบบ: ${last.qtyleft} ชิ้น (ทุน ${fmtMoney(last.cost)} / ขาย ${fmtMoney(last.price)})` : 'สินค้าใหม่ (ยังไม่เคยมีในระบบ)';
  if (last) {
    const costEl = document.getElementById('inv-cost');
    const priceEl = document.getElementById('inv-price');
    const bcEl = document.getElementById('inv-barcode');
    if (costEl && !(Number(document.getElementById('inv-total-cost')?.value) > 0)) costEl.value = last.cost || 0;
    if (priceEl && !(Number(priceEl.value) > 0)) priceEl.value = last.price || 0;
    if (bcEl && !bcEl.value && last.barcode) bcEl.value = last.barcode;
    calcInvProfit();
  }
}

function lookupBarcode(code) {
  const c = String(code || '').trim();
  if (!c) return;
  const found = [...inventory].reverse().find(it => String(it.barcode || '').trim() === c);
  if (found) {
    document.getElementById('inv-name').value = found.name || '';
    document.getElementById('inv-cost').value = found.cost || 0;
    document.getElementById('inv-price').value = found.price || 0;
    if (found.product_type && document.getElementById('inv-product-type')) {
      document.getElementById('inv-product-type').value = found.product_type;
    }
    updateInvPrevQty();
    calcInvProfit();
  }
}

const invForm = document.getElementById('inv-form');
if (invForm) {
  invForm.addEventListener('submit', async (e) => {
    e.preventDefault();
    const name = document.getElementById('inv-name').value.trim();
    const category = document.getElementById('inv-category').value;
    const rawQty = Math.abs(Number(document.getElementById('inv-qty').value) || 0);
    const qtyDelta = category.includes('(-)') ? -rawQty : rawQty;
    const cost = Number(document.getElementById('inv-cost').value) || 0;
    const price = Number(document.getElementById('inv-price').value) || 0;
    const barcode = (document.getElementById('inv-barcode')?.value || '').trim();
    const product_type = document.getElementById('inv-product-type')?.value || 'อาหาร/ขนม';
    const expiry_date = document.getElementById('inv-expiry-date')?.value || '';
    const note = (document.getElementById('inv-note')?.value || '').trim();
    const timestamp = new Date().toISOString().replace('T', ' ').slice(0, 19);

    if (editingInvIndex !== null) {
      if (!canEditDelete()) { showToast('เฉพาะ Admin เท่านั้นที่แก้ไขได้', true); return; }
      const idx = editingInvIndex;
      const oldItem = inventory[idx] || {};
      const updated = { ...oldItem, name, category, qty: qtyDelta, qtyleft: oldItem.qtyleft ?? qtyDelta, cost, price, barcode, product_type, note };
      inventory[idx] = updated;
      localStorage.setItem('coop_inventory', JSON.stringify(inventory));
      cancelEditInv();
      renderAll();
      const ok = await sendToSheet({ action: 'inv_update', id: oldItem.id ?? '', rowIndex: idx, timestamp: oldItem.timestamp || timestamp, name, category, qty: qtyDelta, qtyleft: updated.qtyleft, cost, price, barcode, product_type, note });
      if (ok) { showToast('แก้ไขรายการคลังสินค้าแล้ว'); await syncFromSheets(false); }
      return;
    }

    // คำนวณยอดคงเหลือล่าสุด
    let prevLeft = 0;
    for (let i = inventory.length - 1; i >= 0; i--) {
      if (String(inventory[i].name || '').trim() === name) { prevLeft = Number(inventory[i].qtyleft) || 0; break; }
    }
    const qtyleft = prevLeft + qtyDelta;

    const item = { timestamp, name, category, qty: qtyDelta, qtyleft, cost, price, barcode, product_type, note };
    inventory.push(item);
    localStorage.setItem('coop_inventory', JSON.stringify(inventory));

    // บันทึกรายจ่ายซื้อสินค้าเข้าร้านอัตโนมัติ (เฉพาะสินค้าเข้าที่มีต้นทุน)
    const totalCostInput = Number(document.getElementById('inv-total-cost')?.value) || (rawQty * cost);
    let txOk = true;
    if (qtyDelta > 0 && totalCostInput > 0) {
      const txItem = {
        date: todayStr(),
        member: currentUser ? currentUser.username : 'system',
        type: 'expense',
        category: 'ซื้อสินค้าเข้าร้าน',
        amount: Number(totalCostInput.toFixed(2)),
        note: `คลังสินค้า: ${name} x${rawQty}${expiry_date ? ' (หมดอายุ ' + expiry_date + ')' : ''}`
      };
      transactions.push(txItem);
      localStorage.setItem('coop_tx', JSON.stringify(transactions));
      txOk = await sendToSheet({ action: 'tx_add', ...txItem });
    }

    invForm.reset();
    document.getElementById('inv-cost').value = '0';
    document.getElementById('inv-price').value = '0';
    calcInvProfit();
    updateInvPrevQty();
    renderAll();

    const ok = await sendToSheet({ action: 'inv_add', timestamp, name, category, qty: qtyDelta, qtyleft, cost, price, barcode, product_type, expiry_date, note });
    if (ok && txOk) {
      showToast('บันทึกคลังสินค้าขึ้นฐานข้อมูลแล้ว');
      await syncFromSheets(false);
    }
  });
}

function editInv(index) {
  if (!canEditDelete()) { showToast('เฉพาะ Admin เท่านั้นที่แก้ไขได้', true); return; }
  const it = inventory[index];
  if (!it) return;
  editingInvIndex = index;
  document.getElementById('inv-name').value = it.name || '';
  document.getElementById('inv-category').value = it.category || 'สินค้าเข้า (+)';
  document.getElementById('inv-qty').value = Math.abs(Number(it.qty) || 0);
  document.getElementById('inv-cost').value = it.cost || 0;
  document.getElementById('inv-price').value = it.price || 0;
  if (document.getElementById('inv-barcode')) document.getElementById('inv-barcode').value = it.barcode || '';
  if (document.getElementById('inv-product-type')) document.getElementById('inv-product-type').value = it.product_type || 'อาหาร/ขนม';
  if (document.getElementById('inv-note')) document.getElementById('inv-note').value = it.note || '';
  document.getElementById('inv-submit-btn').textContent = 'บันทึกการแก้ไขคลังสินค้า';
  document.getElementById('inv-cancel-edit-btn').classList.remove('hidden');
  calcInvProfit();
  switchTab('inventory');
}

function cancelEditInv() {
  editingInvIndex = null;
  if (invForm) invForm.reset();
  document.getElementById('inv-cost').value = '0';
  document.getElementById('inv-price').value = '0';
  document.getElementById('inv-submit-btn').textContent = 'บันทึกคลังสินค้า';
  document.getElementById('inv-cancel-edit-btn').classList.add('hidden');
  calcInvProfit();
}

async function deleteInv(index) {
  if (!canEditDelete()) return;
  const it = inventory[index];
  if (!it) return;
  const ok = await confirmActionModal('ยืนยันลบรายการคลังสินค้า', `ต้องการลบ "${it.name}" (${it.qty}) ใช่หรือไม่?`);
  if (!ok) return;
  inventory.splice(index, 1);
  localStorage.setItem('coop_inventory', JSON.stringify(inventory));
  renderAll();
  const res = await sendToSheet({ action: 'inv_delete', id: it.id ?? '', rowIndex: index });
  if (res) { showToast('ลบรายการคลังสินค้าแล้ว'); await syncFromSheets(false); }
}

function renderInventory() {
  const latest = {};
  inventory.forEach(it => {
    const name = String(it.name || '').trim();
    if (!name) return;
    latest[name] = {
      name,
      qtyleft: Number(it.qtyleft) || 0,
      cost: Number(it.cost) || 0,
      price: Number(it.price) || 0,
      barcode: it.barcode || '',
      product_type: it.product_type || 'อาหาร/ขนม'
    };
  });
  const items = Object.values(latest);
  const lowCount = items.filter(x => x.qtyleft <= 5).length;
  const totalCost = items.reduce((s, x) => s + (Math.max(0, x.qtyleft) * x.cost), 0);
  const totalProfit = items.reduce((s, x) => s + (Math.max(0, x.qtyleft) * (x.price - x.cost)), 0);

  if (document.getElementById('inv-kpi-sku')) document.getElementById('inv-kpi-sku').textContent = items.length;
  if (document.getElementById('inv-kpi-low')) document.getElementById('inv-kpi-low').textContent = lowCount;
  if (document.getElementById('inv-kpi-cost')) document.getElementById('inv-kpi-cost').textContent = fmtMoney(totalCost);
  if (document.getElementById('inv-kpi-profit')) document.getElementById('inv-kpi-profit').textContent = fmtMoney(totalProfit);

  const datalist = document.getElementById('inv-name-list');
  if (datalist) datalist.innerHTML = items.map(x => `<option value="${x.name}"></option>`).join('');

  // แจ้งเตือนล็อตใกล้หมดอายุ (ภายใน 14 วัน)
  const alertCard = document.getElementById('inv-expiry-alert-card');
  const alertList = document.getElementById('inv-expiry-alert-list');
  const alertCount = document.getElementById('inv-expiry-alert-count');
  if (alertCard && alertList) {
    const nowMs = Date.now();
    const soon = inventoryLots.filter(l => {
      if ((Number(l.qty_remaining) || 0) <= 0 || !l.expiry_date) return false;
      const days = (new Date(l.expiry_date + 'T00:00:00') - nowMs) / (1000 * 60 * 60 * 24);
      return days <= 14;
    });
    if (soon.length > 0) {
      alertCard.classList.remove('hidden');
      if (alertCount) alertCount.textContent = `${soon.length} ล็อต`;
      alertList.innerHTML = soon.map(l => {
        const days = Math.ceil((new Date(l.expiry_date + 'T00:00:00') - nowMs) / (1000 * 60 * 60 * 24));
        const badge = days < 0 ? 'หมดอายุแล้ว!' : `อีก ${days} วัน`;
        return `<div class="p-2 rounded-xl bg-white border border-rose-200 flex justify-between items-center"><div><div class="font-semibold text-slate-800">${l.name}</div><div class="text-[10px] text-slate-500">หมดอายุ ${l.expiry_date} • เหลือ ${l.qty_remaining}</div></div><span class="px-2 py-0.5 rounded-full bg-rose-100 text-rose-700 font-semibold text-[10px]">${badge}</span></div>`;
      }).join('');
    } else {
      alertCard.classList.add('hidden');
    }
  }

  const sumBody = document.getElementById('inv-summary-tbody');
  if (sumBody) {
    const q = (document.getElementById('inv-search')?.value || '').trim().toLowerCase();
    const shown = items.filter(x => !q || x.name.toLowerCase().includes(q));
    sumBody.innerHTML = shown.length
      ? shown.map(x => {
        const lots = inventoryLots.filter(l => l.name === x.name && (Number(l.qty_remaining) || 0) > 0);
        const lotText = lots.length ? `<div class="text-[10px] text-amber-700 mt-0.5">หมดอายุเร็วสุด: ${lots[0].expiry_date} (${lots[0].qty_remaining})</div>` : '';
        return `<tr class="hover:bg-slate-50">
          <td class="p-3 font-medium text-slate-800">${x.name}${x.barcode ? `<div class="text-[10px] text-slate-400">${x.barcode}</div>` : ''}</td>
          <td class="p-3 text-right font-bold ${x.qtyleft <= 5 ? 'text-rose-600' : 'text-emerald-700'}">${x.qtyleft}</td>
          <td class="p-3 text-right">${fmtMoney(x.cost)}</td>
          <td class="p-3 text-right">${fmtMoney(x.price)}</td>
          <td class="p-3 text-right">${fmtMoney(Math.max(0, x.qtyleft) * x.cost)}</td>
          <td class="p-3 text-center"><span class="px-2 py-0.5 rounded-full text-xs ${x.qtyleft <= 0 ? 'bg-rose-100 text-rose-700' : x.qtyleft <= 5 ? 'bg-amber-100 text-amber-800' : 'bg-emerald-100 text-emerald-700'}">${x.qtyleft <= 0 ? 'หมด' : x.qtyleft <= 5 ? 'ใกล้หมด' : 'ปกติ'}</span>${lotText}</td>
          <td class="p-3 text-center"><button type="button" onclick="openBarcodePrintModal('${x.name.replace(/'/g, "\\'")}', ${x.price}, '${x.barcode}')" class="px-2 py-1 rounded-lg bg-indigo-50 text-indigo-700 hover:bg-indigo-100 text-xs">🏷️ พิมพ์</button></td>
        </tr>`;
      }).join('')
      : '<tr><td colspan="7" class="p-6 text-center text-slate-400">ยังไม่มีสินค้าในคลัง</td></tr>';
  }

  const histBody = document.getElementById('inv-history-tbody');
  if (histBody) {
    const q = (document.getElementById('inv-history-search')?.value || '').trim().toLowerCase();
    const isAdmin = canEditDelete();
    const rows = inventory.map((it, i) => ({ it, i })).filter(({ it }) => {
      if (!q) return true;
      return `${it.timestamp || ''} ${it.name || ''} ${it.category || ''} ${it.note || ''}`.toLowerCase().includes(q);
    }).reverse();
    histBody.innerHTML = rows.length
      ? rows.map(({ it, i }) => `
        <tr class="hover:bg-slate-50">
          <td class="p-3 whitespace-nowrap text-xs text-slate-500">${it.timestamp || ''}</td>
          <td class="p-3 font-medium">${it.name || ''}</td>
          <td class="p-3">${it.category || ''}</td>
          <td class="p-3 text-right font-semibold ${(Number(it.qty) || 0) >= 0 ? 'text-emerald-700' : 'text-rose-600'}">${(Number(it.qty) || 0) >= 0 ? '+' : ''}${it.qty}</td>
          <td class="p-3 text-right font-bold">${it.qtyleft}</td>
          <td class="p-3 text-slate-500">${it.note || '-'}</td>
          <td class="p-3 text-center whitespace-nowrap">
            ${isAdmin ? `<button onclick="editInv(${i})" class="px-2 py-1 text-xs rounded-lg bg-amber-100 text-amber-800 hover:bg-amber-200 mr-1">แก้ไข</button><button onclick="deleteInv(${i})" class="px-2 py-1 text-xs rounded-lg bg-rose-100 text-rose-700 hover:bg-rose-200">ลบ</button>` : '-'}
          </td>
        </tr>`).join('')
      : '<tr><td colspan="7" class="p-6 text-center text-slate-400">ยังไม่มีประวัติคลังสินค้า</td></tr>';
  }
}

// ==================== USERS ====================
function renderUsers() {
  const tbody = document.getElementById('users-tbody');
  if (!tbody) return;
  tbody.innerHTML = users.length
    ? users.map(u => `
      <tr class="hover:bg-slate-50">
        <td class="p-3 font-medium">${u.username}</td>
        <td class="p-3">${u.role || '-'}</td>
        <td class="p-3">${u.isAdmin ? '<span class="px-2 py-0.5 rounded-full bg-indigo-100 text-indigo-700 text-xs">Admin</span>' : 'สมาชิก'}</td>
        <td class="p-3">${u.isBanned ? '<span class="px-2 py-0.5 rounded-full bg-amber-100 text-amber-800 text-xs">รออนุมัติ/ระงับ</span>' : '<span class="px-2 py-0.5 rounded-full bg-emerald-100 text-emerald-700 text-xs">ใช้งานได้</span>'}</td>
        <td class="p-3 text-center whitespace-nowrap">
          <button onclick="toggleBanUser('${u.username}', ${!u.isBanned})" class="px-2 py-1 text-xs rounded-lg bg-sky-100 text-sky-700 hover:bg-sky-200 mr-1">${u.isBanned ? 'อนุมัติ/ปลด' : 'ระงับ'}</button>
          <button onclick="deleteUser('${u.username}')" class="px-2 py-1 text-xs rounded-lg bg-rose-100 text-rose-700 hover:bg-rose-200">ลบ</button>
        </td>
      </tr>`).join('')
    : '<tr><td colspan="5" class="p-4 text-center text-slate-400">ไม่มีรายชื่อผู้ใช้</td></tr>';
}

async function toggleBanUser(username, banned) {
  const ok = await sendToSheet({ action: 'user_ban', username, banned: String(banned) });
  if (ok) { showToast('อัปเดตสถานะผู้ใช้แล้ว'); await syncFromSheets(false); }
}

async function deleteUser(username) {
  const okConfirm = await confirmActionModal('ยืนยันลบผู้ใช้', `ต้องการลบบัญชี "${username}" ใช่หรือไม่?`);
  if (!okConfirm) return;
  const ok = await sendToSheet({ action: 'user_delete', username });
  if (ok) { showToast('ลบบัญชีผู้ใช้แล้ว'); await syncFromSheets(false); }
}

function saveSheetsUrl() {
  const val = (document.getElementById('sheets-url-input')?.value || '').trim();
  if (!val) return;
  sheetsUrl = val;
  localStorage.setItem('coop_sheets_url', sheetsUrl);
  showToast('บันทึก URL เรียบร้อยแล้ว');
}

// ==================== POS SUMMARY ====================
function savePosStartingCash(val) {
  posStartingCash = Number(val) || 0;
  localStorage.setItem('coop_pos_starting_cash_' + todayStr(), String(posStartingCash));
  renderPosDailySummary();
}

function renderPosDailySummary() {
  const today = todayStr();
  const dateEl = document.getElementById('pos-daily-date');
  if (dateEl) dateEl.textContent = today;
  const startEl = document.getElementById('pos-starting-cash');
  if (startEl && document.activeElement !== startEl) startEl.value = posStartingCash || '';

  const posToday = transactions.filter(t => t.date === today && t.type === 'income' && String(t.note || '').includes('POS:'));
  const total = posToday.reduce((s, t) => s + (Number(t.amount) || 0), 0);
  const transfer = posToday.filter(t => String(t.note || '').includes('โอน') || t.payment_method === 'transfer').reduce((s, t) => s + (Number(t.amount) || 0), 0);
  const cash = total - transfer;

  if (document.getElementById('pos-daily-bills')) document.getElementById('pos-daily-bills').textContent = `${posToday.length} บิล`;
  if (document.getElementById('pos-daily-total')) document.getElementById('pos-daily-total').textContent = fmtMoney(total);
  if (document.getElementById('pos-daily-cash')) document.getElementById('pos-daily-cash').textContent = fmtMoney(cash);
  if (document.getElementById('pos-daily-transfer')) document.getElementById('pos-daily-transfer').textContent = fmtMoney(transfer);
  if (document.getElementById('pos-daily-drawer-total')) document.getElementById('pos-daily-drawer-total').textContent = fmtMoney(cash + posStartingCash);
}

// ==================== POS CATALOG & CART ====================
function getLatestInventoryProducts() {
  const latest = {};
  inventory.forEach(it => {
    const name = String(it.name || '').trim();
    if (!name) return;
    latest[name] = {
      name,
      qtyleft: Number(it.qtyleft) || 0,
      cost: Number(it.cost) || 0,
      price: Number(it.price) || 0,
      barcode: String(it.barcode || '').trim(),
      product_type: it.product_type || 'อาหาร/ขนม'
    };
  });
  return Object.values(latest);
}

function renderPosCatalog() {
  const el = document.getElementById('pos-catalog');
  if (!el) return;
  const q = (document.getElementById('pos-search-input')?.value || '').trim().toLowerCase();
  const list = getLatestInventoryProducts().filter(p => !q || p.name.toLowerCase().includes(q) || p.barcode.toLowerCase().includes(q));
  el.innerHTML = list.length
    ? list.map(p => `
      <button type="button" onclick="addToPosCart('${p.name.replace(/'/g, "\\'")}')" class="p-3 rounded-2xl border border-slate-200 bg-white hover:border-emerald-500 hover:bg-emerald-50/40 text-left shadow-sm transition">
        <div class="font-semibold text-sm text-slate-800 truncate">${p.name}</div>
        <div class="text-xs text-emerald-700 font-heading font-bold mt-1">${fmtMoney(p.price)}</div>
        <div class="text-[11px] mt-1 ${p.qtyleft <= 0 ? 'text-rose-600 font-semibold' : p.qtyleft <= 5 ? 'text-amber-600' : 'text-slate-500'}">เหลือ ${p.qtyleft} ชิ้น</div>
      </button>`).join('')
    : '<div class="col-span-full py-10 text-center text-slate-400 text-sm">ไม่พบสินค้า</div>';
}

function addToPosCart(name) {
  const prod = getLatestInventoryProducts().find(p => p.name === name);
  if (!prod) { showToast('ไม่พบข้อมูลสินค้า', true); return; }
  const existing = posCart.find(c => c.name === prod.name);
  if (existing) existing.qty += 1;
  else posCart.push({ name: prod.name, price: prod.price, cost: prod.cost, qty: 1, barcode: prod.barcode, product_type: prod.product_type });
  renderPosCart();
  broadcastCustomerDisplay();
}

function changePosQty(index, delta) {
  if (!posCart[index]) return;
  posCart[index].qty += delta;
  if (posCart[index].qty <= 0) posCart.splice(index, 1);
  renderPosCart();
  broadcastCustomerDisplay();
}

function clearPosCart() {
  posCart = [];
  const recEl = document.getElementById('pos-cash-received');
  if (recEl) recEl.value = '';
  renderPosCart();
  broadcastCustomerDisplay();
}

function renderPosCart() {
  const listEl = document.getElementById('pos-cart-list');
  const countEl = document.getElementById('pos-cart-count');
  const totalEl = document.getElementById('pos-cart-total');
  const qtySum = posCart.reduce((s, c) => s + c.qty, 0);
  const totalSum = posCart.reduce((s, c) => s + (c.qty * c.price), 0);
  if (countEl) countEl.textContent = `${qtySum} ชิ้น`;
  if (totalEl) totalEl.textContent = fmtMoney(totalSum);
  if (listEl) {
    listEl.innerHTML = posCart.length
      ? posCart.map((c, idx) => `
        <div class="py-2.5 flex items-center justify-between gap-2 text-sm">
          <div class="min-w-0 flex-1">
            <div class="font-medium text-slate-800 truncate">${c.name}</div>
            <div class="text-xs text-slate-500">${fmtMoney(c.price)} × ${c.qty} = ${fmtMoney(c.price * c.qty)}</div>
          </div>
          <div class="flex items-center gap-1">
            <button type="button" onclick="changePosQty(${idx}, -1)" class="w-7 h-7 rounded-lg bg-slate-200 hover:bg-slate-300 font-bold">-</button>
            <span class="w-6 text-center font-semibold">${c.qty}</span>
            <button type="button" onclick="changePosQty(${idx}, 1)" class="w-7 h-7 rounded-lg bg-emerald-100 hover:bg-emerald-200 text-emerald-800 font-bold">+</button>
          </div>
        </div>`).join('')
      : '<div class="py-8 text-center text-slate-400 text-sm">ยังไม่มีสินค้าในตะกร้า</div>';
  }
  updatePosChange();
  updatePosResumeBtn();
}

function setPosPaymentMethod(method) {
  posPaymentMethod = method === 'transfer' ? 'transfer' : 'cash';
  const cashBtn = document.getElementById('pos-pay-cash-btn');
  const trBtn = document.getElementById('pos-pay-transfer-btn');
  const cashSec = document.getElementById('pos-cash-section');
  const trSec = document.getElementById('pos-transfer-section');
  if (cashBtn && trBtn) {
    cashBtn.className = posPaymentMethod === 'cash'
      ? 'py-2 rounded-xl text-xs font-heading font-semibold border-2 border-emerald-600 bg-emerald-50 text-emerald-800 transition'
      : 'py-2 rounded-xl text-xs font-heading font-semibold border-2 border-slate-200 bg-white text-slate-600 hover:bg-slate-50 transition';
    trBtn.className = posPaymentMethod === 'transfer'
      ? 'py-2 rounded-xl text-xs font-heading font-semibold border-2 border-sky-600 bg-sky-50 text-sky-800 transition'
      : 'py-2 rounded-xl text-xs font-heading font-semibold border-2 border-slate-200 bg-white text-slate-600 hover:bg-slate-50 transition';
  }
  if (cashSec) cashSec.classList.toggle('hidden', posPaymentMethod !== 'cash');
  if (trSec) trSec.classList.toggle('hidden', posPaymentMethod !== 'transfer');
  broadcastCustomerDisplay();
}

function updatePosChange() {
  const total = posCart.reduce((s, c) => s + (c.qty * c.price), 0);
  const received = Number(document.getElementById('pos-cash-received')?.value) || 0;
  const el = document.getElementById('pos-change');
  if (!el) return;
  if (!received) { el.textContent = fmtMoney(0); el.className = 'w-full px-3 py-2 rounded-xl bg-slate-100 border border-slate-200 text-sm font-heading font-bold text-sky-700'; return; }
  const diff = received - total;
  el.textContent = diff >= 0 ? fmtMoney(diff) : `ขาด ${fmtMoney(Math.abs(diff))}`;
  el.className = `w-full px-3 py-2 rounded-xl bg-slate-100 border border-slate-200 text-sm font-heading font-bold ${diff >= 0 ? 'text-emerald-700' : 'text-rose-600'}`;
}

function posScanOrSearch() {
  const input = document.getElementById('pos-search-input');
  const q = (input?.value || '').trim();
  if (!q) return;
  const prods = getLatestInventoryProducts();
  const byBarcode = prods.find(p => p.barcode && p.barcode.toLowerCase() === q.toLowerCase());
  const byName = prods.find(p => p.name.toLowerCase() === q.toLowerCase()) || prods.find(p => p.name.toLowerCase().includes(q.toLowerCase()));
  const found = byBarcode || byName;
  if (found) {
    playScanBeep();
    addToPosCart(found.name);
    input.value = '';
    renderPosCatalog();
  } else {
    showToast(`ไม่พบสินค้า "${q}"`, true);
  }
}

function holdPosBill() {
  if (!posCart.length) { showToast('ตะกร้าว่าง ไม่สามารถพักบิลได้', true); return; }
  posHeldBills.push({ cart: [...posCart], time: new Date().toLocaleTimeString('th-TH', { hour: '2-digit', minute: '2-digit' }) });
  localStorage.setItem('coop_pos_held_bills', JSON.stringify(posHeldBills));
  clearPosCart();
  updatePosResumeBtn();
  showToast('พักบิลไว้เรียบร้อยแล้ว');
}

function resumePosBill() {
  if (!posHeldBills.length) return;
  const last = posHeldBills.pop();
  localStorage.setItem('coop_pos_held_bills', JSON.stringify(posHeldBills));
  posCart = Array.isArray(last.cart) ? last.cart : [];
  renderPosCart();
  broadcastCustomerDisplay();
  showToast(`เรียกบิลที่พักไว้ (${last.time || ''}) กลับมาแล้ว`);
}

function updatePosResumeBtn() {
  const btn = document.getElementById('pos-resume-btn');
  if (!btn) return;
  btn.classList.toggle('hidden', posHeldBills.length === 0);
  btn.textContent = `▶️ เรียกบิล (${posHeldBills.length})`;
}

async function checkoutPos() {
  if (!posCart.length) { showToast('กรุณาเพิ่มสินค้าลงตะกร้าก่อนคิดเงิน', true); return; }
  const total = posCart.reduce((s, c) => s + (c.qty * c.price), 0);
  const received = Number(document.getElementById('pos-cash-received')?.value) || 0;
  const payLabel = posPaymentMethod === 'transfer' ? 'โอน/พร้อมเพย์' : 'เงินสด';
  const noteItems = posCart.map(c => `${c.name} x${c.qty}`).join(', ');
  const timestamp = new Date().toISOString().replace('T', ' ').slice(0, 19);

  const txItem = {
    date: todayStr(),
    member: currentUser ? currentUser.username : 'pos',
    type: 'income',
    category: 'ขายสินค้า',
    amount: Number(total.toFixed(2)),
    payment_method: posPaymentMethod,
    note: `POS: [${payLabel}] ${noteItems}`
  };
  transactions.push(txItem);
  localStorage.setItem('coop_tx', JSON.stringify(transactions));
  await sendToSheet({ action: 'tx_add', ...txItem });

  for (const c of posCart) {
    let prevLeft = 0;
    for (let i = inventory.length - 1; i >= 0; i--) {
      if (String(inventory[i].name || '').trim() === c.name) { prevLeft = Number(inventory[i].qtyleft) || 0; break; }
    }
    const qtyleft = prevLeft - c.qty;
    const invItem = {
      timestamp,
      name: c.name,
      category: 'ขายออก (-)',
      qty: -c.qty,
      qtyleft,
      cost: c.cost || 0,
      price: c.price || 0,
      barcode: c.barcode || '',
      product_type: c.product_type || 'อาหาร/ขนม',
      note: `POS [${payLabel}]`
    };
    inventory.push(invItem);
    await sendToSheet({ action: 'inv_add', ...invItem });
  }
  localStorage.setItem('coop_inventory', JSON.stringify(inventory));

  broadcastCustomerDisplay({ status: 'thankyou', paidTotal: total, paidMethod: posPaymentMethod, received, change: Math.max(0, received - total) });
  clearPosCart();
  renderAll();
  showToast(`คิดเงินสำเร็จ ${fmtMoney(total)} (${payLabel})`);
  await syncFromSheets(false);
}

// ==================== BARCODE SCANNERS ====================
function toggleBarcodeScanner() {
  const wrap = document.getElementById('barcode-reader-wrap');
  const btn = document.getElementById('barcode-toggle-btn');
  if (!wrap || typeof Html5Qrcode === 'undefined') return;
  if (isScannerRunning && html5QrCode) {
    html5QrCode.stop().catch(() => {});
    isScannerRunning = false;
    wrap.classList.add('hidden');
    if (btn) btn.textContent = '📷 เปิดกล้องสแกน';
    return;
  }
  wrap.classList.remove('hidden');
  if (btn) btn.textContent = '⏹️ ปิดกล้องสแกน';
  html5QrCode = new Html5Qrcode('barcode-reader');
  isScannerRunning = true;
  html5QrCode.start(
    { facingMode: 'environment' },
    { fps: 10, qrbox: { width: 220, height: 120 } },
    (decodedText) => {
      playScanBeep();
      const bcEl = document.getElementById('inv-barcode');
      if (bcEl) { bcEl.value = decodedText; lookupBarcode(decodedText); }
      toggleBarcodeScanner();
    },
    () => {}
  ).catch(() => {
    isScannerRunning = false;
    wrap.classList.add('hidden');
    if (btn) btn.textContent = '📷 เปิดกล้องสแกน';
    showToast('เปิดกล้องสแกนไม่สำเร็จ', true);
  });
}

function togglePosScanner() {
  const wrap = document.getElementById('pos-scanner-wrap');
  const btn = document.getElementById('pos-scanner-btn');
  if (!wrap || typeof Html5Qrcode === 'undefined') return;
  if (isPosScannerRunning && posQrCode) {
    posQrCode.stop().catch(() => {});
    isPosScannerRunning = false;
    wrap.classList.add('hidden');
    if (btn) btn.textContent = '📷 เปิดกล้องสแกนขาย';
    return;
  }
  wrap.classList.remove('hidden');
  if (btn) btn.textContent = '⏹️ ปิดกล้องสแกน';
  posQrCode = new Html5Qrcode('pos-barcode-reader');
  isPosScannerRunning = true;
  posQrCode.start(
    { facingMode: 'environment' },
    { fps: 10, qrbox: { width: 220, height: 120 } },
    (decodedText) => {
      if (!posManualArmed && decodedText === posLastCode) return;
      posManualArmed = false;
      posLastCode = decodedText;
      const found = getLatestInventoryProducts().find(p => p.barcode === decodedText);
      if (found) {
        playScanBeep();
        addToPosCart(found.name);
        const st = document.getElementById('pos-scan-status');
        if (st) st.textContent = `เพิ่ม "${found.name}" แล้ว`;
      }
    },
    () => {}
  ).catch(() => {
    isPosScannerRunning = false;
    wrap.classList.add('hidden');
    if (btn) btn.textContent = '📷 เปิดกล้องสแกนขาย';
    showToast('เปิดกล้องสแกนไม่สำเร็จ', true);
  });
}

function triggerPosManualScan() {
  posManualArmed = true;
  posLastCode = '';
  const st = document.getElementById('pos-scan-status');
  if (st) st.textContent = 'พร้อมสแกนชิ้นถัดไป...';
}

// ==================== FORM LISTENERS: SHARES & USERS ====================
const shareForm = document.getElementById('share-form');
if (shareForm) {
  shareForm.addEventListener('submit', async (e) => {
    e.preventDefault();
    const date = document.getElementById('share-date').value || todayStr();
    const member = currentUser ? currentUser.username : document.getElementById('share-member').value.trim();
    const qty = Number(document.getElementById('share-qty').value) || 0;
    const pricePerShare = Number(document.getElementById('share-price').value) || 50;
    const totalValue = qty * pricePerShare;
    const note = (document.getElementById('share-note')?.value || '').trim();
    if (qty <= 0) return;
    const item = { date, member, shares: qty, pricePerShare, totalValue, note };
    shares.push(item);
    localStorage.setItem('coop_shares', JSON.stringify(shares));
    const txItem = { date, member, type: 'income', category: 'ค่าหุ้น', amount: totalValue, note: `ซื้อหุ้น ${qty} หุ้น (${note})` };
    transactions.push(txItem);
    localStorage.setItem('coop_tx', JSON.stringify(transactions));
    shareForm.reset();
    document.getElementById('share-date').value = todayStr();
    document.getElementById('share-member').value = member;
    document.getElementById('share-price').value = String(pricePerShare);
    calcShareTotal();
    renderAll();
    const ok1 = await sendToSheet({ action: 'share_add', ...item });
    const ok2 = await sendToSheet({ action: 'tx_add', ...txItem });
    if (ok1 && ok2) { showToast('บันทึกการซื้อหุ้นเรียบร้อยแล้ว'); await syncFromSheets(false); }
  });
}

const userForm = document.getElementById('user-form');
if (userForm) {
  userForm.addEventListener('submit', async (e) => {
    e.preventDefault();
    const username = document.getElementById('new-username').value.trim().toLowerCase();
    const password = document.getElementById('new-password').value;
    const role = document.getElementById('new-role').value;
    const isAdmin = document.getElementById('new-isadmin').value === 'true';
    const ok = await sendToSheet({ action: 'user_add', username, password, displayName: username, role, isAdmin: String(isAdmin), isBanned: 'false' });
    if (ok) { userForm.reset(); showToast(`เพิ่มผู้ใช้ "${username}" แล้ว`); await syncFromSheets(false); }
  });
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

// ==================== SMART RESTOCK LIST (ใบสั่งซื้อของเข้าอัตโนมัติ) ====================
let restockItems = [];

function openRestockModal() {
  const modal = document.getElementById('restock-modal');
  if (!modal) return;
  const lowProducts = getLatestInventoryProducts().filter(p => p.qtyleft <= 5);
  restockItems = lowProducts.map(p => ({
    name: p.name,
    qtyleft: p.qtyleft,
    cost: Number(p.cost) || 0,
    buyQty: Math.max(1, 12 - Math.max(0, p.qtyleft)) // แนะนำให้ซื้อเติมจนครบ 12 ชิ้น
  }));
  renderRestockList();
  modal.classList.remove('hidden');
}

function closeRestockModal() {
  const modal = document.getElementById('restock-modal');
  if (modal) modal.classList.add('hidden');
}

function renderRestockList() {
  const tbody = document.getElementById('restock-tbody');
  const badge = document.getElementById('restock-count-badge');
  if (badge) badge.textContent = `${restockItems.length} รายการ`;
  if (!tbody) return;
  if (!restockItems.length) {
    tbody.innerHTML = '<tr><td colspan="5" class="p-6 text-center text-emerald-700 font-medium">🎉 สินค้าทุกอย่างมีเพียงพอแล้ว (ไม่มีรายการคงเหลือ ≤ 5 ชิ้น)</td></tr>';
    updateRestockTotal();
    return;
  }
  tbody.innerHTML = restockItems.map((it, idx) => `
    <tr class="hover:bg-slate-50">
      <td class="p-3 font-medium text-slate-800">${it.name}</td>
      <td class="p-3 text-right font-bold ${it.qtyleft <= 0 ? 'text-rose-600' : 'text-amber-600'}">${it.qtyleft}</td>
      <td class="p-3 text-right text-slate-600">${fmtMoney(it.cost)}</td>
      <td class="p-3 text-center">
        <input type="number" min="0" value="${it.buyQty}" oninput="onRestockQtyChange(${idx}, this.value)" class="w-20 px-2 py-1 rounded-lg border border-slate-300 text-center font-semibold text-sm outline-none focus:ring-2 focus:ring-amber-500" />
      </td>
      <td class="p-3 text-right font-semibold text-emerald-700" id="restock-row-total-${idx}">${fmtMoney(it.buyQty * it.cost)}</td>
    </tr>
  `).join('');
  updateRestockTotal();
}

function onRestockQtyChange(idx, val) {
  if (!restockItems[idx]) return;
  restockItems[idx].buyQty = Math.max(0, Number(val) || 0);
  const cell = document.getElementById(`restock-row-total-${idx}`);
  if (cell) cell.textContent = fmtMoney(restockItems[idx].buyQty * restockItems[idx].cost);
  updateRestockTotal();
}

function updateRestockTotal() {
  const total = restockItems.reduce((s, it) => s + (it.buyQty * it.cost), 0);
  const el = document.getElementById('restock-total-budget');
  if (el) el.textContent = fmtMoney(total);
}

function copyRestockList() {
  const active = restockItems.filter(it => it.buyQty > 0);
  if (!active.length) {
    showToast('ไม่มีรายการที่ต้องซื้อ', true);
    return;
  }
  const total = active.reduce((s, it) => s + (it.buyQty * it.cost), 0);
  const lines = [
    `🛍️ ใบสั่งซื้อของเข้า สหกรณ์ชั้น 8 (${todayStr()})`,
    '--------------------------------',
    ...active.map((it, i) => `${i + 1}. ${it.name} — ซื้อ ${it.buyQty} ชิ้น (เหลือ ${it.qtyleft}) ≈ ${fmtMoney(it.buyQty * it.cost)}`),
    '--------------------------------',
    `💰 งบประมาณรวมโดยประมาณ: ${fmtMoney(total)}`
  ];
  const text = lines.join('\n');
  if (navigator.clipboard && navigator.clipboard.writeText) {
    navigator.clipboard.writeText(text).then(() => {
      showToast('คัดลอกรายการสั่งซื้อแล้ว ส่งเข้าแชทได้เลย!');
    }).catch(() => showToast('คัดลอกไม่สำเร็จ กรุณาลองใหม่', true));
  } else {
    showToast('เบราว์เซอร์ไม่รองรับการคัดลอกอัตโนมัติ', true);
  }
}

// Init
(function init() {
  const savedTheme = localStorage.getItem('coop_theme') || 'emerald';
  setTheme(savedTheme);
  if (currentUser) {
    enterApp();
  }
})();
