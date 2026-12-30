<!DOCTYPE html>
<html lang="th">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <title>ระบบจัดการเงินสหกรณ์ชั้น 8</title>
  <script src="https://cdn.tailwindcss.com"></script>
  <script src="https://cdn.jsdelivr.net/npm/chart.js"></script>
  <script src="https://unpkg.com/html5-qrcode@2.3.8/html5-qrcode.min.js"></script>
  <script src="https://cdn.jsdelivr.net/npm/jsbarcode@3.11.6/dist/JsBarcode.all.min.js"></script>
  <link rel="preconnect" href="https://fonts.googleapis.com" />
  <link rel="preconnect" href="https://fonts.gstatic.com" crossorigin />
  <link href="https://fonts.googleapis.com/css2?family=Inter:wght@400;500;600;700&family=Noto+Sans+Thai:wght@400;500;600;700&family=Prompt:wght@500;600;700&display=swap" rel="stylesheet" />
  <link rel="stylesheet" href="style.css" />
</head>
<body data-theme="emerald" class="antialiased">

  <!-- Toast Notification -->
  <div id="toast" class="fixed bottom-5 right-5 z-50 hidden max-w-sm px-4 py-3 rounded-xl shadow-xl text-white text-sm font-medium transition-all"></div>

  <!-- Modal ยืนยันการส่งคำขอซื้อหุ้น (รอ Admin อนุมัติ) -->
  <div id="share-confirm-modal" class="hidden fixed inset-0 z-50 flex items-center justify-center bg-slate-900/60 backdrop-blur-sm p-4">
    <div class="bg-white rounded-3xl max-w-sm w-full p-6 shadow-2xl space-y-4">
      <div class="text-center">
        <div class="w-12 h-12 mx-auto mb-2 rounded-2xl bg-amber-100 text-amber-700 flex items-center justify-center text-2xl">⏳</div>
        <h3 class="font-heading font-bold text-lg text-slate-800">ยืนยันคำขอซื้อหุ้น</h3>
        <p class="text-xs text-amber-700 font-medium mt-1">รายการนี้จะอยู่ในสถานะ <strong>รอ Admin อนุมัติ</strong></p>
      </div>
      <div class="p-4 rounded-2xl bg-slate-50 border border-slate-200 space-y-2 text-sm">
        <div class="flex justify-between"><span class="text-slate-500">ผู้ถือหุ้น</span><span id="share-confirm-member" class="font-semibold text-slate-800">-</span></div>
        <div class="flex justify-between"><span class="text-slate-500">จำนวนหุ้น</span><span id="share-confirm-qty" class="font-semibold text-slate-800">-</span></div>
        <div class="flex justify-between"><span class="text-slate-500">ราคาต่อหุ้น</span><span id="share-confirm-price" class="font-semibold text-slate-800">-</span></div>
        <div class="flex justify-between pt-2 border-t border-slate-200"><span class="font-semibold text-slate-700">ยอดรวม</span><span id="share-confirm-total" class="font-heading font-bold text-emerald-700">-</span></div>
      </div>
      <p class="text-[11px] text-slate-500 text-center">ยอดหุ้นและรายรับจะถูกบันทึกเข้าสู่ระบบหลังจาก Admin ตรวจสอบและกดอนุมัติแล้วเท่านั้น</p>
      <div class="grid grid-cols-2 gap-2 pt-1">
        <button type="button" onclick="closeShareConfirmModal()" class="py-2.5 rounded-xl bg-slate-200 hover:bg-slate-300 text-slate-700 font-heading font-medium text-sm transition">ยกเลิก</button>
        <button type="button" onclick="confirmShareSubmit()" class="py-2.5 rounded-xl bg-emerald-700 hover:bg-emerald-800 text-white font-heading font-semibold text-sm shadow transition">ยืนยันส่งคำขอ</button>
      </div>
    </div>
  </div>

  <!-- Modal แสดง QR พร้อมเพย์ล็อกยอดเงิน (กรณีใช้ 1 จอ) -->
  <div id="pos-qr-modal" class="hidden fixed inset-0 z-50 flex items-center justify-center bg-slate-900/60 backdrop-blur-sm p-4">
    <div class="bg-white rounded-3xl max-w-sm w-full p-6 shadow-2xl space-y-4 text-center">
      <div>
        <span class="inline-block px-3 py-1 rounded-full bg-sky-100 text-sky-800 text-xs font-heading font-semibold mb-2">📱 สแกนจ่ายด้วยพร้อมเพย์</span>
        <h3 class="font-heading font-bold text-lg text-slate-800">สหกรณ์ชั้น 8</h3>
        <p id="pos-qr-modal-total" class="text-3xl font-heading font-bold text-emerald-700 mt-1">฿0.00</p>
      </div>
      <div class="p-3 rounded-2xl bg-slate-50 border border-slate-200 inline-block mx-auto">
        <img id="pos-qr-modal-img" src="" alt="PromptPay QR" class="w-56 h-56 mx-auto rounded-xl bg-white" onerror="this.src='https://placehold.co/240x240/f1f5f9/334155?text=QR+Error'" />
      </div>
      <p class="text-xs text-slate-500">ยอดเงินถูกล็อกอัตโนมัติ ลูกค้าสแกนแล้วกดยืนยันได้เลย</p>
      <div class="grid grid-cols-2 gap-2 pt-1">
        <button type="button" onclick="closePosQrModal()" class="py-2.5 rounded-xl bg-slate-200 hover:bg-slate-300 text-slate-700 font-heading font-medium text-sm transition">ปิดหน้าต่าง</button>
        <button type="button" onclick="closePosQrModal();checkoutPos();" class="py-2.5 rounded-xl bg-emerald-700 hover:bg-emerald-800 text-white font-heading font-semibold text-sm shadow transition">✅ รับเงินแล้ว</button>
      </div>
    </div>
  </div>

  <!-- Modal แสดงอันดับสินค้ายอดนิยมทั้งหมด -->
  <div id="top-products-modal" class="hidden fixed inset-0 z-50 flex items-center justify-center bg-slate-900/60 backdrop-blur-sm p-4">
    <div class="bg-white rounded-3xl max-w-2xl w-full p-6 shadow-2xl space-y-4 max-h-[85vh] flex flex-col">
      <div class="flex flex-wrap items-center justify-between gap-2">
        <div>
          <h3 class="font-heading font-bold text-lg text-slate-800">🏆 อันดับสินค้ายอดนิยมทั้งหมด</h3>
          <p class="text-xs text-slate-500">เรียงตามจำนวนชิ้นที่ขายได้มากที่สุด</p>
        </div>
        <select id="top-products-modal-filter" onchange="renderAllTopProductsTable()" class="px-3 py-1.5 rounded-xl text-sm font-medium bg-white text-slate-800 border border-slate-300 outline-none cursor-pointer">
          <option value="all">ทุกประเภท</option>
          <option value="เครื่องเขียน">เครื่องเขียน</option>
          <option value="อาหาร/ขนม">อาหาร/ขนม</option>
        </select>
      </div>
      <div class="overflow-y-auto flex-1 border border-slate-200 rounded-2xl">
        <table class="w-full text-sm text-left border-collapse">
          <thead class="sticky top-0 bg-slate-100 text-slate-600">
            <tr>
              <th class="p-3 w-16 text-center">อันดับ</th>
              <th class="p-3">ชื่อสินค้า</th>
              <th class="p-3">ประเภท</th>
              <th class="p-3 text-right">ขายแล้ว (ชิ้น)</th>
            </tr>
          </thead>
          <tbody id="top-products-modal-tbody" class="divide-y divide-slate-200"></tbody>
        </table>
      </div>
      <div class="flex justify-end">
        <button type="button" onclick="closeAllTopProductsModal()" class="px-5 py-2 rounded-xl bg-slate-200 hover:bg-slate-300 text-slate-700 font-heading font-medium text-sm transition">ปิดหน้าต่าง</button>
      </div>
    </div>
  </div>

  <!-- Modal พิมพ์ป้ายราคา & บาร์โค้ด -->
  <div id="barcode-print-modal" class="hidden fixed inset-0 z-50 flex items-center justify-center bg-slate-900/60 backdrop-blur-sm p-4">
    <div class="bg-white rounded-3xl max-w-md w-full p-6 shadow-2xl space-y-4">
      <div class="text-center">
        <h3 class="font-heading font-bold text-lg text-slate-800">🏷️ พิมพ์ป้ายราคา & บาร์โค้ด</h3>
        <p class="text-xs text-slate-500">ตรวจสอบตัวอย่างป้ายก่อนสั่งพิมพ์</p>
      </div>
      <div class="p-4 rounded-2xl border-2 border-dashed border-slate-300 bg-slate-50 text-center space-y-1">
        <div id="bc-label-name" class="font-heading font-bold text-base text-slate-800">ชื่อสินค้า</div>
        <div id="bc-label-price" class="font-heading font-bold text-2xl text-emerald-700">฿0.00</div>
        <div class="flex justify-center pt-1">
          <svg id="bc-label-svg"></svg>
        </div>
        <div class="text-[10px] text-slate-500">สหกรณ์ชั้น 8</div>
      </div>
      <div>
        <label class="block text-xs font-medium text-slate-700 mb-1">จำนวนป้ายที่ต้องการพิมพ์ (1–40 ป้าย)</label>
        <input type="number" id="bc-print-qty" min="1" max="40" value="4" class="w-full px-3 py-2 rounded-xl border border-slate-300 text-sm outline-none focus:ring-2 focus:ring-indigo-500" />
      </div>
      <div class="grid grid-cols-2 gap-2 pt-1">
        <button type="button" onclick="closeBarcodePrintModal()" class="py-2.5 rounded-xl bg-slate-200 hover:bg-slate-300 text-slate-700 font-heading font-medium text-sm transition">ปิด</button>
        <button type="button" onclick="printBarcodeLabels()" class="py-2.5 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white font-heading font-semibold text-sm shadow transition">🖨️ สั่งพิมพ์ป้าย</button>
      </div>
    </div>
  </div>

  <!-- Modal ใบสั่งซื้อของเข้าอัตโนมัติ (Smart Restock List) -->
  <div id="restock-modal" class="hidden fixed inset-0 z-50 flex items-center justify-center bg-slate-900/60 backdrop-blur-sm p-4">
    <div class="bg-white rounded-3xl max-w-2xl w-full p-6 shadow-2xl space-y-4 max-h-[85vh] flex flex-col">
      <div class="flex flex-wrap items-center justify-between gap-2">
        <div>
          <h3 class="font-heading font-bold text-lg text-slate-800">🛍️ ใบสั่งซื้อของเข้าอัตโนมัติ (Smart Restock List)</h3>
          <p class="text-xs text-slate-500">ดึงเฉพาะสินค้าที่คงเหลือ ≤ 5 ชิ้น ปรับจำนวนที่ต้องการซื้อเพื่อคำนวณงบได้ทันที</p>
        </div>
        <span id="restock-count-badge" class="px-3 py-1 rounded-full bg-amber-100 text-amber-800 text-xs font-heading font-semibold">0 รายการ</span>
      </div>
      <div class="overflow-y-auto flex-1 border border-slate-200 rounded-2xl">
        <table class="w-full text-sm text-left border-collapse">
          <thead class="sticky top-0 bg-slate-100 text-slate-600">
            <tr>
              <th class="p-3">ชื่อสินค้า</th>
              <th class="p-3 text-right">คงเหลือ</th>
              <th class="p-3 text-right">ทุน/ชิ้น</th>
              <th class="p-3 text-center w-28">จำนวนที่จะซื้อ</th>
              <th class="p-3 text-right">รวม (บาท)</th>
            </tr>
          </thead>
          <tbody id="restock-tbody" class="divide-y divide-slate-200"></tbody>
        </table>
      </div>
      <div class="p-4 rounded-2xl bg-emerald-50 border border-emerald-200 flex flex-wrap items-center justify-between gap-2">
        <span class="font-heading font-semibold text-emerald-900 text-sm">💰 งบประมาณที่ต้องเตรียมโดยประมาณ</span>
        <span id="restock-total-budget" class="text-2xl font-heading font-bold text-emerald-700">฿0.00</span>
      </div>
      <div class="grid grid-cols-2 sm:grid-cols-3 gap-2 pt-1">
        <button type="button" onclick="closeRestockModal()" class="py-2.5 rounded-xl bg-slate-200 hover:bg-slate-300 text-slate-700 font-heading font-medium text-sm transition">ปิด</button>
        <button type="button" onclick="copyRestockList()" class="col-span-1 sm:col-span-2 py-2.5 rounded-xl bg-amber-500 hover:bg-amber-600 text-white font-heading font-semibold text-sm shadow transition">📋 คัดลอกรายการส่งแชท</button>
      </div>
    </div>
  </div>

  <!-- ==================== LOGIN SCREEN ==================== -->
  <div id="login-screen" class="min-h-screen flex items-center justify-center p-4">
    <div class="glass-card w-full max-w-md rounded-3xl p-8">
      <div class="text-center mb-6">
        <div class="w-16 h-16 mx-auto mb-3 rounded-2xl bg-gradient-to-br from-emerald-600 to-emerald-900 text-white flex items-center justify-center text-3xl shadow-lg">
          🏦
        </div>
        <h1 class="text-2xl font-heading font-bold text-slate-800">สหกรณ์ชั้น 8</h1>
        <p class="text-sm text-slate-500 mt-1">ระบบจัดการบัญชี หุ้น และข้อมูลการเงิน</p>
      </div>

      <div class="grid grid-cols-2 gap-1 p-1 mb-5 bg-slate-100 rounded-xl">
        <button type="button" id="auth-tab-login" onclick="switchAuthTab('login')" class="py-2 rounded-lg text-sm font-heading font-medium bg-white text-emerald-800 shadow-sm transition">
          เข้าสู่ระบบ
        </button>
        <button type="button" id="auth-tab-register" onclick="switchAuthTab('register')" class="py-2 rounded-lg text-sm font-heading font-medium text-slate-500 hover:text-slate-700 transition">
          สร้างบัญชีใหม่
        </button>
      </div>

      <form id="login-form" class="space-y-4">
        <div>
          <label class="block text-sm font-medium text-slate-700 mb-1">ชื่อผู้ใช้ (Username)</label>
          <input type="text" id="login-username" required placeholder="เช่น ธีโอ" class="w-full px-4 py-2.5 rounded-xl border border-slate-300 focus:ring-2 focus:ring-emerald-500 outline-none" />
        </div>
        <div>
          <label class="block text-sm font-medium text-slate-700 mb-1">รหัสผ่าน</label>
          <input type="password" id="login-password" required placeholder="กรอกรหัสผ่าน" class="w-full px-4 py-2.5 rounded-xl border border-slate-300 focus:ring-2 focus:ring-emerald-500 outline-none" />
        </div>
        <button type="submit" class="w-full py-2.5 rounded-xl bg-gradient-to-r from-emerald-700 to-emerald-900 hover:from-emerald-600 hover:to-emerald-800 text-white font-heading font-semibold shadow-lg transition">
          เข้าสู่ระบบ
        </button>
      </form>

      <form id="register-form" class="hidden space-y-4">
        <div>
          <label class="block text-sm font-medium text-slate-700 mb-1">รหัสเข้าร่วมสหกรณ์ (Invite Code)</label>
          <input type="text" id="reg-invite" required placeholder="กรอกรหัสเชิญจากสหกรณ์" class="w-full px-4 py-2.5 rounded-xl border border-amber-300 bg-amber-50/40 focus:ring-2 focus:ring-amber-500 outline-none" />
        </div>
        <div>
          <label class="block text-sm font-medium text-slate-700 mb-1">ชื่อผู้ใช้ (Username)</label>
          <input type="text" id="reg-username" required placeholder="ตั้งชื่อผู้ใช้ (ไม่ซ้ำกับคนอื่น)" class="w-full px-4 py-2.5 rounded-xl border border-slate-300 focus:ring-2 focus:ring-emerald-500 outline-none" />
        </div>
        <div>
          <label class="block text-sm font-medium text-slate-700 mb-1">ฝ่าย / ตำแหน่ง (Role)</label>
          <select id="reg-role" required class="w-full px-4 py-2.5 rounded-xl border border-slate-300 focus:ring-2 focus:ring-emerald-500 outline-none">
            <option value="ฝ่ายการเงินและบัญชี">ฝ่ายการเงินและบัญชี</option>
            <option value="ฝ่ายการตลาด">ฝ่ายการตลาด</option>
            <option value="ฝ่ายจัดซื้อและคลังสินค้า">ฝ่ายจัดซื้อและคลังสินค้า</option>
            <option value="ฝ่ายขายและบริการ">ฝ่ายขายและบริการ</option>
            <option value="สมาชิกทั่วไป">สมาชิกทั่วไป</option>
          </select>
        </div>
        <div>
          <label class="block text-sm font-medium text-slate-700 mb-1">รหัสผ่าน</label>
          <input type="password" id="reg-password" required placeholder="ตั้งรหัสผ่าน" class="w-full px-4 py-2.5 rounded-xl border border-slate-300 focus:ring-2 focus:ring-emerald-500 outline-none" />
        </div>
        <div>
          <label class="block text-sm font-medium text-slate-700 mb-1">ยืนยันรหัสผ่าน</label>
          <input type="password" id="reg-confirm" required placeholder="กรอกรหัสผ่านอีกครั้ง" class="w-full px-4 py-2.5 rounded-xl border border-slate-300 focus:ring-2 focus:ring-emerald-500 outline-none" />
        </div>
        <p class="text-xs text-amber-700 bg-amber-50 border border-amber-200 rounded-xl px-3 py-2">
          * หลังสมัครแล้ว บัญชีจะอยู่ในสถานะ <strong>รออนุมัติ</strong> จนกว่า Admin จะกดอนุมัติให้ใช้งาน
        </p>
        <button type="submit" class="w-full py-2.5 rounded-xl bg-gradient-to-r from-emerald-700 to-emerald-900 hover:from-emerald-600 hover:to-emerald-800 text-white font-heading font-semibold shadow-lg transition">
          ส่งคำขอสร้างบัญชีใหม่
        </button>
      </form>

      <div class="mt-5 pt-4 border-t border-slate-200 text-center text-xs text-slate-500">
        ซิงค์ข้อมูลอัตโนมัติกับ Cloudflare D1
      </div>
    </div>
  </div>

  <!-- ==================== MAIN APP SCREEN ==================== -->
  <div id="app-screen" class="hidden min-h-screen flex flex-col">
    <header class="top-nav sticky top-0 z-30 text-white">
      <div class="max-w-7xl mx-auto px-4 py-3 flex flex-wrap items-center justify-between gap-3">
        <div class="flex items-center gap-3">
          <div class="w-10 h-10 rounded-xl bg-white/20 flex items-center justify-center text-xl">🏦</div>
          <div>
            <h1 class="nav-text font-heading font-bold text-lg leading-tight">ระบบจัดการเงินสหกรณ์ชั้น 8</h1>
            <p class="nav-subtext text-xs text-white/80" id="user-badge">กำลังโหลด...</p>
          </div>
        </div>

        <div class="flex items-center gap-2 flex-wrap">
          <select id="theme-switcher" onchange="setTheme(this.value)" class="px-2.5 py-1.5 rounded-lg text-xs font-medium bg-white/95 text-slate-800 border border-slate-200 outline-none cursor-pointer">
            <option value="emerald">ธีม 1: เขียวมรกตเข้ม</option>
            <option value="navy">ธีม 2: น้ำเงินพรีเมียม</option>
            <option value="indigo">ธีม 3: ม่วงโมเดิร์น</option>
            <option value="sunset">ธีม 4: ส้มทองอบอุ่น</option>
            <option value="slate">ธีม 5: มินิมอลขาวคลีน</option>
          </select>

          <button onclick="syncFromSheets(true)" class="px-3 py-1.5 rounded-lg text-xs font-medium bg-white/20 hover:bg-white/30 transition">
            🔄 ซิงค์ข้อมูล
          </button>
          <button onclick="logout()" class="px-3 py-1.5 rounded-lg text-xs font-medium bg-rose-500 hover:bg-rose-600 text-white transition">
            ออกจากระบบ
          </button>
        </div>
      </div>

      <div class="max-w-7xl mx-auto px-4 pb-3 flex gap-2 overflow-x-auto">
        <button data-tab="dashboard" onclick="switchTab('dashboard')" class="tab-btn active px-4 py-2 rounded-xl text-sm font-medium bg-white/15 hover:bg-white/25 whitespace-nowrap">📊 แดชบอร์ด</button>
        <button data-tab="pos" onclick="switchTab('pos')" class="tab-btn px-4 py-2 rounded-xl text-sm font-medium bg-white/15 hover:bg-white/25 whitespace-nowrap">🛒 หน้าร้าน (POS)</button>
        <button data-tab="add" onclick="switchTab('add')" class="tab-btn px-4 py-2 rounded-xl text-sm font-medium bg-white/15 hover:bg-white/25 whitespace-nowrap">➕ บันทึกรายการ</button>
        <button data-tab="history" onclick="switchTab('history')" class="tab-btn px-4 py-2 rounded-xl text-sm font-medium bg-white/15 hover:bg-white/25 whitespace-nowrap">📜 ประวัติรายการ</button>
        <button data-tab="shares" onclick="switchTab('shares')" class="tab-btn px-4 py-2 rounded-xl text-sm font-medium bg-white/15 hover:bg-white/25 whitespace-nowrap">📈 หุ้นสหกรณ์</button>
        <button data-tab="inventory" onclick="switchTab('inventory')" class="tab-btn px-4 py-2 rounded-xl text-sm font-medium bg-white/15 hover:bg-white/25 whitespace-nowrap">📦 คลังสินค้า</button>
        <button data-tab="users" id="nav-users" onclick="switchTab('users')" class="tab-btn hidden px-4 py-2 rounded-xl text-sm font-medium bg-white/15 hover:bg-white/25 whitespace-nowrap">👥 จัดการผู้ใช้</button>
        <button data-tab="audit" id="nav-audit" onclick="switchTab('audit')" class="tab-btn hidden px-4 py-2 rounded-xl text-sm font-medium bg-white/15 hover:bg-white/25 whitespace-nowrap">🔍 Audit Log</button>
        <button data-tab="sheets" id="nav-sheets" onclick="switchTab('sheets')" class="tab-btn hidden px-4 py-2 rounded-xl text-sm font-medium bg-white/15 hover:bg-white/25 whitespace-nowrap">🔗 ตั้งค่า API</button>
      </div>
    </header>

    <main class="flex-1 max-w-7xl w-full mx-auto px-4 py-6 space-y-6">

      <!-- ==================== TAB: DASHBOARD ==================== -->
      <section id="tab-dashboard" class="space-y-6">
        <div class="grid grid-cols-1 sm:grid-cols-3 gap-4">
          <div class="glass-card rounded-2xl p-5 border-l-4 border-emerald-500">
            <p class="text-sm text-slate-500 font-medium">รายได้รวม</p>
            <p id="kpi-income" class="text-2xl font-heading font-bold text-emerald-700 mt-1">฿0.00</p>
          </div>
          <div class="glass-card rounded-2xl p-5 border-l-4 border-rose-500">
            <p class="text-sm text-slate-500 font-medium">รายจ่ายรวม</p>
            <p id="kpi-expense" class="text-2xl font-heading font-bold text-rose-600 mt-1">฿0.00</p>
          </div>
          <div class="glass-card rounded-2xl p-5 border-l-4 border-sky-500">
            <p class="text-sm text-slate-500 font-medium">กำไร / คงเหลือสุทธิ</p>
            <p id="kpi-balance" class="text-2xl font-heading font-bold text-sky-700 mt-1">฿0.00</p>
            <p id="kpi-margin" class="text-xs font-medium text-slate-500 mt-1">อัตรากำไร 0.0%</p>
          </div>
        </div>

        <div class="glass-card rounded-2xl p-6">
          <div class="flex flex-wrap items-center justify-between gap-2 mb-4">
            <div>
              <h2 class="font-heading font-bold text-lg text-slate-800">กราฟเส้นแนวโน้มการเงิน (สำหรับฝ่ายการตลาด)</h2>
              <p class="text-xs text-slate-500">เปรียบเทียบรายรับและรายจ่ายตามวันที่</p>
            </div>
            <select id="dashboard-date-filter" onchange="renderDashboard()" class="px-3 py-2 rounded-xl text-sm font-medium bg-white text-slate-800 border border-slate-300 outline-none shadow-sm cursor-pointer">
              <option value="all">ทั้งหมด</option>
              <option value="today">วันนี้ (รายวัน)</option>
              <option value="week">สัปดาห์นี้ (รายสัปดาห์)</option>
              <option value="7">7 วันล่าสุด</option>
              <option value="30">30 วันล่าสุด</option>
              <option value="month">เดือนนี้ (รายเดือน)</option>
              <option value="year">ปีนี้ (รายปี)</option>
            </select>
          </div>
          <div class="relative w-full h-72 sm:h-96">
            <canvas id="marketingChart"></canvas>
          </div>
        </div>

        <div class="glass-card rounded-2xl p-6">
          <div class="mb-4">
            <h2 class="font-heading font-bold text-lg text-slate-800">เปรียบเทียบรายรับ - รายจ่ายตามหมวดหมู่</h2>
            <p class="text-xs text-slate-500">ดูว่าเงินเข้า-ออกมากที่สุดในหมวดไหน</p>
          </div>
          <div class="relative w-full h-72">
            <canvas id="categoryChart"></canvas>
          </div>
        </div>

        <div class="glass-card rounded-2xl p-6">
          <div class="flex flex-wrap items-center justify-between gap-2 mb-4">
            <div>
              <h2 class="font-heading font-bold text-lg text-slate-800">🏆 กราฟสินค้ายอดนิยม (10 อันดับแรก)</h2>
              <p class="text-xs text-slate-500">นับจากจำนวนชิ้นที่ขายออกจริงผ่านหน้าร้าน (POS)</p>
            </div>
            <div class="flex items-center gap-2 flex-wrap">
              <select id="top-products-filter" onchange="renderTopProductsChart()" class="px-3 py-1.5 rounded-xl text-sm font-medium bg-white text-slate-800 border border-slate-300 outline-none shadow-sm cursor-pointer">
                <option value="all">ทุกประเภท</option>
                <option value="เครื่องเขียน">เครื่องเขียน</option>
                <option value="อาหาร/ขนม">อาหาร/ขนม</option>
              </select>
              <button type="button" onclick="openAllTopProductsModal()" class="px-3 py-1.5 rounded-xl text-xs sm:text-sm font-medium bg-emerald-700 hover:bg-emerald-800 text-white shadow-sm transition">
                ดูอันดับทั้งหมด
              </button>
            </div>
          </div>
          <div class="relative w-full h-80 sm:h-96">
            <canvas id="topProductsChart"></canvas>
          </div>
        </div>

        <div class="glass-card rounded-2xl p-6">
          <h2 class="font-heading font-bold text-lg text-slate-800 mb-4">รายการล่าสุด 5 รายการ</h2>
          <div class="overflow-x-auto">
            <table class="w-full text-sm text-left border-collapse">
              <thead>
                <tr class="bg-slate-100 text-slate-600">
                  <th class="p-3 rounded-tl-xl">วันที่</th>
                  <th class="p-3">ผู้บันทึก</th>
                  <th class="p-3">หมวดหมู่</th>
                  <th class="p-3 text-right">จำนวนเงิน</th>
                  <th class="p-3 rounded-tr-xl">หมายเหตุ</th>
                </tr>
              </thead>
              <tbody id="recent-tbody" class="divide-y divide-slate-200"></tbody>
            </table>
          </div>
        </div>
      </section>

      <!-- ==================== TAB: POS ==================== -->
      <section id="tab-pos" class="hidden space-y-6">
        <div class="glass-card rounded-2xl p-5 border-l-4 border-emerald-500">
          <div class="flex flex-wrap items-center justify-between gap-2 mb-3">
            <h2 class="font-heading font-bold text-base sm:text-lg text-slate-800">📅 สรุปยอดขายวันนี้ (ปิดกะ)</h2>
            <span id="pos-daily-date" class="text-xs font-medium px-2.5 py-1 rounded-full bg-emerald-50 text-emerald-700 border border-emerald-200">-</span>
          </div>
          <div class="grid grid-cols-2 lg:grid-cols-4 gap-3">
            <div class="p-3 rounded-xl bg-slate-50 border border-slate-200">
              <p class="text-xs text-slate-500">จำนวนบิลวันนี้</p>
              <p id="pos-daily-bills" class="text-xl font-heading font-bold text-slate-800 mt-0.5">0 บิล</p>
            </div>
            <div class="p-3 rounded-xl bg-emerald-50 border border-emerald-200">
              <p class="text-xs text-emerald-700">ยอดขายรวมวันนี้</p>
              <p id="pos-daily-total" class="text-xl font-heading font-bold text-emerald-700 mt-0.5">฿0.00</p>
            </div>
            <div class="p-3 rounded-xl bg-amber-50 border border-amber-200">
              <p class="text-xs text-amber-800">💵 เงินสดในลิ้นชัก</p>
              <p id="pos-daily-cash" class="text-xl font-heading font-bold text-amber-700 mt-0.5">฿0.00</p>
            </div>
            <div class="p-3 rounded-xl bg-sky-50 border border-sky-200">
              <p class="text-xs text-sky-800">📱 ยอดโอน / พร้อมเพย์</p>
              <p id="pos-daily-transfer" class="text-xl font-heading font-bold text-sky-700 mt-0.5">฿0.00</p>
            </div>
          </div>
          <div class="mt-3 pt-3 border-t border-slate-200 grid grid-cols-1 sm:grid-cols-2 gap-3 items-center">
            <div class="flex items-center gap-2">
              <label for="pos-starting-cash" class="text-xs font-medium text-slate-700 whitespace-nowrap">💰 เงินทอนตั้งต้นตอนเช้า (บาท):</label>
              <input type="number" step="1" min="0" id="pos-starting-cash" oninput="savePosStartingCash(this.value)" placeholder="0" class="w-32 px-3 py-1.5 rounded-lg border border-slate-300 bg-white text-sm font-semibold text-slate-800 outline-none focus:ring-2 focus:ring-emerald-500" />
            </div>
            <div class="sm:text-right">
              <span class="text-xs text-slate-600">เงินสดสุทธิที่ต้องมีในลิ้นชัก (ขายสด + เงินทอนตั้งต้น): </span>
              <span id="pos-daily-drawer-total" class="text-base font-heading font-bold text-emerald-700">฿0.00</span>
            </div>
          </div>
        </div>

        <div class="grid grid-cols-1 lg:grid-cols-3 gap-6">
          <div class="glass-card rounded-2xl p-6 lg:col-span-2 space-y-4">
            <div class="flex flex-wrap items-center justify-between gap-2">
              <h2 class="font-heading font-bold text-xl text-slate-800">🛒 หน้าร้านค้า (POS)</h2>
              <div class="flex items-center gap-2 flex-wrap">
                <button type="button" onclick="openCustomerDisplay()" class="px-3 py-1.5 rounded-xl text-xs font-medium bg-sky-600 hover:bg-sky-700 text-white shadow transition">
                  🖥️ เปิดจอฝั่งลูกค้า
                </button>
                <button type="button" id="pos-scanner-btn" onclick="togglePosScanner()" class="px-3 py-1.5 rounded-xl text-xs font-medium bg-indigo-600 hover:bg-indigo-700 text-white shadow transition">
                  📷 เปิดกล้องสแกนขาย
                </button>
              </div>
            </div>

            <div class="flex gap-2">
              <input type="text" id="pos-search-input" oninput="renderPosCatalog()" onkeydown="if(event.key==='Enter'){event.preventDefault();posScanOrSearch();}" placeholder="ค้นหาชื่อสินค้า หรือยิงบาร์โค้ด..." class="flex-1 px-4 py-2.5 rounded-xl border border-slate-300 bg-white text-sm outline-none focus:ring-2 focus:ring-emerald-500" />
              <button type="button" onclick="posScanOrSearch()" class="px-4 py-2.5 rounded-xl bg-emerald-700 hover:bg-emerald-800 text-white text-sm font-medium transition">เพิ่ม</button>
            </div>

            <div id="pos-scanner-wrap" class="hidden p-3 rounded-2xl bg-slate-900 text-white space-y-2">
              <div id="pos-barcode-reader" class="w-full max-w-sm mx-auto rounded-xl overflow-hidden bg-black"></div>
              <div class="flex items-center justify-between gap-2 text-xs">
                <span id="pos-scan-status" class="text-emerald-300">พร้อมสแกนบาร์โค้ด...</span>
                <button type="button" onclick="triggerPosManualScan()" class="px-3 py-1 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-white font-medium">สแกนชิ้นถัดไป</button>
              </div>
            </div>

            <div id="pos-catalog" class="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 gap-3 max-h-[480px] overflow-y-auto pr-1"></div>
          </div>

          <div class="glass-card rounded-2xl p-6 flex flex-col justify-between space-y-4">
            <div class="space-y-3">
              <div class="flex items-center justify-between gap-2">
                <h3 class="font-heading font-bold text-lg text-slate-800">ตะกร้าสินค้า (<span id="pos-cart-count">0 ชิ้น</span>)</h3>
                <button type="button" onclick="clearPosCart()" class="text-xs text-rose-600 hover:underline">ล้างตะกร้า</button>
              </div>
              <div id="pos-cart-list" class="divide-y divide-slate-200 max-h-64 overflow-y-auto"></div>
            </div>

            <div class="space-y-3 pt-3 border-t border-slate-200">
              <div class="flex justify-between items-end">
                <span class="font-heading font-semibold text-slate-600">ยอดรวมสุทธิ</span>
                <span id="pos-cart-total" class="text-2xl font-heading font-bold text-emerald-700">฿0.00</span>
              </div>

              <div class="grid grid-cols-2 gap-2">
                <button type="button" id="pos-pay-cash-btn" onclick="setPosPaymentMethod('cash')" class="py-2 rounded-xl text-xs font-heading font-semibold border-2 border-emerald-600 bg-emerald-50 text-emerald-800 transition">💵 เงินสด</button>
                <button type="button" id="pos-pay-transfer-btn" onclick="setPosPaymentMethod('transfer')" class="py-2 rounded-xl text-xs font-heading font-semibold border-2 border-slate-200 bg-white text-slate-600 hover:bg-slate-50 transition">📱 โอน / พร้อมเพย์</button>
              </div>

              <div id="pos-cash-section" class="grid grid-cols-2 gap-2">
                <div>
                  <label class="block text-[11px] font-medium text-slate-600 mb-1">รับเงินสด (บาท)</label>
                  <input type="number" id="pos-cash-received" oninput="updatePosChange()" placeholder="0" class="w-full px-3 py-2 rounded-xl border border-slate-300 text-sm font-semibold outline-none focus:ring-2 focus:ring-emerald-500" />
                </div>
                <div>
                  <label class="block text-[11px] font-medium text-slate-600 mb-1">เงินทอน</label>
                  <div id="pos-change" class="w-full px-3 py-2 rounded-xl bg-slate-100 border border-slate-200 text-sm font-heading font-bold text-sky-700">฿0.00</div>
                </div>
              </div>

              <div id="pos-transfer-section" class="hidden">
                <button type="button" onclick="openPosQrModal()" class="w-full py-2.5 rounded-xl bg-sky-600 hover:bg-sky-700 text-white text-sm font-heading font-semibold shadow transition">📱 แสดง QR พร้อมเพย์</button>
              </div>

              <div class="grid grid-cols-2 gap-2">
                <button type="button" onclick="holdPosBill()" class="py-2 rounded-xl bg-amber-100 hover:bg-amber-200 text-amber-800 text-xs font-heading font-semibold transition">⏸️ พักบิล</button>
                <button type="button" id="pos-resume-btn" onclick="resumePosBill()" class="hidden py-2 rounded-xl bg-indigo-100 hover:bg-indigo-200 text-indigo-800 text-xs font-heading font-semibold transition">▶️ เรียกบิล (0)</button>
              </div>

              <button type="button" onclick="checkoutPos()" class="w-full py-3 rounded-xl bg-gradient-to-r from-emerald-600 to-emerald-800 hover:from-emerald-500 hover:to-emerald-700 text-white font-heading font-bold shadow-lg transition">
                ✅ คิดเงิน & บันทึกการขาย
              </button>
            </div>
          </div>
        </div>
      </section>

      <!-- ==================== TAB: ADD TRANSACTION ==================== -->
      <section id="tab-add" class="hidden max-w-2xl mx-auto">
        <div class="glass-card rounded-2xl p-6">
          <h2 class="font-heading font-bold text-xl text-slate-800 mb-4">บันทึกรายรับ - รายจ่าย</h2>
          <form id="tx-form" class="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label class="block text-sm font-medium text-slate-700 mb-1">วันที่</label>
              <input type="date" id="tx-date" required class="w-full px-3 py-2 rounded-xl border border-slate-300 focus:ring-2 focus:ring-emerald-500 outline-none" />
            </div>
            <div>
              <label class="block text-sm font-medium text-slate-700 mb-1">ผู้บันทึก / สมาชิก</label>
              <input type="text" id="tx-member" required readonly placeholder="ชื่อผู้ทำรายการ" class="w-full px-3 py-2 rounded-xl border border-slate-300 bg-slate-100 text-slate-700 focus:ring-2 focus:ring-emerald-500 outline-none cursor-not-allowed" />
            </div>
            <div>
              <label class="block text-sm font-medium text-slate-700 mb-1">ประเภท</label>
              <select id="tx-type" class="w-full px-3 py-2 rounded-xl border border-slate-300 focus:ring-2 focus:ring-emerald-500 outline-none">
                <option value="income">รายรับ (+)</option>
                <option value="expense">รายจ่าย (-)</option>
              </select>
            </div>
            <div>
              <label class="block text-sm font-medium text-slate-700 mb-1">หมวดหมู่</label>
              <select id="tx-category" required class="w-full px-3 py-2 rounded-xl border border-slate-300 focus:ring-2 focus:ring-emerald-500 outline-none">
                <option value="ขายสินค้า">ขายสินค้า</option>
                <option value="ซื้อสินค้าเข้าร้าน">ซื้อสินค้าเข้าร้าน</option>
                <option value="ซื้อสินค้า/วัตถุดิบ">ซื้อสินค้า/วัตถุดิบ</option>
                <option value="อุปกรณ์สหกรณ์">อุปกรณ์สหกรณ์</option>
                <option value="ค่าขนส่ง">ค่าขนส่ง</option>
                <option value="อื่นๆ">อื่นๆ</option>
              </select>
            </div>
            <div>
              <label class="block text-sm font-medium text-slate-700 mb-1">จำนวนเงิน (บาท)</label>
              <input type="number" step="0.01" min="0.01" id="tx-amount" required placeholder="0.00" class="w-full px-3 py-2 rounded-xl border border-slate-300 focus:ring-2 focus:ring-emerald-500 outline-none" />
            </div>
            <div>
              <label class="block text-sm font-medium text-slate-700 mb-1">หมายเหตุ</label>
              <input type="text" id="tx-note" placeholder="รายละเอียดเพิ่มเติม (ถ้ามี)" class="w-full px-3 py-2 rounded-xl border border-slate-300 focus:ring-2 focus:ring-emerald-500 outline-none" />
            </div>
            <div class="sm:col-span-2 pt-2">
              <button type="submit" id="tx-submit-btn" class="w-full py-2.5 rounded-xl bg-gradient-to-r from-emerald-700 to-emerald-900 hover:from-emerald-600 hover:to-emerald-800 text-white font-heading font-medium shadow transition">
                บันทึกรายการ
              </button>
              <button type="button" id="tx-cancel-edit-btn" onclick="cancelEditTx()" class="hidden w-full mt-2 py-2 rounded-xl bg-slate-200 hover:bg-slate-300 text-slate-700 font-heading font-medium transition">
                ยกเลิกการแก้ไข
              </button>
            </div>
          </form>
        </div>
      </section>

      <!-- ==================== TAB: HISTORY ==================== -->
      <section id="tab-history" class="hidden space-y-4">
        <div class="glass-card rounded-2xl p-6">
          <div class="flex flex-wrap items-center justify-between gap-3 mb-4">
            <h2 class="font-heading font-bold text-xl text-slate-800">ประวัติรายการรายรับ - รายจ่าย</h2>
            <div class="flex items-center gap-2 flex-wrap w-full sm:w-auto">
              <button type="button" onclick="exportTransactionsCsv()" class="px-3 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs sm:text-sm font-heading font-medium shadow-sm transition whitespace-nowrap">📊 Export CSV</button>
              <input type="text" id="history-search" oninput="renderHistory()" placeholder="ค้นหาชื่อ / หมวดหมู่ / หมายเหตุ..." class="flex-1 sm:w-72 px-3 py-2 rounded-xl border border-slate-300 text-sm outline-none focus:ring-2 focus:ring-emerald-500" />
            </div>
          </div>
          <div class="overflow-x-auto">
            <table class="w-full text-sm text-left border-collapse">
              <thead>
                <tr class="bg-slate-100 text-slate-600">
                  <th class="p-3 rounded-tl-xl">วันที่</th>
                  <th class="p-3">ผู้บันทึก</th>
                  <th class="p-3">หมวดหมู่</th>
                  <th class="p-3 text-right">จำนวนเงิน</th>
                  <th class="p-3">หมายเหตุ</th>
                  <th class="p-3 text-center rounded-tr-xl">จัดการ</th>
                </tr>
              </thead>
              <tbody id="history-tbody" class="divide-y divide-slate-200"></tbody>
            </table>
          </div>
        </div>
      </section>

      <!-- ==================== TAB: SHARES ==================== -->
      <section id="tab-shares" class="hidden space-y-6">
        <div class="grid grid-cols-1 sm:grid-cols-3 gap-4">
          <div class="glass-card rounded-2xl p-5">
            <p class="text-sm text-slate-500">จำนวนหุ้นทั้งหมด</p>
            <p id="share-kpi-qty" class="text-2xl font-heading font-bold text-emerald-700 mt-1">0 หุ้น</p>
          </div>
          <div class="glass-card rounded-2xl p-5">
            <p class="text-sm text-slate-500">มูลค่าทุนเรือนหุ้นรวม</p>
            <p id="share-kpi-value" class="text-2xl font-heading font-bold text-sky-700 mt-1">฿0.00</p>
          </div>
          <div class="glass-card rounded-2xl p-5">
            <p class="text-sm text-slate-500">จำนวนผู้ถือหุ้น</p>
            <p id="share-kpi-members" class="text-2xl font-heading font-bold text-indigo-700 mt-1">0 คน</p>
          </div>
        </div>

        <div class="grid grid-cols-1 lg:grid-cols-2 gap-6">
          <div class="glass-card rounded-2xl p-6">
            <h2 class="font-heading font-bold text-lg text-slate-800 mb-4">บันทึกการซื้อหุ้น</h2>
            <form id="share-form" class="space-y-4">
              <div class="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label class="block text-sm font-medium text-slate-700 mb-1">วันที่ซื้อ</label>
                  <input type="date" id="share-date" required class="w-full px-3 py-2 rounded-xl border border-slate-300 outline-none" />
                </div>
                <div>
                  <label class="block text-sm font-medium text-slate-700 mb-1">ชื่อผู้ถือหุ้น</label>
                  <input type="text" id="share-member" required readonly placeholder="เช่น ธีโอ" class="w-full px-3 py-2 rounded-xl border border-slate-300 bg-slate-100 text-slate-700 outline-none cursor-not-allowed" />
                </div>
                <div>
                  <label class="block text-sm font-medium text-slate-700 mb-1">จำนวนหุ้น</label>
                  <input type="number" min="1" id="share-qty" oninput="calcShareTotal()" required placeholder="10" class="w-full px-3 py-2 rounded-xl border border-slate-300 outline-none" />
                </div>
                <div>
                  <label class="block text-sm font-medium text-slate-700 mb-1">ราคาต่อหุ้น (บาท)</label>
                  <input type="number" step="0.01" min="1" id="share-price" value="50" oninput="calcShareTotal()" required class="w-full px-3 py-2 rounded-xl border border-slate-300 outline-none" />
                </div>
              </div>
              <div class="p-3 rounded-xl bg-emerald-50 border border-emerald-200 flex justify-between items-center">
                <span class="text-sm text-emerald-800 font-medium">มูลค่ารวม:</span>
                <span id="share-total-preview" class="text-lg font-heading font-bold text-emerald-700">฿0.00</span>
              </div>
              <div>
                <label class="block text-sm font-medium text-slate-700 mb-1">หมายเหตุ</label>
                <input type="text" id="share-note" placeholder="เช่น ซื้อหุ้นรอบแรก" class="w-full px-3 py-2 rounded-xl border border-slate-300 outline-none" />
              </div>
              <button type="submit" id="share-submit-btn" class="w-full py-2.5 rounded-xl bg-gradient-to-r from-emerald-700 to-emerald-900 hover:from-emerald-600 hover:to-emerald-800 text-white font-heading font-medium shadow transition">
                บันทึกการซื้อหุ้น
              </button>
              <button type="button" id="share-cancel-edit-btn" onclick="cancelEditShare()" class="hidden w-full mt-2 py-2 rounded-xl bg-slate-200 hover:bg-slate-300 text-slate-700 font-heading font-medium transition">
                ยกเลิกการแก้ไข
              </button>
            </form>
          </div>

          <div class="glass-card rounded-2xl p-6 flex flex-col">
            <h2 class="font-heading font-bold text-lg text-slate-800 mb-4">สัดส่วนการถือหุ้น (%)</h2>
            <div class="relative flex-1 min-h-[260px]">
              <canvas id="shareChart"></canvas>
            </div>
          </div>
        </div>

        <div class="glass-card rounded-2xl p-6">
          <div class="flex flex-wrap items-center justify-between gap-3 mb-4">
            <h2 class="font-heading font-bold text-lg text-slate-800">ประวัติการซื้อหุ้น</h2>
            <div class="flex items-center gap-2 flex-wrap w-full sm:w-auto">
              <button type="button" onclick="exportSharesCsv()" class="px-3 py-1.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs sm:text-sm font-heading font-medium shadow-sm transition whitespace-nowrap">📊 Export CSV</button>
              <input type="text" id="share-history-search" oninput="renderShares()" placeholder="ค้นหาวันที่ / ผู้ถือหุ้น / หมายเหตุ..." class="flex-1 sm:w-64 px-3 py-1.5 rounded-xl border border-slate-300 text-sm outline-none focus:ring-2 focus:ring-emerald-500" />
            </div>
          </div>
          <div class="overflow-x-auto">
            <table class="w-full text-sm text-left border-collapse">
              <thead>
                <tr class="bg-slate-100 text-slate-600">
                  <th class="p-3 rounded-tl-xl">วันที่</th>
                  <th class="p-3">ผู้ถือหุ้น</th>
                  <th class="p-3 text-right">จำนวนหุ้น</th>
                  <th class="p-3 text-right">ราคา/หุ้น</th>
                  <th class="p-3 text-right">มูลค่ารวม</th>
                  <th class="p-3">หมายเหตุ</th>
                  <th class="p-3 text-center rounded-tr-xl">จัดการ</th>
                </tr>
              </thead>
              <tbody id="share-history-tbody" class="divide-y divide-slate-200"></tbody>
            </table>
          </div>
        </div>

        <!-- ระบบคำนวณเงินปันผลอัตโนมัติ (Dividend Calculator) -->
        <div class="glass-card rounded-2xl p-6 border-l-4 border-amber-500 space-y-4">
          <div class="flex flex-wrap items-center justify-between gap-3">
            <div>
              <h2 class="font-heading font-bold text-lg text-slate-800">💰 คำนวณเงินปันผลอัตโนมัติ</h2>
              <p class="text-xs text-slate-500">ดึงกำไรสุทธิและสัดส่วนหุ้นมาคำนวณปันผลคืนสมาชิกตาม % ที่กำหนด</p>
            </div>
            <div class="flex items-center gap-2">
              <label for="dividend-pct" class="text-xs sm:text-sm font-medium text-slate-700 whitespace-nowrap">% ปันผลจากกำไรสุทธิ:</label>
              <input type="number" id="dividend-pct" min="0" max="100" value="60" oninput="renderDividendCalc()" class="w-20 px-3 py-1.5 rounded-xl border border-amber-300 bg-amber-50/50 text-center font-heading font-bold text-sm outline-none focus:ring-2 focus:ring-amber-500" />
              <span class="text-sm font-semibold text-slate-700">%</span>
            </div>
          </div>
          <div class="grid grid-cols-1 sm:grid-cols-3 gap-3 text-sm">
            <div class="p-3 rounded-xl bg-slate-50 border border-slate-200">
              <p class="text-xs text-slate-500">กำไรสุทธิปัจจุบัน</p>
              <p id="div-net-profit" class="text-lg font-heading font-bold text-slate-800 mt-0.5">฿0.00</p>
            </div>
            <div class="p-3 rounded-xl bg-amber-50 border border-amber-200">
              <p class="text-xs text-amber-800">กองเงินปันผลที่จัดสรร</p>
              <p id="div-pool-amount" class="text-lg font-heading font-bold text-amber-700 mt-0.5">฿0.00</p>
            </div>
            <div class="p-3 rounded-xl bg-emerald-50 border border-emerald-200">
              <p class="text-xs text-emerald-700">เฉลี่ยเงินปันผลต่อหุ้น</p>
              <p id="div-per-share" class="text-lg font-heading font-bold text-emerald-700 mt-0.5">฿0.00</p>
            </div>
          </div>
          <div class="overflow-x-auto">
            <table class="w-full text-sm text-left border-collapse">
              <thead>
                <tr class="bg-slate-100 text-slate-600">
                  <th class="p-3 rounded-tl-xl">ผู้ถือหุ้น</th>
                  <th class="p-3 text-right">จำนวนหุ้น</th>
                  <th class="p-3 text-right">สัดส่วน (%)</th>
                  <th class="p-3 text-right rounded-tr-xl">เงินปันผลที่จะได้รับ</th>
                </tr>
              </thead>
              <tbody id="dividend-tbody" class="divide-y divide-slate-200"></tbody>
            </table>
          </div>
        </div>
      </section>

      <!-- ==================== TAB: INVENTORY ==================== -->
      <section id="tab-inventory" class="hidden space-y-6">
        <div class="grid grid-cols-2 lg:grid-cols-4 gap-4">
          <div class="glass-card rounded-2xl p-5 border-l-4 border-indigo-500">
            <p class="text-xs sm:text-sm text-slate-500 font-medium">รายการสินค้า (SKU)</p>
            <p id="inv-kpi-sku" class="text-2xl font-heading font-bold text-indigo-700 mt-1">0</p>
          </div>
          <div class="glass-card rounded-2xl p-5 border-l-4 border-amber-500">
            <p class="text-xs sm:text-sm text-slate-500 font-medium">สินค้าใกล้หมด (≤ 5)</p>
            <p id="inv-kpi-low" class="text-2xl font-heading font-bold text-amber-600 mt-1">0</p>
          </div>
          <div class="glass-card rounded-2xl p-5 border-l-4 border-sky-500">
            <p class="text-xs sm:text-sm text-slate-500 font-medium">มูลค่าทุนในคลัง</p>
            <p id="inv-kpi-cost" class="text-2xl font-heading font-bold text-sky-700 mt-1">฿0.00</p>
          </div>
          <div class="glass-card rounded-2xl p-5 border-l-4 border-emerald-500">
            <p class="text-xs sm:text-sm text-slate-500 font-medium">กำไรที่คาดว่าจะได้</p>
            <p id="inv-kpi-profit" class="text-2xl font-heading font-bold text-emerald-700 mt-1">฿0.00</p>
          </div>
        </div>

        <!-- การ์ดแจ้งเตือนสินค้าใกล้หมดอายุ (FEFO) -->
        <div id="inv-expiry-alert-card" class="hidden glass-card rounded-2xl p-5 border-l-4 border-rose-500 bg-rose-50/70">
          <div class="flex flex-wrap items-center justify-between gap-2 mb-2">
            <h3 class="font-heading font-bold text-base text-rose-800">⚠️ แจ้งเตือนล็อตใกล้หมดอายุ (ภายใน 14 วัน)</h3>
            <span id="inv-expiry-alert-count" class="px-2.5 py-0.5 rounded-full bg-rose-200 text-rose-800 text-xs font-semibold">0 ล็อต</span>
          </div>
          <div id="inv-expiry-alert-list" class="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2 text-xs"></div>
        </div>

        <div class="grid grid-cols-1 lg:grid-cols-3 gap-6">
          <div class="glass-card rounded-2xl p-6 lg:col-span-1">
            <h2 class="font-heading font-bold text-lg text-slate-800 mb-4">บันทึกสินค้าเข้า / ออก</h2>
            <form id="inv-form" class="space-y-3">
              <div class="p-3 rounded-xl bg-slate-50 border border-slate-200 space-y-2">
                <div class="flex items-center justify-between gap-2 flex-wrap">
                  <label class="text-xs font-semibold text-slate-700">รหัสบาร์โค้ด / SKU</label>
                  <div class="flex gap-1.5">
                    <button type="button" onclick="generateCoopBarcode()" class="px-2.5 py-1 rounded-lg text-xs font-medium bg-emerald-600 hover:bg-emerald-700 text-white transition">
                      ✨ สร้างรหัส
                    </button>
                    <button type="button" id="barcode-toggle-btn" onclick="toggleBarcodeScanner()" class="px-2.5 py-1 rounded-lg text-xs font-medium bg-indigo-600 hover:bg-indigo-700 text-white transition">
                      📷 เปิดกล้องสแกน
                    </button>
                  </div>
                </div>
                <input type="text" id="inv-barcode" oninput="lookupBarcode(this.value)" placeholder="ยิงบาร์โค้ด หรือกดสร้างรหัสใหม่" class="w-full px-3 py-2 rounded-lg border border-slate-300 bg-white text-sm outline-none focus:ring-2 focus:ring-indigo-500" />
                <div id="barcode-reader-wrap" class="hidden pt-2">
                  <div id="barcode-reader" class="w-full rounded-lg overflow-hidden bg-black"></div>
                  <p class="text-[11px] text-slate-500 mt-1 text-center">ส่องบาร์โค้ดให้อยู่ในกรอบ ระบบจะดึงข้อมูลสินค้าให้อัตโนมัติ</p>
                </div>
              </div>

              <div>
                <label class="block text-sm font-medium text-slate-700 mb-1">ชื่อสินค้า</label>
                <input type="text" id="inv-name" required list="inv-name-list" oninput="updateInvPrevQty()" placeholder="เช่น น้ำดื่ม, ขนมปัง" class="w-full px-3 py-2 rounded-xl border border-slate-300 outline-none focus:ring-2 focus:ring-emerald-500" />
                <datalist id="inv-name-list"></datalist>
                <p id="inv-prev-hint" class="text-xs text-slate-500 mt-1">ยอดคงเหลือล่าสุดในระบบ: -</p>
              </div>
              <div>
                <label class="block text-sm font-medium text-slate-700 mb-1">ประเภทรายการ</label>
                <select id="inv-category" class="w-full px-3 py-2 rounded-xl border border-slate-300 outline-none focus:ring-2 focus:ring-emerald-500">
                  <option value="สินค้าเข้า (+)">สินค้าเข้า (+)</option>
                  <option value="สินค้าเสียหาย (-)">สินค้าเสียหาย (-)</option>
                </select>
              </div>
              <div>
                <label class="block text-sm font-medium text-slate-700 mb-1">ประเภทสินค้า (สำหรับจัดอันดับ)</label>
                <select id="inv-product-type" class="w-full px-3 py-2 rounded-xl border border-slate-300 outline-none focus:ring-2 focus:ring-emerald-500">
                  <option value="อาหาร/ขนม">อาหาร/ขนม</option>
                  <option value="เครื่องเขียน">เครื่องเขียน</option>
                </select>
              </div>
              <div>
                <label class="block text-sm font-medium text-slate-700 mb-1">วันหมดอายุของล็อตนี้ (ถ้ามี — FEFO)</label>
                <input type="date" id="inv-expiry-date" class="w-full px-3 py-2 rounded-xl border border-amber-300 bg-amber-50/40 outline-none focus:ring-2 focus:ring-amber-500" />
              </div>
              <div class="grid grid-cols-2 gap-3">
                <div>
                  <label class="block text-sm font-medium text-slate-700 mb-1">มูลค่ารวม (บาท)</label>
                  <input type="number" step="0.01" min="0" id="inv-total-cost" oninput="calcInvUnitCost()" placeholder="เช่น 120" class="w-full px-3 py-2 rounded-xl border border-slate-300 bg-white text-sm outline-none focus:ring-2 focus:ring-emerald-500" />
                </div>
                <div>
                  <label class="block text-sm font-medium text-slate-700 mb-1">จำนวนชิ้น</label>
                  <input type="number" min="1" id="inv-qty" oninput="calcInvUnitCost()" required placeholder="เช่น 12" class="w-full px-3 py-2 rounded-xl border border-slate-300 outline-none focus:ring-2 focus:ring-emerald-500" />
                </div>
              </div>
              <div class="grid grid-cols-2 gap-3">
                <div>
                  <label class="block text-sm font-medium text-slate-700 mb-1">ทุนต่อชิ้น (บาท)</label>
                  <input type="number" step="0.01" min="0" id="inv-cost" value="0" oninput="calcInvProfit()" class="w-full px-3 py-2 rounded-xl border border-slate-300 bg-sky-50/70 outline-none focus:ring-2 focus:ring-sky-500" />
                </div>
                <div>
                  <label class="block text-sm font-medium text-slate-700 mb-1">ตั้งราคาขาย/ชิ้น (บาท)</label>
                  <input type="number" step="0.01" min="0" id="inv-price" value="0" oninput="calcInvProfit()" class="w-full px-3 py-2 rounded-xl border border-slate-300 outline-none focus:ring-2 focus:ring-emerald-500" />
                </div>
              </div>
              <div class="p-3 rounded-xl bg-emerald-50 border border-emerald-200 flex justify-between items-center">
                <span class="text-sm font-medium text-emerald-800">กำไรต่อชิ้น</span>
                <span id="inv-profit-preview" class="text-base font-heading font-bold text-emerald-700">฿0.00 (0.0%)</span>
              </div>
              <input type="hidden" id="inv-qtyleft" value="" />
              <div>
                <label class="block text-sm font-medium text-slate-700 mb-1">หมายเหตุ</label>
                <input type="text" id="inv-note" placeholder="รายละเอียดเพิ่มเติม (ถ้ามี)" class="w-full px-3 py-2 rounded-xl border border-slate-300 outline-none focus:ring-2 focus:ring-emerald-500" />
              </div>
              <button type="submit" id="inv-submit-btn" class="w-full py-2.5 rounded-xl bg-gradient-to-r from-emerald-700 to-emerald-900 hover:from-emerald-600 hover:to-emerald-800 text-white font-heading font-medium shadow transition">
                บันทึกคลังสินค้า
              </button>
              <button type="button" id="inv-cancel-edit-btn" onclick="cancelEditInv()" class="hidden w-full mt-2 py-2 rounded-xl bg-slate-200 hover:bg-slate-300 text-slate-700 font-heading font-medium transition">
                ยกเลิกการแก้ไข
              </button>
            </form>
          </div>

          <div class="glass-card rounded-2xl p-6 lg:col-span-2">
            <div class="flex flex-wrap items-center justify-between gap-3 mb-4">
              <h2 class="font-heading font-bold text-lg text-slate-800">สรุปสินค้าคงเหลือปัจจุบัน</h2>
              <div class="flex items-center gap-2 flex-wrap w-full sm:w-auto">
                <button type="button" onclick="openRestockModal()" class="px-3 py-1.5 rounded-xl bg-amber-500 hover:bg-amber-600 text-white text-xs sm:text-sm font-heading font-semibold shadow-sm transition whitespace-nowrap">
                  🛍️ ดูของที่ต้องซื้อเพิ่ม
                </button>
                <button type="button" onclick="exportInventoryCsv()" class="px-3 py-1.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs sm:text-sm font-heading font-medium shadow-sm transition whitespace-nowrap">
                  📊 Export CSV
                </button>
                <input type="text" id="inv-search" oninput="renderInventory()" placeholder="ค้นหาชื่อสินค้า..." class="flex-1 sm:w-48 px-3 py-1.5 rounded-xl border border-slate-300 text-sm outline-none focus:ring-2 focus:ring-emerald-500" />
              </div>
            </div>
            <div class="overflow-x-auto">
              <table class="w-full text-sm text-left border-collapse">
                <thead>
                  <tr class="bg-slate-100 text-slate-600">
                    <th class="p-3 rounded-tl-xl">ชื่อสินค้า</th>
                    <th class="p-3 text-right">คงเหลือ</th>
                    <th class="p-3 text-right">ทุน/ชิ้น</th>
                    <th class="p-3 text-right">ราคาขาย</th>
                    <th class="p-3 text-right">มูลค่าทุน</th>
                    <th class="p-3 text-center">สถานะ / ล็อต</th>
                    <th class="p-3 text-center rounded-tr-xl">ป้ายราคา</th>
                  </tr>
                </thead>
                <tbody id="inv-summary-tbody" class="divide-y divide-slate-200"></tbody>
              </table>
            </div>
          </div>
        </div>

        <div class="glass-card rounded-2xl p-6">
          <div class="flex flex-wrap items-center justify-between gap-3 mb-4">
            <h2 class="font-heading font-bold text-lg text-slate-800">ประวัติการเคลื่อนไหวคลังสินค้า</h2>
            <input type="text" id="inv-history-search" oninput="renderInventory()" placeholder="ค้นหาวัน-เวลา / สินค้า / ประเภท / หมายเหตุ..." class="w-full sm:w-72 px-3 py-1.5 rounded-xl border border-slate-300 text-sm outline-none focus:ring-2 focus:ring-emerald-500" />
          </div>
          <div class="overflow-x-auto">
            <table class="w-full text-sm text-left border-collapse">
              <thead>
                <tr class="bg-slate-100 text-slate-600">
                  <th class="p-3 rounded-tl-xl">วัน-เวลา</th>
                  <th class="p-3">ชื่อสินค้า</th>
                  <th class="p-3">ประเภท</th>
                  <th class="p-3 text-right">จำนวน</th>
                  <th class="p-3 text-right">คงเหลือ</th>
                  <th class="p-3">หมายเหตุ</th>
                  <th class="p-3 text-center rounded-tr-xl">จัดการ</th>
                </tr>
              </thead>
              <tbody id="inv-history-tbody" class="divide-y divide-slate-200"></tbody>
            </table>
          </div>
        </div>
      </section>

      <!-- ==================== TAB: USERS (ADMIN ONLY) ==================== -->
      <section id="tab-users" class="hidden space-y-6">
        <div class="glass-card rounded-2xl p-6">
          <h2 class="font-heading font-bold text-xl text-slate-800 mb-4">เพิ่มบัญชีผู้ใช้ใหม่</h2>
          <form id="user-form" class="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3 items-end">
            <div>
              <label class="block text-xs font-medium text-slate-600 mb-1">Username</label>
              <input type="text" id="new-username" required class="w-full px-3 py-2 rounded-xl border border-slate-300 text-sm" />
            </div>
            <div>
              <label class="block text-xs font-medium text-slate-600 mb-1">รหัสผ่าน</label>
              <input type="text" id="new-password" required class="w-full px-3 py-2 rounded-xl border border-slate-300 text-sm" />
            </div>
            <div>
              <label class="block text-xs font-medium text-slate-600 mb-1">ฝ่าย / ตำแหน่ง (Role)</label>
              <select id="new-role" class="w-full px-3 py-2 rounded-xl border border-slate-300 text-sm">
                <option value="ฝ่ายการเงินและบัญชี">ฝ่ายการเงินและบัญชี</option>
                <option value="ฝ่ายการตลาด">ฝ่ายการตลาด</option>
                <option value="ฝ่ายจัดซื้อและคลังสินค้า">ฝ่ายจัดซื้อและคลังสินค้า</option>
                <option value="ฝ่ายขายและบริการ">ฝ่ายขายและบริการ</option>
                <option value="สมาชิกทั่วไป">สมาชิกทั่วไป</option>
              </select>
            </div>
            <div>
              <label class="block text-xs font-medium text-slate-600 mb-1">สิทธิ์</label>
              <select id="new-isadmin" class="w-full px-3 py-2 rounded-xl border border-slate-300 text-sm">
                <option value="false">สมาชิกทั่วไป</option>
                <option value="true">Admin</option>
              </select>
            </div>
            <button type="submit" class="py-2 px-4 rounded-xl bg-emerald-700 hover:bg-emerald-800 text-white font-medium text-sm">เพิ่มผู้ใช้</button>
          </form>
        </div>

        <div class="glass-card rounded-2xl p-6">
          <h2 class="font-heading font-bold text-lg text-slate-800 mb-4">รายชื่อผู้ใช้ในระบบ</h2>
          <div class="overflow-x-auto">
            <table class="w-full text-sm text-left border-collapse">
              <thead>
                <tr class="bg-slate-100 text-slate-600">
                  <th class="p-3 rounded-tl-xl">Username</th>
                  <th class="p-3">ฝ่าย / ตำแหน่ง (Role)</th>
                  <th class="p-3">สิทธิ์</th>
                  <th class="p-3">สถานะ</th>
                  <th class="p-3 text-center rounded-tr-xl">จัดการ</th>
                </tr>
              </thead>
              <tbody id="users-tbody" class="divide-y divide-slate-200"></tbody>
            </table>
          </div>
        </div>
      </section>

      <!-- ==================== TAB: AUDIT LOG (ADMIN ONLY) ==================== -->
      <section id="tab-audit" class="hidden space-y-4">
        <div class="glass-card rounded-2xl p-6">
          <div class="flex flex-wrap items-center justify-between gap-3 mb-4">
            <div>
              <h2 class="font-heading font-bold text-xl text-slate-800">🔍 ประวัติการทำงานของ Admin (Audit Log)</h2>
              <p class="text-xs text-slate-500">บันทึกย้อนหลังอัตโนมัติทุกครั้งที่มีการแก้ไข/ลบรายการ (ล่าสุด 200 รายการ)</p>
            </div>
            <input type="text" id="audit-search" oninput="renderAuditLogs()" placeholder="ค้นหาผู้ทำรายการ / การกระทำ / รายละเอียด..." class="w-full sm:w-72 px-3 py-2 rounded-xl border border-slate-300 text-sm outline-none focus:ring-2 focus:ring-emerald-500" />
          </div>
          <div class="overflow-x-auto">
            <table class="w-full text-sm text-left border-collapse">
              <thead>
                <tr class="bg-slate-100 text-slate-600">
                  <th class="p-3 rounded-tl-xl">วัน-เวลา</th>
                  <th class="p-3">ผู้ดำเนินการ</th>
                  <th class="p-3">การกระทำ</th>
                  <th class="p-3">รายการเป้าหมาย</th>
                  <th class="p-3 rounded-tr-xl">รายละเอียด</th>
                </tr>
              </thead>
              <tbody id="audit-tbody" class="divide-y divide-slate-200"></tbody>
            </table>
          </div>
        </div>
      </section>

      <!-- ==================== TAB: SHEETS / API (ADMIN ONLY) ==================== -->
      <section id="tab-sheets" class="hidden max-w-2xl mx-auto">
        <div class="glass-card rounded-2xl p-6 space-y-4">
          <h2 class="font-heading font-bold text-xl text-slate-800">ตั้งค่า API (Cloudflare Worker)</h2>
          <p class="text-sm text-slate-500">URL ของ Cloudflare Worker API ที่ใช้งานอยู่ในปัจจุบัน</p>
          <input type="url" id="sheets-url-input" class="w-full px-3 py-2 rounded-xl border border-slate-300 text-sm outline-none" />
          <div class="flex gap-2">
            <button onclick="saveSheetsUrl()" class="px-4 py-2 rounded-xl bg-emerald-700 hover:bg-emerald-800 text-white text-sm font-medium">บันทึก URL</button>
            <button onclick="syncFromSheets(true)" class="px-4 py-2 rounded-xl bg-sky-600 hover:bg-sky-700 text-white text-sm font-medium">ทดสอบซิงค์ข้อมูล</button>
          </div>
        </div>
      </section>
    </main>
  </div>

  <script src="app.js"></script>
</body>
</html>
