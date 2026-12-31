const DEFAULT_SHEETS_URL = 'https://coop8-api.p02365.workers.dev';
const PROMPTPAY_ID = '0812345678'; // เปลี่ยนเป็นเบอร์พร้อมเพย์จริงของสหกรณ์ได้ที่นี่

let sheetsUrl = localStorage.getItem('coop_sheets_url') || DEFAULT_SHEETS_URL;
let currentUser = JSON.parse(localStorage.getItem('coop_user') || 'null');
let transactions = JSON.parse(localStorage.getItem('coop_tx') || '[]');
let shares = JSON.parse(localStorage.getItem('coop_shares') || '[]');
let inventory = JSON.parse(localStorage.getItem('coop_inventory') || '[]');
let inventoryLots = JSON.parse(localStorage.getItem('coop_inventory_lots') || '[]');
let auditLogs = JSON.parse(localStorage.getItem('coop_audit_logs') || '[]');
let users = JSON.parse(localStorage.getItem('coop_users') || '[]');
let coopSettings = JSON.parse(localStorage.getItem('coop_settings') || '{"dividend_pct":"60","total_coop_shares":"0"}');

let editingTxIndex = null;
let editingShareIndex = null;
let editingInvIndex = null;
let pendingSlipData = { tx: '', share: '', inv: '' };

// ==================== ระบบกลุ่มสิทธิ์ตามฝ่าย (ROLE-BASED PERMISSIONS) ====================
const COOP_ROLES = [
  'ฝ่ายบริการและการขาย',
  'ฝ่ายจัดซื้อและคลังสินค้า',
  'ฝ่ายการเงินและบัญชี',
  'ฝ่ายการตลาดและประชาสัมพันธ์'
];

const DEFAULT_ROLE_PERMISSIONS = {
  'ฝ่ายบริการและการขาย': { writeTabs: ['pos'] },
  'ฝ่ายจัดซื้อและคลังสินค้า': { writeTabs: ['pos', 'inventory'] },
  'ฝ่ายการเงินและบัญชี': { writeTabs: ['pos', 'add', 'history', 'shares'] },
  'ฝ่ายการตลาดและประชาสัมพันธ์': { writeTabs: ['pos'] }
};

function getRolePermissionsMap() {
  try {
    const raw = coopSettings && coopSettings.role_permissions;
    if (raw) {
      const parsed = typeof raw === 'string' ? JSON.parse(raw) : raw;
      if (parsed && typeof parsed === 'object') {
        const merged = {};
        COOP_ROLES.forEach(r => {
          const tabs = Array.isArray(parsed[r]?.writeTabs) ? parsed[r].writeTabs : DEFAULT_ROLE_PERMISSIONS[r].writeTabs;
          merged[r] = { writeTabs: Array.from(new Set(['pos', ...tabs])) };
        });
        return merged;
      }
    }
  } catch (err) {
    console.warn('Invalid role_permissions JSON:', err);
  }
  return JSON.parse(JSON.stringify(DEFAULT_ROLE_PERMISSIONS));
}

function getCurrentUserWriteTabs() {
  if (currentUser && currentUser.isAdmin === true) {
    return ['pos', 'dashboard', 'history', 'add', 'inventory', 'shares', 'users', 'audit', 'sheets'];
  }
  const map = getRolePermissionsMap();
  const role = String(currentUser?.role || '').trim();
  const tabs = map[role]?.writeTabs || ['pos'];
  return Array.from(new Set(['pos', ...tabs]));
}

function canAccessTab(tabName) {
  const adminOnly = ['users', 'audit', 'sheets'];
  if (adminOnly.includes(tabName)) return canEditDelete();
  return true; // ทุกฝ่ายเปิดดูได้ทุกหน้า (และทำ POS ได้ทุกคน)
}

function canWriteInTab(tabName) {
  if (canEditDelete()) return true;
  if (tabName === 'pos') return true;
  return getCurrentUserWriteTabs().includes(tabName);
}

