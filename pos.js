let posCart = [];
let posHeldBills = JSON.parse(localStorage.getItem('coop_pos_held_bills') || '[]');
let posStartingCash = Number(localStorage.getItem('coop_pos_starting_cash_' + todayStr()) || 0);
let posQrCode = null;
let isPosScannerRunning = false;
let posLastCode = '';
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
  document.getElementById('pos-qr-modal')?.classList.add('hidden');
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
    <button id="fs-btn" onclick="toggleFullscreen()" class="fixed top-4 right-4 z-50 px-3.5 py-2 rounded-xl bg-white/20 hover:bg-white/30 text-white text-xs font-heading font-semibold backdrop-blur border border-white/25 transition cursor-pointer">⛶ ขยายเต็มจอ</button>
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
            <div id="cust-item-count" class="px-3.5 py-1.5 rounded-full bg-emerald-50 border border-emerald-200 text-emerald-800 font-heading font-bold text-sm">รวม 0 ชิ้น</div>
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
          <div class="flex justify-between items-center"><span class="text-slate-500">รับเงินสด</span><span id="ty-received" class="font-semibold text-slate-700">฿0.00</span></div>
          <div class="flex justify-between items-center pt-1"><span class="font-heading font-bold text-lg text-emerald-800">เงินทอน</span><span id="ty-change" class="font-heading font-bold text-3xl text-emerald-700">฿0.00</span></div>
        </div>
        <div id="ty-transfer-row" class="hidden pt-2 border-t border-slate-200 text-sky-700 font-heading font-semibold">📱 ชำระด้วยการโอน / พร้อมเพย์เรียบร้อยแล้ว</div>
      </div>
    </div>
    <script>
      let tyTimer = null;
      function toggleFullscreen() {
        const btn = document.getElementById('fs-btn');
        if (!document.fullscreenElement) {
          document.documentElement.requestFullscreen().then(() => { if (btn) btn.textContent = '🗗 ออกจากเต็มจอ'; }).catch(() => {});
        } else {
          document.exitFullscreen().then(() => { if (btn) btn.textContent = '⛶ ขยายเต็มจอ'; }).catch(() => {});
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
          if (data.paidMethod === 'transfer') { cashRow.classList.add('hidden'); trRow.classList.remove('hidden'); }
          else {
            trRow.classList.add('hidden');
            if ((Number(data.received) || 0) > 0) {
              document.getElementById('ty-received').textContent = fmt(data.received);
              document.getElementById('ty-change').textContent = fmt(data.change || 0);
              cashRow.classList.remove('hidden');
            } else cashRow.classList.add('hidden');
          }
          mainCard.classList.add('hidden'); tyCard.classList.remove('hidden');
          tyTimer = setTimeout(() => { tyCard.classList.add('hidden'); mainCard.classList.remove('hidden'); }, 4000);
          return;
        }
        if (Array.isArray(data.cart) && data.cart.length > 0) {
          clearTimeout(tyTimer); tyCard.classList.add('hidden'); mainCard.classList.remove('hidden');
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
          qrImg.src = data.qrUrl; qrWrap.classList.remove('hidden'); waitWrap.classList.add('hidden');
        } else { qrWrap.classList.add('hidden'); waitWrap.classList.remove('hidden'); }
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
      timestamp, name: c.name, category: 'ขายออก (-)', qty: -c.qty, qtyleft,
      cost: c.cost || 0, price: c.price || 0, barcode: c.barcode || '',
      product_type: c.product_type || 'อาหาร/ขนม', note: `POS [${payLabel}]`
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