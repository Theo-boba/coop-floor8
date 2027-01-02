// ระบบลงเวลาเข้างาน (โหลดหลัง fixes.js)
(function () {
  const URL_ = 'https://coop8-api.p02365.workers.dev';
  const api = async (data) => (await fetch(URL_, { method: 'POST', body: JSON.stringify(data) })).json();
  const el = (tag, props = {}, ...kids) => {
    const e = Object.assign(document.createElement(tag), props);
    e.append(...kids);
    return e;
  };
  const btn = (text, onclick, cls = 'px-4 py-2 rounded-xl bg-emerald-700 text-white font-medium') =>
    el('button', { type: 'button', textContent: text, onclick, className: cls });
  let camera = null;

  async function stopCamera() {
    const c = camera; camera = null;
    if (c) { try { await c.stop(); c.clear(); } catch (_) {} }
  }
  function overlay(title) {
    document.getElementById('att-overlay')?.remove();
    stopCamera();
    const box = el('div', { className: 'bg-white text-slate-800 rounded-2xl p-5 w-full max-w-lg max-h-full overflow-auto space-y-3' },
      el('h2', { textContent: title, className: 'text-xl font-bold text-center' }));
    const o = el('div', { id: 'att-overlay', className: 'fixed inset-0 z-50 bg-emerald-950/90 flex items-center justify-center p-4' }, box);
    box.append(btn('ปิด', () => { stopCamera(); o.remove(); }, 'w-full py-2 rounded-xl border border-slate-300'));
    document.body.append(o);
    return (node) => box.insertBefore(node, box.lastChild);
  }

  // ช่องรับรหัส: ใช้กับเครื่องสแกนแบบคีย์บอร์ด พิมพ์เอง หรือกล้อง
  function scanner(add, onCode) {
    const input = el('input', { placeholder: 'สแกนบัตรที่นี่ แล้วกด Enter', autocomplete: 'off', className: 'w-full px-4 py-3 rounded-xl border border-slate-300' });
    let last = '', lastAt = 0;
    const send = (code) => {
      code = code.trim();
      if (!code || (code === last && Date.now() - lastAt < 4000)) return;
      last = code; lastAt = Date.now(); input.value = '';
      onCode(code);
    };
    input.onkeydown = (e) => { if (e.key === 'Enter') send(input.value); };
    add(input);
    add(el('div', { id: 'att-camera' }));
    add(btn('📷 เปิดกล้อง', async () => {
      if (camera || typeof Html5Qrcode === 'undefined') return;
      camera = new Html5Qrcode('att-camera');
      try { await camera.start({ facingMode: 'environment' }, { fps: 10, qrbox: { width: 260, height: 120 } }, send); }
      catch (_) { camera = null; alert('เปิดกล้องไม่ได้'); }
    }));
    input.focus();
  }

  function openClock() {
    const add = overlay('🕒 ลงเวลาเข้างาน');
    const msg = el('p', { className: 'text-center text-lg font-bold min-h-8' });
    scanner(add, async (code) => {
      try {
        const r = await api({ action: 'att_clock', code, kiosk: localStorage.getItem('coop_kiosk') });
        msg.textContent = r.message;
        msg.style.color = r.status === 'ok' ? '#047857' : '#be123c';
      } catch (_) { msg.textContent = 'เชื่อมต่อเซิร์ฟเวอร์ไม่ได้'; }
    });
    add(msg);
  }

  async function openPanel() {
    const add = overlay('ประวัติเข้างาน');
    const r = await api({ action: 'att_list' });
    if (r.status !== 'ok') return add(el('p', { textContent: r.message }));
    if (r.admin) {
      const select = el('select', { className: 'w-full px-3 py-2 rounded-xl border' }, ...r.users.map((u) => el('option', { textContent: u })));
      add(select);
      add(btn('🪪 ผูกบัตรให้ชื่อที่เลือก', () => {
        const name = select.value;
        scanner(overlay(`สแกนบัตรของ ${name}`), async (code) => {
          const res = await api({ action: 'att_card', username: name, code });
          alert(res.message);
          openPanel();
        });
      }));
      add(btn('📌 ตั้งเครื่องนี้เป็นเครื่องกลาง', async () => {
        if (!confirm('เครื่องกลางเดิมจะถูกยกเลิก ยืนยันไหม')) return;
        const res = await api({ action: 'att_kiosk' });
        if (res.token) localStorage.setItem('coop_kiosk', res.token);
        alert(res.message);
      }));
      add(btn('⬇️ ส่งออก CSV', () => {
        const csv = '\uFEFFวันที่,ชื่อ,เข้า,ออก\n' + r.rows.map((x) => [x.date, x.username, x.time_in, x.time_out || ''].join(',')).join('\n');
        const a = el('a', { href: URL.createObjectURL(new Blob([csv], { type: 'text/csv' })), download: 'coop8_attendance.csv' });
        a.click();
      }));
    }
    const row = (cells) => el('tr', { className: 'border-t' }, ...cells.map((c) => el('td', { textContent: c, className: 'py-2' })));
    add(el('table', { className: 'w-full text-sm' }, row(['วันที่', 'ชื่อ', 'เข้า', 'ออก']),
      ...r.rows.map((x) => row([x.date, x.username, x.time_in, x.time_out || '—']))));
  }

  window.addEventListener('load', () => {
    const form = document.getElementById('login-form');
    if (form && localStorage.getItem('coop_kiosk')) form.after(btn('🕒 ลงเวลาเข้างาน', openClock, 'w-full mt-3 py-3 rounded-xl border-2 border-emerald-700 bg-emerald-50 text-emerald-900 font-bold'));
    const tab = document.querySelector('.tab-btn');
    tab?.parentElement.append(btn('🕒 เข้างาน', openPanel, 'px-4 py-2 rounded-xl text-sm font-medium bg-white/15 hover:bg-white/25 whitespace-nowrap'));
  });
})();
