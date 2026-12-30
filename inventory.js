let html5QrCode = null;
let isScannerRunning = false;
let currentPrintBarcode = { name: '', price: 0, code: '' };
let restockItems = [];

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

function calcInvUnitCost() {
  const total = Number(document.getElementById('inv-total-cost')?.value) || 0;
  const qty = Number(document.getElementById('inv-qty')?.value) || 0;
  if (total > 0 && qty > 0) {
    const costEl = document.getElementById('inv-cost');
    if (costEl) costEl.value = (total / qty).toFixed(2);
  }
  calcInvProfit();
}

function calcInvProfit() {
  const cost = Number(document.getElementById('inv-cost')?.value) || 0;
  const price = Number(document.getElementById('inv-price')?.value) || 0;
  const profit = price - cost;
  const pct = cost > 0 ? (profit / cost) * 100 : 0;
  const el = document.getElementById('inv-profit-preview');
  if (el) el.textContent = `${fmtMoney(profit)} (${pct.toFixed(1)}%)`;
}

// ผูก Event listener ทั้งแบบ DOMContentLoaded และทันทีที่โหลดสคริปต์ ป้องกันฟอร์มไม่ทำงาน
function bindInventoryForm() {
  const form = document.getElementById('inv-form');
  if (!form || form.dataset.bound === 'true') return;
  form.dataset.bound = 'true';

  const totalInput = document.getElementById('inv-total-cost');
  const qtyInput = document.getElementById('inv-qty');
  const costInput = document.getElementById('inv-cost');
  const priceInput = document.getElementById('inv-price');

  if (totalInput) totalInput.addEventListener('input', calcInvUnitCost);
  if (qtyInput) qtyInput.addEventListener('input', calcInvUnitCost);
  if (costInput) costInput.addEventListener('input', calcInvProfit);
  if (priceInput) priceInput.addEventListener('input', calcInvProfit);

  form.addEventListener('submit', async (e) => {
    e.preventDefault();
    const name = (document.getElementById('inv-name')?.value || '').trim();
    if (!name) {
      showToast('กรุณากรอกชื่อสินค้า', true);
      return;
    }
    const category = document.getElementById('inv-category')?.value || 'สินค้าเข้า (+)';
    const rawQty = Math.abs(Number(document.getElementById('inv-qty')?.value) || 0);
    if (rawQty <= 0) {
      showToast('กรุณากรอกจำนวนชิ้นมากกว่า 0', true);
      return;
    }
    const qtyDelta = category.includes('(-)') ? -rawQty : rawQty;
    const cost = Number(document.getElementById('inv-cost')?.value) || 0;
    const price = Number(document.getElementById('inv-price')?.value) || 0;
    const barcode = (document.getElementById('inv-barcode')?.value || '').trim();
    const product_type = document.getElementById('inv-product-type')?.value || 'อาหาร/ขนม';
    const expiry_date = document.getElementById('inv-expiry-date')?.value || '';
    const note = (document.getElementById('inv-note')?.value || '').trim();
    const slip_url = pendingSlipData?.inv || '';

    if (editingInvIndex === null && !slip_url) {
      showToast('กรุณาแนบรูปสลิป/บิลซื้อสินค้าก่อนบันทึก', true);
      return;
    }
    const timestamp = new Date().toISOString().replace('T', ' ').slice(0, 19);

    if (editingInvIndex !== null) {
      if (!canEditDelete()) { showToast('เฉพาะ Admin เท่านั้นที่แก้ไขได้', true); return; }
      const idx = editingInvIndex;
      const oldItem = inventory[idx] || {};
      const finalSlip = slip_url || oldItem.slip_url || '';
      const updated = { ...oldItem, name, category, qty: qtyDelta, qtyleft: oldItem.qtyleft ?? qtyDelta, cost, price, barcode, product_type, note, slip_url: finalSlip };
      inventory[idx] = updated;
      localStorage.setItem('coop_inventory', JSON.stringify(inventory));
      cancelEditInv();
      renderAll();
      const ok = await sendToSheet({ action: 'inv_update', id: oldItem.id ?? '', rowIndex: idx, timestamp: oldItem.timestamp || timestamp, name, category, qty: qtyDelta, qtyleft: updated.qtyleft, cost, price, barcode, product_type, note, slip_url: finalSlip });
      if (ok) { showToast('แก้ไขรายการคลังสินค้าแล้ว'); await syncFromSheets(false); }
      return;
    }

    let prevLeft = 0;
    for (let i = inventory.length - 1; i >= 0; i--) {
      if (String(inventory[i].name || '').trim() === name) { prevLeft = Number(inventory[i].qtyleft) || 0; break; }
    }
    const qtyleft = prevLeft + qtyDelta;

    const item = { timestamp, name, category, qty: qtyDelta, qtyleft, cost, price, barcode, product_type, note, slip_url };
    inventory.push(item);
    localStorage.setItem('coop_inventory', JSON.stringify(inventory));

    const ok = await sendToSheet({ action: 'inv_add', timestamp, name, category, qty: qtyDelta, qtyleft, cost, price, barcode, product_type, expiry_date, note, slip_url });
    if (!ok) {
      inventory.pop();
      localStorage.setItem('coop_inventory', JSON.stringify(inventory));
      renderAll();
      return;
    }

    const totalCostInput = Number(document.getElementById('inv-total-cost')?.value) || (rawQty * cost);
    let txOk = true;
    if (qtyDelta > 0 && totalCostInput > 0) {
      const txItem = {
        date: todayStr(),
        member: currentUser ? currentUser.username : 'system',
        type: 'expense',
        category: 'ซื้อสินค้าเข้าร้าน',
        amount: Number(totalCostInput.toFixed(2)),
        note: `คลังสินค้า: ${name} x${rawQty}${expiry_date ? ' (หมดอายุ ' + expiry_date + ')' : ''}`,
        slip_url
      };
      transactions.push(txItem);
      localStorage.setItem('coop_tx', JSON.stringify(transactions));
      txOk = await sendToSheet({ action: 'tx_add', ...txItem });
    }

    form.reset();
    clearSlipInput('inv');
    if (document.getElementById('inv-cost')) document.getElementById('inv-cost').value = '0';
    if (document.getElementById('inv-price')) document.getElementById('inv-price').value = '0';
    calcInvProfit();
    updateInvPrevQty();
    renderAll();

    if (txOk) {
      showToast('บันทึกคลังสินค้าและรายจ่ายขึ้นฐานข้อมูลแล้ว');
      await syncFromSheets(false);
    }
  });
}

