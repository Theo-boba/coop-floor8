let marketingChart = null;
let categoryChart = null;
let topProductsChart = null;

// ==================== DASHBOARD & WRBL FEATURES ====================
function renderDashboard() {
  const filterVal = document.getElementById('dashboard-date-filter')?.value || 'all';
  const today = todayStr();
  const nowDate = new Date(today + 'T00:00:00');

  const filteredTx = transactions.filter(t => {
    if (filterVal === 'all' || !t.date) return true;
    const tDate = new Date(t.date + 'T00:00:00');
    const diffDays = (nowDate - tDate) / (1000 * 60 * 60 * 24);
    if (filterVal === 'today') return t.date === today;
    if (filterVal === 'week') {
      const dayOfWeek = nowDate.getDay() || 7;
      const startOfWeek = new Date(nowDate);
      startOfWeek.setDate(nowDate.getDate() - dayOfWeek + 1);
      return tDate >= startOfWeek && tDate <= nowDate;
    }
    if (filterVal === '7') return diffDays >= 0 && diffDays < 7;
    if (filterVal === '30') return diffDays >= 0 && diffDays < 30;
    if (filterVal === 'month') return t.date.slice(0, 7) === today.slice(0, 7);
    if (filterVal === 'year') return t.date.slice(0, 4) === today.slice(0, 4);
    return true;
  });

  // แยกหมวด "ค่าหุ้น" ออกจากการคำนวณรายได้รวม กำไรสุทธิ และกราฟของร้านค้า (ตามหลักบัญชีสหกรณ์จริง)
  const operatingTx = filteredTx.filter(t => String(t.category || '').trim() !== 'ค่าหุ้น');

  const totalInc = operatingTx.filter(t => t.type === 'income').reduce((s, t) => s + (Number(t.amount) || 0), 0);
  const totalExp = operatingTx.filter(t => t.type === 'expense').reduce((s, t) => s + (Number(t.amount) || 0), 0);
  const balance = totalInc - totalExp;
  const margin = totalInc > 0 ? (balance / totalInc) * 100 : 0;

  if (document.getElementById('kpi-income')) document.getElementById('kpi-income').textContent = fmtMoney(totalInc);
  if (document.getElementById('kpi-expense')) document.getElementById('kpi-expense').textContent = fmtMoney(totalExp);
  if (document.getElementById('kpi-balance')) document.getElementById('kpi-balance').textContent = fmtMoney(balance);
  if (document.getElementById('kpi-margin')) document.getElementById('kpi-margin').textContent = `อัตรากำไร ${margin.toFixed(1)}%`;

  renderCashSplitAndReports();

  const mCtx = document.getElementById('marketingChart');
  if (mCtx && typeof Chart !== 'undefined') {
    const byDate = {};
    operatingTx.forEach(t => {
      const d = t.date || 'ไม่ระบุ';
      if (!byDate[d]) byDate[d] = { inc: 0, exp: 0 };
      if (t.type === 'income') byDate[d].inc += Number(t.amount) || 0;
      else byDate[d].exp += Number(t.amount) || 0;
    });
    const labels = Object.keys(byDate).sort();
    if (marketingChart) marketingChart.destroy();
    marketingChart = new Chart(mCtx, {
      type: 'line',
      data: {
        labels: labels.length ? labels : ['ยังไม่มีข้อมูล'],
        datasets: [
          { label: 'รายรับ (บาท)', data: labels.length ? labels.map(d => byDate[d].inc) : [0], borderColor: '#059669', backgroundColor: 'rgba(5, 150, 105, 0.12)', tension: 0.3, fill: true },
          { label: 'รายจ่าย (บาท)', data: labels.length ? labels.map(d => byDate[d].exp) : [0], borderColor: '#e11d48', backgroundColor: 'rgba(225, 29, 72, 0.1)', tension: 0.3, fill: true }
        ]
      },
      options: { responsive: true, maintainAspectRatio: false, scales: { y: { beginAtZero: true } } }
    });
  }

  const cCtx = document.getElementById('categoryChart');
  if (cCtx && typeof Chart !== 'undefined') {
    const byCat = {};
    operatingTx.forEach(t => {
      const cat = t.category || 'อื่นๆ';
      if (!byCat[cat]) byCat[cat] = { inc: 0, exp: 0 };
      if (t.type === 'income') byCat[cat].inc += Number(t.amount) || 0;
      else byCat[cat].exp += Number(t.amount) || 0;
    });
    const catLabels = Object.keys(byCat);
    if (categoryChart) categoryChart.destroy();
    categoryChart = new Chart(cCtx, {
      type: 'bar',
      data: {
        labels: catLabels.length ? catLabels : ['ยังไม่มีข้อมูล'],
        datasets: [
          { label: 'รายรับ (บาท)', data: catLabels.length ? catLabels.map(c => byCat[c].inc) : [0], backgroundColor: '#059669', borderRadius: 6 },
          { label: 'รายจ่าย (บาท)', data: catLabels.length ? catLabels.map(c => byCat[c].exp) : [0], backgroundColor: '#e11d48', borderRadius: 6 }
        ]
      },
      options: { responsive: true, maintainAspectRatio: false, scales: { y: { beginAtZero: true } } }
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

function renderCashSplitAndReports() {
  const dashTab = document.getElementById('tab-dashboard');
  if (!dashTab) return;
  let card = document.getElementById('coop-cash-split-card');
  if (!card) {
    card = document.createElement('div');
    card.id = 'coop-cash-split-card';
    card.className = 'glass-card rounded-2xl p-5 space-y-4 mb-6';
    dashTab.insertBefore(card, dashTab.firstChild);
  }

  const shopIncome = transactions.filter(t => t.type === 'income' && String(t.category || '').trim() !== 'ค่าหุ้น').reduce((s, t) => s + (Number(t.amount) || 0), 0);
  const shopExpense = transactions.filter(t => t.type === 'expense').reduce((s, t) => s + (Number(t.amount) || 0), 0);
  const shopCash = shopIncome - shopExpense;
  const shareCash = transactions.filter(t => t.type === 'income' && String(t.category || '').trim() === 'ค่าหุ้น').reduce((s, t) => s + (Number(t.amount) || 0), 0);

  const today = todayStr();
  const todayTx = transactions.filter(t => t.date === today);
  const todaySales = todayTx.filter(t => t.type === 'income' && String(t.category || '').trim() !== 'ค่าหุ้น').reduce((s, t) => s + (Number(t.amount) || 0), 0);
  const todayTransfer = todayTx.filter(t => t.type === 'income' && (t.payment_method === 'transfer' || String(t.note || '').includes('โอน'))).reduce((s, t) => s + (Number(t.amount) || 0), 0);
  const todayCash = Math.max(0, todaySales - todayTransfer);
  const todayExp = todayTx.filter(t => t.type === 'expense').reduce((s, t) => s + (Number(t.amount) || 0), 0);

  card.innerHTML = `
    <div class="flex flex-wrap items-center justify-between gap-2">
      <div>
        <h3 class="font-heading font-bold text-lg text-slate-800">💼 กระเป๋าเงินแยกประเภท &amp; รายงานปิดยอด</h3>
        <p class="text-xs text-slate-500">แยกเงินร้านค้าออกจากเงินทุนเรือนหุ้นชัดเจน (ข้อมูล ณ วันที่ ${today})</p>
      </div>
      <div class="flex flex-wrap gap-2">
        <button type="button" onclick="printDailySummaryReport()" class="px-3 py-1.5 rounded-xl bg-emerald-700 hover:bg-emerald-800 text-white text-xs font-heading font-semibold shadow transition">🖨️ พิมพ์สรุปวันนี้</button>
        <button type="button" onclick="exportTransactionsCSV()" class="px-3 py-1.5 rounded-xl bg-sky-600 hover:bg-sky-700 text-white text-xs font-heading font-semibold shadow transition">📥 Export CSV (บัญชี)</button>
        <button type="button" onclick="exportInventoryCSV()" class="px-3 py-1.5 rounded-xl bg-amber-600 hover:bg-amber-700 text-white text-xs font-heading font-semibold shadow transition">📥 CSV คลัง</button>
        <button type="button" onclick="exportSharesCSV()" class="px-3 py-1.5 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-heading font-semibold shadow transition">📥 CSV หุ้น</button>
      </div>
    </div>
    <div class="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
      <div class="p-4 rounded-2xl bg-emerald-50 border border-emerald-200">
        <div class="text-xs text-emerald-700 font-medium">🏪 เงินสดร้านค้า (สุทธิ)</div>
        <div class="font-heading font-bold text-2xl text-emerald-800 mt-1">${fmtMoney(shopCash)}</div>
        <div class="text-[11px] text-emerald-600 mt-0.5">ไม่รวมเงินค่าหุ้น</div>
      </div>
      <div class="p-4 rounded-2xl bg-indigo-50 border border-indigo-200">
        <div class="text-xs text-indigo-700 font-medium">📈 เงินทุนเรือนหุ้นสะสม</div>
        <div class="font-heading font-bold text-2xl text-indigo-800 mt-1">${fmtMoney(shareCash)}</div>
        <div class="text-[11px] text-indigo-600 mt-0.5">แยกเก็บจากกำไรร้าน</div>
      </div>
      <div class="p-4 rounded-2xl bg-sky-50 border border-sky-200">
        <div class="text-xs text-sky-700 font-medium">📅 ยอดขายวันนี้ (สด / โอน)</div>
        <div class="font-heading font-bold text-xl text-sky-800 mt-1">${fmtMoney(todayCash)} / ${fmtMoney(todayTransfer)}</div>
        <div class="text-[11px] text-sky-600 mt-0.5">รวม ${fmtMoney(todaySales)}</div>
      </div>
      <div class="p-4 rounded-2xl bg-rose-50 border border-rose-200">
        <div class="text-xs text-rose-700 font-medium">💸 รายจ่ายวันนี้</div>
        <div class="font-heading font-bold text-2xl text-rose-700 mt-1">${fmtMoney(todayExp)}</div>
        <div class="text-[11px] text-rose-600 mt-0.5">คงเหลือวันนี้ ${fmtMoney(todaySales - todayExp)}</div>
      </div>
    </div>
  `;
}

function printDailySummaryReport() {
  const today = todayStr();
  const todayTx = transactions.filter(t => t.date === today);
  const shopInc = todayTx.filter(t => t.type === 'income' && String(t.category || '').trim() !== 'ค่าหุ้น').reduce((s, t) => s + (Number(t.amount) || 0), 0);
  const trInc = todayTx.filter(t => t.type === 'income' && (t.payment_method === 'transfer' || String(t.note || '').includes('โอน'))).reduce((s, t) => s + (Number(t.amount) || 0), 0);
  const cashInc = Math.max(0, shopInc - trInc);
  const shareInc = todayTx.filter(t => t.type === 'income' && String(t.category || '').trim() === 'ค่าหุ้น').reduce((s, t) => s + (Number(t.amount) || 0), 0);
  const exp = todayTx.filter(t => t.type === 'expense').reduce((s, t) => s + (Number(t.amount) || 0), 0);

  const win = window.open('', '_blank', 'width=640,height=720');
  if (!win) { showToast('เบราว์เซอร์บล็อกหน้าต่างพิมพ์ กรุณาอนุญาต Pop-up', true); return; }
  win.document.write(`<!DOCTYPE html><html lang="th"><head><meta charset="UTF-8"><title>สรุปประจำวัน ${today}</title>
    <style>body{font-family:'Noto Sans Thai',sans-serif;padding:24px;color:#0f172a;} .row{display:flex;justify-content:space-between;padding:8px 0;border-bottom:1px dashed #cbd5e1;} .total{font-weight:700;font-size:18px;border-bottom:2px solid #065f46;} @media print{button{display:none;}}</style>
    </head><body>
      <h2 style="margin:0;color:#065f46;">สหกรณ์ชั้น 8 — ใบสรุปประจำวัน</h2>
      <p style="margin:4px 0 16px;font-size:13px;color:#64748b;">วันที่: ${today} • จำนวนรายการ: ${todayTx.length} รายการ</p>
      <div class="row"><span>รายรับร้านค้า (เงินสด)</span><span>${fmtMoney(cashInc)}</span></div>
      <div class="row"><span>รายรับร้านค้า (โอน/พร้อมเพย์)</span><span>${fmtMoney(trInc)}</span></div>
      <div class="row"><span>รวมรายรับร้านค้า</span><span><b>${fmtMoney(shopInc)}</b></span></div>
      <div class="row"><span>รายจ่ายวันนี้</span><span style="color:#e11d48;">-${fmtMoney(exp)}</span></div>
      <div class="row"><span>รับค่าหุ้นวันนี้ (แยกกระเป๋า)</span><span style="color:#4338ca;">${fmtMoney(shareInc)}</span></div>
      <div class="row total"><span>เงินสดร้านค้าสุทธิวันนี้</span><span style="color:#047857;">${fmtMoney(shopInc - exp)}</span></div>
      <button onclick="window.print()" style="margin-top:20px;padding:10px 18px;background:#065f46;color:#fff;border:none;border-radius:8px;cursor:pointer;">🖨️ พิมพ์ใบสรุปนี้</button>
    </body></html>`);
  win.document.close();
}

// ==================== TOP PRODUCTS ====================
function getRankedProducts(filterType = 'all') {
  const typeMap = {}; const soldMap = {};
  inventory.forEach(it => {
    const name = String(it.name || '').trim();
    if (!name) return;
    if (it.product_type) typeMap[name] = it.product_type;
    const cat = String(it.category || '');
    const qty = Number(it.qty) || 0;
    if (cat.includes('ขายออก') || (qty < 0 && String(it.note || '').includes('POS'))) {
      soldMap[name] = (soldMap[name] || 0) + Math.abs(qty);
    }
  });
  let list = Object.keys(soldMap).map(name => ({ name, type: typeMap[name] || 'อาหาร/ขนม', sold: soldMap[name] }));
  if (filterType && filterType !== 'all') list = list.filter(p => p.type === filterType);
  return list.sort((a, b) => b.sold - a.sold);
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

function renderAllTopProductsTable() {
  const tbody = document.getElementById('top-products-modal-tbody');
  if (!tbody) return;
  const list = getRankedProducts(document.getElementById('top-products-modal-filter')?.value || 'all');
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

function openAllTopProductsModal() {
  const modal = document.getElementById('top-products-modal');
  const mf = document.getElementById('top-products-modal-filter');
  if (mf) mf.value = document.getElementById('top-products-filter')?.value || 'all';
  renderAllTopProductsTable();
  modal?.classList.remove('hidden');
}

function closeAllTopProductsModal() {
  document.getElementById('top-products-modal')?.classList.add('hidden');
}

// ==================== TRANSACTIONS HISTORY ====================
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
          ${t.slip_url ? `<button onclick="openSlipViewModal('tx', ${i})" class="px-2 py-1 text-xs rounded-lg bg-sky-100 text-sky-700 hover:bg-sky-200 mr-1">🧾 สลิป</button>` : ''}
          ${isAdmin ? `<button onclick="editTx(${i})" class="px-2 py-1 text-xs rounded-lg bg-amber-100 text-amber-800 hover:bg-amber-200 mr-1">แก้ไข</button><button onclick="deleteTx(${i})" class="px-2 py-1 text-xs rounded-lg bg-rose-100 text-rose-700 hover:bg-rose-200">ลบ</button>` : (t.slip_url ? '' : '-')}
        </td>
      </tr>`).join('')
    : '<tr><td colspan="6" class="p-6 text-center text-slate-400">ไม่พบรายการ</td></tr>';
}

function editTx(index) {
  if (!canEditDelete()) return;
  const t = transactions[index];
  if (!t) return;
  editingTxIndex = index;
  document.getElementById('tx-date').value = t.date || todayStr();
  document.getElementById('tx-member').value = t.member || '';
  document.getElementById('tx-type').value = t.type || 'income';
  document.getElementById('tx-category').value = t.category || 'อื่นๆ';
  document.getElementById('tx-amount').value = t.amount || 0;
  document.getElementById('tx-note').value = t.note || '';
  document.getElementById('tx-submit-btn').textContent = 'บันทึกการแก้ไข';
  document.getElementById('tx-cancel-edit-btn').classList.remove('hidden');
  switchTab('add');
}

async function deleteTx(index) {
  if (!canEditDelete()) return;
  const t = transactions[index];
  if (!t) return;
  const ok = await confirmActionModal('ยืนยันลบรายการ', `ต้องการลบ "${t.category}" จำนวน ${fmtMoney(t.amount)} ใช่หรือไม่?`);
  if (!ok) return;
  transactions.splice(index, 1);
  localStorage.setItem('coop_tx', JSON.stringify(transactions));

  // ตามไปลบรายการคลังสินค้าที่ผูกกัน (หมวด ซื้อสินค้าเข้าร้าน)
  if (t.type === 'expense' && String(t.category || '').trim() === 'ซื้อสินค้าเข้าร้าน' && String(t.note || '').includes('คลังสินค้า:')) {
    const match = String(t.note).match(/คลังสินค้า:\s*(.+?)\s*x(\d+)/);
    if (match) {
      const targetName = match[1].trim();
      const targetQty = Number(match[2]) || 0;
      const idxInv = [...inventory].reverse().findIndex(it => String(it.name || '').trim() === targetName && Math.abs(Number(it.qty) || 0) === targetQty);
      if (idxInv >= 0) {
        const realIdx = inventory.length - 1 - idxInv;
        inventory.splice(realIdx, 1);
        localStorage.setItem('coop_inventory', JSON.stringify(inventory));
      }
    }
  }

  renderAll();
  const res = await sendToSheet({ action: 'tx_delete', id: t.id ?? '', rowIndex: index });
  if (res) { showToast('ลบรายการเรียบร้อยแล้ว'); await syncFromSheets(false); }
}

const txFormEl = document.getElementById('tx-form');
if (txFormEl) {
  txFormEl.addEventListener('submit', async (e) => {
    e.preventDefault();
    const slip_url = pendingSlipData.tx || '';
    if (editingTxIndex === null && !slip_url) { showToast('กรุณาแนบรูปสลิปก่อนบันทึกรายการ', true); return; }
    const item = {
      date: document.getElementById('tx-date').value,
      member: currentUser ? currentUser.username : document.getElementById('tx-member').value.trim(),
      type: document.getElementById('tx-type').value,
      category: document.getElementById('tx-category').value,
      amount: Number(document.getElementById('tx-amount').value),
      note: document.getElementById('tx-note').value.trim(),
      ...(slip_url ? { slip_url } : {})
    };
    if (editingTxIndex !== null) {
      if (!canEditDelete()) { showToast('เฉพาะ Admin เท่านั้นที่แก้ไขรายการได้', true); return; }
      const idx = editingTxIndex;
      const existing = transactions[idx] || {};
      const finalSlip = slip_url || existing.slip_url || '';
      transactions[idx] = { ...item, id: existing.id, slip_url: finalSlip };
      localStorage.setItem('coop_tx', JSON.stringify(transactions));
      cancelEditTx(); renderAll();
      if (await sendToSheet({ action: 'tx_update', id: existing.id ?? '', rowIndex: idx, ...item, slip_url: finalSlip })) {
        showToast('แก้ไขรายการแล้ว'); await syncFromSheets(false);
      }
    } else {
      transactions.push(item);
      localStorage.setItem('coop_tx', JSON.stringify(transactions));
      renderAll();
      document.getElementById('tx-amount').value = '';
      document.getElementById('tx-note').value = '';
      clearSlipInput('tx');
      if (await sendToSheet({ action: 'tx_add', ...item })) {
        showToast('บันทึกรายการขึ้นฐานข้อมูลแล้ว'); await syncFromSheets(false);
      }
    }
  });
}

function cancelEditTx() {
  editingTxIndex = null;
  document.getElementById('tx-date').value = todayStr();
  document.getElementById('tx-member').value = currentUser ? currentUser.username : '';
  document.getElementById('tx-amount').value = '';
  document.getElementById('tx-note').value = '';
  clearSlipInput('tx');
  document.getElementById('tx-submit-btn').textContent = 'บันทึกรายการ';
  document.getElementById('tx-cancel-edit-btn').classList.add('hidden');
}

// ==================== AUDIT LOGS & USERS & ROLE PERMISSIONS UI ====================
function renderAuditLogs() {
  const tbody = document.getElementById('audit-tbody');
  if (!tbody) return;
  const q = (document.getElementById('audit-search')?.value || '').trim().toLowerCase();
  const rows = auditLogs.filter(a => !q || `${a.timestamp || ''} ${a.actor || ''} ${a.action || ''} ${a.target || ''} ${a.detail || ''}`.toLowerCase().includes(q));
  tbody.innerHTML = rows.length
    ? rows.map(a => `
      <tr class="hover:bg-slate-50">
        <td class="p-3 whitespace-nowrap text-xs text-slate-500">${a.timestamp || ''}</td>
        <td class="p-3 font-medium">${a.actor || ''}</td>
        <td class="p-3"><span class="px-2 py-0.5 rounded-full bg-indigo-50 text-indigo-700 text-xs">${a.action || ''}</span></td>
        <td class="p-3">${a.target || '-'}</td>
        <td class="p-3 text-xs text-slate-500">${a.detail || '-'}</td>
      </tr>`).join('')
    : '<tr><td colspan="5" class="p-6 text-center text-slate-400">ยังไม่มีประวัติการทำงาน</td></tr>';
}

function renderUsers() {
  const tbody = document.getElementById('users-tbody');
  if (!tbody) return;
  const list = Array.isArray(users) ? users : [];
  tbody.innerHTML = list.length
    ? list.map(u => {
      const uname = u.username || u.displayName || '-';
      return `
      <tr class="hover:bg-slate-50">
        <td class="p-3 font-medium text-slate-800">${uname}</td>
        <td class="p-3">${u.role || '-'}</td>
        <td class="p-3">${u.isAdmin ? '<span class="px-2 py-0.5 rounded-full bg-indigo-100 text-indigo-700 text-xs">Admin</span>' : 'สมาชิก'}</td>
        <td class="p-3">${u.isBanned ? '<span class="px-2 py-0.5 rounded-full bg-amber-100 text-amber-800 text-xs">รออนุมัติ/ระงับ</span>' : '<span class="px-2 py-0.5 rounded-full bg-emerald-100 text-emerald-700 text-xs">ใช้งานได้</span>'}</td>
        <td class="p-3 text-center whitespace-nowrap">
          <button onclick="toggleBanUser('${uname}', ${!u.isBanned})" class="px-2 py-1 text-xs rounded-lg bg-sky-100 text-sky-700 hover:bg-sky-200 mr-1">${u.isBanned ? 'อนุมัติ/ปลด' : 'ระงับ'}</button>
          <button onclick="deleteUser('${uname}')" class="px-2 py-1 text-xs rounded-lg bg-rose-100 text-rose-700 hover:bg-rose-200">ลบ</button>
        </td>
      </tr>`;
    }).join('')
    : '<tr><td colspan="5" class="p-4 text-center text-slate-400">ไม่มีรายชื่อผู้ใช้ (กดปุ่ม 🔄 ซิงค์ข้อมูล ด้านบนเพื่อโหลดใหม่)</td></tr>';

  renderRolePermissionsEditor();
}

function renderRolePermissionsEditor() {
  if (!canEditDelete()) return;
  const usersSection = document.getElementById('tab-users');
  if (!usersSection) return;
  let card = document.getElementById('role-permissions-card');
  if (!card) {
    card = document.createElement('div');
    card.id = 'role-permissions-card';
    card.className = 'glass-card rounded-2xl p-6 space-y-4 mt-6';
    usersSection.appendChild(card);
  }
  const map = getRolePermissionsMap();
  const permCols = [
    { key: 'pos', label: 'POS (ขายของ)', locked: true },
    { key: 'add', label: 'บันทึกรายรับ-รายจ่าย' },
    { key: 'inventory', label: 'เพิ่ม/จัดการคลังสินค้า' },
    { key: 'shares', label: 'บันทึกซื้อหุ้นสหกรณ์' }
  ];
  card.innerHTML = `
    <div class="flex flex-wrap items-center justify-between gap-2">
      <div>
        <h3 class="font-heading font-bold text-lg text-slate-800">🔐 ตั้งค่าสิทธิ์การบันทึกข้อมูลตามฝ่าย</h3>
        <p class="text-xs text-slate-500">ทุกฝ่ายสามารถ <b>ดูข้อมูลได้ทุกหน้า</b> และ <b>ทำ POS ได้ทุกคน</b> แต่จะบันทึก/เพิ่มข้อมูลได้เฉพาะช่องที่ติ๊กอนุญาตไว้</p>
      </div>
      <button type="button" onclick="saveRolePermissionsFromUI()" class="px-4 py-2 rounded-xl bg-emerald-700 hover:bg-emerald-800 text-white text-sm font-heading font-semibold shadow transition">💾 บันทึกสิทธิ์ทั้งหมด</button>
    </div>
    <div class="overflow-x-auto">
      <table class="w-full text-sm text-left border-collapse">
        <thead>
          <tr class="bg-slate-100 text-slate-700">
            <th class="p-3 rounded-tl-xl">ชื่อฝ่าย</th>
            ${permCols.map(c => `<th class="p-3 text-center">${c.label}</th>`).join('')}
          </tr>
        </thead>
        <tbody class="divide-y divide-slate-200">
          ${COOP_ROLES.map((role, rIdx) => {
            const allowed = map[role]?.writeTabs || ['pos'];
            return `
              <tr class="hover:bg-slate-50">
                <td class="p-3 font-medium text-slate-800">${role}</td>
                ${permCols.map(c => `
                  <td class="p-3 text-center">
                    <input type="checkbox" data-role-idx="${rIdx}" data-perm-key="${c.key}" ${c.locked || allowed.includes(c.key) ? 'checked' : ''} ${c.locked ? 'disabled' : ''} class="w-4 h-4 accent-emerald-600 cursor-pointer" />
                  </td>
                `).join('')}
              </tr>`;
          }).join('')}
        </tbody>
      </table>
    </div>
  `;
}

async function saveRolePermissionsFromUI() {
  const newMap = {};
  COOP_ROLES.forEach((role, rIdx) => {
    const writeTabs = ['pos'];
    document.querySelectorAll(`#role-permissions-card input[data-role-idx="${rIdx}"]`).forEach(cb => {
      const key = cb.dataset.permKey;
      if (key && key !== 'pos' && cb.checked) writeTabs.push(key);
    });
    newMap[role] = { writeTabs };
  });
  await saveRolePermissions(newMap);
}

async function toggleBanUser(username, banned) {
  if (await sendToSheet({ action: 'user_ban', username, banned: String(banned) })) {
    showToast('อัปเดตสถานะผู้ใช้แล้ว'); await syncFromSheets(false);
  }
}

async function deleteUser(username) {
  if (!await confirmActionModal('ยืนยันลบผู้ใช้', `ต้องการลบบัญชี "${username}" ใช่หรือไม่?`)) return;
  if (await sendToSheet({ action: 'user_delete', username })) {
    showToast('ลบบัญชีผู้ใช้แล้ว'); await syncFromSheets(false);
  }
}

function saveSheetsUrl() {
  const val = (document.getElementById('sheets-url-input')?.value || '').trim();
  if (!val) return;
  sheetsUrl = val;
  localStorage.setItem('coop_sheets_url', sheetsUrl);
  showToast('บันทึก URL เรียบร้อยแล้ว');
}

const userForm = document.getElementById('user-form');
if (userForm) {
  userForm.addEventListener('submit', async (e) => {
    e.preventDefault();
    const username = document.getElementById('new-username').value.trim().toLowerCase();
    const password = document.getElementById('new-password').value;
    const role = document.getElementById('new-role').value;
    const isAdmin = document.getElementById('new-isadmin').value === 'true';
    if (await sendToSheet({ action: 'user_add', username, password, displayName: username, role, isAdmin: String(isAdmin), isBanned: 'false' })) {
      userForm.reset(); showToast(`เพิ่มผู้ใช้ "${username}" แล้ว`); await syncFromSheets(false);
    }
  });
}
