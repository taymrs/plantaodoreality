/**
 * Plantão Reality · Instalador Interativo Híbrido PWA (pwa-install.js)
 * - Registra Service Worker /sw.js (network-first em HTML e /data/parciais.json)
 * - Oculta automaticamente quando já estiver rodando instalado (display-mode: standalone / navigator.standalone)
 * - Respeita dispensa no botão × salva em localStorage
 * - Android/Chrome: dispara beforeinstallprompt.prompt() em 1 clique!
 * - iOS/Safari: abre modal visual passo a passo (Compartilhar -> Adicionar à Tela de Início)!
 */
(function () {
  if ('serviceWorker' in navigator) {
    window.addEventListener('load', function () {
      navigator.serviceWorker.register('/sw.js', { scope: '/' }).catch(function () {});
    });
  }

  var DISMISS_KEY = 'pr_pwa_banner_dismissed_v1';
  var INSTALLED_KEY = 'pr_pwa_installed_v1';

  function isStandalone() {
    return (
      (window.matchMedia && window.matchMedia('(display-mode: standalone)').matches) ||
      window.navigator.standalone === true ||
      document.referrer.indexOf('android-app://') === 0 ||
      window.location.search.indexOf('utm_source=pwa') !== -1
    );
  }

  if (isStandalone()) {
    try {
      localStorage.setItem(INSTALLED_KEY, '1');
    } catch (_) {}
    return;
  }

  try {
    if (localStorage.getItem(DISMISS_KEY) === '1' || localStorage.getItem(INSTALLED_KEY) === '1') {
      return;
    }
  } catch (_) {}

  var ua = window.navigator.userAgent || '';
  var isIOS =
    /iPad|iPhone|iPod/.test(ua) ||
    (window.navigator.platform === 'MacIntel' && window.navigator.maxTouchPoints > 1);

  var deferredPrompt = null;
  var barEl = null;
  var modalEl = null;

  function injectStyles() {
    if (document.getElementById('prPwaStyles')) return;
    var st = document.createElement('style');
    st.id = 'prPwaStyles';
    st.textContent = [
      '.pr-pwa-bar{position:fixed;left:10px;right:10px;bottom:12px;max-width:460px;margin:0 auto;z-index:9990;',
      'display:flex;align-items:center;gap:10px;padding:10px 11px;border-radius:16px;',
      'background:linear-gradient(135deg,#121728 0%,#1f1233 100%);color:#f8fafc;',
      'border:1px solid rgba(255,77,0,.48);box-shadow:0 12px 30px rgba(0,0,0,.45);',
      'font-family:-apple-system,BlinkMacSystemFont,"Segoe UI",Roboto,sans-serif;animation:prSlideUp .28s ease-out}',
      '@media(min-width:960px){.pr-pwa-bar{left:auto;right:24px;bottom:20px;width:410px;margin:0}}',
      '[data-theme="light"] .pr-pwa-bar{background:linear-gradient(135deg,#171c2e 0%,#291440 100%);color:#ffffff}',
      '@keyframes prSlideUp{from{opacity:0;transform:translateY(18px)}to{opacity:1;transform:translateY(0)}}',
      '.pr-pwa-ico{width:40px;height:40px;border-radius:11px;object-fit:cover;flex-shrink:0;border:1.5px solid #ff4d00}',
      '.pr-pwa-btn-main{flex:1;min-width:0;background:transparent;border:0;color:inherit;text-align:left;cursor:pointer;padding:0;font:inherit}',
      '.pr-pwa-btn-main strong{display:block;font-size:.82rem;font-weight:800;line-height:1.22;color:#ffffff}',
      '.pr-pwa-btn-main small{display:block;font-size:.71rem;color:#cbd5e1;margin-top:2px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}',
      '.pr-pwa-cta{flex-shrink:0;background:linear-gradient(135deg,#ff4d00,#ff007a);color:#fff;border:0;',
      'border-radius:10px;padding:8px 11px;font-size:.76rem;font-weight:800;cursor:pointer;white-space:nowrap}',
      '.pr-pwa-close{flex-shrink:0;width:26px;height:26px;border-radius:50%;border:0;',
      'background:rgba(255,255,255,.12);color:#e2e8f0;font-size:1rem;line-height:1;cursor:pointer;display:flex;align-items:center;justify-content:center}',
      '.pr-pwa-modal-bg{position:fixed;inset:0;z-index:9999;background:rgba(5,8,16,.76);backdrop-filter:blur(4px);',
      'display:none;align-items:flex-end;justify-content:center;padding:12px}',
      '.pr-pwa-modal-bg.on{display:flex}',
      '@media(min-width:560px){.pr-pwa-modal-bg{align-items:center}}',
      '.pr-pwa-modal{width:100%;max-width:410px;background:#131826;color:#f8fafc;border-radius:20px;padding:18px 16px;',
      'border:1px solid rgba(255,255,255,.14);box-shadow:0 18px 42px rgba(0,0,0,.55);font-family:-apple-system,BlinkMacSystemFont,"Segoe UI",Roboto,sans-serif}',
      '.pr-pwa-mhead{display:flex;align-items:center;gap:11px;margin-bottom:12px}',
      '.pr-pwa-mhead img{width:46px;height:46px;border-radius:12px;border:2px solid #ff4d00}',
      '.pr-pwa-mhead h3{font-size:1rem;font-weight:900;line-height:1.2;margin:0}',
      '.pr-pwa-mhead p{font-size:.76rem;color:#94a3b8;margin:2px 0 0}',
      '.pr-pwa-steps{display:grid;gap:9px;margin:12px 0 15px}',
      '.pr-pwa-step{display:flex;align-items:center;gap:10px;background:rgba(255,255,255,.05);padding:10px 11px;border-radius:12px;font-size:.82rem;line-height:1.35}',
      '.pr-pwa-snum{width:25px;height:25px;border-radius:50%;background:linear-gradient(135deg,#ff4d00,#ff007a);color:#fff;font-weight:900;font-size:.76rem;display:flex;align-items:center;justify-content:center;flex-shrink:0}',
      '.pr-pwa-ok{width:100%;padding:11px;border-radius:12px;border:0;background:linear-gradient(135deg,#ff4d00,#ff007a);color:#fff;font-weight:800;font-size:.86rem;cursor:pointer}',
      'body{padding-bottom:74px}'
    ].join('');
    document.head.appendChild(st);
  }

  function buildModal(mode) {
    if (modalEl) modalEl.remove();
    modalEl = document.createElement('div');
    modalEl.className = 'pr-pwa-modal-bg';
    var stepsHtml =
      mode === 'ios'
        ? [
            '<div class="pr-pwa-step"><span class="pr-pwa-snum">1</span><span>Toque no botão <strong>Compartilhar</strong> <span style="display:inline-block;padding:1px 6px;border-radius:5px;background:rgba(255,255,255,.14);font-weight:800">↑</span> na barra do Safari.</span></div>',
            '<div class="pr-pwa-step"><span class="pr-pwa-snum">2</span><span>Role para baixo e toque em <strong>Adicionar à Tela de Início</strong> <span style="display:inline-block;padding:1px 6px;border-radius:5px;background:rgba(255,255,255,.14);font-weight:800">＋</span>.</span></div>',
            '<div class="pr-pwa-step"><span class="pr-pwa-snum">3</span><span>Confirme em <strong>Adicionar</strong> no topo direito para abrir as parciais em 1 toque!</span></div>'
          ].join('')
        : [
            '<div class="pr-pwa-step"><span class="pr-pwa-snum">1</span><span>Toque no menu <strong>⋮</strong> do navegador (ou no ícone de instalar na barra de endereço).</span></div>',
            '<div class="pr-pwa-step"><span class="pr-pwa-snum">2</span><span>Escolha <strong>Instalar aplicativo</strong> ou <strong>Adicionar à tela inicial</strong>.</span></div>',
            '<div class="pr-pwa-step"><span class="pr-pwa-snum">3</span><span>Pronto! O App <strong>Plantão Reality</strong> ficará salvo para votar em 1 toque.</span></div>'
          ].join('');

    modalEl.innerHTML =
      '<div class="pr-pwa-modal" role="dialog" aria-modal="true" aria-label="Instalar App Plantão Reality">' +
      '<div class="pr-pwa-mhead">' +
      '<img src="/icon-192.png" alt="Plantão Reality" />' +
      '<div><h3>📲 Instalar App Plantão Reality</h3><p>Acesso instantâneo às parciais sem ocupar memória</p></div>' +
      '</div>' +
      '<div class="pr-pwa-steps">' +
      stepsHtml +
      '</div>' +
      '<button type="button" class="pr-pwa-ok" id="prPwaModalClose">Entendi, vou adicionar!</button>' +
      '</div>';

    document.body.appendChild(modalEl);
    modalEl.addEventListener('click', function (e) {
      if (e.target === modalEl || e.target.id === 'prPwaModalClose') {
        modalEl.classList.remove('on');
      }
    });
  }

  function hideBar(persistKey) {
    if (barEl) {
      barEl.remove();
      barEl = null;
    }
    if (persistKey) {
      try {
        localStorage.setItem(persistKey, '1');
      } catch (_) {}
    }
  }

  function handleInstallClick() {
    if (deferredPrompt) {
      deferredPrompt.prompt();
      deferredPrompt.userChoice
        .then(function (choice) {
          deferredPrompt = null;
          if (choice && choice.outcome === 'accepted') {
            hideBar(INSTALLED_KEY);
          }
        })
        .catch(function () {});
      return;
    }
    buildModal(isIOS ? 'ios' : 'other');
    modalEl.classList.add('on');
  }

  function mountBar() {
    if (barEl || isStandalone()) return;
    injectStyles();
    barEl = document.createElement('aside');
    barEl.className = 'pr-pwa-bar';
    barEl.setAttribute('aria-label', 'Instalar aplicativo Plantão Reality');
    barEl.innerHTML =
      '<img class="pr-pwa-ico" src="/icon-192.png" alt="App Plantão Reality" />' +
      '<button type="button" class="pr-pwa-btn-main" id="prPwaMainTrigger">' +
      '<strong>📲 Instalar App Plantão Reality</strong>' +
      '<small>Parciais em 1 Toque na tela inicial</small>' +
      '</button>' +
      '<button type="button" class="pr-pwa-cta" id="prPwaCtaBtn">Instalar</button>' +
      '<button type="button" class="pr-pwa-close" id="prPwaDismissBtn" aria-label="Fechar">×</button>';

    document.body.appendChild(barEl);
    document.getElementById('prPwaMainTrigger').addEventListener('click', handleInstallClick);
    document.getElementById('prPwaCtaBtn').addEventListener('click', handleInstallClick);
    document.getElementById('prPwaDismissBtn').addEventListener('click', function (e) {
      e.stopPropagation();
      hideBar(DISMISS_KEY);
    });
  }

  window.addEventListener('beforeinstallprompt', function (e) {
    e.preventDefault();
    deferredPrompt = e;
    mountBar();
  });

  window.addEventListener('appinstalled', function () {
    deferredPrompt = null;
    hideBar(INSTALLED_KEY);
  });

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', mountBar);
  } else {
    mountBar();
  }
})();