if (document.readyState === 'loading') {
  document.addEventListener('DOMContentLoaded', bindInventoryForm);
} else {
  bindInventoryForm();
}
            ${getExpiryBadgeForProduct(p.name)}
          </td>
          <td class="p-3 text-right font-bold ${p.qtyleft <= 0 ? 'text-rose-600' : p.qtyleft <= 5 ? 'text-amber-600' : 'text-emerald-700'}">${p.qtyleft}</td>
          <td class="p-3 text-right">${fmtMoney(p.cost)}</td>
          <td class="p-3 text-right">${fmtMoney(p.price)}</td>
          <td class="p-3 text-right">${fmtMoney(Math.max(0, p.qtyleft) * p.cost)}</td>
          <td class="p-3 text-center">${p.qtyleft <= 0 ? '<span class="px-2 py-0.5 rounded-full bg-rose-100 text-rose-700 text-xs">หมด</span>' : p.qtyleft <= 5 ? '<span class="px-2 py-0.5 rounded-full bg-amber-100 text-amber-800 text-xs">ใกล้หมด</span>' : '<span class="px-2 py-0.5 rounded-full bg-emerald-100 text-emerald-700 text-xs">ปกติ</span>'}</td>
          <td class="p-3 text-center"><button type="button" onclick="openBarcodePrintModal('${p.name.replace(/'/g, "\\'")}', ${p.price}, '${p.barcode}')" class="px-2 py-1 rounded-lg bg-indigo-100 hover:bg-indigo-200 text-indigo-700 text-xs">🏷️ พิมพ์</button></td>
        </tr>`).join('')
      : '<tr><td colspan="7" class="p-6 text-center text-slate-400">ไม่พบสินค้า</td></tr>';
  }

  const histBody = document.getElementById('inv-history-tbody');
  if (histBody) {
    const qh = (document.getElementById('inv-history-search')?.value || '').trim().toLowerCase();
    const isAdmin = canEditDelete();
    const rows = inventory.map((it, i) => ({ it, i })).filter(({ it }) => {
      if (!qh) return true;
      return `${it.timestamp || ''} ${it.name || ''} ${it.category || ''} ${it.note || ''}`.toLowerCase().includes(qh);
    }).reverse();
    histBody.innerHTML = rows.length
      ? rows.map(({ it, i }) => `
        <tr class="hover:bg-slate-50">
          <td class="p-3 whitespace-nowrap text-xs text-slate-500">${it.timestamp || ''}</td>
          <td class="p-3 font-medium">${it.name || ''}</td>
          <td class="p-3">${it.category || ''}</td>
          <td class="p-3 text-right font-semibold ${Number(it.qty) >= 0 ? 'text-emerald-700' : 'text-rose-600'}">${it.qty}</td>
          <td class="p-3 text-right">${it.qtyleft}</td>
          <td class="p-3 text-slate-500">${it.note || '-'}</td>
          <td class="p-3 text-center whitespace-nowrap">
            ${it.slip_url ? `<button onclick="openSlipViewModal('inv', ${i})" class="px-2 py-1 text-xs rounded-lg bg-sky-100 text-sky-700 hover:bg-sky-200 mr-1">🧾 สลิป</button>` : ''}
            ${isAdmin ? `<button onclick="editInv(${i})" class="px-2 py-1 text-xs rounded-lg bg-amber-100 text-amber-800 hover:bg-amber-200 mr-1">แก้ไข</button><button onclick="deleteInv(${i})" class="px-2 py-1 text-xs rounded-lg bg-rose-100 text-rose-700 hover:bg-rose-200">ลบ</button>` : (it.slip_url ? '' : '-')}
          </td>
        </tr>`).join('')
      : '<tr><td colspan="7" class="p-6 text-center text-slate-400">ยังไม่มีประวัติคลังสินค้า</td></tr>';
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
    const slip_url = pendingSlipData.inv || '';
    if (editingInvIndex === null && !slip_url) {
      showToast('กรุณาแนบรูปสลิป/บิลซื้อสินค้าก่อนบันทึก', true);
      return;
    }
    const timestamp = new Date().toISOString().replace('T', ' ').slice(0, 19);

    if (editingInvIndex !== null) {
      if (!canEditDelete()) { showToast('เฉพาะ Admin เท่านั้นที่แก้ไขได้', true); return; }
      const idx = editingInvIndex;
      const oldItem = inventory[idx] || {};
      const finalSlip = slip_url || oldItem.slip_url || '';
      const updated = { ...oldItem, name, category, qty: qtyDelta, qtyleft: oldItem.qtyleft ?? qtyDelta, cost, price, barcode, product_type, note, slip_url: finalSlip };
      inventory[idx] = updated;
      localStorage.setItem('coop_inventory', JSON.stringify(inventory));
      cancelEditInv();
      renderAll();
      const ok = await sendToSheet({ action: 'inv_update', id: oldItem.id ?? '', rowIndex: idx, timestamp: oldItem.timestamp || timestamp, name, category, qty: qtyDelta, qtyleft: updated.qtyleft, cost, price, barcode, product_type, note, slip_url: finalSlip });
      if (ok) { showToast('แก้ไขรายการคลังสินค้าแล้ว'); await syncFromSheets(false); }
      return;
    }

    let prevLeft = 0;
    for (let i = inventory.length - 1; i >= 0; i--) {
      if (String(inventory[i].name || '').trim() === name) { prevLeft = Number(inventory[i].qtyleft) || 0; break; }
    }
    const qtyleft = prevLeft + qtyDelta;

    const item = { timestamp, name, category, qty: qtyDelta, qtyleft, cost, price, barcode, product_type, note, slip_url };
    inventory.push(item);
    localStorage.setItem('coop_inventory', JSON.stringify(inventory));

    const ok = await sendToSheet({ action: 'inv_add', timestamp, name, category, qty: qtyDelta, qtyleft, cost, price, barcode, product_type, expiry_date, note, slip_url });
    if (!ok) {
      inventory.pop();
      localStorage.setItem('coop_inventory', JSON.stringify(inventory));
      renderAll();
      return;
    }

    const totalCostInput = Number(document.getElementById('inv-total-cost')?.value) || (rawQty * cost);
    let txOk = true;
    if (qtyDelta > 0 && totalCostInput > 0) {
      const txItem = {
        date: todayStr(),
        member: currentUser ? currentUser.username : 'system',
        type: 'expense',
        category: 'ซื้อสินค้าเข้าร้าน',
        amount: Number(totalCostInput.toFixed(2)),
        note: `คลังสินค้า: ${name} x${rawQty}${expiry_date ? ' (หมดอายุ ' + expiry_date + ')' : ''}`,
        slip_url
      };
      transactions.push(txItem);
      localStorage.setItem('coop_tx', JSON.stringify(transactions));
      txOk = await sendToSheet({ action: 'tx_add', ...txItem });
    }

    invForm.reset();
    clearSlipInput('inv');
    document.getElementById('inv-cost').value = '0';
    document.getElementById('inv-price').value = '0';
    calcInvProfit();
    updateInvPrevQty();
    renderAll();

    if (txOk) {
      showToast('บันทึกคลังสินค้าและรายจ่ายขึ้นฐานข้อมูลแล้ว');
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
  clearSlipInput('inv');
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
  const ok = await confirmActionModal('ยืนยันลบรายการคลังสินค้า', `ต้องการลบ "${it.name}" (${it.qty}) และรายการที่ผูกกันในประวัติหลัก ใช่หรือไม่?`);
  if (!ok) return;

  inventory.splice(index, 1);
  localStorage.setItem('coop_inventory', JSON.stringify(inventory));

  let txToDelete = null;
  const itCat = String(it.category || '');
  const itName = String(it.name || '').trim();
  const itQty = Math.abs(Number(it.qty) || 0);
  const itDate = String(it.timestamp || '').slice(0, 10);
  if (itCat.includes('สินค้าเข้า') && itName && itQty > 0) {
    const matchTag = `คลังสินค้า: ${itName} x${itQty}`;
    for (let i = transactions.length - 1; i >= 0; i--) {
      const t = transactions[i];
      if (t.type === 'expense' && String(t.category || '').trim() === 'ซื้อสินค้าเข้าร้าน' && String(t.note || '').includes(matchTag) && (!itDate || !t.date || t.date === itDate)) {
        txToDelete = { idx: i, id: t.id ?? '' };
        transactions.splice(i, 1);
        localStorage.setItem('coop_tx', JSON.stringify(transactions));
        break;
      }
    }
  }

  renderAll();
  const res = await sendToSheet({ action: 'inv_delete', id: it.id ?? '', rowIndex: index });
  let okTx = true;
  if (txToDelete) okTx = await sendToSheet({ action: 'tx_delete', id: txToDelete.id, rowIndex: txToDelete.idx });
  if (res && okTx) {
    showToast(txToDelete ? 'ลบรายการคลังสินค้าและรายจ่ายที่ผูกกันแล้ว' : 'ลบรายการคลังสินค้าแล้ว');
    await syncFromSheets(false);
  }
}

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

function generateCoopBarcode() {
  const code = 'C8' + String(Date.now()).slice(-8);
  const el = document.getElementById('inv-barcode');
  if (el) { el.value = code; showToast(`สร้างรหัสบาร์โค้ด ${code} แล้ว`); }
}

function openBarcodePrintModal(name, price, code) {
  const finalCode = code || ('C8' + String(name).split('').reduce((a, c) => a + c.charCodeAt(0), 100000));
  currentPrintBarcode = { name, price: Number(price) || 0, code: finalCode };
  document.getElementById('bc-label-name').textContent = name;
  document.getElementById('bc-label-price').textContent = fmtMoney(price);
  if (typeof JsBarcode !== 'undefined') {
    JsBarcode('#bc-label-svg', finalCode, { format: 'CODE128', width: 2, height: 55, displayValue: true, fontSize: 13 });
  }
  document.getElementById('barcode-print-modal').classList.remove('hidden');
}

function closeBarcodePrintModal() {
  document.getElementById('barcode-print-modal')?.classList.add('hidden');
}

function printBarcodeLabels() {
  const qty = Math.min(40, Math.max(1, Number(document.getElementById('bc-print-qty')?.value) || 4));
  const svgHtml = document.getElementById('bc-label-svg')?.outerHTML || '';
  const win = window.open('', '_blank', 'width=800,height=600');
  if (!win) { showToast('เบราว์เซอร์บล็อกหน้าต่างพิมพ์ กรุณาอนุญาต Pop-up', true); return; }
  const labels = Array.from({ length: qty }).map(() => `
    <div style="border:1px dashed #94a3b8;border-radius:10px;padding:12px;text-align:center;page-break-inside:avoid;">
      <div style="font-weight:700;font-size:14px;color:#0f172a;">${currentPrintBarcode.name}</div>
      <div style="font-weight:700;font-size:18px;color:#047857;margin:2px 0;">${fmtMoney(currentPrintBarcode.price)}</div>
      <div style="display:flex;justify-content:center;">${svgHtml}</div>
      <div style="font-size:9px;color:#64748b;">สหกรณ์ชั้น 8</div>
    </div>`).join('');
  win.document.write(`<!DOCTYPE html><html lang="th"><head><meta charset="UTF-8"><title>พิมพ์ป้ายราคา - ${currentPrintBarcode.name}</title>
    <style>body{font-family:'Noto Sans Thai',sans-serif;padding:16px;} .grid{display:grid;grid-template-columns:repeat(3,1fr);gap:12px;} @media print{button{display:none;}}</style>
    </head><body><button onclick="window.print()" style="margin-bottom:12px;padding:8px 16px;background:#4f46e5;color:#fff;border:none;border-radius:8px;cursor:pointer;">🖨️ กดพิมพ์หน้านี้</button>
    <div class="grid">${labels}</div></body></html>`);
  win.document.close();
}

// ==================== SMART RESTOCK LIST ====================
function openRestockModal() {
  const modal = document.getElementById('restock-modal');
  if (!modal) return;
  const lowProducts = getLatestInventoryProducts().filter(p => p.qtyleft <= 5);
  restockItems = lowProducts.map(p => ({ name: p.name, qtyleft: p.qtyleft, cost: Number(p.cost) || 0, buyQty: Math.max(1, 12 - Math.max(0, p.qtyleft)) }));
  renderRestockList();
  modal.classList.remove('hidden');
}

function closeRestockModal() {
  document.getElementById('restock-modal')?.classList.add('hidden');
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
      <td class="p-3 text-center"><input type="number" min="0" value="${it.buyQty}" oninput="onRestockQtyChange(${idx}, this.value)" class="w-20 px-2 py-1 rounded-lg border border-slate-300 text-center font-semibold text-sm outline-none focus:ring-2 focus:ring-amber-500" /></td>
      <td class="p-3 text-right font-semibold text-emerald-700" id="restock-row-total-${idx}">${fmtMoney(it.buyQty * it.cost)}</td>
    </tr>`).join('');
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
  if (!active.length) { showToast('ไม่มีรายการที่ต้องซื้อ', true); return; }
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
    navigator.clipboard.writeText(text).then(() => showToast('คัดลอกรายการสั่งซื้อแล้ว ส่งเข้าแชทได้เลย!')).catch(() => showToast('คัดลอกไม่สำเร็จ กรุณาลองใหม่', true));
  } else {
    showToast('เบราว์เซอร์ไม่รองรับการคัดลอกอัตโนมัติ', true);
  }
}

