let shareChart = null;

function calcShareTotal() {
  const qty = Number(document.getElementById('share-qty')?.value) || 0;
  const price = Number(document.getElementById('share-price')?.value) || 0;
  const el = document.getElementById('share-total-preview');
  if (el) el.textContent = fmtMoney(qty * price);
}

function renderShares() {
  const byMember = {};
  let totalQty = 0;
  let totalVal = 0;
  shares.forEach(r => {
    const m = String(r.member || 'ไม่ระบุ').trim();
    const q = Number(r.shares) || 0;
    const v = Number(r.totalValue) || q * (Number(r.pricePerShare) || 0);
    byMember[m] = (byMember[m] || 0) + q;
    totalQty += q;
    totalVal += v;
  });
  const members = Object.keys(byMember);
  const totalCoopShares = Number(coopSettings.total_coop_shares) || 0;
  const remainingShares = totalCoopShares > 0 ? Math.max(0, totalCoopShares - totalQty) : null;

  const qEl = document.getElementById('share-kpi-qty');
  const rEl = document.getElementById('share-kpi-remaining');
  const totLblEl = document.getElementById('share-kpi-total-label');
  const vEl = document.getElementById('share-kpi-value');
  const mEl = document.getElementById('share-kpi-members');
  if (qEl) qEl.textContent = `${totalQty.toLocaleString()} หุ้น`;
  if (rEl) rEl.textContent = remainingShares !== null ? `${remainingShares.toLocaleString()} หุ้น` : '-';
  if (totLblEl) {
    totLblEl.textContent = totalCoopShares > 0
      ? `จากหุ้นทั้งหมด ${totalCoopShares.toLocaleString()} หุ้น`
      : 'ให้ Admin กำหนดจำนวนหุ้นทั้งหมด';
  }
  if (vEl) vEl.textContent = fmtMoney(totalVal);
  if (mEl) mEl.textContent = `${members.length} คน`;

  const totalInputEl = document.getElementById('coop-total-shares-input');
  if (totalInputEl && document.activeElement !== totalInputEl) {
    totalInputEl.value = totalCoopShares > 0 ? String(totalCoopShares) : '';
  }

  const divPctEl = document.getElementById('dividend-pct');
  if (divPctEl) {
    if (document.activeElement !== divPctEl) {
      divPctEl.value = String(coopSettings.dividend_pct ?? '60');
    }
    const isAdmin = canEditDelete();
    divPctEl.disabled = !isAdmin;
    divPctEl.classList.toggle('bg-slate-100', !isAdmin);
    divPctEl.classList.toggle('cursor-not-allowed', !isAdmin);
  }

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
          ${r.slip_url ? `<button onclick="openSlipViewModal('share', ${i})" class="px-2 py-1 text-xs rounded-lg bg-sky-100 text-sky-700 hover:bg-sky-200 mr-1">🧾 สลิป</button>` : ''}
          ${isAdmin ? `<button onclick="deleteShare(${i})" class="px-2 py-1 text-xs rounded-lg bg-rose-100 text-rose-700 hover:bg-rose-200">ลบ</button>` : (r.slip_url ? '' : '-')}
        </td>
      </tr>`).join('')
    : '<tr><td colspan="7" class="p-6 text-center text-slate-400">ยังไม่มีประวัติการซื้อหุ้น</td></tr>';

  if (typeof renderDividendCalc === 'function') renderDividendCalc();
}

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
    const slip_url = pendingSlipData.share || '';
    if (!slip_url) {
      showToast('กรุณาแนบรูปสลิปโอนค่าหุ้นก่อนบันทึก', true);
      return;
    }
    if (qty <= 0) return;
    const item = { date, member, shares: qty, pricePerShare, totalValue, note, slip_url };
    shares.push(item);
    localStorage.setItem('coop_shares', JSON.stringify(shares));
    const txItem = { date, member, type: 'income', category: 'ค่าหุ้น', amount: totalValue, note: `ซื้อหุ้น ${qty} หุ้น (${note})`, slip_url };
    transactions.push(txItem);
    localStorage.setItem('coop_tx', JSON.stringify(transactions));
    shareForm.reset();
    clearSlipInput('share');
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

async function deleteShare(index) {
  if (!canEditDelete()) return;
  const r = shares[index];
  if (!r) return;
  const ok = await confirmActionModal(
    'ยืนยันลบรายการหุ้น',
    `ต้องการลบหุ้นของ "${r.member}" จำนวน ${r.shares} หุ้น (${fmtMoney(r.totalValue)}) และรายรับค่าหุ้นที่ผูกกัน ใช่หรือไม่?`
  );
  if (!ok) return;

  shares.splice(index, 1);
  localStorage.setItem('coop_shares', JSON.stringify(shares));

  // ตามไปลบรายรับหมวด "ค่าหุ้น" ใน transactions ฝั่งหน้าเว็บด้วย
  let txToDelete = null;
  const rMember = String(r.member || '').trim().toLowerCase();
  const rTotal = Number(r.totalValue) || 0;
  const rDate = String(r.date || '').slice(0, 10);
  for (let i = transactions.length - 1; i >= 0; i--) {
    const t = transactions[i];
    if (
      t.type === 'income' &&
      String(t.category || '').trim() === 'ค่าหุ้น' &&
      String(t.member || '').trim().toLowerCase() === rMember &&
      Math.abs((Number(t.amount) || 0) - rTotal) < 0.01 &&
      String(t.date || '').slice(0, 10) === rDate
    ) {
      txToDelete = { idx: i, id: t.id ?? '' };
      transactions.splice(i, 1);
      localStorage.setItem('coop_tx', JSON.stringify(transactions));
      break;
    }
  }
  if (!txToDelete) {
    for (let i = transactions.length - 1; i >= 0; i--) {
      const t = transactions[i];
      if (
        t.type === 'income' &&
        String(t.category || '').trim() === 'ค่าหุ้น' &&
        String(t.member || '').trim().toLowerCase() === rMember &&
        Math.abs((Number(t.amount) || 0) - rTotal) < 0.01
      ) {
        txToDelete = { idx: i, id: t.id ?? '' };
        transactions.splice(i, 1);
        localStorage.setItem('coop_tx', JSON.stringify(transactions));
        break;
      }
    }
  }

  renderAll();
  const res = await sendToSheet({ action: 'share_delete', id: r.id ?? '', rowIndex: index });
  if (txToDelete) {
    await sendToSheet({ action: 'tx_delete', id: txToDelete.id, rowIndex: txToDelete.idx });
  }
  if (res) {
    showToast(txToDelete ? 'ลบรายการหุ้นและรายรับค่าหุ้นที่ผูกกันแล้ว' : 'ลบรายการหุ้นแล้ว');
    await syncFromSheets(false);
  }
}

// ==================== DIVIDEND CALCULATOR & SETTINGS ====================
/**
 * คำนวณและแสดงตารางเงินปันผลตามสัดส่วนหุ้นของสมาชิกแต่ละคน
 */
function renderDividendCalc() {
  const tbody = document.getElementById('dividend-tbody');
  if (!tbody) return;

  const pctInput = document.getElementById('dividend-pct');
  const isAdmin = canEditDelete();
  if (pctInput) {
    if (document.activeElement !== pctInput) {
      pctInput.value = String(coopSettings.dividend_pct ?? '60');
    }
    pctInput.disabled = !isAdmin;
    pctInput.classList.toggle('bg-slate-100', !isAdmin);
    pctInput.classList.toggle('cursor-not-allowed', !isAdmin);
  }
  const pct = Math.max(0, Math.min(100, Number(pctInput?.value ?? coopSettings.dividend_pct ?? 60) || 0));

  // คำนวณกำไรสุทธิที่ใช้ปันผลจากรายรับร้านค้าเท่านั้น (ไม่รวมเงินทุนค่าหุ้น)
  const totalInc = transactions
    .filter(t => t.type === 'income' && String(t.category || '').trim() !== 'ค่าหุ้น')
    .reduce((s, t) => s + (Number(t.amount) || 0), 0);
  const totalExp = transactions
    .filter(t => t.type === 'expense')
    .reduce((s, t) => s + (Number(t.amount) || 0), 0);
  const netProfit = Math.max(0, totalInc - totalExp);
  const dividendPool = (netProfit * pct) / 100;

  const profitEl = document.getElementById('dividend-net-profit');
  const poolEl = document.getElementById('dividend-pool');
  if (profitEl) profitEl.textContent = fmtMoney(netProfit);
  if (poolEl) poolEl.textContent = fmtMoney(dividendPool);

  // รวมจำนวนหุ้นแยกตามสมาชิก
  const byMember = {};
  let totalShares = 0;
  shares.forEach(r => {
    const m = String(r.member || 'ไม่ระบุ').trim();
    const q = Number(r.shares) || 0;
    byMember[m] = (byMember[m] || 0) + q;
    totalShares += q;
  });

  const members = Object.keys(byMember).sort((a, b) => byMember[b] - byMember[a]);
  if (!members.length || totalShares <= 0) {
    tbody.innerHTML = '<tr><td colspan="4" class="p-6 text-center text-slate-400">ยังไม่มีข้อมูลผู้ถือหุ้น</td></tr>';
    return;
  }

  tbody.innerHTML = members.map(m => {
    const qty = byMember[m];
    const ratio = qty / totalShares;
    const payout = dividendPool * ratio;
    return `
      <tr class="hover:bg-slate-50">
        <td class="p-3 font-medium text-slate-800">${m}</td>
        <td class="p-3 text-right">${qty.toLocaleString()} หุ้น</td>
        <td class="p-3 text-right text-slate-600">${(ratio * 100).toFixed(2)}%</td>
        <td class="p-3 text-right font-heading font-bold text-emerald-700">${fmtMoney(payout)}</td>
      </tr>
    `;
  }).join('');
}

/**
 * บันทึกค่า % ปันผลลงฐานข้อมูล (เฉพาะ Admin)
 */
async function saveDividendSetting() {
  if (!canEditDelete()) {
    showToast('เฉพาะ Admin เท่านั้นที่แก้ไขการตั้งค่าได้', true);
    return;
  }
  const pct = Math.max(0, Math.min(100, Number(document.getElementById('dividend-pct')?.value) || 0));
  coopSettings.dividend_pct = String(pct);
  localStorage.setItem('coop_settings', JSON.stringify(coopSettings));
  renderDividendCalc();
  const ok = await sendToSheet({ action: 'settings_update', dividend_pct: pct });
  if (ok) {
    showToast(`บันทึกอัตราปันผล ${pct}% เรียบร้อยแล้ว`);
  }
}

/**
 * บันทึกจำนวนหุ้นทั้งหมดของสหกรณ์ลงฐานข้อมูล (เฉพาะ Admin)
 */
async function saveTotalCoopSharesSetting() {
  if (!canEditDelete()) {
    showToast('เฉพาะ Admin เท่านั้นที่แก้ไขการตั้งค่าได้', true);
    return;
  }
  const totalShares = Math.max(0, Math.floor(Number(document.getElementById('coop-total-shares-input')?.value) || 0));
  coopSettings.total_coop_shares = String(totalShares);
  localStorage.setItem('coop_settings', JSON.stringify(coopSettings));
  renderShares();
  const ok = await sendToSheet({ action: 'settings_update', total_coop_shares: totalShares });
  if (ok) {
    showToast(`บันทึกจำนวนหุ้นทั้งหมด ${totalShares.toLocaleString()} หุ้นแล้ว`);
  }
}
