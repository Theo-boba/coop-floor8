// ... existing code ...
let marketingChart = null;
let categoryChart = null;
let shareChart = null;
let topProductsChart = null;
let html5QrCode = null;
// ... existing code ...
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

    // เก็บประเภทสินค้าล่าสุดจากแท็ก [TYPE:...]
    const typeMatch = String(it.note || '').match(/\[TYPE:([^\]]+)\]/);
    if (typeMatch && typeMatch[1]) {
      typeMap[name] = typeMatch[1].trim();
    }

    // นับยอดขายออกเฉพาะรายการที่มี "ขายออก" หรือจำนวนติดลบที่มาจาก POS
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
// ... existing code ...
