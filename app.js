// ... existing code ...
  const finalNote = barcode && !note.includes(`[SKU:${barcode}]`)
    ? `[SKU:${barcode}] ${note}`.trim()
    : note;
  const productType = document.getElementById('inv-product-type')?.value || 'อาหาร/ขนม';
  const cleanedFinalNote = finalNote.replace(/\[TYPE:[^\]]+\]\s*/g, '').trim();
  const noteWithType = `[TYPE:${productType}] ${cleanedFinalNote}`.trim();

  if (editingInvIndex !== null) {
// ... existing code ...
    histBody.innerHTML = filteredInv.length
      ? filteredInv.map(({ it, i }) => {
        const typeMatch = String(it.note || '').match(/\[TYPE:([^\]]+)\]/);
        const typeBadge = typeMatch
          ? `<span class="ml-1.5 px-1.5 py-0.5 rounded-full text-[10px] bg-indigo-50 text-indigo-700 border border-indigo-200">${typeMatch[1]}</span>`
          : '';
        return `
        <tr class="hover:bg-slate-50">
          <td class="p-3 text-xs text-slate-500">${it.timestamp || ''}</td>
          <td class="p-3 font-medium">${it.name || ''}${typeBadge}</td>
          <td class="p-3">${it.category || ''}</td>
          <td class="p-3 text-right font-semibold ${(Number(it.qty) || 0) >= 0 ? 'text-emerald-700' : 'text-rose-600'}">${(Number(it.qty) || 0) >= 0 ? '+' : ''}${it.qty}</td>
          <td class="p-3 text-right">${it.qtyleft}</td>
          <td class="p-3 text-slate-500">${it.note || '-'}</td>
          <td class="p-3 text-center whitespace-nowrap">
            ${isAdmin ? `
              <button onclick="editInv(${i})" class="px-2 py-1 mr-1 rounded-lg bg-amber-100 text-amber-800 hover:bg-amber-200 text-xs">แก้ไข</button>
              <button onclick="deleteInv(${i})" class="px-2 py-1 rounded-lg bg-rose-100 text-rose-700 hover:bg-rose-200 text-xs">ลบ</button>
            ` : '<span class="text-xs text-slate-400">-</span>'}
          </td>
        </tr>`;
      }).join('')
      : '<tr><td colspan="7" class="p-4 text-center text-slate-400">ไม่พบประวัติคลังสินค้า</td></tr>';
// ... existing code ...