// ==================== EXPIRY DATE ALERT (FEFO) ====================
/**
 * คำนวณจำนวนวันก่อนหมดอายุ (ติดลบ = หมดอายุแล้ว, 0 = หมดอายุวันนี้)
 */
function getDaysUntilExpiry(expiryDateStr) {
  if (!expiryDateStr) return null;
  const today = new Date(todayStr() + 'T00:00:00');
  const exp = new Date(String(expiryDateStr).slice(0, 10) + 'T00:00:00');
  if (Number.isNaN(exp.getTime())) return null;
  return Math.round((exp - today) / (1000 * 60 * 60 * 24));
}

/**
 * สร้างป้ายเตือนเล็กๆ ต่อท้ายชื่อสินค้าในตารางสรุปคลังสินค้า
 */
function getExpiryBadgeForProduct(productName) {
  const lots = (Array.isArray(inventoryLots) ? inventoryLots : [])
    .filter(l => String(l.name || '').trim() === productName && Number(l.qty_remaining) > 0 && l.expiry_date)
    .sort((a, b) => String(a.expiry_date).localeCompare(String(b.expiry_date)));
  if (!lots.length) return '';
  const nearest = lots[0];
  const days = getDaysUntilExpiry(nearest.expiry_date);
  if (days === null) return '';
  if (days < 0) {
    return `<span class="ml-1.5 inline-block px-1.5 py-0.5 rounded-full bg-rose-100 text-rose-700 text-[10px] font-semibold">หมดอายุแล้ว (${Math.abs(days)} วัน)</span>`;
  }
  if (days === 0) {
    return `<span class="ml-1.5 inline-block px-1.5 py-0.5 rounded-full bg-rose-100 text-rose-700 text-[10px] font-semibold">หมดอายุวันนี้!</span>`;
  }
  if (days <= 7) {
    return `<span class="ml-1.5 inline-block px-1.5 py-0.5 rounded-full bg-amber-100 text-amber-800 text-[10px] font-semibold">อีก ${days} วันหมดอายุ</span>`;
  }
  return '';
}

