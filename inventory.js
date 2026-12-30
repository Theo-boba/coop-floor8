let marketingChart = null;
let categoryChart = null;
let topProductsChart = null;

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

  const totalInc = filteredTx.filter(t => t.type === 'income').reduce((s, t) => s + (Number(t.amount) || 0), 0);
  const totalExp = filteredTx.filter(t => t.type === 'expense').reduce((s, t) => s + (Number(t.amount) || 0), 0);
  const balance = totalInc - totalExp;
  const margin = totalInc > 0 ? (balance / totalInc) * 100 : 0;

  if (document.getElementById('kpi-income')) document.getElementById('kpi-income').textContent = fmtMoney(totalInc);
  if (document.getElementById('kpi-expense')) document.getElementById('kpi-expense').textContent = fmtMoney(totalExp);
  if (document.getElementById('kpi-balance')) document.getElementById('kpi-balance').textContent = fmtMoney(balance);
  if (document.getElementById('kpi-margin')) document.getElementById('kpi-margin').textContent = `อัตรากำไร ${margin.toFixed(1)}%`;

  const mCtx = document.getElementById('marketingChart');
  if (mCtx && typeof Chart !== 'undefined') {
    const byDate = {};
    filteredTx.forEach(t => {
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
          {
            label: 'รายรับ (บาท)',
            data: labels.length ? labels.map(d => byDate[d].inc) : [0],
            borderColor: '#059669',
            backgroundColor: 'rgba(5, 150, 105, 0.12)',
            tension: 0.3,
            fill: true
          },
          {
            label: 'รายจ่าย (บาท)',
            data: labels.length ? labels.map(d => byDate[d].exp) : [0],
            borderColor: '#e11d48',
            backgroundColor: 'rgba(225, 29, 72, 0.1)',
            tension: 0.3,
            fill: true
          }
        ]
      },
      options: { responsive: true, maintainAspectRatio: false, scales: { y: { beginAtZero: true } } }
    });
  }

  const cCtx = document.getElementById('categoryChart');
  if (cCtx && typeof Chart !== 'undefined') {
    const byCat = {};
    filteredTx.forEach(t => {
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

function getRankedProducts(filterType = 'all') {
  const typeMap = {};
  const soldMap = {};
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

function openAllTopProductsModal() {
  const modal = document.getElementById('top-products-modal');
  const mainFilter = document.getElementById('top-products-filter')?.value || 'all';
  const modalFilter = document.getElementById('top-products-modal-filter');
  if (modalFilter) modalFilter.value = mainFilter;
  renderAllTopProductsTable();
  if (modal) modal.classList.remove('hidden');
}

function closeAllTopProductsModal() {
  document.getElementById('top-products-modal')?.classList.add('hidden');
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
  const ok = await confirmActionModal(
    'ยืนยันลบรายการ',
    `ต้องการลบ "${t.category}" จำนวน ${fmtMoney(t.amount)} (และรายการที่ผูกกันในคลังสินค้าถ้ามี) ใช่หรือไม่?`
  );
  if (!ok) return;

  transactions.splice(index, 1);
  localStorage.setItem('coop_tx', JSON.stringify(transactions));

  // ตามไปลบรายการที่ผูกกันในคลังสินค้า (หน้าเว็บ) กรณีเป็นรายจ่าย "ซื้อสินค้าเข้าร้าน"
  let invToDelete = null;
  const noteStr = String(t.note || '');
  if (t.type === 'expense' && String(t.category || '').trim() === 'ซื้อสินค้าเข้าร้าน' && noteStr.includes('คลังสินค้า:')) {
    const match = noteStr.match(/คลังสินค้า:\s*(.+?)\s+x(\d+)/);
    if (match) {
      const mName = match[1].trim();
      const mQty = Number(match[2]) || 0;
      const tDate = String(t.date || '').slice(0, 10);
      for (let i = inventory.length - 1; i >= 0; i--) {
        const it = inventory[i];
        const itDate = String(it.timestamp || '').slice(0, 10);
        if (
          String(it.category || '').includes('สินค้าเข้า') &&
          String(it.name || '').trim() === mName &&
          Math.abs(Number(it.qty) || 0) === mQty &&
          (!tDate || !itDate || itDate === tDate)
        ) {
          invToDelete = { idx: i, id: it.id ?? '' };
          inventory.splice(i, 1);
          localStorage.setItem('coop_inventory', JSON.stringify(inventory));
          break;
        }
      }
    }
  }

  renderAll();
  const res = await sendToSheet({ action: 'tx_delete', id: t.id ?? '', rowIndex: index });
  if (invToDelete) {
    // Worker D1 จะตามลบฝั่ง DB ให้อัตโนมัติอยู่แล้ว แต่ส่งเผื่อกรณีใช้ Google Sheets
    await sendToSheet({ action: 'inv_delete', id: invToDelete.id, rowIndex: invToDelete.idx });
  }
  if (res) {
    showToast(invToDelete ? 'ลบรายการหลักและรายการในคลังสินค้าที่ผูกกันแล้ว' : 'ลบรายการเรียบร้อยแล้ว');
    await syncFromSheets(false);
  }
}

const txFormEl = document.getElementById('tx-form');
if (txFormEl) {
  txFormEl.addEventListener('submit', async (e) => {
    e.preventDefault();
    const slip_url = pendingSlipData.tx || '';
    if (editingTxIndex === null && !slip_url) {
      showToast('กรุณาแนบรูปสลิปก่อนบันทึกรายการ', true);
      return;
    }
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
      cancelEditTx();
      renderAll();
      const ok = await sendToSheet({ action: 'tx_update', id: existing.id ?? '', rowIndex: idx, ...item, slip_url: finalSlip });
      if (ok) { showToast('แก้ไขรายการแล้ว'); await syncFromSheets(false); }
    } else {
      transactions.push(item);
      localStorage.setItem('coop_tx', JSON.stringify(transactions));
      renderAll();
      document.getElementById('tx-amount').value = '';
      document.getElementById('tx-note').value = '';
      clearSlipInput('tx');
      const ok = await sendToSheet({ action: 'tx_add', ...item });
      if (ok) { showToast('บันทึกรายการขึ้นฐานข้อมูลแล้ว'); await syncFromSheets(false); }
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

// ==================== AUDIT LOGS & USERS ====================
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
