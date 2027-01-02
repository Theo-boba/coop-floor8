// โหลดก่อน core.js: แนบ token ทุกคำขอ และส่ง login/register ด้วย POST
(function () {
  const API = 'coop8-api.p02365.workers.dev';
  const raw = window.fetch.bind(window);
  window.fetch = async (input, init = {}) => {
    let url = String(input?.url || input);
    if (!url.includes(API)) return raw(input, init);
    const u = new URL(url);
    let body = null;
    try { body = init.body ? JSON.parse(init.body) : null; } catch (_) {}
    const action = body?.action || u.searchParams.get('action');
    if (action && (init.method || 'GET') === 'GET') {
      body = Object.fromEntries(u.searchParams);
      u.search = '';
      init = { method: 'POST' };
    }
    const headers = { 'Content-Type': 'application/json' };
    const token = localStorage.getItem('coop_token');
    if (token) headers.Authorization = 'Bearer ' + token;
    const res = await raw(u.toString(), { ...init, mode: 'cors', headers, body: body ? JSON.stringify(body) : undefined });
    if (action === 'login' && res.ok) {
      const d = await res.clone().json();
      if (d.token) localStorage.setItem('coop_token', d.token);
    } else if (res.status === 401 && action !== 'login' && localStorage.getItem('coop_user')) {
      localStorage.removeItem('coop_user');
      localStorage.removeItem('coop_token');
      location.reload();
    }
    return res;
  };

  window.addEventListener('load', () => {
    const oldLogout = window.logout;
    window.logout = async () => {
      try { await fetch(`https://${API}?action=logout`); } catch (_) {}
      localStorage.removeItem('coop_token');
      oldLogout?.();
    };
    const b = document.createElement('button');
    b.textContent = '🔑 เปลี่ยนรหัส';
    b.style.cssText = 'position:fixed;left:12px;bottom:12px;z-index:40;padding:6px 10px;border-radius:999px;background:#fff;color:#064e3b;font-size:12px;box-shadow:0 2px 8px #0004';
    b.onclick = async () => {
      if (!localStorage.getItem('coop_token')) return alert('กรุณาเข้าสู่ระบบก่อน');
      const oldPassword = prompt('รหัสผ่านเดิม');
      const newPassword = oldPassword && prompt('รหัสผ่านใหม่ (อย่างน้อย 8 ตัว)');
      if (!newPassword) return;
      const r = await fetch(`https://${API}`, { method: 'POST', body: JSON.stringify({ action: 'change_password', oldPassword, newPassword }) });
      const d = await r.json();
      alert(d.status === 'ok' ? 'เปลี่ยนรหัสแล้ว' : d.message);
    };
    document.body.appendChild(b);
  });
})();