/**
 * แสดงกล่องแจ้งเตือนสินค้าหมดอายุ / ใกล้หมดอายุ (ภายใน 7 วัน) ด้านบนหน้าคลังสินค้า
 * สร้างกล่องอัตโนมัติใน DOM เพื่อไม่ต้องแก้ไฟล์ HTML เดิม
 */
function renderExpiryAlerts() {
  const invSection = document.getElementById('tab-inventory');
  if (!invSection) return;

  let container = document.getElementById('inv-expiry-alert-box');
  if (!container) {
    container = document.createElement('div');
    container.id = 'inv-expiry-alert-box';
    container.className = 'hidden';
    // แทรกไว้หลังแถว KPI ของหน้าคลังสินค้า
    const firstChild = invSection.firstElementChild;
    if (firstChild && firstChild.nextSibling) {
      invSection.insertBefore(container, firstChild.nextSibling);
    } else {
      invSection.appendChild(container);
    }
  }

  const warningLots = (Array.isArray(inventoryLots) ? inventoryLots : [])
    .filter(l => Number(l.qty_remaining) > 0 && l.expiry_date)
    .map(l => ({ ...l, daysLeft: getDaysUntilExpiry(l.expiry_date) }))
    .filter(l => l.daysLeft !== null && l.daysLeft <= 7)
    .sort((a, b) => a.daysLeft - b.daysLeft);

  if (!warningLots.length) {
    container.classList.add('hidden');
    container.innerHTML = '';
    return;
  }

  const expiredCount = warningLots.filter(l => l.daysLeft < 0).length;
  const soonCount = warningLots.length - expiredCount;

  container.className = 'glass-card rounded-2xl p-5 border-l-4 border-rose-500 bg-rose-50/70 space-y-3';
  container.innerHTML = `
    <div class="flex flex-wrap items-center justify-between gap-2">
      <div class="flex items-center gap-2">
        <span class="text-xl">⚠️</span>
        <h3 class="font-heading font-bold text-base text-rose-800">แจ้งเตือนสินค้าใกล้หมดอายุ / หมดอายุแล้ว</h3>
      </div>
      <div class="flex gap-2 text-xs font-semibold">
        ${expiredCount > 0 ? `<span class="px-2.5 py-1 rounded-full bg-rose-600 text-white">หมดอายุแล้ว ${expiredCount} ล็อต</span>` : ''}
        ${soonCount > 0 ? `<span class="px-2.5 py-1 rounded-full bg-amber-500 text-white">ใกล้หมดอายุ ${soonCount} ล็อต</span>` : ''}
      </div>
    </div>
    <div class="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2">
      ${warningLots.map(l => {
        const isExpired = l.daysLeft < 0;
        const statusText = isExpired
          ? `หมดอายุแล้ว ${Math.abs(l.daysLeft)} วัน`
          : l.daysLeft === 0
            ? 'หมดอายุวันนี้!'
            : `อีก ${l.daysLeft} วันหมดอายุ`;
        return `
          <div class="p-3 rounded-xl border ${isExpired ? 'bg-rose-100/80 border-rose-300' : 'bg-amber-50 border-amber-300'} flex items-center justify-between gap-2">
            <div class="min-w-0">
              <div class="font-semibold text-sm text-slate-800 truncate">${l.name}</div>
              <div class="text-xs text-slate-600">เหลือ ${l.qty_remaining} ชิ้น • หมดอายุ ${String(l.expiry_date).slice(0, 10)}</div>
            </div>
            <span class="shrink-0 px-2 py-1 rounded-lg text-[11px] font-bold ${isExpired ? 'bg-rose-600 text-white' : 'bg-amber-500 text-white'}">${statusText}</span>
          </div>
        `;
      }).join('')}
    </div>
  `;
}
