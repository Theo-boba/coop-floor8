(function init() {
  const savedTheme = localStorage.getItem('coop_theme') || 'emerald';
  setTheme(savedTheme);
  if (currentUser) {
    enterApp();
  }
  if ('serviceWorker' in navigator) {
    navigator.serviceWorker.register('./sw.js').catch((err) => {
      console.warn('SW register failed:', err);
    });
  }
})();