// โหลดหลัง shares.js: ปุ่มที่กดไม่ได้ และวันที่ตามเวลาไทย
window.thaiNow = () => new Date().toLocaleString('sv-SE', { timeZone: 'Asia/Bangkok' });
window.todayStr = () => thaiNow().slice(0, 10);

window.exportTransactionsCsv = () => exportTransactionsCSV();
window.exportInventoryCsv = () => exportInventoryCSV();
window.exportSharesCsv = () => exportSharesCSV();

window.saveCoopSettings = async () => {
  const pctEl = document.getElementById('dividend-pct');
  const pct = pctEl?.value; // เก็บค่าไว้ก่อน เพราะการบันทึกหุ้นจะวาดหน้าใหม่
  await saveTotalCoopSharesSetting();
  if (pctEl) {
    pctEl.value = pct;
    await saveDividendSetting();
  }
};

// ตั้งค่าวันที่เริ่มต้นในช่องกรอกให้เป็นวันนี้ตามเวลาไทย
window.addEventListener('load', () => {
  document.querySelectorAll('input[type="date"]').forEach((el) => {
    if (el.value === new Date().toISOString().slice(0, 10)) el.value = todayStr();
  });
});