function applyRolePermissionsToUI() {
  const isAdmin = canEditDelete();
  document.getElementById('nav-users')?.classList.toggle('hidden', !isAdmin);
  document.getElementById('nav-audit')?.classList.toggle('hidden', !isAdmin);
  document.getElementById('nav-sheets')?.classList.toggle('hidden', !isAdmin);

  // ซ่อน/แสดงฟอร์มเพิ่มข้อมูลตามสิทธิ์ของฝ่าย (หน้าอื่นยังดูข้อมูลได้ปกติ)
  const formRules = [
    { id: 'tx-form', tab: 'add' },
    { id: 'inv-form', tab: 'inventory' },
    { id: 'share-form', tab: 'shares' }
  ];
  formRules.forEach(({ id, tab }) => {
    const form = document.getElementById(id);
    if (!form) return;
    const allowed = canWriteInTab(tab);
    form.classList.toggle('hidden', !allowed);
    let notice = document.getElementById(`${id}-readonly-notice`);
    if (!allowed) {
      if (!notice) {
        notice = document.createElement('div');
        notice.id = `${id}-readonly-notice`;
        notice.className = 'p-4 rounded-2xl bg-amber-50 border border-amber-200 text-amber-800 text-sm font-medium text-center';
        notice.textContent = `🔒 ฝ่าย "${currentUser?.role || '-'}" สามารถดูข้อมูลหน้านี้ได้ แต่ไม่มีสิทธิ์เพิ่ม/บันทึกข้อมูล`;
        form.parentNode?.insertBefore(notice, form);
      }
      notice.classList.remove('hidden');
    } else if (notice) {
      notice.classList.add('hidden');
    }
  });
}

async function saveRolePermissions(newMap) {
  if (!canEditDelete()) {
    showToast('เฉพาะ Admin เท่านั้นที่แก้ไขสิทธิ์ได้', true);
    return false;
  }
  const serialized = JSON.stringify(newMap);
  coopSettings.role_permissions = serialized;
  localStorage.setItem('coop_settings', JSON.stringify(coopSettings));
  applyRolePermissionsToUI();
  const ok = await sendToSheet({ action: 'settings_update', role_permissions: serialized });
  if (ok) showToast('บันทึกการตั้งค่าสิทธิ์แต่ละฝ่ายแล้ว');
  return ok;
}

// ==================== UTILITIES ====================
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
  if (!el) return;
  el.textContent = msg;
  el.className = `fixed bottom-5 right-5 z-50 max-w-sm px-4 py-3 rounded-xl shadow-xl text-white text-sm font-medium transition-all ${isError ? 'bg-rose-600' : 'bg-emerald-700'}`;
  el.classList.remove('hidden');
  clearTimeout(window._toastTimer);
  window._toastTimer = setTimeout(() => el.classList.add('hidden'), 3200);
}

// ==================== API & SYNC ====================
async function sendToSheet(params) {
  if (!sheetsUrl) {
    showToast('ยังไม่ได้ตั้งค่า API URL', true);
    return false;
  }
  try {
    const payload = { ...params };
    if (currentUser && currentUser.username && !payload.actor) payload.actor = currentUser.username;
    const isWorker = sheetsUrl.includes('workers.dev');
    if (isWorker) {
      const hasSlip = Boolean(payload.slip_url && String(payload.slip_url).length > 50);
      const res = hasSlip
        ? await fetch(sheetsUrl, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(payload) })
        : await fetch(`${sheetsUrl}?${new URLSearchParams(payload).toString()}`, { method: 'GET' });
      let data = null;
      try { data = await res.json(); } catch (_) {}
      if (!res.ok || (data && (data.status === 'error' || data.status === 'not_found'))) {
        showToast((data && data.message) || 'อัปเดตฐานข้อมูลไม่สำเร็จ', true);
        return false;
      }
      return true;
    }
    await fetch(`${sheetsUrl}?${new URLSearchParams(payload).toString()}`, { method: 'GET', mode: 'no-cors' });
    return true;
  } catch (err) {
    console.error(err);
    showToast('ส่งข้อมูลไปยังเซิร์ฟเวอร์ไม่สำเร็จ', true);
    return false;
  }
}

