(() => {
  'use strict';

  const buttons = [document.getElementById('install'), document.getElementById('dock-install')].filter(Boolean);
  let installRequest;

  const isStandalone = () =>
    window.matchMedia('(display-mode: standalone)').matches ||
    window.matchMedia('(display-mode: window-controls-overlay)').matches ||
    window.navigator.standalone === true;

  function syncInstallButtons() {
    const installed = isStandalone();
    for (const btn of buttons) {
      if (btn.id === 'dock-install') {
        btn.hidden = installed || !installRequest;
      } else {
        // Keep the menu install action visible unless already running as installed standalone app
        btn.hidden = installed;
        btn.dataset.nativePrompt = installRequest ? '1' : '0';
      }
    }
  }

  window.addEventListener('beforeinstallprompt', (event) => {
    event.preventDefault();
    installRequest = event;
    syncInstallButtons();
  });

  async function triggerInstall() {
    if (installRequest) {
      const request = installRequest;
      installRequest = undefined;
      syncInstallButtons();
      try {
        await request.prompt();
        const choice = await request.userChoice;
        if (choice?.outcome !== 'accepted') {
          // User dismissed; keep guide available via menu
        }
      } catch (error) {
        console.warn('Ink Study could not open the installation prompt.', error);
      }
      return;
    }
    window.dispatchEvent(new CustomEvent('ink-open-install-guide'));
  }

  for (const btn of buttons) {
    btn.addEventListener('click', triggerInstall);
  }

  window.addEventListener('appinstalled', () => {
    installRequest = undefined;
    syncInstallButtons();
  });

  syncInstallButtons();

  if ('serviceWorker' in navigator) {
    navigator.serviceWorker.register('./sw.js', { updateViaCache: 'none' })
      .then(async (reg) => {
        try { await reg.update(); } catch (_) {}
      })
      .catch((error) => console.warn('Ink Study offline setup failed.', error));
  }
})();
