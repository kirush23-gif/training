(function(){
  // ===== 1. Иконки PNG и manifest для нормальной установки =====
  function generateIconDataURL(size){
    const c = document.createElement('canvas');
    c.width = size; c.height = size;
    const ctx = c.getContext('2d');
    ctx.fillStyle = '#f97316';
    if (ctx.roundRect) {
      ctx.beginPath();
      ctx.roundRect(0, 0, size, size, size * 0.22);
      ctx.fill();
    } else {
      ctx.fillRect(0, 0, size, size);
    }
    const s = size / 512;
    ctx.fillStyle = '#ffffff';
    const rects = [
      [106,216,40,80,10],
      [146,196,40,120,10],
      [186,246,140,20,2],
      [326,196,40,120,10],
      [366,216,40,80,10]
    ];
    rects.forEach(r => {
      ctx.beginPath();
      if (ctx.roundRect) ctx.roundRect(r[0]*s, r[1]*s, r[2]*s, r[3]*s, r[4]*s);
      else ctx.rect(r[0]*s, r[1]*s, r[2]*s, r[3]*s);
      ctx.fill();
    });
    return c.toDataURL('image/png');
  }

  function setupManifestAndIcons(){
    try {
      const icon192 = generateIconDataURL(192);
      const icon512 = generateIconDataURL(512);

      // Apple touch icon (PNG обязателен для iOS)
      let apple = document.querySelector('link[rel="apple-touch-icon"]');
      if (!apple) {
        apple = document.createElement('link');
        apple.rel = 'apple-touch-icon';
        document.head.appendChild(apple);
      }
      apple.href = icon192;

      // Динамический manifest с настоящими PNG 192 и 512
      const manifest = {
        id: './',
        name: 'Тренировки',
        short_name: 'Тренировки',
        description: 'Трекер тренировок и прогресса',
        lang: 'ru',
        start_url: './',
        scope: './',
        display: 'standalone',
        display_override: ['standalone', 'minimal-ui'],
        orientation: 'portrait',
        background_color: '#0a0a0f',
        theme_color: '#f97316',
        prefer_related_applications: false,
        icons: [
          { src: icon192, sizes: '192x192', type: 'image/png', purpose: 'any' },
          { src: icon512, sizes: '512x512', type: 'image/png', purpose: 'any maskable' }
        ]
      };
      const blob = new Blob([JSON.stringify(manifest)], { type: 'application/manifest+json' });
      const url = URL.createObjectURL(blob);
      const link = document.querySelector('link[rel="manifest"]');
      if (link) link.href = url;
    } catch (e) {
      console.warn('manifest setup failed', e);
    }
  }
  setupManifestAndIcons();

  // ===== 2. Мотивация дня — нажимаемая карточка =====
  let lastQuoteIdx = -1;
  function newQuote(showToast) {
    const qEl = document.getElementById('daily-quote');
    const aEl = document.getElementById('daily-author');
    if (!qEl || typeof QUOTES === 'undefined') return;
    let idx = Math.floor(Math.random() * QUOTES.length);
    if (idx === lastQuoteIdx && QUOTES.length > 1) idx = (idx + 1) % QUOTES.length;
    lastQuoteIdx = idx;
    const q = QUOTES[idx];
    qEl.style.transition = 'opacity .18s';
    qEl.style.opacity = '0';
    aEl.style.opacity = '0';
    setTimeout(() => {
      qEl.textContent = '«' + q.text + '»';
      aEl.textContent = '— ' + q.author;
      qEl.style.opacity = '1';
      aEl.style.opacity = '1';
    }, 180);
    if (showToast) {
      if (typeof toast === 'function') toast('Новая цитата 🔄');
      if (navigator.vibrate) navigator.vibrate(15);
    }
  }
  window.cycleQuote = function(){ newQuote(true); };

  const origRenderDailyQuote = window.renderDailyQuote;
  window.renderDailyQuote = function(){
    if (typeof origRenderDailyQuote === 'function') origRenderDailyQuote();
    if (typeof dayIndex === 'function' && typeof QUOTES !== 'undefined') {
      lastQuoteIdx = dayIndex() % QUOTES.length;
    }
    patchDailyCard();
  };

  function patchDailyCard(){
    const card = document.querySelector('.daily-card');
    if (!card) return;
    card.style.cursor = 'pointer';
    card.onclick = function(){ window.cycleQuote(); };
    const lbl = card.querySelector('.daily-label');
    if (lbl && !lbl.dataset.patched) {
      lbl.dataset.patched = '1';
      lbl.innerHTML = 'Мотивация дня <span style="font-size:10px;opacity:.8;text-transform:none;letter-spacing:0;font-weight:600">нажми, чтобы сменить 🔄</span>';
      lbl.style.display = 'flex';
      lbl.style.justifyContent = 'space-between';
      lbl.style.alignItems = 'center';
      lbl.style.gap = '8px';
    }
  }

  // ===== 3. Установка приложения =====
  let deferredPromptLocal = null;
  window.addEventListener('beforeinstallprompt', function(e){
    e.preventDefault();
    deferredPromptLocal = e;
    const btn = document.getElementById('install-btn');
    if (btn && !isStandalone()) btn.style.display = 'flex';
  });
  window.addEventListener('appinstalled', function(){
    deferredPromptLocal = null;
    if (typeof toast === 'function') toast('Приложение установлено! 🎉');
  });

  function isStandalone(){
    return window.matchMedia('(display-mode: standalone)').matches || window.navigator.standalone === true;
  }

  function ensureInstallOverlay(){
    if (document.getElementById('install-overlay')) return;
    const ov = document.createElement('div');
    ov.id = 'install-overlay';
    ov.className = 'overlay';
    ov.innerHTML = '<div class="rest-box" style="text-align:left;max-width:360px">' +
      '<div class="rest-title" style="text-align:center">Установка приложения</div>' +
      '<div style="font-size:15px;font-weight:800;margin-bottom:14px;text-align:center">Как добавить на телефон 📲</div>' +
      '<div id="install-steps"></div>' +
      '<div class="rest-actions" style="margin-top:18px">' +
      '<button onclick="closeInstallOverlay()" class="primary">Понятно</button>' +
      '</div></div>';
    document.body.appendChild(ov);
  }

  window.closeInstallOverlay = function(){
    const ov = document.getElementById('install-overlay');
    if (ov) ov.classList.remove('show');
  };

  window.installApp = function(){
    if (deferredPromptLocal) {
      deferredPromptLocal.prompt();
      deferredPromptLocal.userChoice.then(function(r){
        if (r && r.outcome === 'accepted' && typeof toast === 'function') toast('Устанавливаю...');
        deferredPromptLocal = null;
      });
      return;
    }
    ensureInstallOverlay();
    const steps = document.getElementById('install-steps');
    const ua = navigator.userAgent || '';
    const isIOS = /iPad|iPhone|iPod/.test(ua) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
    const isAndroid = /Android/i.test(ua);
    let html = '';
    if (isIOS) {
      html = '<div style="background:var(--bg-2);border-radius:12px;padding:14px;font-size:13.5px;line-height:1.6">' +
        '<b>На iPhone (Safari):</b><br>' +
        '1. Нажми кнопку <b>«Поделиться»</b> (квадрат со стрелкой вверх внизу).<br>' +
        '2. Прокрути и выбери <b>«На экран "Домой"»</b>.<br>' +
        '3. Нажми <b>«Добавить»</b> в правом верхнем углу.<br>' +
        'Готово! Иконка появится на рабочем столе.</div>';
    } else if (isAndroid) {
      html = '<div style="background:var(--bg-2);border-radius:12px;padding:14px;font-size:13.5px;line-height:1.6">' +
        '<b>На Android (Chrome):</b><br>' +
        '1. Нажми <b>⋮ (три точки)</b> в правом верхнем углу браузера.<br>' +
        '2. Выбери <b>«Добавить на главный экран»</b> или <b>«Установить приложение»</b>.<br>' +
        '3. Подтверди <b>«Добавить» / «Установить»</b>.<br>' +
        'Готово! Приложение откроется на весь экран без адресной строки.</div>';
    } else {
      html = '<div style="background:var(--bg-2);border-radius:12px;padding:14px;font-size:13.5px;line-height:1.6">' +
        '<b>На компьютере:</b> в адресной строке браузера нажми значок установки или меню → «Установить приложение».</div>';
    }
    steps.innerHTML = html;
    document.getElementById('install-overlay').classList.add('show');
  };

  window.dismissInstallCard = function(){
    try { localStorage.setItem('install_card_dismissed', '1'); } catch(e) {}
    const c = document.getElementById('home-install-card');
    if (c) c.remove();
  };

  function ensureHomeInstallCard(){
    if (isStandalone()) return;
    let dismissed = false;
    try { dismissed = localStorage.getItem('install_card_dismissed') === '1'; } catch(e) {}
    if (dismissed) return;
    if (document.getElementById('home-install-card')) return;
    const home = document.getElementById('view-home');
    if (!home) return;
    const stats = home.querySelector('.stats-row');
    if (!stats) return;
    const card = document.createElement('div');
    card.id = 'home-install-card';
    card.style.cssText = 'display:flex;align-items:center;gap:12px;background:linear-gradient(135deg,var(--bg-1),color-mix(in srgb,var(--accent) 10%,var(--bg-1)));border:1px solid color-mix(in srgb,var(--accent) 35%,var(--border));border-radius:14px;padding:12px 14px;margin-bottom:14px';
    card.innerHTML = '<div style="font-size:22px">📲</div>' +
      '<div style="flex:1;min-width:0"><div style="font-weight:700;font-size:13.5px">Добавить на телефон</div><div style="font-size:11.5px;color:var(--text-3);margin-top:2px">Иконка на экране, как приложение</div></div>' +
      '<button onclick="installApp()" style="background:var(--accent);border:none;color:#fff;border-radius:10px;padding:9px 13px;font-weight:700;font-size:12.5px;font-family:inherit;cursor:pointer;flex-shrink:0">Установить</button>' +
      '<button onclick="dismissInstallCard()" style="background:none;border:none;color:var(--text-3);font-size:18px;cursor:pointer;padding:4px;line-height:1">×</button>';
    stats.parentNode.insertBefore(card, stats.nextSibling);
  }

  const origRenderHome = window.renderHome;
  window.renderHome = function(){
    if (typeof origRenderHome === 'function') origRenderHome();
    const btn = document.getElementById('install-btn');
    if (btn) {
      btn.style.display = isStandalone() ? 'none' : 'flex';
      const lbl = btn.querySelector('.lbl');
      if (lbl) lbl.textContent = 'Установить на телефон';
    }
    patchDailyCard();
    ensureHomeInstallCard();
  };

  function afterInit(){
    const btn = document.getElementById('install-btn');
    if (btn) {
      btn.style.display = isStandalone() ? 'none' : 'flex';
      const lbl = btn.querySelector('.lbl');
      if (lbl) lbl.textContent = 'Установить на телефон';
    }
    patchDailyCard();
    ensureHomeInstallCard();
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', function(){ setTimeout(afterInit, 150); });
  } else {
    setTimeout(afterInit, 150);
  }
})();