async function syncFromSheets(showMsg = false) {
  try {
    const [txRes, invRes, shareRes, userRes, lotRes, auditRes, setRes] = await Promise.all([
      fetch(`${sheetsUrl}?sheet=transactions`),
      fetch(`${sheetsUrl}?sheet=inventory`),
      fetch(`${sheetsUrl}?sheet=shares`),
      fetch(`${sheetsUrl}?sheet=users`),
      fetch(`${sheetsUrl}?sheet=inventory_lots`),
      fetch(`${sheetsUrl}?sheet=audit_logs`),
      fetch(`${sheetsUrl}?sheet=settings`)
    ]);
    if (txRes.ok) { transactions = await txRes.json(); localStorage.setItem('coop_tx', JSON.stringify(transactions)); }
    if (invRes.ok) { inventory = await invRes.json(); localStorage.setItem('coop_inventory', JSON.stringify(inventory)); }
    if (shareRes.ok) { shares = await shareRes.json(); localStorage.setItem('coop_shares', JSON.stringify(shares)); }
    if (userRes.ok) { users = await userRes.json(); localStorage.setItem('coop_users', JSON.stringify(users)); }
    if (lotRes.ok) { inventoryLots = await lotRes.json(); localStorage.setItem('coop_inventory_lots', JSON.stringify(inventoryLots)); }
    if (auditRes.ok) { auditLogs = await auditRes.json(); localStorage.setItem('coop_audit_logs', JSON.stringify(auditLogs)); }
    if (setRes.ok) { coopSettings = await setRes.json(); localStorage.setItem('coop_settings', JSON.stringify(coopSettings)); }
    applyRolePermissionsToUI();
    renderAll();
    if (showMsg) showToast('ซิงค์ข้อมูลสำเร็จ');
  } catch (err) {
    console.error(err);
    if (showMsg) showToast('ซิงค์ข้อมูลไม่สำเร็จ', true);
  }
}

function renderAll() {
  if (typeof renderDashboard === 'function') renderDashboard();
  if (typeof renderHistory === 'function') renderHistory();
  if (typeof renderShares === 'function') renderShares();
  if (typeof renderInventory === 'function') renderInventory();
  if (typeof renderUsers === 'function') renderUsers();
  if (typeof renderAuditLogs === 'function') renderAuditLogs();
  if (typeof renderPosDailySummary === 'function') renderPosDailySummary();
  if (typeof renderPosCatalog === 'function') renderPosCatalog();
  if (typeof renderPosCart === 'function') renderPosCart();
}

// ==================== SLIP IMAGE HELPERS ====================
function handleSlipUpload(event, key) {
  const file = event.target.files && event.target.files[0];
  if (!file) { clearSlipInput(key); return; }
  const reader = new FileReader();
  reader.onload = (e) => {
    const img = new Image();
    img.onload = () => {
      const MAX_WIDTH = 800;
      let { width, height } = img;
      if (width > MAX_WIDTH) { height = Math.round((height * MAX_WIDTH) / width); width = MAX_WIDTH; }
      const canvas = document.createElement('canvas');
      canvas.width = width; canvas.height = height;
      canvas.getContext('2d').drawImage(img, 0, 0, width, height);
      const dataUrl = canvas.toDataURL('image/jpeg', 0.65);
      pendingSlipData[key] = dataUrl;
      const preview = document.getElementById(`${key}-slip-preview`);
      const clearBtn = document.getElementById(`${key}-slip-clear-btn`);
      if (preview) { preview.src = dataUrl; preview.classList.remove('hidden'); }
      if (clearBtn) clearBtn.classList.remove('hidden');
    };
    img.src = e.target.result;
  };
  reader.readAsDataURL(file);
}

function clearSlipInput(key) {
  pendingSlipData[key] = '';
  const input = document.getElementById(`${key}-slip`);
  const preview = document.getElementById(`${key}-slip-preview`);
  const clearBtn = document.getElementById(`${key}-slip-clear-btn`);
  if (input) input.value = '';
  if (preview) { preview.src = ''; preview.classList.add('hidden'); }
  if (clearBtn) clearBtn.classList.add('hidden');
}

function openSlipViewModal(type, index) {
  let item = null; let title = '🧾 รูปสลิปการโอนเงิน';
  if (type === 'tx') { item = transactions[index]; title = `🧾 สลิป: ${item?.category || 'รายรับ-รายจ่าย'} (${fmtMoney(item?.amount || 0)})`; }
  else if (type === 'share') { item = shares[index]; title = `🧾 สลิปค่าหุ้น: ${item?.member || ''} (${fmtMoney(item?.totalValue || 0)})`; }
  else if (type === 'inv') { item = inventory[index]; title = `🧾 สลิปคลังสินค้า: ${item?.name || ''}`; }
  if (!item || !item.slip_url) { showToast('ไม่มีรูปสลิปแนบไว้ในรายการนี้', true); return; }
  document.getElementById('slip-view-title').textContent = title;
  document.getElementById('slip-view-img').src = item.slip_url;
  document.getElementById('slip-view-modal').classList.remove('hidden');
}

