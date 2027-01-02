/**
 * Plantão Reality · Tab Attention Blinker (visibilitychange)
 * - Quando document.hidden === true: alterna document.title a cada 1.5s entre 2 frases chamativas
 *   e alterna o favicon para um SVG com bolinha vermelha de notificação "1".
 * - Quando o usuário volta para a aba: restaura título e favicon originais instantaneamente.
 */
(function () {
  var FRASES = [
    '(1) 🚨 VIRADA NA PARCIAL AGORA!',
    '(1) 👀 Volta pra ver quem assumiu!'
  ];

  var SVG_ALERT_1 =
    'data:image/svg+xml,' +
    encodeURIComponent(
      '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64">' +
        '<rect x="2" y="6" width="52" height="52" rx="16" fill="#121726" stroke="#ff4d00" stroke-width="4"/>' +
        '<ellipse cx="28" cy="32" rx="16" ry="11" fill="#ffffff"/>' +
        '<circle cx="28" cy="32" r="7" fill="#00b4d8"/>' +
        '<circle cx="28" cy="32" r="3.2" fill="#090d16"/>' +
        '<circle cx="25.5" cy="29.5" r="1.6" fill="#ffffff"/>' +
        '<circle cx="48" cy="16" r="15" fill="#ef4444" stroke="#ffffff" stroke-width="3"/>' +
        '<text x="48" y="22" text-anchor="middle" font-family="Arial,Helvetica,sans-serif" font-weight="900" font-size="19" fill="#ffffff">1</text>' +
      '</svg>'
    );

  var origTitle = document.title;
  var iconEl = document.querySelector('link[rel*="icon"]');
  if (!iconEl) {
    iconEl = document.createElement('link');
    iconEl.rel = 'icon';
    iconEl.href = '/logo-termometro-27.jpg';
    document.head.appendChild(iconEl);
  }
  var origFavicon = iconEl.getAttribute('href') || '/logo-termometro-27.jpg';
  var origType = iconEl.getAttribute('type') || '';

  var timerId = null;
  var tick = 0;

  function setFavicon(href, isSvg) {
    if (!iconEl) return;
    iconEl.setAttribute('href', href);
    if (isSvg) {
      iconEl.setAttribute('type', 'image/svg+xml');
    } else if (origType) {
      iconEl.setAttribute('type', origType);
    } else {
      iconEl.removeAttribute('type');
    }
  }

  function iniciarBlinker() {
    if (timerId !== null) return;
    if (document.title && FRASES.indexOf(document.title) === -1) {
      origTitle = document.title;
    }
    tick = 0;
    document.title = FRASES[0];
    setFavicon(SVG_ALERT_1, true);

    timerId = window.setInterval(function () {
      tick = (tick + 1) % 2;
      document.title = FRASES[tick];
      setFavicon(tick === 0 ? SVG_ALERT_1 : origFavicon, tick === 0);
    }, 1500);
  }

  function pararBlinker() {
    if (timerId !== null) {
      window.clearInterval(timerId);
      timerId = null;
    }
    document.title = origTitle;
    setFavicon(origFavicon, false);
  }

  document.addEventListener('visibilitychange', function () {
    if (document.hidden) {
      iniciarBlinker();
    } else {
      pararBlinker();
    }
  });

  window.addEventListener('focus', function () {
    if (!document.hidden) pararBlinker();
  });
})();