function closeSlipViewModal() {
  document.getElementById('slip-view-modal')?.classList.add('hidden');
}

// ==================== EXPORT CSV (รองรับภาษาไทยใน Excel) ====================
function exportToCSV(filename, headers, rows) {
  const escapeCell = (val) => `"${String(val ?? '').replace(/"/g, '""')}"`;
  const csvLines = [headers.map(escapeCell).join(','), ...rows.map(r => r.map(escapeCell).join(','))];
  const blob = new Blob(['\uFEFF' + csvLines.join('\r\n')], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url; a.download = filename;
  document.body.appendChild(a); a.click(); document.body.removeChild(a);
  URL.revokeObjectURL(url);
  showToast(`ดาวน์โหลด ${filename} เรียบร้อยแล้ว`);
}

function exportTransactionsCSV() {
  const headers = ['วันที่', 'ผู้ทำรายการ', 'ประเภท', 'หมวดหมู่', 'จำนวนเงิน (บาท)', 'ช่องทาง', 'หมายเหตุ'];
  const rows = transactions.map(t => [
    t.date || '', t.member || '', t.type === 'income' ? 'รายรับ' : 'รายจ่าย',
    t.category || '', Number(t.amount) || 0, t.payment_method === 'transfer' ? 'โอน/พร้อมเพย์' : 'เงินสด', t.note || ''
  ]);
  exportToCSV(`coop8_transactions_${todayStr()}.csv`, headers, rows);
}

function exportInventoryCSV() {
  const headers = ['เวลา', 'ชื่อสินค้า', 'หมวดหมู่', 'จำนวนที่เปลี่ยน', 'คงเหลือ', 'ทุน/ชิ้น', 'ราคาขาย', 'บาร์โค้ด', 'ประเภทสินค้า', 'หมายเหตุ'];
  const rows = inventory.map(it => [
    it.timestamp || '', it.name || '', it.category || '', it.qty || 0, it.qtyleft || 0,
    it.cost || 0, it.price || 0, it.barcode || '', it.product_type || '', it.note || ''
  ]);
  exportToCSV(`coop8_inventory_${todayStr()}.csv`, headers, rows);
}

function exportSharesCSV() {
  const headers = ['วันที่', 'สมาชิก', 'จำนวนหุ้น', 'ราคาต่อหุ้น', 'มูลค่ารวม (บาท)', 'หมายเหตุ'];
  const rows = shares.map(r => [r.date || '', r.member || '', Number(r.shares) || 0, Number(r.pricePerShare) || 0, Number(r.totalValue) || 0, r.note || '']);
  exportToCSV(`coop8_shares_${todayStr()}.csv`, headers, rows);
}

// ==================== AUTH & NAVIGATION ====================
function switchAuthTab(tab) {
  const loginForm = document.getElementById('login-form');
  const regForm = document.getElementById('register-form');
  const loginBtn = document.getElementById('auth-tab-login');
  const regBtn = document.getElementById('auth-tab-register');
  if (!loginForm || !regForm) return;
  if (tab === 'register') {
    loginForm.classList.add('hidden'); regForm.classList.remove('hidden');
    if (regBtn) regBtn.className = 'py-2 rounded-lg text-sm font-heading font-medium bg-white text-emerald-800 shadow-sm transition';
    if (loginBtn) loginBtn.className = 'py-2 rounded-lg text-sm font-heading font-medium text-slate-500 hover:text-slate-700 transition';
  } else {
    regForm.classList.add('hidden'); loginForm.classList.remove('hidden');
    if (loginBtn) loginBtn.className = 'py-2 rounded-lg text-sm font-heading font-medium bg-white text-emerald-800 shadow-sm transition';
    if (regBtn) regBtn.className = 'py-2 rounded-lg text-sm font-heading font-medium text-slate-500 hover:text-slate-700 transition';
  }
}

const loginFormEl = document.getElementById('login-form');
if (loginFormEl) {
  loginFormEl.addEventListener('submit', async (e) => {
    e.preventDefault();
    const username = (document.getElementById('login-username')?.value || '').trim();
    const password = document.getElementById('login-password')?.value || '';
    if (!username || !password) return;
    try {
      const res = await fetch(`${sheetsUrl}?${new URLSearchParams({ action: 'login', username, password }).toString()}`);
      const data = await res.json();
      if (!res.ok || data.status !== 'ok') { showToast(data.message || 'ชื่อผู้ใช้หรือรหัสผ่านไม่ถูกต้อง', true); return; }
      currentUser = data.user;
      localStorage.setItem('coop_user', JSON.stringify(currentUser));
      showToast(`ยินดีต้อนรับ ${currentUser.displayName || currentUser.username}`);
      enterApp();
    } catch (err) {
      console.error(err);
      showToast('ไม่สามารถเชื่อมต่อเซิร์ฟเวอร์ได้', true);
    }
  });
}

const registerFormEl = document.getElementById('register-form');
if (registerFormEl) {
  registerFormEl.addEventListener('submit', async (e) => {
    e.preventDefault();
    const inviteCode = (document.getElementById('reg-invite')?.value || '').trim();
    const username = (document.getElementById('reg-username')?.value || '').trim();
    const role = document.getElementById('reg-role')?.value || 'ฝ่ายบริการและการขาย';
    const password = document.getElementById('reg-password')?.value || '';
    const confirm = document.getElementById('reg-confirm')?.value || '';
    if (password !== confirm) { showToast('รหัสผ่านและการยืนยันรหัสผ่านไม่ตรงกัน', true); return; }
    try {
      const res = await fetch(`${sheetsUrl}?${new URLSearchParams({ action: 'register', inviteCode, username, role, password }).toString()}`);
      const data = await res.json();
      if (!res.ok || data.status !== 'registered') { showToast(data.message || 'สมัครสมาชิกไม่สำเร็จ', true); return; }
      showToast('ส่งคำขอสร้างบัญชีแล้ว กรุณารอ Admin อนุมัติ');
      registerFormEl.reset();
      switchAuthTab('login');
    } catch (err) {
      console.error(err);
      showToast('ไม่สามารถเชื่อมต่อเซิร์ฟเวอร์ได้', true);
    }
  });
}

function enterApp() {
  document.getElementById('login-screen')?.classList.add('hidden');
  document.getElementById('app-screen')?.classList.remove('hidden');
  const badge = document.getElementById('user-badge');
  if (badge && currentUser) {
    badge.textContent = `${currentUser.displayName || currentUser.username} • ${currentUser.role || 'สมาชิก'}${currentUser.isAdmin ? ' (Admin)' : ''}`;
  }
  const isAdmin = canEditDelete();
  document.getElementById('admin-total-shares-card')?.classList.toggle('hidden', !isAdmin);
  document.getElementById('dividend-save-btn')?.classList.toggle('hidden', !isAdmin);
  document.getElementById('dividend-lock-hint')?.classList.toggle('hidden', isAdmin);

  const txDate = document.getElementById('tx-date'); if (txDate && !txDate.value) txDate.value = todayStr();
  const txMember = document.getElementById('tx-member'); if (txMember && currentUser) txMember.value = currentUser.username;
  const shareDate = document.getElementById('share-date'); if (shareDate && !shareDate.value) shareDate.value = todayStr();
  const shareMember = document.getElementById('share-member'); if (shareMember && currentUser) shareMember.value = currentUser.username;
  const sheetsInput = document.getElementById('sheets-url-input'); if (sheetsInput) sheetsInput.value = sheetsUrl;

  applyRolePermissionsToUI();
  switchTab('dashboard');
  renderAll();
  syncFromSheets(false);
}

function logout() {
  currentUser = null;
  localStorage.removeItem('coop_user');
  document.getElementById('app-screen')?.classList.add('hidden');
  document.getElementById('login-screen')?.classList.remove('hidden');
  showToast('ออกจากระบบเรียบร้อยแล้ว');
}

function switchTab(tabName) {
  if (!canAccessTab(tabName)) { showToast('คุณไม่มีสิทธิ์เข้าถึงหน้านี้', true); return; }
  document.querySelectorAll('main > section').forEach(sec => sec.classList.add('hidden'));
  document.getElementById(`tab-${tabName}`)?.classList.remove('hidden');
  document.querySelectorAll('.tab-btn, .mobile-nav-btn').forEach(btn => btn.classList.toggle('active', btn.dataset.tab === tabName));
  if (tabName === 'pos') {
    if (typeof renderPosDailySummary === 'function') renderPosDailySummary();
    if (typeof renderPosCatalog === 'function') renderPosCatalog();
    if (typeof renderPosCart === 'function') renderPosCart();
  } else if (tabName === 'users') {
    if (typeof renderUsers === 'function') renderUsers();
    syncFromSheets(false);
  }
}
