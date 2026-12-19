/* One-Stop Media Studio — UI */
(function () {
  'use strict';
  var Core = window.MediaCore, I18n = window.MediaI18n, Engine = window.MediaEngine;
  var t = I18n.t;
  var $ = function (s, r) { return (r || document).querySelector(s); };
  var $$ = function (s, r) { return Array.prototype.slice.call((r || document).querySelectorAll(s)); };
  function esc(s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); }
  function toast(msg) { var el = $('#toast'); el.textContent = msg; el.hidden = false; clearTimeout(toast._h); toast._h = setTimeout(function () { el.hidden = true; }, 3400); }

  /* ---------- storage ---------- */
  function loadJSON(key, fallback, store) {
    try { var v = (store || localStorage).getItem(key); return v ? JSON.parse(v) : fallback; } catch (e) { return fallback; }
  }
  function saveJSON(key, val, store) {
    try { (store || localStorage).setItem(key, JSON.stringify(val)); return true; }
    catch (e) { toast(t('ui.storageFull')); return false; }
  }
  var settings = Object.assign({ fontScale: 1, contrast: false, reduceMotion: false, sen: false, ageMode: 'adult', mode: 'simple', onboarded: false, keySlots: Core.DEFAULT_KEY_SLOTS },
    loadJSON('oms-settings', {}));
  var projects = loadJSON('oms-projects', []);
  var currentId = loadJSON('oms-current', null);
  function project() { return projects.filter(function (p) { return p.id === currentId; })[0] || null; }
  /* Heavy media (image/audio data URLs) live in IndexedDB; localStorage keeps
     metadata + settings only, so many images do not blow the quota.
     Old projects with inline media migrate automatically on load. */
  var idb = null, idbFailed = false;
  function openIdb() {
    return new Promise(function (resolve) {
      if (!('indexedDB' in window)) { idbFailed = true; resolve(null); return; }
      var req = indexedDB.open('one-stop-media-studio', 1);
      req.onupgradeneeded = function () { req.result.createObjectStore('media'); };
      req.onsuccess = function () { idb = req.result; resolve(idb); };
      req.onerror = function () { idbFailed = true; resolve(null); };
    });
  }
  function idbPutAll(media) {
    return new Promise(function (resolve) {
      if (!idb || !Object.keys(media).length) { resolve(!!idb); return; }
      try {
        var tx = idb.transaction('media', 'readwrite'), store = tx.objectStore('media');
        Object.keys(media).forEach(function (k) { store.put(media[k], k); });
        tx.oncomplete = function () { resolve(true); };
        tx.onerror = function () { resolve(false); };
      } catch (e) { resolve(false); }
    });
  }
  function idbGetAll() {
    return new Promise(function (resolve) {
      if (!idb) { resolve({}); return; }
      try {
        var store = idb.transaction('media', 'readonly').objectStore('media');
        var keysReq = store.getAllKeys(), valsReq = store.getAll();
        valsReq.onsuccess = function () {
          var out = {};
          (keysReq.result || []).forEach(function (k, i) { out[k] = valsReq.result[i]; });
          resolve(out);
        };
        valsReq.onerror = function () { resolve({}); };
      } catch (e) { resolve({}); }
    });
  }
  function saveProjects() {
    projects.forEach(function (p) { p.updatedAt = new Date().toISOString(); });
    saveJSON('oms-current', currentId);
    if (idbFailed || !idb) { saveJSON('oms-projects', projects); return; }
    var metas = [], allMedia = {};
    projects.forEach(function (p) {
      var split = Core.splitProjectMedia(p);
      metas.push(split.meta);
      Object.keys(split.media).forEach(function (k) { allMedia[k] = split.media[k]; });
    });
    idbPutAll(allMedia).then(function (ok) {
      if (ok) saveJSON('oms-projects', metas);
      else { saveJSON('oms-projects', projects); toast(t('storage.idbFail')); }
    });
  }
  function migrateMedia() {
    var hadInline = projects.some(function (p) { return Core.projectHasInlineMedia(p); });
    return openIdb().then(function () {
      if (idbFailed) { if (hadInline) toast(t('storage.idbFail')); return; }
      return idbGetAll().then(function (media) {
        projects = projects.map(function (p) { return Core.mergeProjectMedia(p, media); });
        if (hadInline) { saveProjects(); toast(t('storage.migrated')); }
        render();
      });
    });
  }
  function saveSettings() { saveJSON('oms-settings', settings); applySettings(); }
  function applySettings() {
    document.body.classList.toggle('font-lg', settings.fontScale === 2 || settings.ageMode === 'elder');
    document.body.classList.toggle('font-xl', settings.fontScale === 3);
    document.body.classList.toggle('contrast', !!settings.contrast || settings.ageMode === 'elder');
    document.body.classList.toggle('reduce-motion', !!settings.reduceMotion || settings.sen);
    document.body.classList.toggle('sen', !!settings.sen);
    $('#modeSimple').setAttribute('aria-pressed', settings.mode === 'simple');
    $('#modeAdvanced').setAttribute('aria-pressed', settings.mode === 'advanced');
    $('#modeSimple').textContent = t('mode.simple'); $('#modeAdvanced').textContent = t('mode.advanced');
    $('#brandName').textContent = t('app.title'); $('#brandTag').textContent = t('app.tagline');
    document.title = t('app.title');
    var banner = $('#ageBanner');
    if (settings.ageMode === 'child') { banner.hidden = false; banner.textContent = t('child.hidden'); }
    else if (settings.ageMode === 'elder') { banner.hidden = false; banner.textContent = t('elder.tip'); }
    else banner.hidden = true;
  }
  function isChild() { return settings.ageMode === 'child' || (project() && project().ageMode === 'child'); }
  function advanced() { return settings.mode === 'advanced' && !isChild(); }
  /* ---------- API keys (browser only) ---------- */
  var keys = [];
  (function loadKeys() {
    var remembered = loadJSON('oms-keys-remember', []);
    var session = loadJSON('oms-keys-session', [], sessionStorage);
    var seen = {};
    remembered.concat(session).forEach(function (k) { if (!seen[k.id]) { seen[k.id] = 1; keys.push(k); } });
    keys = keys.slice(0, Core.MAX_KEYS);
  })();
  function saveKeys() {
    saveJSON('oms-keys-remember', keys.filter(function (k) { return k.remember; }));
    saveJSON('oms-keys-session', keys.filter(function (k) { return !k.remember; }), sessionStorage);
  }
  function keySlots() { return Core.keySlotInfo(keys, settings.keySlots); }
  function keyForRole(role, task) {
    var p = project();
    if (task && p && p.routing && p.routing[task]) {
      var chosen = keys.filter(function (k) { return k.id === p.routing[task] && k.enabled !== false; })[0];
      if (chosen) return chosen;
    }
    return keys.filter(function (k) { return Core.keyRoles(k).indexOf(role) >= 0 && k.enabled !== false; })[0] ||
           keys.filter(function (k) { return Core.keyRoles(k).indexOf('通用') >= 0 && k.enabled !== false; })[0] || null;
  }
  function validateOrToast(entry) {
    var errors = Core.validateKeyEntry(entry, keys, settings.keySlots);
    return errors.map(function (e) { return e === 'slots-full' ? t('keys.slotsFull') : e; });
  }
  function aiErrorHtml(err) {
    var c = Core.classifyApiError(err && err.status, err && err.message);
    return '<div class="notice">' + esc(t(c.messageKey)) + '</div>';
  }
  function httpError(r) {
    return r.text().catch(function () { return ''; }).then(function (txt) {
      var e = new Error('HTTP ' + r.status + ' ' + String(txt).slice(0, 200));
      e.status = r.status; throw e;
    });
  }
  function aiChat(role, prompt) {
    var k = keyForRole(role, role === '編劇' ? 'script' : null);
    if (!k) return Promise.reject(new Error('no-key'));
    return fetch(k.baseUrl.replace(/\/$/, '') + '/chat/completions', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'Authorization': 'Bearer ' + (k.key || 'local') },
      body: JSON.stringify({ model: k.chatModel || k.model, messages: [{ role: 'user', content: prompt }], temperature: 0.7 })
    }).then(function (r) {
      if (!r.ok) return httpError(r);
      return r.json();
    }).then(function (j) { return j.choices[0].message.content; });
  }
  function aiImage(prompt, aspect) {
    var k = keyForRole('畫面生成', 'image');
    if (!k) return Promise.reject(new Error('no-key'));
    /* ComfyUI / AUTOMATIC1111 use their own workflow APIs, not the OpenAI
       images endpoint: fail honestly and keep the local illustration. */
    if (k.provider === 'comfyui' || k.provider === 'a1111')
      return Promise.reject(new Error('local-image-workflow'));
    var size = aspect === '9:16' ? '1024x1536' : aspect === '16:9' ? '1536x1024' : '1024x1024';
    return fetch(k.baseUrl.replace(/\/$/, '') + '/images/generations', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'Authorization': 'Bearer ' + (k.key || 'local') },
      body: JSON.stringify({ model: k.imageModel || k.model, prompt: prompt, size: size, n: 1 })
    }).then(function (r) {
      if (!r.ok) return httpError(r);
      return r.json();
    }).then(function (j) {
      var d = j.data && j.data[0];
      if (!d) throw new Error('empty');
      return d.b64_json ? 'data:image/png;base64,' + d.b64_json : d.url;
    });
  }

  /* Stock search with the user's own free key (Pexels/Pixabay). Results link
     to the official page so licence + download stay with the provider;
     nothing is embedded or shared by this studio. */
  function stockSearch(p, query) {
    var k = keyForRole('素材');
    if (!k || !k.key) return Promise.reject(new Error('no-stock-key'));
    var isPhoto = p.outputType === 'image';
    var q = encodeURIComponent(query);
    if (k.provider === 'pixabay') {
      var url = 'https://pixabay.com/api/' + (isPhoto ? '' : 'videos/') +
        '?key=' + encodeURIComponent(k.key) + '&q=' + q + '&per_page=6&safesearch=true';
      return fetch(url).then(function (r) { if (!r.ok) return httpError(r); return r.json(); })
        .then(function (j) {
          return (j.hits || []).map(function (h) {
            return { source: 'Pixabay', author: h.user || '', pageUrl: h.pageURL,
                     thumb: h.webformatURL || h.previewURL || (h.videos && h.videos.tiny && h.videos.tiny.thumbnail) || '' };
          });
        });
    }
    /* Pexels (default stock provider) */
    var purl = 'https://api.pexels.com/' + (isPhoto ? 'v1/search' : 'videos/search') +
      '?query=' + q + '&per_page=6';
    return fetch(purl, { headers: { 'Authorization': k.key } })
      .then(function (r) { if (!r.ok) return httpError(r); return r.json(); })
      .then(function (j) {
        if (isPhoto) return (j.photos || []).map(function (ph) {
          return { source: 'Pexels', author: ph.photographer || '', pageUrl: ph.url,
                   thumb: ph.src && (ph.src.medium || ph.src.small) || '' };
        });
        return (j.videos || []).map(function (v) {
          return { source: 'Pexels', author: (v.user && v.user.name) || '', pageUrl: v.url, thumb: v.image || '' };
        });
      });
  }

  /* ---------- speech ---------- */
  function speak(text) {
    if (!('speechSynthesis' in window)) { toast(t('error.noVoice')); return; }
    speechSynthesis.cancel();
    var u = new SpeechSynthesisUtterance(text);
    u.lang = I18n.getLang() === 'en' ? 'en-US' : I18n.getLang() === 'zh-Hans' ? 'zh-CN' : 'zh-HK';
    /* Narration voice preset (simple-mode cards in the audio step). */
    var p = project();
    var preset = Core.voicePresetById(p && p.settings && p.settings.voicePreset);
    u.rate = settings.ageMode === 'elder' ? Math.min(preset.rate, 0.85) : preset.rate;
    u.pitch = preset.pitch;
    speechSynthesis.speak(u);
  }
  function listen(onText) {
    var SR = window.SpeechRecognition || window.webkitSpeechRecognition;
    if (!SR) { toast(t('error.noVoice')); return; }
    var rec = new SR();
    rec.lang = I18n.getLang() === 'en' ? 'en-US' : I18n.getLang() === 'zh-Hans' ? 'zh-CN' : 'zh-HK';
    rec.interimResults = false;
    rec.onresult = function (e) { onText(e.results[0][0].transcript); };
    rec.onerror = function () { toast(t('error.noVoice')); };
    toast('🎙️ …');
    rec.start();
  }

  /* ---------- navigation ---------- */
  var view = 'home';
  var studioStep = 0;
  function navItems() {
    var items = [
      { id: 'home', label: '🏠 ' + t('nav.home') },
      { id: 'studio', label: '🎬 ' + t('nav.create') },
      { id: 'ideas', label: '💡 ' + t('nav.ideas') },
      { id: 'projects', label: '📁 ' + t('nav.projects') }
    ];
    if (!isChild()) items.push({ id: 'resources', label: '🧭 ' + t('nav.resources') });
    if (!isChild()) items.push({ id: 'keys', label: '🔑 ' + t('nav.keys') });
    items.push({ id: 'settings', label: '⚙️ ' + t('nav.settings') });
    return items;
  }
  function renderNav() {
    $('#mainNav').innerHTML = navItems().map(function (n) {
      return '<button type="button" data-nav="' + n.id + '"' + (view === n.id ? ' aria-current="page"' : '') + '>' + esc(n.label) + '</button>';
    }).join('');
    $$('#mainNav [data-nav]').forEach(function (b) {
      b.addEventListener('click', function () { view = b.dataset.nav; render(); });
    });
  }
  function render() {
    applySettings(); renderNav();
    var main = $('#main');
    if (view === 'home') main.innerHTML = viewHome(), bindHome();
    else if (view === 'wizard') main.innerHTML = viewWizard(), bindWizard();
    else if (view === 'studio') main.innerHTML = viewStudio(), bindStudio();
    else if (view === 'ideas') main.innerHTML = viewIdeas(), bindIdeas();
    else if (view === 'projects') main.innerHTML = viewProjects(), bindProjects();
    else if (view === 'resources') main.innerHTML = viewResources(), bindResources();
    else if (view === 'keys') main.innerHTML = viewKeys(), bindKeys();
    else if (view === 'agent') main.innerHTML = viewAgent(), bindAgent();
    else if (view === 'settings') main.innerHTML = viewSettings(), bindSettings();
    window.scrollTo(0, 0);
  }

  /* ---------- home ---------- */
  function viewHome() {
    var p = project();
    return '<h1>' + esc(t('home.welcome')) + '</h1>' +
      '<div class="grid cols3">' + Core.OUTPUT_TYPES.map(function (o) {
        return '<button type="button" class="bigcard" data-output="' + o.id + '"><span class="icon">' + o.icon + '</span>' +
          '<span class="t">' + esc(outputLabel(o.id)) + '</span><span class="d">' + esc(o.desc) + '</span></button>';
      }).join('') + '</div>' +
      '<div class="card"><h2>🧭 ' + esc(t('home.guide')) + '</h2>' +
      t('ui.homeGuideDesc') +
      '<div class="btnrow"><button type="button" class="btn primary" id="startWizard">' + esc(t('home.guide')) + '</button>' +
      '<button type="button" class="btn warm" id="startOneClick">⚡ ' + esc(t('home.oneclick')) + '</button></div>' +
      '<p class="muted small">' + esc(t('home.oneclickDesc')) + '</p></div>' +
      (p ? '<div class="card"><h2>📁 ' + esc(p.name) + '</h2><p class="muted">' + esc(p.idea || '') + '</p>' +
        '<div class="btnrow"><button type="button" class="btn primary" id="continueProject">' + esc(t('common.keep')) + '</button></div></div>' : '') +
      '<div class="card"><h2>💡 ' + esc(t('nav.ideas')) + t('ui.homeIdeasDesc') +
      '<div class="btnrow"><button type="button" class="btn" id="goIdeas">' + esc(t('ideas.inspire')) + '</button></div></div>';
  }
  function outputLabel(id) {
    var map = { image: t('image.only'), video: t('video.make'), both: t('video.both') };
    return map[id] || id;
  }
  function bindHome() {
    $$('[data-output]').forEach(function (b) {
      b.addEventListener('click', function () { startWizard(b.dataset.output); });
    });
    $('#startWizard').addEventListener('click', function () { startWizard(); });
    $('#startOneClick').addEventListener('click', function () { startWizard('video', true); });
    var g = $('#goIdeas'); if (g) g.addEventListener('click', function () { view = 'ideas'; render(); });
    var c = $('#continueProject'); if (c) c.addEventListener('click', function () { view = 'studio'; render(); });
  }

  /* ---------- wizard (guided input) ---------- */
  var wiz = null;
  function startWizard(outputType, oneClick) {
    wiz = { step: 0, oneClick: !!oneClick, draft: Core.newProject({ ageMode: settings.ageMode, sen: settings.sen, mode: settings.mode }) };
    if (outputType) wiz.draft.outputType = outputType;
    view = 'wizard'; render();
  }
  var WIZ_STEPS = ['who', 'what', 'idea', 'style', 'details', 'key', 'confirm'];
  function viewWizard() {
    if (!wiz) return viewHome();
    var step = WIZ_STEPS[wiz.step], d = wiz.draft;
    var head = '<h1>🧭 ' + esc(t('wizard.title')) + ' <span class="muted small">(' + (wiz.step + 1) + '/' + WIZ_STEPS.length + ')</span></h1>' +
      '<div class="progress" aria-hidden="true"><i style="width:' + Math.round((wiz.step + 1) / WIZ_STEPS.length * 100) + '%"></i></div>';
    var body = '';
    if (step === 'who') {
      body = '<h2>' + esc(t('wizard.who')) + '</h2><p class="muted">' + esc(t('wizard.whoHelp')) + '</p><div class="grid cols2">' +
        Core.AGE_MODES.map(function (a) {
          return '<button type="button" class="bigcard" data-age="' + a.id + '" aria-pressed="' + (d.ageMode === a.id) + '">' +
            '<span class="t">' + esc(a.label) + '</span><span class="d">' + esc(a.desc) + '</span></button>';
        }).join('') + '</div>' +
        '<label class="field"><span><input type="checkbox" id="wizSen" style="width:auto" ' + (d.sen ? 'checked' : '') + '> ' + esc(t('settings.sen')) + '</span></label>';
    } else if (step === 'what') {
      body = '<h2>' + esc(t('wizard.what')) + '</h2><div class="grid cols3">' + Core.OUTPUT_TYPES.map(function (o) {
        return '<button type="button" class="bigcard" data-out="' + o.id + '" aria-pressed="' + (d.outputType === o.id) + '">' +
          '<span class="icon">' + o.icon + '</span><span class="t">' + esc(outputLabel(o.id)) + '</span><span class="d">' + esc(o.desc) + '</span></button>';
      }).join('') + '</div>';
    } else if (step === 'idea') {
      body = '<h2>' + esc(t('wizard.idea')) + '</h2><p class="muted">' + esc(t('wizard.ideaHelp')) + '</p>' +
        t('ui.wizIdeaPh') + esc(d.idea) + '</textarea></label>' +
        '<div class="btnrow"><button type="button" class="btn" id="wizVoice">🎙️ ' + esc(t('common.voice')) + '</button>' +
        '<button type="button" class="btn" id="wizExample">' + esc(t('common.example')) + '</button>' +
        '<button type="button" class="btn" id="wizInspire">🎴 ' + esc(t('ideas.draw')) + '</button>' +
        '<button type="button" class="btn" id="wizRead">🔊 ' + esc(t('common.read')) + '</button></div>' +
        '<div id="wizInspireOut"></div>';
    } else if (step === 'style') {
      body = '<h2>' + esc(t('wizard.style')) + '</h2><div class="grid cols2">' + Core.STYLES.map(function (s) {
        return '<button type="button" class="bigcard" data-style="' + s.id + '" aria-pressed="' + (d.brief.style === s.id) + '">' +
          '<span class="t">' + esc(s.label) + '</span><span class="d">' +
          s.palette.map(function (c) { return '<span style="display:inline-block;width:22px;height:22px;border-radius:50%;background:' + c + ';border:1px solid #999;margin-right:4px"></span>'; }).join('') +
          '</span></button>';
      }).join('') + '</div>';
    } else if (step === 'details') {
      body = '<h2>' + esc(t('wizard.details')) + '</h2>' +
        '<label class="field"><span>' + esc(t('field.purpose')) + '</span><select id="wizPurpose">' + Core.PURPOSES.map(function (p) {
          return '<option ' + (d.brief.purpose === p ? 'selected' : '') + '>' + esc(p) + '</option>'; }).join('') + '</select></label>' +
        '<label class="field"><span>' + esc(t('field.audience')) + '</span><input id="wizAudience" value="' + esc(d.brief.audience) + t('ui.wizAudiencePh') +
        (d.outputType !== 'image'
          ? '<label class="field"><span>' + esc(t('field.duration')) + '</span><select id="wizDuration">' +
            [15, 30, 60, 120, 180].map(function (s) { return '<option value="' + s + '"' + (d.brief.durationSec === s ? ' selected' : '') + '>' + s + t('ui.secOption'); }).join('') + '</select></label>'
          : '<label class="field"><span>' + esc(t('image.use')) + '</span><select id="wizImageUse">' +
            Core.IMAGE_USES.map(function (u) { return '<option value="' + u.id + '"' + (d.brief.imageUse === u.id ? ' selected' : '') + '>' + esc(u.label) + '</option>'; }).join('') + '</select></label>' +
            '<label class="field"><span>' + esc(t('image.count')) + '</span><input type="number" id="wizImageCount" min="1" max="12" value="' + d.brief.imageCount + '"></label>') +
        '<label class="field"><span>' + esc(t('field.aspect')) + '</span><select id="wizAspect">' + Core.ASPECTS.map(function (a) {
          return '<option value="' + a.id + '"' + (d.brief.aspect === a.id ? ' selected' : '') + '>' + esc(a.label) + '</option>'; }).join('') + '</select></label>';
    } else if (step === 'key') {
      body = '<h2>' + esc(t('wizard.key')) + '</h2><div class="notice">' + esc(t('wizard.keyHelp')) + '</div>' +
        (d.ageMode === 'child' ? '<p class="muted">' + esc(t('child.hidden')) + '</p>'
          : t('ui.keysNowPre') + keys.length + t('ui.keysNowPost') +
            '<div class="btnrow"><button type="button" class="btn warm" id="wizAgentGuide">' +
            esc(t('agent.start')) + '</button></div>' +
            '<p class="muted small">' + esc(t('agent.intro')) + '</p>');
    } else if (step === 'confirm') {
      body = '<h2>' + esc(t('wizard.confirm')) + '</h2><dl class="kv">' +
        '<dt>' + esc(t('field.whoUses')) + '</dt><dd>' + esc((Core.AGE_MODES.filter(function (a) { return a.id === d.ageMode; })[0] || {}).label || d.ageMode) + (d.sen ? t('ui.senSuffix') : '') + '</dd>' +
        t('ui.confirmWhat') + esc(outputLabel(d.outputType)) + '</dd>' +
        '<dt>' + esc(t('field.idea')) + '</dt><dd>' + esc(d.idea || t('ui.confirmIdeaEmpty')) + '</dd>' +
        '<dt>' + esc(t('field.style')) + '</dt><dd>' + esc(Core.styleById(d.brief.style).label) + '</dd>' +
        t('ui.confirmPurpose') + esc(d.brief.purpose) + '／' + esc(d.brief.audience) + '</dd>' +
        '<dt>' + esc(t('field.aspect')) + '</dt><dd>' + esc(d.brief.aspect) + '</dd></dl>' +
        '<label class="field"><span>' + esc(t('field.projectName')) + '</span><input id="wizName" value="' + esc(d.name === '未命名項目' ? (d.idea || '我的作品').slice(0, 24) : d.name) + '"></label>';
    }
    var foot = '<div class="btnrow">' +
      (wiz.step > 0 ? '<button type="button" class="btn" id="wizBack">← ' + esc(t('common.back')) + '</button>' : '') +
      '<button type="button" class="btn" id="wizHelp">❓ ' + esc(t('common.help')) + '</button>' +
      (step !== 'confirm' ? '<button type="button" class="btn" id="wizSkip">' + esc(t('common.skip')) + '</button>' +
        '<button type="button" class="btn primary" id="wizNext">' + esc(t('common.next')) + ' →</button>'
        : '<button type="button" class="btn primary" id="wizStart">🚀 ' + esc(t('common.start')) + '</button>') +
      '</div><div id="wizHelpOut"></div>';
    return head + '<div class="card">' + body + foot + '</div>';
  }
  function wizCollect() {
    var d = wiz.draft, step = WIZ_STEPS[wiz.step];
    if (step === 'who') { var s = $('#wizSen'); if (s) d.sen = s.checked; }
    if (step === 'idea') { var i = $('#wizIdea'); if (i) d.idea = i.value.trim(); }
    if (step === 'details') {
      d.brief.purpose = $('#wizPurpose').value;
      d.brief.audience = $('#wizAudience').value.trim() || '一般觀眾';
      d.brief.aspect = $('#wizAspect').value;
      var dur = $('#wizDuration'); if (dur) d.brief.durationSec = Number(dur.value);
      var iu = $('#wizImageUse'); if (iu) { d.brief.imageUse = iu.value; d.brief.imageCount = Core.clamp(Number($('#wizImageCount').value) || 1, 1, 12); }
    }
    if (step === 'confirm') { var n = $('#wizName'); if (n) d.name = n.value.trim() || '我的作品'; }
  }
  function bindWizard() {
    if (!wiz) return;
    var d = wiz.draft;
    $$('[data-age]').forEach(function (b) { b.addEventListener('click', function () { d.ageMode = b.dataset.age; wizCollect(); render(); }); });
    $$('[data-out]').forEach(function (b) { b.addEventListener('click', function () { d.outputType = b.dataset.out; render(); }); });
    $$('[data-style]').forEach(function (b) { b.addEventListener('click', function () { d.brief.style = b.dataset.style; render(); }); });
    var voice = $('#wizVoice'); if (voice) voice.addEventListener('click', function () { listen(function (txt) { $('#wizIdea').value = txt; }); });
    var ex = $('#wizExample'); if (ex) ex.addEventListener('click', function () { $('#wizIdea').value = '婆婆同孫女去海邊，學識分享同勇敢'; });
    var rd = $('#wizRead'); if (rd) rd.addEventListener('click', function () { speak(t('wizard.idea') + '。' + t('wizard.ideaHelp')); });
    var ins = $('#wizInspire'); if (ins) ins.addEventListener('click', function () {
      var cards = Core.drawInspiration();
      var idea = Core.inspirationToIdea(cards);
      $('#wizIdea').value = idea;
      $('#wizInspireOut').innerHTML = '<div class="notice">' + Object.keys(cards).map(function (k) { return esc(k) + '：' + esc(cards[k]); }).join('｜') + '</div>';
    });
    var wag = $('#wizAgentGuide');
    if (wag) wag.addEventListener('click', function () { wizCollect(); startAgentGuide({ returnTo: 'wizard' }); });
    $('#wizHelp').addEventListener('click', function () {
      var helps = {
        who: t('ui.helpWho'),
        what: t('ui.helpWhat'),
        idea: t('ui.helpIdea'),
        style: t('ui.helpStyle'),
        details: t('ui.helpDetails'),
        key: t('wizard.keyHelp'),
        confirm: t('ui.helpConfirm')
      };
      $('#wizHelpOut').innerHTML = '<div class="notice">' + esc(helps[WIZ_STEPS[wiz.step]]) + '</div>';
      speak(helps[WIZ_STEPS[wiz.step]]);
    });
    var back = $('#wizBack'); if (back) back.addEventListener('click', function () { wizCollect(); wiz.step--; render(); });
    var skip = $('#wizSkip'); if (skip) skip.addEventListener('click', function () { wizCollect(); wiz.step++; render(); });
    var next = $('#wizNext'); if (next) next.addEventListener('click', function () { wizCollect(); wiz.step++; render(); });
    var start = $('#wizStart'); if (start) start.addEventListener('click', function () {
      wizCollect();
      if (!d.idea) d.idea = '一個溫暖嘅小故事：主角學識勇敢同分享';
      settings.ageMode = d.ageMode; settings.sen = d.sen; saveSettings();
      projects.unshift(d); currentId = d.id; saveProjects();
      var oneClick = wiz.oneClick; wiz = null;
      buildProjectContent(d);
      view = 'studio'; studioStep = 0;
      render();
      if (oneClick && d.outputType !== 'image') oneClickRender();
      toast(t('common.saved'));
    });
  }
  function buildProjectContent(p) {
    p.characters = Core.defaultCharacters(p);
    if (p.outputType === 'image') {
      p.imageItems = Core.imageItemsFromIdea(p);
      p.imageItems.forEach(function (it) { genLocalImage(p, it); });
    } else {
      p.scenes = Core.generateScript(p);
      p.shots = Core.storyboardFromScenes(p);
      p.shots.forEach(function (s) { genLocalImage(p, s); });
      if (p.outputType === 'both') { p.imageItems = Core.imageItemsFromIdea(p); p.imageItems.forEach(function (it) { genLocalImage(p, it); }); }
    }
    saveProjects();
  }
  function genLocalImage(p, item) {
    item.imageData = Engine.generateImageDataUrl({
      style: p.brief.style, seed: item.seed, sceneType: item.sceneType, aspect: p.brief.aspect,
      text: item.text || '', filter: item.filter, brightness: item.brightness, contrast: item.contrast, saturate: item.saturate,
      coloring: p.brief.imageUse === 'coloring'
    });
    item.imageSource = 'local';
  }

  /* ---------- ideas workshop ---------- */
  var ideaTab = 'inspire', inspCards = null, inspLocked = {}, guidedAnswers = {}, guidedIdx = 0, scamperAnswers = {};
  function viewIdeas() {
    var p = project();
    var tabs = [['fragment', t('ideas.fragment')], ['inspire', t('ideas.inspire')], ['improve', t('ideas.improve')], ['library', t('ideas.library')]];
    var body = '<h1>💡 ' + esc(t('nav.ideas')) + t('ui.ideasIntro') +
      '<div class="steps" role="tablist">' + tabs.map(function (tb) {
        return '<button type="button" data-ideatab="' + tb[0] + '"' + (ideaTab === tb[0] ? ' aria-current="step"' : '') + '>' + esc(tb[1]) + '</button>';
      }).join('') + '</div>';
    if (ideaTab === 'inspire') {
      body += t('ui.inspireTitle') +
        t('ui.dailyTopic') + esc(Core.DAILY_TOPICS[new Date().getDate() % Core.DAILY_TOPICS.length]) +
        t('ui.constraint') + esc(Core.CONSTRAINTS[new Date().getDate() % Core.CONSTRAINTS.length]) + '</p>' +
        (inspCards ? '<div class="grid cols3">' + Object.keys(inspCards).map(function (cat) {
          return '<div class="shot"><strong>' + esc(cat) + '</strong><p>' + esc(inspCards[cat]) + '</p>' +
            '<button type="button" class="chip" data-lock="' + esc(cat) + '" aria-pressed="' + !!inspLocked[cat] + '">' +
            (inspLocked[cat] ? t('ui.locked') : '🔓 ' + esc(t('ideas.lock'))) + '</button></div>';
        }).join('') + '</div><div class="notice">' + esc(Core.inspirationToIdea(inspCards)) + '</div>' : t('ui.inspireHelp')) +
        '<div class="btnrow"><button type="button" class="btn primary" id="drawCards">🎴 ' + esc(t('ideas.draw')) + '</button>' +
        (inspCards ? '<button type="button" class="btn warm" id="useInsp">' + esc(t('ideas.useThis')) + '</button>' +
          t('ui.saveIdeaBtn') : '') + '</div></div>';
    } else if (ideaTab === 'fragment') {
      var q = Core.GUIDED_QUESTIONS[guidedIdx];
      body += t('ui.guidedTitle') + (guidedIdx + 1) + '/' + Core.GUIDED_QUESTIONS.length + ')</h2>';
      if (q) {
        body += '<p style="font-size:1.25rem;font-weight:700">' + esc(q.q) + '</p><p class="muted">' + esc(q.hint) + '</p>' +
          '<label class="field"><span class="sr-only">answer</span><input id="guidedAns" value="' + esc(guidedAnswers[q.id] || '') + t('ui.guidedPh') +
          '<div>' + q.examples.map(function (e) { return '<button type="button" class="chip" data-example="' + esc(e) + '">' + esc(e) + '</button>'; }).join('') + '</div>' +
          '<div class="btnrow"><button type="button" class="btn" id="guidedVoice">🎙️ ' + esc(t('common.voice')) + '</button>' +
          '<button type="button" class="btn" id="guidedRead">🔊 ' + esc(t('common.read')) + '</button>' +
          (guidedIdx > 0 ? '<button type="button" class="btn" id="guidedBack">' + esc(t('common.back')) + '</button>' : '') +
          '<button type="button" class="btn" id="guidedSkip">' + esc(t('common.skip')) + '</button>' +
          '<button type="button" class="btn primary" id="guidedNext">' + esc(t('common.next')) + '</button></div>';
      } else {
        var idea = Core.guidedToIdea(guidedAnswers);
        body += '<div class="notice">' + esc(idea || t('ui.guidedEmpty')) + '</div>' +
          t('ui.guidedRestart') +
          '<button type="button" class="btn warm" id="useGuided">' + esc(t('ideas.useThis')) + '</button>' +
          t('ui.saveGuidedBtn');
      }
      body += '</div>';
    } else if (ideaTab === 'improve') {
      body += t('ui.scamperTitle') +
        t('ui.scamperBase') + esc(p ? p.idea : '') + '</textarea></label>' +
        Core.SCAMPER.map(function (s) {
          return '<label class="field"><span>' + esc(s.label) + '：' + esc(s.q) + '</span>' +
            '<input data-scamper="' + s.id + '" value="' + esc(scamperAnswers[s.id] || '') + t('ui.optionalPh');
        }).join('') +
        t('ui.scamperMake');
    } else {
      var ideas = p ? (p.ideas || []) : loadJSON('oms-ideas', []);
      body += '<div class="card"><h2>📚 ' + esc(t('ideas.library')) + '（' + ideas.length + '）</h2>' +
        (ideas.length ? ideas.map(function (it, i) {
          return '<div class="shot"><p>' + esc(it.text) + '</p><p class="muted small">' +
            esc(it.tags || '') + t('ui.scoreLike') + (it.like || 3) + t('ui.scoreEasy') + (it.easy || 3) + t('ui.scoreFit') + (it.fit || 3) + '/5</p>' +
            '<div class="btnrow"><button type="button" class="btn primary" data-useidea="' + i + '">' + esc(t('ideas.useThis')) + '</button>' +
            '<button type="button" class="btn" data-mergeidea="' + i + t('ui.mergeNext') +
            '<button type="button" class="btn danger" data-delidea="' + i + '">' + esc(t('common.delete')) + '</button></div></div>';
        }).join('') : t('ui.ideasEmpty')) + '</div>';
    }
    if (advanced()) {
      body += t('ui.techniques') +
        t('ui.hookGen');
    }
    return body;
  }
  function ideaStore() {
    var p = project();
    if (p) { p.ideas = p.ideas || []; return { list: p.ideas, save: saveProjects }; }
    var list = loadJSON('oms-ideas', []);
    return { list: list, save: function () { saveJSON('oms-ideas', list); } };
  }
  function saveIdea(text) {
    if (!text) return;
    var store = ideaStore();
    store.list.unshift({ id: Core.uid('idea'), text: text, tags: '', like: 3, easy: 3, fit: 3, createdAt: new Date().toISOString() });
    store.save(); toast(t('ui.ideaSaved'));
  }
  function useIdea(text) {
    var p = project();
    if (!p) { startWizard(); wiz.draft.idea = text; wiz.step = 3; render(); return; }
    p.idea = text; p.ideaSource = '創意工坊';
    buildProjectContent(p);
    view = 'studio'; studioStep = 1; render(); toast(t('ui.ideaUsed'));
  }
  function bindIdeas() {
    $$('[data-ideatab]').forEach(function (b) { b.addEventListener('click', function () { ideaTab = b.dataset.ideatab; render(); }); });
    var draw = $('#drawCards'); if (draw) draw.addEventListener('click', function () { inspCards = Core.drawInspiration(null, inspLocked); render(); });
    $$('[data-lock]').forEach(function (b) { b.addEventListener('click', function () {
      var cat = b.dataset.lock;
      if (inspLocked[cat]) delete inspLocked[cat]; else inspLocked[cat] = inspCards[cat];
      render();
    }); });
    var ui = $('#useInsp'); if (ui) ui.addEventListener('click', function () { useIdea(Core.inspirationToIdea(inspCards)); });
    var si = $('#saveInsp'); if (si) si.addEventListener('click', function () { saveIdea(Core.inspirationToIdea(inspCards)); });
    $$('[data-example]').forEach(function (b) { b.addEventListener('click', function () { $('#guidedAns').value = b.dataset.example; }); });
    var gv = $('#guidedVoice'); if (gv) gv.addEventListener('click', function () { listen(function (txt) { $('#guidedAns').value = txt; }); });
    var gr = $('#guidedRead'); if (gr) gr.addEventListener('click', function () { var q = Core.GUIDED_QUESTIONS[guidedIdx]; if (q) speak(q.q + q.hint); });
    var gn = $('#guidedNext'); if (gn) gn.addEventListener('click', function () {
      var q = Core.GUIDED_QUESTIONS[guidedIdx]; guidedAnswers[q.id] = $('#guidedAns').value.trim(); guidedIdx++; render();
    });
    var gs = $('#guidedSkip'); if (gs) gs.addEventListener('click', function () { guidedIdx++; render(); });
    var gb = $('#guidedBack'); if (gb) gb.addEventListener('click', function () { guidedIdx--; render(); });
    var grs = $('#guidedRestart'); if (grs) grs.addEventListener('click', function () { guidedIdx = 0; guidedAnswers = {}; render(); });
    var ug = $('#useGuided'); if (ug) ug.addEventListener('click', function () { useIdea(Core.guidedToIdea(guidedAnswers)); });
    var sg = $('#saveGuided'); if (sg) sg.addEventListener('click', function () { saveIdea(Core.guidedToIdea(guidedAnswers)); });
    var sm = $('#scamperMake'); if (sm) sm.addEventListener('click', function () {
      $$('[data-scamper]').forEach(function (i) { scamperAnswers[i.dataset.scamper] = i.value.trim(); });
      var base = $('#scamperBase').value.trim();
      var extras = Core.SCAMPER.filter(function (s) { return scamperAnswers[s.id]; })
        .map(function (s) { return s.label + '：' + scamperAnswers[s.id]; }).join('；');
      var text = base + (extras ? t('ui.improvedVer') + extras + '）' : '');
      $('#scamperOut').innerHTML = '<div class="notice">' + esc(text) + '</div>' +
        '<div class="btnrow"><button type="button" class="btn warm" id="useScamper">' + esc(t('ideas.useThis')) + '</button>' +
        t('ui.saveScamperBtn');
      $('#useScamper').addEventListener('click', function () { useIdea(text); });
      $('#saveScamper').addEventListener('click', function () { saveIdea(text); });
    });
    $$('[data-useidea]').forEach(function (b) { b.addEventListener('click', function () { useIdea(ideaStore().list[Number(b.dataset.useidea)].text); }); });
    $$('[data-delidea]').forEach(function (b) { b.addEventListener('click', function () {
      var store = ideaStore(); store.list.splice(Number(b.dataset.delidea), 1); store.save(); render();
    }); });
    $$('[data-mergeidea]').forEach(function (b) { b.addEventListener('click', function () {
      var store = ideaStore(), i = Number(b.dataset.mergeidea);
      if (store.list[i + 1]) { store.list[i].text += ' ＋ ' + store.list[i + 1].text; store.list.splice(i + 1, 1); store.save(); render(); }
      else toast(t('ui.noMerge'));
    }); });
    var hook = $('#hookGen'); if (hook) hook.addEventListener('click', function () {
      var idea = (project() && project().idea) || t('ui.thisStory');
      $('#hookOut').innerHTML = t('ui.hook1') + esc(idea) + t('ui.hook2') + esc(idea.slice(0, 18)) + t('ui.fullVersion');
    });
  }

  /* ---------- studio ---------- */
  function studioSteps(p) {
    if (p.outputType === 'image') return [
      { id: 'brief', label: t('step.brief') }, { id: 'visuals', label: t('step.visuals') }, { id: 'export', label: t('step.export') }
    ];
    return [
      { id: 'brief', label: t('step.brief') }, { id: 'script', label: t('step.script') },
      { id: 'characters', label: t('step.characters') }, { id: 'storyboard', label: t('step.storyboard') },
      { id: 'visuals', label: t('step.visuals') }, { id: 'audio', label: t('step.audio') },
      { id: 'video', label: t('step.video') }, { id: 'export', label: t('step.export') }
    ];
  }
  function viewStudio() {
    var p = project();
    if (!p) return '<h1>' + esc(t('nav.create')) + t('ui.noProject') +
      '<div class="btnrow"><button type="button" class="btn primary" id="studioStart">' + esc(t('home.guide')) + '</button></div></div>';
    var steps = studioSteps(p);
    if (studioStep >= steps.length) studioStep = steps.length - 1;
    var missing = Core.missingGuidance(p);
    var head = '<h1>' + esc(p.name) + ' <span class="muted small">' + esc(outputLabel(p.outputType)) + ' · ' + esc(t('common.saved')) + '</span></h1>' +
      '<div class="steps">' + steps.map(function (s, i) {
        return '<button type="button" data-step="' + i + '"' + (i === studioStep ? ' aria-current="step"' : '') + '>' + (i + 1) + '. ' + esc(s.label) + '</button>';
      }).join('') + '</div>' +
      '<div class="btnrow"><button type="button" class="btn" data-switch-output="image">🖼️ ' + esc(t('image.only')) + '</button>' +
      t('ui.switchVideo') +
      t('ui.switchBoth') +
      (missing.length && steps[studioStep].id !== 'brief'
        ? t('ui.missingGuide') + esc(missing[0].q) +
          '<div class="btnrow">' + missing[0].examples.map(function (e) { return '<button type="button" class="chip" data-fill-missing="' + esc(e) + '">' + esc(e) + '</button>'; }).join('') + '</div></div>'
        : '');
    var body = '';
    var sid = steps[studioStep].id;
    if (sid === 'brief') body = stepBrief(p);
    else if (sid === 'script') body = stepScript(p);
    else if (sid === 'characters') body = stepCharacters(p);
    else if (sid === 'storyboard') body = stepStoryboard(p);
    else if (sid === 'visuals') body = stepVisuals(p);
    else if (sid === 'audio') body = stepAudio(p);
    else if (sid === 'video') body = stepVideo(p);
    else if (sid === 'export') body = stepExport(p);
    var foot = '<div class="btnrow">' +
      (studioStep > 0 ? '<button type="button" class="btn" id="stepBack">← ' + esc(t('common.back')) + '</button>' : '') +
      (studioStep < steps.length - 1 ? '<button type="button" class="btn primary" id="stepNext">' + esc(t('common.keep')) + ' →</button>' : '') +
      '</div>';
    return head + body + foot;
  }
  function stepBrief(p) {
    return '<div class="card"><h2>' + esc(t('step.brief')) + '</h2>' +
      '<label class="field"><span>' + esc(t('field.projectName')) + '</span><input id="pName" value="' + esc(p.name) + '"></label>' +
      '<label class="field"><span>' + esc(t('field.idea')) + '</span><textarea id="pIdea">' + esc(p.idea) + '</textarea></label>' +
      '<div class="btnrow"><button type="button" class="btn" id="ideaVoice">🎙️ ' + esc(t('common.voice')) + '</button>' +
      '<button type="button" class="btn" id="goWorkshop">💡 ' + esc(t('nav.ideas')) + '</button></div>' +
      '<label class="field"><span>' + esc(t('field.purpose')) + '</span><select id="pPurpose">' + Core.PURPOSES.map(function (x) {
        return '<option ' + (p.brief.purpose === x ? 'selected' : '') + '>' + esc(x) + '</option>'; }).join('') + '</select></label>' +
      '<label class="field"><span>' + esc(t('field.audience')) + '</span><input id="pAudience" value="' + esc(p.brief.audience) + '"></label>' +
      (p.outputType !== 'image'
        ? '<label class="field"><span>' + esc(t('field.durationSec')) + '</span><input type="number" id="pDuration" min="10" max="600" value="' + p.brief.durationSec + '"></label>'
        : '<label class="field"><span>' + esc(t('image.use')) + '</span><select id="pImageUse">' + Core.IMAGE_USES.map(function (u) {
            return '<option value="' + u.id + '"' + (p.brief.imageUse === u.id ? ' selected' : '') + '>' + esc(u.label) + '</option>'; }).join('') + '</select></label>' +
          '<label class="field"><span>' + esc(t('image.count')) + '</span><input type="number" id="pImageCount" min="1" max="12" value="' + p.brief.imageCount + '"></label>') +
      '<label class="field"><span>' + esc(t('field.style')) + '</span><select id="pStyle">' + Core.STYLES.map(function (s) {
        return '<option value="' + s.id + '"' + (p.brief.style === s.id ? ' selected' : '') + '>' + esc(s.label) + '</option>'; }).join('') + '</select></label>' +
      '<label class="field"><span>' + esc(t('field.aspect')) + '</span><select id="pAspect">' + Core.ASPECTS.map(function (a) {
        return '<option value="' + a.id + '"' + (p.brief.aspect === a.id ? ' selected' : '') + '>' + esc(a.label) + '</option>'; }).join('') + '</select></label>' +
      t('ui.rebuild') +
      (p.outputType !== 'image' ? '<button type="button" class="btn warm" id="oneClickBtn">⚡ ' + esc(t('home.oneclick')) + '</button>' : '') + '</div></div>';
  }
  function stepScript(p) {
    return '<div class="card"><h2>' + esc(t('step.script')) + '</h2>' +
      t('ui.scriptNote') + Core.fmtTime(Core.totalDuration(p.scenes)) +
      t('ui.targetPre') + Core.fmtTime(p.brief.durationSec) + '）。</p>' +
      p.scenes.map(function (s, i) {
        return '<div class="shot"><strong>' + esc(s.title) + '</strong>' +
          '<label class="field"><span>' + esc(t('field.sceneDesc')) + '</span><textarea data-scene-desc="' + i + '">' + esc(s.desc) + '</textarea></label>' +
          '<label class="field"><span>' + esc(t('field.narration')) + '</span><textarea data-scene-narr="' + i + '">' + esc(s.narration) + '</textarea></label>' +
          '<label class="field"><span>' + esc(t('field.seconds')) + '</span><input type="number" min="2" max="60" data-scene-dur="' + i + '" value="' + s.durationSec + '"></label>' +
          '<div class="btnrow"><button type="button" class="btn" data-speak-scene="' + i + '">🔊 ' + esc(t('common.read')) + '</button>' +
          '<button type="button" class="btn" data-del-scene="' + i + '">' + esc(t('common.delete')) + '</button></div></div>';
      }).join('') +
      t('ui.addScene') +
      '<button type="button" class="btn" id="regenScript">' + esc(t('common.regen')) + t('ui.wholeScript') +
      (!isChild() ? t('ui.aiScript') : '') + '</div>' +
      '<div id="aiScriptOut"></div></div>';
  }
  function stepCharacters(p) {
    return '<div class="card"><h2>' + esc(t('step.characters')) + '</h2>' +
      t('ui.charNote') + esc(Core.styleById(p.brief.style).label) + '</p>' +
      p.characters.map(function (c, i) {
        return '<div class="shot"><label class="field"><span>' + esc(t('field.charName')) + '</span><input data-char-name="' + i + '" value="' + esc(c.name) + '"></label>' +
          '<label class="field"><span>' + esc(t('field.charLook')) + '</span><textarea data-char-look="' + i + '">' + esc(c.look) + '</textarea></label>' +
          (advanced() ? '<label class="field"><span>' + esc(t('field.charToken')) + '</span><textarea data-char-token="' + i + '">' + esc(c.token) + '</textarea></label>' : '') +
          '</div>';
      }).join('') +
      t('ui.addChar') +
      t('ui.applyChars');
  }
  function stepStoryboard(p) {
    return '<div class="card"><h2>' + esc(t('step.storyboard')) + '</h2>' +
      t('ui.shotsTotalPre') + p.shots.length + t('ui.shotsTotalMid') + Core.fmtTime(Core.totalDuration(p.shots)) + '。</p>' +
      (advanced() ? '<div class="timeline">' + p.shots.map(function (s, i) {
        return '<div class="segbar" style="flex-grow:' + s.durationSec + t('ui.shotShort') + (i + 1) + '<br>' + s.durationSec + 's</div>';
      }).join('') + '</div>' : '') +
      p.shots.map(function (s, i) {
        var recs = Core.recommendPlatforms(s, p);
        return t('ui.shotPre') + (i + 1) + '｜' + esc(s.title) + '</strong>' +
          (s.imageData ? t('ui.storyboardAlt') + s.imageData + '">' : '') +
          '<label class="field"><span>' + esc(t('field.shotDesc')) + '</span><textarea data-shot-desc="' + i + '">' + esc(s.desc) + '</textarea></label>' +
          '<label class="field"><span>' + esc(t('field.subtitle')) + '</span><input data-shot-sub="' + i + '" value="' + esc(s.subtitle) + '"></label>' +
          '<label class="field"><span>' + esc(t('field.seconds')) + '</span><input type="number" min="2" max="30" data-shot-dur="' + i + '" value="' + s.durationSec + '"></label>' +
          '<label class="field"><span>' + esc(t('field.camera')) + '</span><select data-shot-cam="' + i + '">' + Core.CAMERAS.map(function (c) {
            return '<option ' + (s.camera === c ? 'selected' : '') + '>' + esc(c) + '</option>'; }).join('') + '</select></label>' +
          '<label class="field"><span>' + esc(t('field.transition')) + '</span><select data-shot-trans="' + i + '">' + Core.TRANSITIONS.map(function (c) {
            return '<option ' + (s.transition === c ? 'selected' : '') + '>' + esc(c) + '</option>'; }).join('') + '</select></label>' +
          (advanced() ? t('ui.promptsAdv') +
            '<label class="field"><span>' + esc(t('field.promptImage')) + '</span><textarea data-shot-ip="' + i + '">' + esc(s.imagePrompt) + '</textarea></label>' +
            '<label class="field"><span>' + esc(t('field.promptVideo')) + '</span><textarea data-shot-vp="' + i + '">' + esc(s.videoPrompt) + '</textarea></label>' +
            '<label class="field"><span>' + esc(t('field.promptNegative')) + '</span><textarea data-shot-neg="' + i + '">' + esc(s.negative) + '</textarea></label>' +
            '<label class="field"><span>seed</span><input type="number" data-shot-seed="' + i + '" value="' + s.seed + '"></label>' +
            '<div class="btnrow"><button type="button" class="btn" data-copy-prompt="' + i + '">' + esc(t('common.copy')) + t('ui.promptSuffix') : '') +
          t('ui.platformRec') + recs.map(function (r) { return '<strong>' + esc(r.name) + '</strong>（' + esc(r.reason) + '）'; }).join('；') + '</p>' +
          '<div class="btnrow"><button type="button" class="btn" data-move-shot="' + i + t('ui.moveUp') +
          '<button type="button" class="btn" data-move-shot="' + i + t('ui.moveDown') +
          '<button type="button" class="btn danger" data-del-shot="' + i + '">' + esc(t('common.delete')) + '</button></div></div>';
      }).join('') +
      t('ui.addShot') +
      '<button type="button" class="btn" id="copyAllPrompts">' + esc(t('common.copy')) + t('ui.allPrompts');
  }
  function imageItemCard(p, item, i, kind) {
    return '<div class="shot imgitem"><strong>' + esc(item.title) + '</strong>' +
      (item.imageData ? '<img class="thumb" alt="' + esc(item.title) + '" src="' + item.imageData + '">' : t('ui.noImage')) +
      '<p class="muted small">' + esc(item.imageSource === 'ai' ? t('ui.srcAi') : item.imageSource === 'upload' ? t('ui.srcUpload') : t('ui.srcLocal')) + '</p>' +
      '<label class="field"><span>' + esc(t('field.shotDesc')) + '</span><textarea data-item-desc="' + kind + ':' + i + '">' + esc(item.desc) + '</textarea></label>' +
      (kind === 'image' ? '<label class="field"><span>' + esc(t('field.imageText')) + '</span><input data-item-text="' + i + '" value="' + esc(item.text || '') + '"></label>' : '') +
      '<label class="field"><span>' + esc(t('field.colorGrade')) + '</span><select data-item-filter="' + kind + ':' + i + '">' +
      [['none', t('ui.filterNone')], ['film', t('ui.filterFilm')], ['fresh', t('ui.filterFresh')], ['retro', t('ui.filterRetro')], ['vivid', t('ui.filterVivid')], ['bw', t('ui.filterBw')]].map(function (f) {
        return '<option value="' + f[0] + '"' + (item.filter === f[0] ? ' selected' : '') + '>' + f[1] + '</option>'; }).join('') + '</select></label>' +
      (advanced() ? '<label class="field"><span>' + esc(t('field.brightness')) + ' ' + item.brightness + '</span><input type="range" min="50" max="150" data-item-bright="' + kind + ':' + i + '" value="' + item.brightness + '"></label>' +
        '<label class="field"><span>' + esc(t('field.contrast')) + ' ' + item.contrast + '</span><input type="range" min="50" max="150" data-item-contrast="' + kind + ':' + i + '" value="' + item.contrast + '"></label>' +
        '<label class="field"><span>' + esc(t('field.saturate')) + ' ' + item.saturate + '</span><input type="range" min="0" max="200" data-item-sat="' + kind + ':' + i + '" value="' + item.saturate + '"></label>' +
        t('ui.promptAdvPre') + esc(item.imagePrompt) + '</pre></details>' : '') +
      '<div class="btnrow">' +
      '<button type="button" class="btn" data-gen-local="' + kind + ':' + i + t('ui.genLocalOne') +
      (!isChild() ? '<button type="button" class="btn" data-gen-ai="' + kind + ':' + i + '">🤖 ' + esc(t('image.aiGenerate')) + '</button>' : '') +
      '<label class="btn">📤 ' + esc(t('image.upload')) + '<input type="file" accept="image/*" hidden data-upload="' + kind + ':' + i + '"></label>' +
      (item.imageData ? '<a class="btn" download="' + esc(item.title) + '.png" href="' + item.imageData + '">⬇ PNG</a>' : '') +
      '</div><div data-item-msg="' + kind + ':' + i + '"></div></div>';
  }
  /* Stock keywords per scene (v1.4.0): copy to official sites, or search
     with the user's own free Pexels/Pixabay key. Hidden in child mode
     (external links + keys). No built-in/shared key is ever used. */
  function stockKeywordsHtml(p) {
    if (isChild()) return '';
    var rows = Core.stockKeywordsForProject(p);
    if (!rows.length) return '';
    var kind = p.outputType === 'image' ? 'photo' : 'video';
    var hasStockKey = !!keyForRole('素材');
    return '<div class="card"><h2>🎞️ ' + esc(t('stock.title')) + '</h2>' +
      '<p class="muted">' + esc(t('stock.note')) + '</p>' +
      '<div class="notice warnbox">' + esc(t('resources.safety')) + '<br>' + esc(t('stock.noSharedKey')) + '</div>' +
      rows.map(function (r) {
        var urls = Core.stockSearchUrls(r.query, kind);
        return '<div class="shot"><strong>' + esc(r.title) + '</strong>' +
          '<div class="btnrow">' + r.keywords.map(function (k) {
            return '<span class="chip">' + esc(k) + '</span>';
          }).join('') + '</div>' +
          '<div class="btnrow">' +
          '<button type="button" class="btn" data-copy-stock="' + r.index + '">📋 ' + esc(t('stock.copy')) + '</button>' +
          '<a class="btn" href="' + esc(urls.pexels) + '" target="_blank" rel="noopener noreferrer">' + esc(t('stock.searchPexels')) + '</a>' +
          '<a class="btn" href="' + esc(urls.pixabay) + '" target="_blank" rel="noopener noreferrer">' + esc(t('stock.searchPixabay')) + '</a>' +
          (hasStockKey
            ? '<button type="button" class="btn" data-stock-search="' + r.index + '">🔍 ' + esc(t('stock.withKey')) + '</button>'
            : '<button type="button" class="btn" data-stock-apply="pexels">🔑 ' + esc(t('stock.applyKey')) + ' (Pexels)</button>' +
              '<button type="button" class="btn" data-stock-apply="pixabay">🔑 ' + esc(t('stock.applyKey')) + ' (Pixabay)</button>') +
          '</div><div data-stock-results="' + r.index + '"></div></div>';
      }).join('') + '</div>';
  }
  function stepVisuals(p) {
    var isImage = p.outputType === 'image';
    var items = isImage ? p.imageItems : p.shots;
    var kind = isImage ? 'image' : 'shot';
    return stockKeywordsHtml(p) + '<div class="card"><h2>' + esc(t('step.visuals')) + '</h2>' +
      '<div class="notice">' + esc(t('image.localNote')) + '</div>' +
      t('ui.genAllLocal') +
      (!isChild() ? t('ui.genAllAi') : '') +
      (isImage ? '<button type="button" class="btn warm" id="downloadZip">⬇ ' + esc(t('image.downloadAll')) + '</button>' +
        '<button type="button" class="btn" id="toVideo">🎬 ' + esc(t('image.makeVideo')) + '</button>' : '') +
      '</div><div id="batchMsg"></div>' +
      '<div class="imggrid">' + items.map(function (it, i) { return imageItemCard(p, it, i, kind); }).join('') + '</div></div>';
  }
  function stepAudio(p) {
    return '<div class="card"><h2>' + esc(t('step.audio')) + '</h2>' +
      '<label class="field"><span>' + esc(t('field.music')) + '</span><select id="musicType">' +
      [['generated', t('ui.musicGen')], ['upload', t('ui.musicUploadOpt')], ['none', t('ui.musicNone')]].map(function (m) {
        return '<option value="' + m[0] + '"' + (p.settings.music === m[0] ? ' selected' : '') + '>' + m[1] + '</option>'; }).join('') + '</select></label>' +
      '<label class="field"><span>' + esc(t('field.musicMood')) + '</span><select id="musicMood">' +
      [['warm', t('ui.moodWarm')], ['happy', t('ui.moodHappy')], ['calm', t('ui.moodCalm')], ['film', t('ui.moodFilm')]].map(function (m) {
        return '<option value="' + m[0] + '"' + (p.settings.musicMood === m[0] ? ' selected' : '') + '>' + m[1] + '</option>'; }).join('') + '</select></label>' +
      '<label class="field"><span>' + esc(t('field.musicUpload')) + '</span><input type="file" id="musicFile" accept="audio/*"></label>' +
      '<label class="field"><span><input type="checkbox" id="subtitlesOn" style="width:auto" ' + (p.settings.subtitles ? 'checked' : '') + '> ' + esc(t('field.subtitlesOn')) + '</span></label>' +
      t('ui.voiceNote') +
      '<h3>🎙️ ' + esc(t('voice.presetTitle')) + '</h3><div class="grid cols3">' +
      Core.VOICE_PRESETS.map(function (v) {
        var current = Core.voicePresetById(p.settings && p.settings.voicePreset).id === v.id;
        return '<button type="button" class="bigcard" data-voice-preset="' + v.id + '" aria-pressed="' + current + '">' +
          '<span class="t">' + esc(t('voice.preset.' + v.id)) + '</span></button>';
      }).join('') + '</div>' +
      '<div class="btnrow"><button type="button" class="btn" id="voicePreview">🔊 ' + esc(t('voice.preview')) + '</button></div>' +
      p.shots.map(function (s, i) {
        return t('ui.shotPre') + (i + 1) + '</strong><p>' + esc(s.narration) + '</p>' +
          '<div class="btnrow"><button type="button" class="btn" data-speak-shot="' + i + t('ui.readPreview') +
          '<button type="button" class="btn" data-record-shot="' + i + t('ui.recordVoice') +
          '<span class="muted" data-record-status="' + i + '">' + (narrationBlobs[s.id] ? t('ui.recorded') : '') + '</span></div></div>';
      }).join('') +
      t('ui.dlSrt');
  }
  var narrationBlobs = {}, musicBuffer = null, lastVideo = null, renderSignal = null;
  function stepVideo(p) {
    var missingImg = p.shots.filter(function (s) { return !s.imageData; }).length;
    var mime = Engine.pickMimeType();
    return '<div class="card"><h2>' + esc(t('step.video')) + '</h2>' +
      '<h3>' + esc(t('video.precheck')) + '</h3><dl class="kv">' +
      t('ui.shotCount') + p.shots.length + t('ui.totalLen') + Core.fmtTime(Core.totalDuration(p.shots) + 4) + t('ui.withTitles') +
      t('ui.missingShots') + missingImg + (missingImg ? t('ui.localFill') : '') + '</dd>' +
      t('ui.musicDt') + esc(p.settings.music) + '</dd>' +
      t('ui.formatDt') + esc(mime ? mime.split(';')[0] : t('ui.noRecorder')) + '</dd></dl>' +
      '<p class="muted small">' + esc(t('video.formatNote')) + t('ui.renderTime') +
      '<div class="btnrow"><button type="button" class="btn primary" id="renderBtn">🎬 ' + esc(t('video.render')) + '</button>' +
      t('ui.cancelBtn') +
      '<div class="progress" hidden id="renderProgressWrap"><i id="renderProgress" style="width:0%"></i></div>' +
      '<p id="renderStatus" class="muted"></p><div id="videoOut">' +
      (lastVideo && lastVideo.projectId === p.id
        ? '<p>' + esc(t('video.done')) + '</p><video class="preview" controls src="' + lastVideo.url + '"></video>' +
          '<div class="btnrow"><a class="btn primary" download="' + esc(p.name) + '.' + lastVideo.ext + '" href="' + lastVideo.url + t('ui.dlVideoPre') + lastVideo.ext.toUpperCase() + '）</a></div>'
        : '') + '</div></div>';
  }
  function stepExport(p) {
    var items = p.outputType === 'image' ? p.imageItems : p.shots;
    return '<div class="card"><h2>' + esc(t('step.export')) + '</h2>' +
      '<div class="btnrow">' +
      t('ui.expZipPre') + items.length + t('ui.imagesSuffix') +
      t('ui.expCover') +
      (p.outputType !== 'image' ? t('ui.expSrt') +
        t('ui.expCsv') : '') +
      t('ui.expMd') +
      t('ui.expJson') +
      (p.outputType === 'image' ? '<div class="btnrow"><button type="button" class="btn warm" id="toVideo2">🎬 ' + esc(t('image.makeVideo')) + '</button></div>' : '') +
      t('ui.publishDraft') + esc(p.name) + t('ui.descPre') + esc(p.idea) +
      t('ui.hashtagPre') + esc(p.brief.purpose) + t('ui.hashtagPost') +
      t('ui.qc1') +
      t('ui.qc2') +
      uploadGuideHtml(p) +
      (advanced() ? t('ui.interop') +
        t('ui.interopComfy') +
        t('ui.interopMpt') +
        '<button type="button" class="btn" data-interop="remotion">Remotion props</button>' +
        t('ui.interopFfmpeg') +
        '<label class="field"><span>' + esc(t('field.unitPrice')) + '</span>' +
        '<input type="number" id="unitPrice" min="0" step="0.01" value="0"></label><p id="costOut" class="muted"></p>' +
        '<pre id="interopOut" hidden></pre>' : '') +
      '</div>';
  }
  function download(name, blob) {
    var url = URL.createObjectURL(blob);
    var a = document.createElement('a'); a.href = url; a.download = name;
    document.body.appendChild(a); a.click(); a.remove();
    setTimeout(function () { URL.revokeObjectURL(url); }, 4000);
  }
  function downloadText(name, text, type) { download(name, new Blob([text], { type: type || 'text/plain;charset=utf-8' })); }
  function imagesZip(p) {
    var items = p.outputType === 'image' ? p.imageItems : p.shots;
    var files = items.filter(function (it) { return it.imageData; }).map(function (it, i) {
      return { name: (i + 1) + '-' + it.title.replace(/[\\/:*?"<>|]/g, '_') + '.png', data: Core.dataUrlToBytes(it.imageData) };
    });
    if (!files.length) { toast(t('ui.noImagesZip')); return; }
    download(p.name + '-images.zip', new Blob([Core.makeZip(files)], { type: 'application/zip' }));
  }
  function collectStudio() {
    var p = project(); if (!p) return;
    var el;
    if ((el = $('#pName'))) p.name = el.value.trim() || p.name;
    if ((el = $('#pIdea'))) p.idea = el.value.trim();
    if ((el = $('#pPurpose'))) p.brief.purpose = el.value;
    if ((el = $('#pAudience'))) p.brief.audience = el.value;
    if ((el = $('#pDuration'))) p.brief.durationSec = Number(el.value) || 60;
    if ((el = $('#pStyle'))) p.brief.style = el.value;
    if ((el = $('#pAspect'))) p.brief.aspect = el.value;
    if ((el = $('#pImageUse'))) p.brief.imageUse = el.value;
    if ((el = $('#pImageCount'))) p.brief.imageCount = Core.clamp(Number(el.value) || 1, 1, 12);
    $$('[data-scene-desc]').forEach(function (i) { p.scenes[Number(i.dataset.sceneDesc)].desc = i.value; });
    $$('[data-scene-narr]').forEach(function (i) { var s = p.scenes[Number(i.dataset.sceneNarr)]; s.narration = i.value; s.subtitle = i.value; });
    $$('[data-scene-dur]').forEach(function (i) { p.scenes[Number(i.dataset.sceneDur)].durationSec = Number(i.value) || 5; });
    $$('[data-char-name]').forEach(function (i) { p.characters[Number(i.dataset.charName)].name = i.value; });
    $$('[data-char-look]').forEach(function (i) { p.characters[Number(i.dataset.charLook)].look = i.value; });
    $$('[data-char-token]').forEach(function (i) { p.characters[Number(i.dataset.charToken)].token = i.value; });
    $$('[data-shot-desc]').forEach(function (i) { p.shots[Number(i.dataset.shotDesc)].desc = i.value; });
    $$('[data-shot-sub]').forEach(function (i) { p.shots[Number(i.dataset.shotSub)].subtitle = i.value; });
    $$('[data-shot-dur]').forEach(function (i) { p.shots[Number(i.dataset.shotDur)].durationSec = Number(i.value) || 4; });
    $$('[data-shot-cam]').forEach(function (i) { p.shots[Number(i.dataset.shotCam)].camera = i.value; });
    $$('[data-shot-trans]').forEach(function (i) { p.shots[Number(i.dataset.shotTrans)].transition = i.value; });
    $$('[data-shot-ip]').forEach(function (i) { p.shots[Number(i.dataset.shotIp)].imagePrompt = i.value; });
    $$('[data-shot-vp]').forEach(function (i) { p.shots[Number(i.dataset.shotVp)].videoPrompt = i.value; });
    $$('[data-shot-neg]').forEach(function (i) { p.shots[Number(i.dataset.shotNeg)].negative = i.value; });
    $$('[data-shot-seed]').forEach(function (i) { p.shots[Number(i.dataset.shotSeed)].seed = Number(i.value) || 1; });
    $$('[data-item-desc]').forEach(function (i) {
      var parts = i.dataset.itemDesc.split(':');
      var list = parts[0] === 'image' ? p.imageItems : p.shots;
      list[Number(parts[1])].desc = i.value;
    });
    $$('[data-item-text]').forEach(function (i) { p.imageItems[Number(i.dataset.itemText)].text = i.value; });
    if ((el = $('#musicType'))) p.settings.music = el.value;
    if ((el = $('#musicMood'))) p.settings.musicMood = el.value;
    if ((el = $('#subtitlesOn'))) p.settings.subtitles = el.checked;
    saveProjects();
  }
  function itemList(p, kind) { return kind === 'image' ? p.imageItems : p.shots; }
  function bindStudio() {
    var p = project();
    var start = $('#studioStart'); if (start) { start.addEventListener('click', function () { startWizard(); }); return; }
    if (!p) return;
    $$('[data-step]').forEach(function (b) { b.addEventListener('click', function () { collectStudio(); studioStep = Number(b.dataset.step); render(); }); });
    $$('[data-switch-output]').forEach(function (b) { b.addEventListener('click', function () {
      collectStudio(); p.outputType = b.dataset.switchOutput;
      if (p.outputType !== 'image' && !p.shots.length) buildProjectContent(p);
      if (p.outputType !== 'video' && !p.imageItems.length) { p.imageItems = Core.imageItemsFromIdea(p); p.imageItems.forEach(function (it) { genLocalImage(p, it); }); }
      saveProjects(); studioStep = 0; render(); toast(t('ui.switchedOutput'));
    }); });
    $$('[data-fill-missing]').forEach(function (b) { b.addEventListener('click', function () {
      if (!p.idea) p.idea = b.dataset.fillMissing; else if (!p.brief.audience) p.brief.audience = b.dataset.fillMissing;
      buildProjectContent(p); render();
    }); });
    var back = $('#stepBack'); if (back) back.addEventListener('click', function () { collectStudio(); studioStep--; render(); });
    var next = $('#stepNext'); if (next) next.addEventListener('click', function () { collectStudio(); studioStep++; render(); });
    var iv = $('#ideaVoice'); if (iv) iv.addEventListener('click', function () { listen(function (txt) { $('#pIdea').value = txt; }); });
    var gw = $('#goWorkshop'); if (gw) gw.addEventListener('click', function () { collectStudio(); view = 'ideas'; render(); });
    var rb = $('#rebuildContent'); if (rb) rb.addEventListener('click', function () { collectStudio(); buildProjectContent(p); render(); toast(t('ui.regenerated')); });
    var oc = $('#oneClickBtn'); if (oc) oc.addEventListener('click', function () { collectStudio(); buildProjectContent(p); oneClickRender(); });
    var addScene = $('#addScene'); if (addScene) addScene.addEventListener('click', function () {
      collectStudio(); p.scenes.push({ id: Core.uid('scene'), title: t('ui.newScene'), desc: '', narration: '', subtitle: '', durationSec: 5 }); saveProjects(); render();
    });
    $$('[data-del-scene]').forEach(function (b) { b.addEventListener('click', function () { collectStudio(); p.scenes.splice(Number(b.dataset.delScene), 1); saveProjects(); render(); }); });
    $$('[data-speak-scene]').forEach(function (b) { b.addEventListener('click', function () { speak(p.scenes[Number(b.dataset.speakScene)].narration); }); });
    var regen = $('#regenScript'); if (regen) regen.addEventListener('click', function () {
      collectStudio(); p.scenes = Core.generateScript(p); p.shots = Core.storyboardFromScenes(p);
      p.shots.forEach(function (s) { genLocalImage(p, s); }); saveProjects(); render();
    });
    var aiS = $('#aiScript'); if (aiS) aiS.addEventListener('click', function () {
      if (!keyForRole('編劇')) { toast(t('ui.noScriptKey')); return; }
      if (!confirm(t('keys.costWarn'))) return;
      $('#aiScriptOut').innerHTML = t('ui.aiThinking');
      aiChat('編劇', t('ui.aiScriptPrompt') + p.idea + '\n' +
        p.scenes.map(function (s) { return s.title + '：' + s.narration; }).join('\n'))
        .then(function (txt) {
          $('#aiScriptOut').innerHTML = t('ui.aiSuggestion') + esc(txt) + '</pre></div>';
        })
        .catch(function (err) { $('#aiScriptOut').innerHTML = aiErrorHtml(err); });
    });
    var addChar = $('#addChar'); if (addChar) addChar.addEventListener('click', function () {
      collectStudio(); p.characters.push({ id: Core.uid('char'), name: t('ui.newChar'), look: '', token: 'consistent character design' }); saveProjects(); render();
    });
    var applyChars = $('#applyChars'); if (applyChars) applyChars.addEventListener('click', function () {
      collectStudio();
      p.shots.forEach(function (s) { var pr = Core.buildPrompts(p, s); s.imagePrompt = pr.imagePrompt; s.videoPrompt = pr.videoPrompt; s.negative = pr.negative; });
      saveProjects(); toast(t('ui.appliedChars'));
    });
    $$('[data-del-shot]').forEach(function (b) { b.addEventListener('click', function () { collectStudio(); p.shots.splice(Number(b.dataset.delShot), 1); saveProjects(); render(); }); });
    $$('[data-move-shot]').forEach(function (b) { b.addEventListener('click', function () {
      collectStudio(); var parts = b.dataset.moveShot.split(':'), i = Number(parts[0]), j = i + Number(parts[1]);
      if (j < 0 || j >= p.shots.length) return;
      var tmp = p.shots[i]; p.shots[i] = p.shots[j]; p.shots[j] = tmp; saveProjects(); render();
    }); });
    var addShot = $('#addShot'); if (addShot) addShot.addEventListener('click', function () {
      collectStudio();
      var s = { id: Core.uid('shot'), title: t('ui.newShot'), desc: p.idea, narration: '', subtitle: '', durationSec: 4,
        camera: Core.CAMERAS[0], transition: '淡入淡出', seed: Math.floor(Math.random() * 100000), imageData: '', imageSource: '',
        filter: 'none', brightness: 100, contrast: 100, saturate: 100, sceneType: Core.sceneTypeFor(p.idea).scene };
      var pr = Core.buildPrompts(p, s); s.imagePrompt = pr.imagePrompt; s.videoPrompt = pr.videoPrompt; s.negative = pr.negative;
      genLocalImage(p, s); p.shots.push(s); saveProjects(); render();
    });
    $$('[data-copy-prompt]').forEach(function (b) { b.addEventListener('click', function () {
      navigator.clipboard.writeText(p.shots[Number(b.dataset.copyPrompt)].imagePrompt); toast(t('common.copied'));
    }); });
    var cap = $('#copyAllPrompts'); if (cap) cap.addEventListener('click', function () {
      navigator.clipboard.writeText(p.shots.map(function (s, i) { return t('ui.shotWord') + (i + 1) + '：' + s.imagePrompt; }).join('\n')); toast(t('common.copied'));
    });
    /* visuals */
    function refreshItem(kind, i) { genLocalImage(p, itemList(p, kind)[i]); saveProjects(); render(); }
    $$('[data-gen-local]').forEach(function (b) { b.addEventListener('click', function () {
      collectStudio(); var parts = b.dataset.genLocal.split(':');
      var item = itemList(p, parts[0])[Number(parts[1])];
      item.seed = Math.floor(Math.random() * 100000);
      item.sceneType = Core.sceneTypeFor(item.desc + ' ' + p.idea).scene;
      refreshItem(parts[0], Number(parts[1]));
    }); });
    $$('[data-gen-ai]').forEach(function (b) { b.addEventListener('click', function () {
      collectStudio(); var parts = b.dataset.genAi.split(':'), kind = parts[0], i = Number(parts[1]);
      var item = itemList(p, kind)[i];
      if (!keyForRole('畫面生成')) { toast(t('ui.noImageKey')); return; }
      if (!confirm(t('keys.costWarn'))) return;
      var msg = document.querySelector('[data-item-msg="' + kind + ':' + i + '"]');
      if (msg) msg.innerHTML = t('ui.aiImageBusy');
      var old = item.imageData;
      aiImage(item.imagePrompt, p.brief.aspect).then(function (url) {
        item.imageData = url; item.imageSource = 'ai'; saveProjects(); render(); toast(t('ui.aiImageDone'));
      }).catch(function (err) {
        item.imageData = old;
        if (msg) msg.innerHTML = aiErrorHtml(err);
      });
    }); });
    $$('[data-upload]').forEach(function (input) { input.addEventListener('change', function () {
      var parts = input.dataset.upload.split(':'), kind = parts[0], i = Number(parts[1]);
      var file = input.files[0]; if (!file) return;
      var reader = new FileReader();
      reader.onload = function () {
        var item = itemList(p, kind)[i];
        item.imageData = reader.result; item.imageSource = 'upload'; saveProjects(); render();
      };
      reader.readAsDataURL(file);
    }); });
    $$('[data-item-filter]').forEach(function (sel) { sel.addEventListener('change', function () {
      var parts = sel.dataset.itemFilter.split(':');
      itemList(p, parts[0])[Number(parts[1])].filter = sel.value;
      refreshItem(parts[0], Number(parts[1]));
    }); });
    [['data-item-bright', 'brightness'], ['data-item-contrast', 'contrast'], ['data-item-sat', 'saturate']].forEach(function (pair) {
      $$('[' + pair[0] + ']').forEach(function (input) { input.addEventListener('change', function () {
        var parts = input.getAttribute(pair[0]).split(':');
        itemList(p, parts[0])[Number(parts[1])][pair[1]] = Number(input.value);
        refreshItem(parts[0], Number(parts[1]));
      }); });
    });
    var gal = $('#genAllLocal'); if (gal) gal.addEventListener('click', function () {
      collectStudio();
      var items = p.outputType === 'image' ? p.imageItems : p.shots;
      items.forEach(function (it) { genLocalImage(p, it); }); saveProjects(); render(); toast(t('ui.localAllDone'));
    });
    var gaa = $('#genAllAi'); if (gaa) gaa.addEventListener('click', function () {
      collectStudio();
      if (!keyForRole('畫面生成')) { toast(t('ui.noImageKeyShort')); return; }
      var items = p.outputType === 'image' ? p.imageItems : p.shots;
      if (!confirm(t('keys.costWarn') + t('ui.totalPre') + items.length + t('ui.totalPost'))) return;
      var done = 0, failed = 0;
      $('#batchMsg').innerHTML = t('ui.batchPre') + items.length + '…</p>';
      items.reduce(function (chain, item) {
        return chain.then(function () {
          return aiImage(item.imagePrompt, p.brief.aspect).then(function (url) {
            item.imageData = url; item.imageSource = 'ai'; done++;
          }).catch(function () { failed++; }).then(function () {
            var m = $('#batchMsg'); if (m) m.innerHTML = t('ui.batchMid') + (done + failed) + '/' + items.length + t('ui.batchOk') + done + t('ui.batchFail') + failed + t('ui.batchKept');
          });
        });
      }, Promise.resolve()).then(function () { saveProjects(); render(); });
    });
    var dz = $('#downloadZip'); if (dz) dz.addEventListener('click', function () { collectStudio(); imagesZip(p); });
    function toVideo() {
      collectStudio();
      p.outputType = 'both';
      if (!p.shots.length) {
        p.scenes = Core.generateScript(p);
        p.shots = p.imageItems.map(function (it, i) {
          return Object.assign({}, it, { id: Core.uid('shot'), title: t('ui.shotSpace') + (i + 1), narration: (p.scenes[i] || {}).narration || '', subtitle: (p.scenes[i] || {}).narration || '' });
        });
      }
      saveProjects(); studioStep = studioSteps(p).findIndex(function (s) { return s.id === 'video'; }); render();
    }
    var tv = $('#toVideo'); if (tv) tv.addEventListener('click', toVideo);
    var tv2 = $('#toVideo2'); if (tv2) tv2.addEventListener('click', toVideo);
    /* stock keywords */
    $$('[data-copy-stock]').forEach(function (b) { b.addEventListener('click', function () {
      var row = Core.stockKeywordsForProject(p)[Number(b.dataset.copyStock)];
      if (row) { navigator.clipboard.writeText(row.query); toast(t('common.copied')); }
    }); });
    $$('[data-stock-apply]').forEach(function (b) { b.addEventListener('click', function () {
      collectStudio();
      guide = { step: 0, phase: 'signup', answers: {}, role: '素材', providerId: b.dataset.stockApply,
                checked: {}, returnTo: 'keys' };
      pastePrefill = { providerId: b.dataset.stockApply, role: '素材', roles: ['素材'] };
      view = 'agent'; render();
    }); });
    $$('[data-stock-search]').forEach(function (b) { b.addEventListener('click', function () {
      collectStudio();
      var idx = Number(b.dataset.stockSearch);
      var row = Core.stockKeywordsForProject(p)[idx];
      var box = document.querySelector('[data-stock-results="' + idx + '"]');
      if (!row || !box) return;
      box.innerHTML = '<p class="muted">' + esc(t('stock.searching')) + '</p>';
      stockSearch(p, row.query).then(function (results) {
        if (!results.length) { box.innerHTML = '<div class="notice">' + esc(t('stock.noResults')) + '</div>'; return; }
        box.innerHTML = '<p class="muted small">' + esc(t('stock.pickNote')) + '</p><div class="grid cols3">' +
          results.map(function (r) {
            return '<a class="bigcard" href="' + esc(r.pageUrl) + '" target="_blank" rel="noopener noreferrer">' +
              (r.thumb ? '<img class="thumb" alt="" src="' + esc(r.thumb) + '">' : '') +
              '<span class="d">' + esc(r.source) + (r.author ? ' · ' + esc(r.author) : '') + ' ↗</span></a>';
          }).join('') + '</div>';
      }).catch(function () {
        box.innerHTML = '<div class="notice warnbox">' + esc(t('stock.searchFail')) + '</div>';
      });
    }); });
    /* audio */
    $$('[data-voice-preset]').forEach(function (b) { b.addEventListener('click', function () {
      collectStudio();
      p.settings = p.settings || {};
      p.settings.voicePreset = b.dataset.voicePreset;
      saveProjects(); render();
      if (p.shots[0]) speak(p.shots[0].narration);
    }); });
    var vp = $('#voicePreview'); if (vp) vp.addEventListener('click', function () {
      if (p.shots[0]) speak(p.shots[0].narration);
    });
    $$('[data-speak-shot]').forEach(function (b) { b.addEventListener('click', function () { speak(p.shots[Number(b.dataset.speakShot)].narration); }); });
    $$('[data-record-shot]').forEach(function (b) { b.addEventListener('click', function () { recordNarration(p, Number(b.dataset.recordShot), b); }); });
    var mf = $('#musicFile'); if (mf) mf.addEventListener('change', function () {
      var file = mf.files[0]; if (!file) return;
      file.arrayBuffer().then(function (buf) {
        var ctx = new (window.AudioContext || window.webkitAudioContext)();
        return ctx.decodeAudioData(buf);
      }).then(function (decoded) { musicBuffer = decoded; p.settings.music = 'upload'; saveProjects(); toast(t('ui.musicLoaded')); })
        .catch(function () { toast(t('ui.musicFail')); });
    });
    var ds = $('#downloadSrt'); if (ds) ds.addEventListener('click', function () { collectStudio(); downloadText(p.name + '.srt', Core.buildSRT(p.shots)); });
    /* video */
    var rb2 = $('#renderBtn'); if (rb2) rb2.addEventListener('click', function () { collectStudio(); doRender(p); });
    var rc = $('#renderCancel'); if (rc) rc.addEventListener('click', function () { if (renderSignal) renderSignal.cancelled = true; });
    /* export */
    bindUploadGuide(p);
    var ez = $('#expZip'); if (ez) ez.addEventListener('click', function () { collectStudio(); imagesZip(p); });
    var ec = $('#expCover'); if (ec) ec.addEventListener('click', function () {
      var item = (p.outputType === 'image' ? p.imageItems[0] : p.shots[0]);
      var url = Engine.generateImageDataUrl({ style: p.brief.style, seed: item ? item.seed : 1, sceneType: item ? item.sceneType : 'meadow', aspect: p.brief.aspect, text: p.name, fullSize: true });
      var a = document.createElement('a'); a.href = url; a.download = p.name + '-cover.png'; a.click();
    });
    var es = $('#expSrt'); if (es) es.addEventListener('click', function () { downloadText(p.name + '.srt', Core.buildSRT(p.shots)); });
    var ecv = $('#expCsv'); if (ecv) ecv.addEventListener('click', function () { downloadText(p.name + '-storyboard.csv', '﻿' + Core.buildCSV(p.shots), 'text/csv;charset=utf-8'); });
    var em = $('#expMd'); if (em) em.addEventListener('click', function () { collectStudio(); downloadText(p.name + '-production-pack.md', Core.buildMarkdown(p)); });
    var ej = $('#expJson'); if (ej) ej.addEventListener('click', function () { collectStudio(); downloadText(p.name + '-project.json', Core.exportProjectJSON(p), 'application/json'); });
    $$('[data-interop]').forEach(function (b) { b.addEventListener('click', function () {
      var out = { comfy: Core.comfyPack(p), mpt: Core.moneyPrinterConfig(p), remotion: Core.remotionProps(p), ffmpeg: Core.ffmpegCommands(p) }[b.dataset.interop];
      var pre = $('#interopOut'); pre.hidden = false; pre.textContent = out;
      navigator.clipboard.writeText(out); toast(t('common.copied'));
    }); });
    $$('[data-interop-dl]').forEach(function (b) { b.addEventListener('click', function () {
      if (b.dataset.interopDl === 'mpt') downloadText('config.toml', Core.moneyPrinterConfig(p));
    }); });
    var up = $('#unitPrice'); if (up) up.addEventListener('input', function () {
      var n = (p.outputType === 'image' ? p.imageItems.length : p.shots.length);
      $('#costOut').textContent = t('ui.costPre') + n + t('ui.costMid') + up.value + ' = ' + Core.estimateCost(n, up.value) + t('ui.costNote');
    });
  }
  function recordNarration(p, idx, btn) {
    if (!navigator.mediaDevices || !window.MediaRecorder) { toast(t('ui.noRecord')); return; }
    if (btn.dataset.recording) { btn._rec.stop(); return; }
    navigator.mediaDevices.getUserMedia({ audio: true }).then(function (stream) {
      var rec = new MediaRecorder(stream), chunks = [];
      btn._rec = rec; btn.dataset.recording = '1'; btn.textContent = t('ui.stopRecord');
      rec.ondataavailable = function (e) { chunks.push(e.data); };
      rec.onstop = function () {
        stream.getTracks().forEach(function (tr) { tr.stop(); });
        narrationBlobs[p.shots[idx].id] = new Blob(chunks, { type: rec.mimeType });
        btn.textContent = t('ui.recordBtn'); delete btn.dataset.recording;
        var st = document.querySelector('[data-record-status="' + idx + '"]');
        if (st) st.textContent = t('ui.recorded');
      };
      rec.start();
    }).catch(function () { toast(t('ui.noMic')); });
  }
  function decodeNarration() {
    var ids = Object.keys(narrationBlobs);
    if (!ids.length) return Promise.resolve({});
    var ctx = new (window.AudioContext || window.webkitAudioContext)();
    var out = {};
    return Promise.all(ids.map(function (id) {
      return narrationBlobs[id].arrayBuffer().then(function (buf) { return ctx.decodeAudioData(buf); })
        .then(function (decoded) { out[id] = decoded; }).catch(function () {});
    })).then(function () { return out; });
  }
  function doRender(p) {
    p.shots.forEach(function (s) { if (!s.imageData) genLocalImage(p, s); });
    var btn = $('#renderBtn'), cancel = $('#renderCancel'), wrap = $('#renderProgressWrap'),
        bar = $('#renderProgress'), status = $('#renderStatus'), out = $('#videoOut');
    if (btn) btn.disabled = true;
    if (cancel) cancel.hidden = false;
    if (wrap) wrap.hidden = false;
    renderSignal = { cancelled: false };
    decodeNarration().then(function (buffers) {
      return Engine.renderVideo({
        project: p, shots: p.shots, signal: renderSignal, hd: advanced(),
        music: { type: p.settings.music, mood: p.settings.musicMood, buffer: musicBuffer },
        narrationBuffers: buffers,
        onProgress: function (frac, t, total) {
          if (bar) bar.style.width = Math.round(frac * 100) + '%';
          if (status) status.textContent = t('ui.rendering') + Math.round(frac * 100) + '%（' + Core.fmtTime(t) + ' / ' + Core.fmtTime(total) + '）';
        }
      });
    }).then(function (res) {
      lastVideo = { projectId: p.id, url: URL.createObjectURL(res.blob), ext: res.ext };
      if (status) status.textContent = t('video.done');
      if (out) out.innerHTML = '<video class="preview" controls src="' + lastVideo.url + '"></video>' +
        '<div class="btnrow"><a class="btn primary" download="' + esc(p.name) + '.' + res.ext + '" href="' + lastVideo.url + t('ui.dlVideoPre') + res.ext.toUpperCase() + '，' + res.width + '×' + res.height + '）</a>' +
        t('ui.dlCover');
      var dc = $('#dlCoverAfter');
      if (dc) dc.addEventListener('click', function () {
        var a = document.createElement('a');
        a.href = Engine.generateImageDataUrl({ style: p.brief.style, seed: p.shots[0].seed, sceneType: p.shots[0].sceneType, aspect: p.brief.aspect, text: p.name, fullSize: true });
        a.download = p.name + '-cover.png'; a.click();
      });
    }).catch(function (err) {
      if (status) status.textContent = err.message === 'cancelled' ? t('ui.renderCancelled') : t('ui.renderFailPre') + err.message + t('ui.renderFailPost');
    }).then(function () {
      if (btn) btn.disabled = false;
      if (cancel) cancel.hidden = true;
    });
  }
  function oneClickRender() {
    var p = project(); if (!p) return;
    studioStep = studioSteps(p).findIndex(function (s) { return s.id === 'video'; });
    view = 'studio'; render();
    toast(t('ui.oneClickBusy'));
    setTimeout(function () { doRender(p); }, 350);
  }

  /* ---------- projects ---------- */
  function viewProjects() {
    return '<h1>📁 ' + esc(t('nav.projects')) + '</h1>' +
      t('ui.newProject') +
      t('ui.importJson') +
      (projects.length ? projects.map(function (p) {
        return '<div class="card"><strong>' + esc(p.name) + '</strong> <span class="muted small">' + esc(outputLabel(p.outputType)) +
          '｜' + esc(new Date(p.updatedAt).toLocaleString()) + '</span><p class="muted">' + esc(p.idea || '') + '</p>' +
          '<div class="btnrow"><button type="button" class="btn primary" data-open-project="' + p.id + t('ui.openBtn') +
          '<button type="button" class="btn" data-dup-project="' + p.id + t('ui.copyBtn') +
          '<button type="button" class="btn" data-export-project="' + p.id + t('ui.exportJsonBtn') +
          '<button type="button" class="btn danger" data-del-project="' + p.id + '">' + esc(t('common.delete')) + '</button></div></div>';
      }).join('') : t('ui.projectsEmpty'));
  }
  function bindProjects() {
    $('#newProject').addEventListener('click', function () { startWizard(); });
    $$('[data-open-project]').forEach(function (b) { b.addEventListener('click', function () {
      currentId = b.dataset.openProject; saveProjects(); view = 'studio'; studioStep = 0; render();
    }); });
    $$('[data-dup-project]').forEach(function (b) { b.addEventListener('click', function () {
      var src = projects.filter(function (p) { return p.id === b.dataset.dupProject; })[0];
      var copy = JSON.parse(JSON.stringify(src)); copy.id = Core.uid('proj'); copy.name += t('ui.copySuffix');
      projects.unshift(copy); saveProjects(); render();
    }); });
    $$('[data-export-project]').forEach(function (b) { b.addEventListener('click', function () {
      var src = projects.filter(function (p) { return p.id === b.dataset.exportProject; })[0];
      downloadText(src.name + '-project.json', Core.exportProjectJSON(src), 'application/json');
    }); });
    $$('[data-del-project]').forEach(function (b) { b.addEventListener('click', function () {
      if (!confirm(t('ui.confirmDeleteProject'))) return;
      projects = projects.filter(function (p) { return p.id !== b.dataset.delProject; });
      if (currentId === b.dataset.delProject) currentId = projects.length ? projects[0].id : null;
      saveProjects(); render();
    }); });
    var imp = $('#importJson');
    imp.addEventListener('change', function () {
      var file = imp.files[0]; if (!file) return;
      file.text().then(function (txt) {
        var obj = Core.stripSecrets(JSON.parse(txt));
        if (!obj.brief || !obj.outputType) throw new Error('format');
        obj.id = Core.uid('proj');
        projects.unshift(Object.assign(Core.newProject(), obj));
        currentId = obj.id; saveProjects(); view = 'studio'; render(); toast(t('ui.importDone'));
      }).catch(function () { toast(t('ui.importFail')); });
    });
  }

  /* ---------- resources ---------- */
  var resFilter = '全部';
  function viewResources() {
    var routes = ['全部', '免費優先', '本地免費', '本地 GPU', '自帶帳戶', '專業付費', '參考借鑑'];
    var list = Core.PLATFORMS.filter(function (pl) { return resFilter === '全部' || pl.route === resFilter; });
    return '<h1>🧭 ' + esc(t('resources.title')) + '</h1><div class="notice">' + esc(t('resources.note')) + '</div>' +
      '<div class="notice warnbox">' + esc(t('resources.safety')) + '</div>' +
      '<div class="steps">' + routes.map(function (r) {
        return '<button type="button" data-resfilter="' + r + '"' + (resFilter === r ? ' aria-current="step"' : '') + '>' + esc(r) + '</button>';
      }).join('') + '</div>' +
      '<div class="grid cols2">' + list.map(function (pl) {
        return '<div class="card"><h3>' + esc(pl.name) + (pl.warn ? ' ⚠️' : '') + '</h3>' +
          (pl.warn ? '<div class="notice warnbox">' + esc(t('resources.safety')) + '</div>' : '') + '<dl class="kv">' +
          t('ui.resStep') + esc(pl.step) + t('ui.resRoute') + esc(pl.route) + '</dd>' +
          t('ui.resStrength') + esc(pl.strength) + t('ui.resLimit') + esc(pl.limit) + '</dd>' +
          t('ui.resLicense') + esc(pl.license) + '</dd></dl>' +
          '<div class="btnrow"><a class="btn" href="' + esc(pl.url) + t('ui.officialSite');
      }).join('') + '</div>' +
      t('ui.routesHead') +
      t('ui.routeLocal') +
      t('ui.routeKey') +
      t('ui.routePro');
  }
  function bindResources() {
    $$('[data-resfilter]').forEach(function (b) { b.addEventListener('click', function () { resFilter = b.dataset.resfilter; render(); }); });
  }

  /* ---------- AI agent guide: find, apply, paste ---------- */
  function roleLabel(role) {
    var map = {
      '創意教練': { 'zh-Hans': '创意教练', en: 'Creative coach' },
      '編劇': { 'zh-Hans': '编剧', en: 'Scriptwriter' },
      '分鏡': { 'zh-Hans': '分镜', en: 'Storyboard' },
      '畫面生成': { 'zh-Hans': '画面生成', en: 'Image generation' },
      '影片': { 'zh-Hans': '影片', en: 'Video' },
      '旁白': { 'zh-Hans': '旁白', en: 'Voice-over' },
      '審核': { 'zh-Hans': '审核', en: 'Review' },
      '素材': { 'zh-Hans': '素材', en: 'Stock media' },
      '通用': { 'zh-Hans': '通用', en: 'General' }
    };
    var m = map[role];
    return m ? (m[I18n.getLang()] || role) : role;
  }
  function providerLabel(pr) {
    if (pr.id === 'local') return I18n.getLang() === 'en' ? 'Local engine (no key)' :
      I18n.getLang() === 'zh-Hans' ? '本机引擎（不用 Key）' : pr.label;
    if (pr.id === 'custom') return I18n.getLang() === 'en' ? 'Custom (OpenAI-compatible)' :
      I18n.getLang() === 'zh-Hans' ? '自定义（OpenAI 兼容）' : pr.label;
    return pr.label;
  }
  function authHeaders(providerId, key) {
    if (providerId === 'elevenlabs') return { 'xi-api-key': key };
    if (providerId === 'fal') return { 'Authorization': 'Key ' + key };
    if (providerId === 'pexels') return { 'Authorization': key };
    return { 'Authorization': 'Bearer ' + key };
  }
  /* Test a key directly from the browser. Resolves {ok, status} or {ok:null}
     when the provider has no simple test endpoint. Never sends the key anywhere
     except the provider base URL the user confirmed. */
  function testKeyConnection(entry) {
    var pr = Core.providerById(entry.provider);
    var testPath = pr ? pr.testPath : '/models';
    /* Pixabay authenticates by query parameter, not header. */
    if (entry.provider === 'pixabay' && entry.key) {
      return fetch('https://pixabay.com/api/?key=' + encodeURIComponent(entry.key) + '&q=nature&per_page=3')
        .then(function (r) { return { ok: r.ok, status: r.status }; })
        .catch(function () { return { ok: false, status: 0 }; });
    }
    if (!testPath || !entry.baseUrl) return Promise.resolve({ ok: null });
    var headers = entry.key ? authHeaders(entry.provider, entry.key) : {};
    return fetch(entry.baseUrl.replace(/\/$/, '') + testPath, { headers: headers })
      .then(function (r) { return { ok: r.ok, status: r.status }; })
      .catch(function () { return { ok: false, status: 0 }; });
  }
  function coverageHtml() {
    var cov = Core.roleCoverage(keys);
    return '<div class="card"><h2>🧩 ' + esc(t('agent.coverage')) + '</h2>' +
      '<p class="muted">' + esc(t('agent.coverageNote')) + '</p>' +
      '<div class="coverage">' + cov.map(function (c) {
        var status = c.status === 'direct' ? t('agent.covered') + (c.keyName ? '（' + c.keyName + '）' : '')
          : c.status === 'via-general' ? t('agent.viaGeneral') : t('agent.missing');
        return '<div class="covrow"><span class="covrole">' + esc(roleLabel(c.role)) + '</span>' +
          '<span class="covstatus">' + esc(status) + '</span>' +
          (c.status === 'missing' && !isChild()
            ? '<button type="button" class="btn" data-fill-role="' + esc(c.role) + '">' + esc(t('agent.fillRole')) + '</button>' : '') +
          '</div>';
      }).join('') + '</div></div>';
  }
  function bindCoverage() {
    $$('[data-fill-role]').forEach(function (b) {
      b.addEventListener('click', function () {
        var role = b.dataset.fillRole;
        var purpose = Object.keys(Core.PURPOSE_ROLE).filter(function (k) { return Core.PURPOSE_ROLE[k] === role; })[0] || 'all';
        if (role === '創意教練' || role === '分鏡') purpose = 'script';
        startAgentGuide({ purpose: purpose, role: role, returnTo: 'keys' });
      });
    });
  }

  /* Guided paste form: paste key -> detect provider -> auto-fill -> test -> save.
     Used both in the Key centre and at the end of the agent guide. */
  var pastePrefill = { providerId: '', role: '通用' };
  function pasteFormHtml() {
    var providers = Core.PROVIDERS.filter(function (pr) { return pr.id !== 'local'; });
    var sel = pastePrefill.providerId || 'groq';
    var pr = Core.providerById(sel) || providers[0];
    return '<div class="card"><h2>🔑 ' + esc(t(Core.isLocalProvider(pr) ? 'agent.pasteTitleLocal' : 'agent.pasteTitle')) + '</h2>' +
      '<p class="muted">' + esc(t('agent.pasteHelp')) + '</p><div id="gfLocalInfo">' + localInfoHtml(pr) + '</div>' +
      '<label class="field"><span>API Key</span>' +
      '<input id="gfKey" type="password" autocomplete="off" placeholder="sk-… / gsk_… / r8_…"></label>' +
      '<div id="gfDetect" class="muted" aria-live="polite"></div>' +
      '<label class="field"><span>' + esc(t('field.provider')) + '</span><select id="gfProvider">' +
      providers.map(function (x) {
        return '<option value="' + x.id + '"' + (x.id === sel ? ' selected' : '') + '>' + esc(providerLabel(x)) + '</option>';
      }).join('') + '</select></label>' +
      '<div id="gfHkWarn"></div>' +
      '<fieldset class="field"><legend>' + esc(t('keys.multiRole')) + '</legend><div class="rolechecks">' +
      Core.KEY_ROLES.concat(['素材']).map(function (r) {
        var checked = (pastePrefill.roles && pastePrefill.roles.indexOf(r) >= 0) || r === pastePrefill.role;
        return '<label class="chipcheck"><input type="checkbox" data-gf-role="' + esc(r) + '"' + (checked ? ' checked' : '') + '> ' + esc(roleLabel(r)) + '</label>';
      }).join('') + '</div></fieldset>' +
      '<label class="field"><span>' + esc(t('field.keyName')) + '</span>' +
      '<input id="gfName" placeholder="' + esc(providerLabel(pr)) + '"></label>' +
      '<details' + (advanced() ? ' open' : '') + '><summary>' + esc(t('agent.advancedManual')) + '</summary>' +
      '<label class="field"><span>' + esc(t('field.baseUrl')) + '</span><input id="gfBase" value="' + esc(pr.baseUrl) + '"></label>' +
      '<label class="field"><span>' + esc(t('field.chatModel')) + '</span><input id="gfChatModel" value="' + esc(pr.chatModel) + '"></label>' +
      '<label class="field"><span>' + esc(t('field.imageModel')) + '</span><input id="gfImageModel" value="' + esc(pr.imageModel) + '"></label></details>' +
      '<label class="field"><span><input type="checkbox" id="gfRemember" style="width:auto"> ' + esc(t('field.remember')) + '</span></label>' +
      '<div class="btnrow"><button type="button" class="btn" id="gfTest">🧪 ' + esc(t('agent.testFirst')) + '</button>' +
      '<button type="button" class="btn primary" id="gfSave">' + esc(t(Core.isLocalProvider(pr) ? 'agent.localSave' : 'agent.saveKey')) + '</button></div>' +
      '<p class="muted small">' + esc(t('keys.costWarn')) + '</p>' +
      '<p id="gfMsg" class="muted" aria-live="polite"></p></div>';
  }
  function gfEntry() {
    var pr = Core.providerById($('#gfProvider').value);
    return {
      id: Core.uid('key'),
      name: $('#gfName').value.trim() || (pr ? providerLabel(pr) : 'AI Key'),
      roles: $$('[data-gf-role]').filter(function (c) { return c.checked; }).map(function (c) { return c.dataset.gfRole; }),
      role: ($$('[data-gf-role]').filter(function (c) { return c.checked; })[0] || { dataset: { gfRole: '通用' } }).dataset.gfRole,
      provider: $('#gfProvider').value,
      baseUrl: $('#gfBase').value.trim(), chatModel: $('#gfChatModel').value.trim(),
      imageModel: $('#gfImageModel').value.trim(), model: $('#gfChatModel').value.trim(),
      key: $('#gfKey').value.trim(), remember: $('#gfRemember').checked, enabled: true
    };
  }
  function gfFillProvider(providerId) {
    var pr = Core.providerById(providerId);
    if (!pr) return;
    $('#gfProvider').value = providerId;
    $('#gfBase').value = pr.baseUrl;
    $('#gfChatModel').value = pr.chatModel;
    $('#gfImageModel').value = pr.imageModel;
    if (!$('#gfName').value.trim()) $('#gfName').placeholder = providerLabel(pr);
    var li = $('#gfLocalInfo'); if (li) li.innerHTML = localInfoHtml(pr);
    var ki = $('#gfKey'); if (ki) ki.placeholder = Core.isLocalProvider(pr) ? t('agent.localNoKey') : 'sk-… / gsk_… / r8_…';
    $('#gfHkWarn').innerHTML = pr.hkUnsupported
      ? '<div class="notice warnbox">' + esc(t('agent.hkUnsupported')) + '</div>' : '';
  }
  function bindPasteForm(onSaved) {
    var keyInput = $('#gfKey');
    if (!keyInput) return;
    gfFillProvider($('#gfProvider').value);
    keyInput.addEventListener('input', function () {
      var det = Core.detectProvider(keyInput.value);
      var box = $('#gfDetect');
      if (det.confidence === 'high' && det.providerId) {
        gfFillProvider(det.providerId);
        box.innerHTML = '🔍 ' + esc(t('agent.detected')) + ' <strong>' +
          esc(providerLabel(Core.providerById(det.providerId))) + '</strong>';
      } else if (det.confidence === 'low') {
        box.innerHTML = '🔍 ' + esc(t('agent.detectLow')) + '<div class="btnrow">' +
          det.candidates.map(function (id) {
            return '<button type="button" class="chip" data-detect-pick="' + id + '">' +
              esc(providerLabel(Core.providerById(id))) + '</button>';
          }).join('') + '</div>';
        $$('[data-detect-pick]').forEach(function (b) {
          b.addEventListener('click', function () {
            gfFillProvider(b.dataset.detectPick);
            box.innerHTML = '🔍 ' + esc(t('agent.detected')) + ' <strong>' +
              esc(providerLabel(Core.providerById(b.dataset.detectPick))) + '</strong>';
          });
        });
      } else if (keyInput.value.trim().length >= 8) {
        box.textContent = '🔍 ' + t('agent.detectUnknown');
      } else box.textContent = '';
    });
    $('#gfProvider').addEventListener('change', function () { gfFillProvider(this.value); });
    $('#gfTest').addEventListener('click', function () {
      var entry = gfEntry();
      var msg = $('#gfMsg');
      var pr = Core.providerById(entry.provider);
      var isLocal = Core.isLocalProvider(pr) || Core.isLocalUrl(entry.baseUrl);
      if (!isLocal && (!entry.key || entry.key.length < 8)) { msg.textContent = t('agent.pasteTitle') + '…'; return; }
      if (!isLocal && !confirm(t('keys.costWarn'))) return;
      msg.textContent = t('agent.testing');
      testKeyConnection(entry).then(function (res) {
        if (res.ok === null) msg.textContent = t('agent.testNoPath');
        else if (res.ok) msg.textContent = t('agent.testOk');
        else if (isLocal) msg.textContent = t('agent.localTestFail');
        else if (Core.classifyApiError(res.status, '').kind === 'quota') msg.textContent = t('error.quotaGentle');
        else msg.textContent = t('agent.testFail') + (res.status ? ' (HTTP ' + res.status + ')' : '');
      });
    });
    $('#gfSave').addEventListener('click', function () {
      var entry = gfEntry();
      var errors = validateOrToast(entry);
      if (errors.length) { $('#gfMsg').textContent = errors.join('；'); return; }
      keys.push(entry); saveKeys();
      toast(t('agent.savedKey'));
      if (onSaved) onSaved(entry); else render();
    });
  }

  /* Agent finder wizard state */
  var guide = null;
  function startAgentGuide(opts) {
    opts = opts || {};
    if (isChild()) { toast(t('child.hidden')); return; }
    guide = {
      step: opts.purpose ? 1 : 0, phase: 'questions',
      answers: { purpose: opts.purpose || '', budget: '', region: '', tech: '', privacy: '' },
      role: opts.role || '', providerId: '', checked: {}, returnTo: opts.returnTo || 'keys'
    };
    view = 'agent'; render();
  }
  function agentOptionLabel(qid, opt) {
    if (qid === 'tech' && opt === 'pro') return t('agent.opt.proTech');
    return t('agent.opt.' + opt);
  }
  function viewAgent() {
    if (isChild()) return '<h1>🧭 ' + esc(t('agent.title')) + '</h1><div class="notice warnbox">' + esc(t('child.hidden')) + '</div>';
    if (!guide) guide = { step: 0, phase: 'questions', answers: {}, role: '', providerId: '', checked: {}, returnTo: 'keys' };
    var head = '<h1>🧭 ' + esc(t('agent.title')) + '</h1>';
    if (settings.ageMode === 'teen') head += '<div class="notice warnbox">' + esc(t('agent.teenWarn')) + '</div>';
    if (guide.phase === 'questions') {
      var q = Core.AGENT_QUESTIONS[guide.step];
      return head + '<div class="card"><p class="muted">' + esc(t('agent.intro')) + '</p>' +
        '<div class="progress" aria-hidden="true"><i style="width:' +
        Math.round((guide.step + 1) / Core.AGENT_QUESTIONS.length * 100) + '%"></i></div>' +
        '<h2>' + esc(t('agent.q.' + q.id)) + ' <span class="muted small">(' + (guide.step + 1) + '/' +
        Core.AGENT_QUESTIONS.length + ')</span></h2>' +
        '<div class="grid cols2">' + q.options.map(function (opt) {
          return '<button type="button" class="bigcard" data-agent-opt="' + opt + '" aria-pressed="' +
            (guide.answers[q.id] === opt) + '"><span class="t">' + esc(agentOptionLabel(q.id, opt)) + '</span></button>';
        }).join('') + '</div>' +
        '<div class="btnrow">' +
        (guide.step > 0 ? '<button type="button" class="btn" id="agentBack">← ' + esc(t('common.back')) + '</button>' : '') +
        '<button type="button" class="btn" id="agentRead">🔊 ' + esc(t('common.read')) + '</button>' +
        '<button type="button" class="btn" id="agentSkip">' + esc(t('common.skip')) + '</button>' +
        '<button type="button" class="btn" id="agentExit">' + esc(t('agent.backToKeys')) + '</button></div></div>';
    }
    if (guide.phase === 'results') {
      var recs = Core.recommendAgents(guide.answers);
      return head + '<div class="card"><h2>' + esc(t('agent.results')) + '</h2>' +
         '<p class="muted">' + esc(t('agent.resultsNote')) + '</p>' +
        '<p class="muted">' + esc(t('agent.freeFirstNote')) + '</p></div>' +
        recs.map(function (rec) {
          var pr = Core.providerById(rec.providerId);
          return '<div class="card agentcard"><h2>' + esc(providerLabel(pr)) + localBadgeHtml(pr) + freeBadgeHtml(pr) + '</h2>' +
            '<p><strong>' + esc(t('agent.why')) + '：</strong>' +
            rec.reasons.map(function (r) { return esc(t('agent.reason.' + r)); }).join('；') + '</p>' +
            '<p><strong>' + esc(t('agent.strength')) + '：</strong>' + esc(strengthText(pr)) +
            '<br><strong>' + esc(t('agent.bestFor')) + '：</strong>' + esc(bestForText(pr)) + '</p>' +
            '<dl class="kv"><dt>' + esc(t('agent.roles')) + '</dt><dd>' +
            pr.roles.map(roleLabel).map(esc).join('、') + '</dd>' +
            '<dt>' + esc(t('agent.pricing')) + '</dt><dd>' + esc(t('agent.pricing.' + pr.pricing)) + '</dd>' +
            '<dt>' + esc(t('agent.difficulty')) + '</dt><dd>' + esc(t('agent.diff' + pr.difficulty)) + '</dd>' +
            '<dt>' + esc(t('agent.card')) + '</dt><dd>' + esc(t('agent.card.' + pr.card)) + '</dd></dl>' +
            (pr.hkUnsupported ? '<div class="notice warnbox">' + esc(t('agent.hkUnsupported')) + '</div>' : '') +
            localInfoHtml(pr) +
            '<div class="btnrow">' +
            (pr.id === 'local'
              ? '<button type="button" class="btn primary" id="agentUseLocal">' + esc(t('agent.useLocal')) + '</button>'
              : '<button type="button" class="btn primary" data-agent-apply="' + pr.id + '">' + esc(t(Core.isLocalProvider(pr) ? 'agent.applyLocal' : 'agent.apply')) + '</button>' +
                (pr.signupUrl ? '<a class="btn" href="' + esc(pr.signupUrl) + '" target="_blank" rel="noopener noreferrer">' +
                  esc(t('agent.official')) + '</a>' : '')) +
            '</div></div>';
        }).join('') +
        combosHtml(guide.answers) + advantageTableHtml() +
        '<div class="btnrow"><button type="button" class="btn" id="agentRestart">↺ ' + esc(t('agent.restart')) + '</button>' +
        '<button type="button" class="btn" id="agentExit">' + esc(t('agent.backToKeys')) + '</button></div>';
    }
    if (guide.phase === 'signup') {
      var pr2 = Core.providerById(guide.providerId);
      var steps = Core.signupSteps(guide.providerId);
      var isLocal2 = Core.isLocalProvider(pr2);
      return head + '<div class="card"><h2>' + esc(t(isLocal2 ? 'agent.installTitle' : 'agent.signupTitle')) + '：' + esc(providerLabel(pr2)) + localBadgeHtml(pr2) + '</h2>' +
        '<div class="notice warnbox">' + esc(t(isLocal2 ? 'agent.localSafety' : 'agent.safety')) + '</div>' +
        localInfoHtml(pr2) +
        '<ol class="checklist">' + steps.map(function (step, i) {
          return '<li><label><input type="checkbox" data-signup-step="' + step + '" ' +
            (guide.checked[step] ? 'checked' : '') + '> <span>' + esc(t('agent.step.' + step)) + '</span></label></li>';
        }).join('') + '</ol>' +
        '<div class="btnrow">' +
        (pr2.signupUrl ? '<a class="btn" href="' + esc(pr2.signupUrl) + '" target="_blank" rel="noopener noreferrer">' +
          esc(t('agent.official')) + '</a>' : '') +
        (pr2.keysUrl && pr2.keysUrl !== pr2.signupUrl
          ? '<a class="btn" href="' + esc(pr2.keysUrl) + '" target="_blank" rel="noopener noreferrer">API Keys ↗</a>' : '') +
        '<button type="button" class="btn" id="agentReadSteps">🔊 ' + esc(t('common.read')) + '</button></div>' +
        '<div class="btnrow"><button type="button" class="btn" id="agentBackResults">← ' + esc(t('common.back')) + '</button>' +
        '<button type="button" class="btn primary" id="agentGotKey">' + esc(t(isLocal2 ? 'agent.localReady' : 'agent.gotKey')) + '</button></div></div>';
    }
    if (guide.phase === 'paste') {
      return head + pasteFormHtml() +
        '<div class="btnrow"><button type="button" class="btn" id="agentBackSignup">← ' + esc(t('common.back')) + '</button></div>';
    }
    /* done */
    return head + '<div class="card"><h2>🎉 ' + esc(t('agent.savedKey')) + '</h2>' +
      '<p class="muted">' + esc(t('keys.security')) + '</p>' +
      '<div class="btnrow"><button type="button" class="btn primary" id="agentDoneKeys">' + esc(t('agent.backToKeys')) + '</button>' +
      (guide.returnTo === 'wizard'
        ? '<button type="button" class="btn warm" id="agentDoneWizard">' + esc(t('common.keep')) + ' →</button>' : '') +
      '</div></div>' + coverageHtml();
  }
  function bindAgent() {
    if (!guide || isChild()) return;
    $$('[data-agent-opt]').forEach(function (b) {
      b.addEventListener('click', function () {
        var q = Core.AGENT_QUESTIONS[guide.step];
        guide.answers[q.id] = b.dataset.agentOpt;
        if (q.id === 'purpose') guide.role = Core.PURPOSE_ROLE[b.dataset.agentOpt] || '通用';
        guide.step++;
        if (guide.step >= Core.AGENT_QUESTIONS.length) guide.phase = 'results';
        render();
      });
    });
    var back = $('#agentBack');
    if (back) back.addEventListener('click', function () { guide.step--; render(); });
    var skip = $('#agentSkip');
    if (skip) skip.addEventListener('click', function () {
      guide.step++;
      if (guide.step >= Core.AGENT_QUESTIONS.length) guide.phase = 'results';
      render();
    });
    var read = $('#agentRead');
    if (read) read.addEventListener('click', function () {
      var q = Core.AGENT_QUESTIONS[guide.step];
      speak(t('agent.q.' + q.id) + '。' + q.options.map(function (o) { return agentOptionLabel(q.id, o); }).join('、'));
    });
    var exit = $('#agentExit');
    if (exit) exit.addEventListener('click', function () {
      view = guide.returnTo === 'wizard' && wiz ? 'wizard' : 'keys'; render();
    });
    var restart = $('#agentRestart');
    if (restart) restart.addEventListener('click', function () {
      startAgentGuide({ returnTo: guide.returnTo });
    });
    var useLocal = $('#agentUseLocal');
    if (useLocal) useLocal.addEventListener('click', function () {
      toast(t('agent.useLocal'));
      view = guide.returnTo === 'wizard' && wiz ? 'wizard' : 'keys'; render();
    });
    $$('[data-agent-apply]').forEach(function (b) {
      b.addEventListener('click', function () {
        guide.providerId = b.dataset.agentApply;
        guide.checked = {};
        guide.phase = 'signup'; render();
      });
    });
    $$('[data-signup-step]').forEach(function (c) {
      c.addEventListener('change', function () { guide.checked[c.dataset.signupStep] = c.checked; });
    });
    var readSteps = $('#agentReadSteps');
    if (readSteps) readSteps.addEventListener('click', function () {
      speak(Core.signupSteps(guide.providerId).map(function (s) { return t('agent.step.' + s); }).join('。'));
    });
    var backResults = $('#agentBackResults');
    if (backResults) backResults.addEventListener('click', function () { guide.phase = 'results'; render(); });
    var gotKey = $('#agentGotKey');
    if (gotKey) gotKey.addEventListener('click', function () {
      if (!pastePrefill.roles || pastePrefill.providerId !== guide.providerId) pastePrefill = { providerId: guide.providerId, role: guide.role || '通用', roles: guide.role ? [guide.role] : [] };
      guide.phase = 'paste'; render();
    });
    var backSignup = $('#agentBackSignup');
    if (backSignup) backSignup.addEventListener('click', function () { guide.phase = 'signup'; render(); });
    bindRouting();
    if (guide.phase === 'paste') bindPasteForm(function () { guide.phase = 'done'; render(); });
    if (guide.phase === 'done') bindCoverage();
    var doneKeys = $('#agentDoneKeys');
    if (doneKeys) doneKeys.addEventListener('click', function () { view = 'keys'; render(); });
    var doneWizard = $('#agentDoneWizard');
    if (doneWizard) doneWizard.addEventListener('click', function () { view = wiz ? 'wizard' : 'keys'; render(); });
  }


  /* ----- platform strengths, combos, routing, upload guide ----- */
  function strengthText(pr) { return t('strength.' + pr.id); }
  function bestForText(pr) { return t('bestfor.' + pr.id); }
  function slotsHtml() {
    var info = keySlots();
    return '<div class="card"><h2>🎛️ ' + esc(t('keys.slots')) + '：' + info.count + ' / ' + info.slots +
      ' <span class="muted small">(max ' + info.max + ')</span></h2>' +
      '<p class="muted">' + esc(t('keys.slotsNote')) + '</p>' +
      '<div class="slotdots" aria-hidden="true">' +
      Array.from({ length: info.max }, function (_, i) {
        return '<span class="slotdot' + (i < info.count ? ' filled' : i < info.slots ? ' open' : ' locked') + '"></span>';
      }).join('') + '</div>' +
      (info.canAddSlot
        ? '<div class="btnrow"><button type="button" class="btn" id="addSlot">' + esc(t('keys.addSlot')) + '</button></div>'
        : '<p class="muted">' + esc(t('keys.maxReached')) + '</p>') + '</div>';
  }
  function freeBadgeHtml(pr) {
    if (Core.isFreeStart(pr)) return ' <span class="badge free">' + esc(t('agent.freeStart')) + '</span>';
    if (Core.isPaidOptional(pr)) return ' <span class="badge paid">' + esc(t('agent.paidOptional')) + '</span>';
    return '';
  }
  function localBadgeHtml(pr) {
    return Core.isLocalProvider(pr) ? ' <span class="badge local">' + esc(t('agent.localBadge')) + '</span>' : '';
  }
  function localInfoHtml(pr) {
    if (!Core.isLocalProvider(pr)) return '';
    return '<div class="notice">' + esc(t('agent.localKeysNote')) + '<br>' +
      '<strong>' + esc(t('agent.hardware')) + '：</strong>' + esc(t('agent.hardware.' + pr.hardware)) +
      '<br><strong>' + esc(t('agent.modelSize')) + '：</strong>' + esc(t('agent.modelSize.' + pr.modelSize)) +
      '<br>' + esc(t('agent.localTradeoff')) + '</div>';
  }
  function combosHtml(answers) {
    var combos = Core.recommendCombos(answers || {});
    return '<div class="card"><h2>🧩 ' + esc(t('agent.comboTitle')) + '</h2>' +
      '<p class="muted">' + esc(t('agent.comboNote')) + '</p>' +
      combos.map(function (combo) {
        return '<h3>' + esc(t('agent.combo.' + combo.tier)) +
          (combo.recommendedDefault ? ' <span class="badge free">' + esc(t('agent.comboDefault')) + '</span>' : '') +
          '</h3><div class="coverage">' +
          combo.slots.map(function (slot) {
            var pr = Core.providerById(slot.providerId);
            return '<div class="covrow"><span class="covrole">' + esc(providerLabel(pr)) + localBadgeHtml(pr) + freeBadgeHtml(pr) + '</span>' +
              '<span class="covstatus">' + slot.roles.map(roleLabel).map(esc).join('、') + '<br>' +
              '<span class="muted small">' + esc(t('agent.why.' + slot.why)) + '｜' + esc(strengthText(pr)) + '</span></span>' +
              (pr.id !== 'local' && !isChild()
                ? '<button type="button" class="btn" data-combo-apply="' + pr.id + '" data-combo-roles="' + esc(slot.roles.join(',')) + '">' + esc(t('agent.apply')) + '</button>' : '') +
              '</div>';
          }).join('') + '</div>';
      }).join('') + '<p class="muted small">' + esc(t('agent.comboPaidNote')) + '</p></div>';
  }
  function advantageTableHtml() {
    var rows = Core.sortedProvidersFreeFirst().map(function (pr) {
      return '<tr><td><strong>' + esc(providerLabel(pr)) + '</strong>' + localBadgeHtml(pr) +
        (pr.hkUnsupported ? '<br><span class="muted small">' + esc(t('agent.hkUnsupported')) + '</span>' : '') + '</td>' +
        '<td>' + pr.roles.map(roleLabel).map(esc).join('、') + '</td>' +
        '<td>' + esc(strengthText(pr)) + '<br><span class="muted small">' + esc(t('agent.bestFor')) + '：' + esc(bestForText(pr)) +
        (Core.isLocalProvider(pr) ? '<br>' + esc(t('agent.hardware')) + '：' + esc(t('agent.hardware.' + pr.hardware)) : '') + '</span></td>' +
        '<td>' + esc(t('agent.freePaid.' + (pr.pricing === 'free' ? 'free' : Core.isFreeStart(pr) ? 'freeTier' : 'paid'))) +
        '<br><span class="muted small">' + esc(t('agent.pricing.' + pr.pricing)) + '</span></td>' +
        '<td>' + esc(t(pr.id === 'local' || Core.isLocalProvider(pr) ? 'agent.localCol' : 'agent.cloudCol')) + '</td>' +
        '<td>' + esc(t('agent.region.' + pr.region)) + '</td>' +
        '<td>' + esc(t('agent.diff' + pr.difficulty)) + '</td></tr>';
    }).join('');
    return '<details class="card"><summary>📊 ' + esc(t('agent.advantageTable')) + '</summary>' +
      '<p class="muted">' + esc(t('agent.advantageNote')) + '</p>' +
      '<div class="tablewrap"><table><tr><th>' + esc(t('agent.colPlatform')) + '</th><th>' + esc(t('agent.colRoles')) +
      '</th><th>' + esc(t('agent.colStrength')) + '</th><th>' + esc(t('agent.colFreePaid')) + '</th><th>' +
      esc(t('agent.colLocalCloud')) + '</th><th>' + esc(t('agent.colRegion')) + '</th><th>' + esc(t('agent.colDifficulty')) + '</th></tr>' + rows + '</table></div></details>';
  }
  function routingHtml() {
    var p = project();
    var tasks = ['script', 'coach', 'storyboard', 'image', 'video', 'voice', 'review'];
    return '<div class="card"><h2>🔀 ' + esc(t('agent.routing')) + '</h2>' +
      '<p class="muted">' + esc(t('agent.routingNote')) + '</p>' +
      '<div class="notice">' + esc(t('agent.routingPrivacyNote')) + '</div><div class="coverage">' +
      tasks.map(function (task) {
        var route = Core.routeTask(task, keys);
        var pr = Core.providerById(route.providerId);
        var override = p && p.routing && p.routing[task];
        return '<div class="covrow"><span class="covrole">' + esc(t('agent.task.' + task)) + '</span>' +
          '<span class="covstatus"><strong>' + esc(route.keyName || providerLabel(pr)) + '</strong>' + localBadgeHtml(pr) +
          (route.keyName ? '（' + esc(providerLabel(pr)) + '）' : '') + '<br><span class="muted small">' +
          esc(t('agent.route.' + route.why)) + '｜' + esc(strengthText(pr)) + '</span></span>' +
          (keys.length && p
            ? '<select data-route-task="' + task + '" aria-label="' + esc(t('agent.task.' + task)) + '">' +
              '<option value="">' + esc(t('agent.route.directRole')) + ' (auto)</option>' +
              keys.map(function (k) {
                return '<option value="' + esc(k.id) + '"' + (override === k.id ? ' selected' : '') + '>' + esc(k.name) + '</option>';
              }).join('') + '</select>' : '') +
          '</div>';
      }).join('') + '</div></div>';
  }
  function bindRouting() {
    $$('[data-route-task]').forEach(function (sel) {
      sel.addEventListener('change', function () {
        var p = project(); if (!p) return;
        p.routing = p.routing || {};
        if (sel.value) p.routing[sel.dataset.routeTask] = sel.value;
        else delete p.routing[sel.dataset.routeTask];
        saveProjects(); render();
      });
    });
    $$('[data-combo-apply]').forEach(function (b) {
      b.addEventListener('click', function () {
        guide = { step: 0, phase: 'signup', answers: {}, role: '', providerId: b.dataset.comboApply,
                  checked: {}, returnTo: 'keys' };
        pastePrefill = { providerId: b.dataset.comboApply, role: (b.dataset.comboRoles || '').split(',')[0] || '通用',
                         roles: (b.dataset.comboRoles || '').split(',').filter(Boolean) };
        view = 'agent'; render();
      });
    });
    var addSlot = $('#addSlot');
    if (addSlot) addSlot.addEventListener('click', function () {
      var info = keySlots();
      if (!info.canAddSlot) { toast(t('keys.maxReached')); return; }
      settings.keySlots = Math.min(Core.MAX_KEYS, info.slots + 1);
      saveSettings(); render(); toast(t('keys.slotAdded'));
    });
  }
  function uploadGuideHtml(p) {
    if (isChild()) return '';
    var recs = Core.recommendUpload(p);
    return '<div class="card"><h2>📤 ' + esc(t('upload.title')) + '</h2>' +
      '<p class="muted">' + esc(t('upload.note')) + '</p>' +
      '<p class="muted">' + esc(t('upload.recommended')) + '</p>' +
      recs.map(function (rec) {
        var pl = Core.UPLOAD_PLATFORMS.filter(function (x) { return x.id === rec.platformId; })[0];
        var text = Core.buildUploadText(p, pl.id);
        return '<details class="uploadcard"><summary><strong>' + esc(pl.label) + '</strong>' +
          (rec.reasons.length ? ' <span class="muted small">' + rec.reasons.map(function (r) { return esc(t('upload.reason.' + r)); }).join('；') + '</span>' : '') +
          '</summary>' +
          (rec.privateDefault ? '<div class="notice warnbox">' + esc(t('upload.privateDefault')) + '</div>' : '') +
          '<ol class="checklist">' + pl.steps.map(function (step) {
            return '<li><label><input type="checkbox"> <span>' + esc(t('upload.step.' + step)) + '</span></label></li>';
          }).join('') + '</ol>' +
          '<div class="notice"><strong>' + esc(text.title) + '</strong><br>' + esc(text.description) + '<br>' + esc(text.tags) + '</div>' +
          '<div class="btnrow"><button type="button" class="btn" data-copy-upload="' + pl.id + '">📋 ' + esc(t('upload.copyText')) + '</button></div>' +
          '</details>';
      }).join('') +
      '<div class="notice warnbox">' + esc(t('upload.warn')) + '</div></div>';
  }
  function bindUploadGuide(p) {
    $$('[data-copy-upload]').forEach(function (b) {
      b.addEventListener('click', function () {
        var text = Core.buildUploadText(p, b.dataset.copyUpload);
        navigator.clipboard.writeText(text.title + '\n\n' + text.description + '\n\n' + text.tags);
        toast(t('common.copied'));
      });
    });
  }

  /* ---------- keys ---------- */
  function viewKeys() {
    if (isChild()) return '<h1>🔑 ' + esc(t('keys.title')) + '</h1><div class="notice warnbox">' + esc(t('child.hidden')) + '</div>';
    return '<h1>🔑 ' + esc(t('keys.title')) + '</h1><div class="notice">' + esc(t('keys.security')) + '</div>' +
      '<div class="card agentcard"><h2>🧭 ' + esc(t('agent.title')) + '</h2>' +
      '<p class="muted">' + esc(t('agent.intro')) + '</p>' +
      '<p class="muted">' + esc(t('keys.noKeyYet')) + '</p>' +
      '<div class="btnrow"><button type="button" class="btn primary" id="startAgentGuide">' +
      esc(t('agent.start')) + '</button></div></div>' +
      slotsHtml() +
      coverageHtml() +
      routingHtml() +
      combosHtml({}) +
      advantageTableHtml() +
      pasteFormHtml() +
      '<details class="card"><summary>' + esc(t('agent.advancedManual')) + '</summary>' +
      '<h2>' + esc(t('keys.add')) + '（' + keys.length + '/' + keySlots().slots + '）</h2>' +
      '<label class="field"><span>' + esc(t('field.keyName')) + '</span><input id="kName" placeholder="OpenAI"></label>' +
      '<fieldset class="field"><legend>' + esc(t('keys.multiRole')) + '</legend><div class="rolechecks">' +
      Core.KEY_ROLES.concat(['素材']).map(function (r) {
        return '<label class="chipcheck"><input type="checkbox" data-k-role="' + esc(r) + '"' + (r === '通用' ? ' checked' : '') + '> ' + esc(roleLabel(r)) + '</label>';
      }).join('') + '</div></fieldset>' +
      '<label class="field"><span>' + esc(t('field.provider')) + '</span><select id="kProvider">' +
      Core.PROVIDERS.filter(function (pr) { return pr.id !== 'local'; }).map(function (pr) {
        return '<option value="' + pr.id + '">' + esc(providerLabel(pr)) + '</option>'; }).join('') + '</select></label>' +
      '<label class="field"><span>' + esc(t('field.baseUrl')) + '</span><input id="kBase" value="https://api.openai.com/v1"></label>' +
      '<label class="field"><span>' + esc(t('field.chatModel')) + '</span><input id="kChatModel" value="gpt-4o-mini"></label>' +
      '<label class="field"><span>' + esc(t('field.imageModel')) + '</span><input id="kImageModel" value="gpt-image-1"></label>' +
      '<label class="field"><span>API Key</span><input id="kKey" type="password" autocomplete="off" placeholder="sk-…"></label>' +
      '<label class="field"><span><input type="checkbox" id="kRemember" style="width:auto"> ' + esc(t('field.remember')) + '</span></label>' +
      '<div class="btnrow"><button type="button" class="btn primary" id="kAdd">' + esc(t('keys.add')) + '</button></div>' +
      '<p id="kMsg" class="muted"></p></details>' +
      keys.map(function (k, i) {
        var kpr = Core.providerById(k.provider);
        return '<div class="card"><strong>' + esc(k.name) + '</strong>' + localBadgeHtml(kpr) + ' <span class="muted">' + Core.keyRoles(k).map(roleLabel).map(esc).join('、') + '｜' + esc(k.key ? Core.maskKey(k.key) : t('agent.localNoKey')) +
          '｜' + (k.remember ? '🔒' : '⏳') + '</span>' +
          '<div class="btnrow"><button type="button" class="btn" data-test-key="' + i + '">' + esc(t('keys.test')) + '</button>' +
          '<button type="button" class="btn danger" data-del-key="' + i + '">' + esc(t('common.delete')) + '</button></div>' +
          '<p class="muted" data-key-msg="' + i + '"></p></div>';
      }).join('') +
      (keys.length ? '<div class="btnrow"><button type="button" class="btn danger" id="kDeleteAll">' + esc(t('keys.deleteAll')) + '</button></div>' : '');
  }
  function bindKeys() {
    if (isChild()) return;
    var start = $('#startAgentGuide');
    if (start) start.addEventListener('click', function () { startAgentGuide({ returnTo: 'keys' }); });
    bindCoverage();
    bindRouting();
    bindPasteForm(null);
    var prov = $('#kProvider');
    if (prov) prov.addEventListener('change', function () {
      var pr = Core.providerById(prov.value);
      $('#kBase').value = pr.baseUrl; $('#kChatModel').value = pr.chatModel; $('#kImageModel').value = pr.imageModel;
    });
    var add = $('#kAdd');
    if (add) add.addEventListener('click', function () {
      var entry = {
        id: Core.uid('key'), name: $('#kName').value.trim(),
        roles: $$('[data-k-role]').filter(function (c) { return c.checked; }).map(function (c) { return c.dataset.kRole; }),
        role: ($$('[data-k-role]').filter(function (c) { return c.checked; })[0] || { dataset: { kRole: '通用' } }).dataset.kRole,
        provider: $('#kProvider').value, baseUrl: $('#kBase').value.trim(),
        chatModel: $('#kChatModel').value.trim(), imageModel: $('#kImageModel').value.trim(),
        model: $('#kChatModel').value.trim(), key: $('#kKey').value.trim(),
        remember: $('#kRemember').checked, enabled: true
      };
      var errors = validateOrToast(entry);
      if (errors.length) { $('#kMsg').textContent = errors.join('；'); return; }
      keys.push(entry); saveKeys(); render(); toast(t('agent.savedKey'));
    });
    $$('[data-del-key]').forEach(function (b) { b.addEventListener('click', function () {
      keys.splice(Number(b.dataset.delKey), 1); saveKeys(); render();
    }); });
    $$('[data-test-key]').forEach(function (b) { b.addEventListener('click', function () {
      var k = keys[Number(b.dataset.testKey)];
      var msg = document.querySelector('[data-key-msg="' + b.dataset.testKey + '"]');
      var isLocalK = Core.isLocalProvider(Core.providerById(k.provider)) || Core.isLocalUrl(k.baseUrl);
      if (!isLocalK && !confirm(t('keys.costWarn'))) return;
      msg.textContent = t('agent.testing');
      testKeyConnection(k).then(function (res) {
        if (res.ok === null) msg.textContent = t('agent.testNoPath');
        else if (res.ok) msg.textContent = t('agent.testOk');
        else if (isLocalK) msg.textContent = t('agent.localTestFail');
        else if (Core.classifyApiError(res.status, '').kind === 'quota') msg.textContent = t('error.quotaGentle');
        else msg.textContent = t('agent.testFail') + (res.status ? ' (HTTP ' + res.status + ')' : '');
      });
    }); });
    var da = $('#kDeleteAll');
    if (da) da.addEventListener('click', function () {
      if (!confirm(t('common.confirmDelete'))) return;
      keys = []; saveKeys(); render(); toast(t('keys.deleteAll'));
    });
  }

  /* ---------- settings ---------- */
  function viewSettings() {
    return '<h1>⚙️ ' + esc(t('nav.settings')) + '</h1><div class="card">' +
      '<label class="field"><span>' + esc(t('settings.language')) + '</span><select id="setLang">' +
      I18n.LANGS.map(function (l) { return '<option value="' + l.id + '"' + (I18n.getLang() === l.id ? ' selected' : '') + '>' + esc(l.label) + '</option>'; }).join('') + '</select></label>' +
      '<label class="field"><span>' + esc(t('field.whoUses')) + '</span><select id="setAge">' + Core.AGE_MODES.map(function (a) {
        return '<option value="' + a.id + '"' + (settings.ageMode === a.id ? ' selected' : '') + '>' + esc(a.label) + '</option>'; }).join('') + '</select></label>' +
      '<label class="field"><span>' + esc(t('settings.font')) + '</span><select id="setFont">' +
      [[1, t('ui.fontStd')], [2, t('ui.fontLg')], [3, t('ui.fontXl')]].map(function (f) {
        return '<option value="' + f[0] + '"' + (settings.fontScale === f[0] ? ' selected' : '') + '>' + f[1] + '</option>'; }).join('') + '</select></label>' +
      '<label class="field"><span><input type="checkbox" id="setContrast" style="width:auto" ' + (settings.contrast ? 'checked' : '') + '> ' + esc(t('settings.contrast')) + '</span></label>' +
      '<label class="field"><span><input type="checkbox" id="setMotion" style="width:auto" ' + (settings.reduceMotion ? 'checked' : '') + '> ' + esc(t('settings.motion')) + '</span></label>' +
      '<label class="field"><span><input type="checkbox" id="setSen" style="width:auto" ' + (settings.sen ? 'checked' : '') + '> ' + esc(t('settings.sen')) + '</span></label>' +
      '<div class="btnrow"><button type="button" class="btn primary" id="setSave">' + esc(t('common.save')) + '</button>' +
      '<button type="button" class="btn" id="setWizard">🧭 ' + esc(t('home.guide')) + '</button></div></div>' +
      '<div class="card"><p class="muted">🕊️ ' + esc(t('settings.noAds')) + '</p></div>' +
      t('ui.privacyCard');
  }
  function bindSettings() {
    $('#setLang').addEventListener('change', function () { I18n.setLang(this.value); render(); });
    $('#setSave').addEventListener('click', function () {
      settings.ageMode = $('#setAge').value;
      settings.fontScale = Number($('#setFont').value);
      settings.contrast = $('#setContrast').checked;
      settings.reduceMotion = $('#setMotion').checked;
      settings.sen = $('#setSen').checked;
      saveSettings(); render(); toast(t('common.saved'));
    });
    $('#setWizard').addEventListener('click', function () { startWizard(); });
  }

  /* ---------- boot ---------- */
  $('#langSelect').value = I18n.getLang();
  $('#langSelect').addEventListener('change', function () { I18n.setLang(this.value); render(); });
  $('#modeSimple').addEventListener('click', function () { settings.mode = 'simple'; saveSettings(); render(); });
  $('#modeAdvanced').addEventListener('click', function () {
    if (isChild()) { toast(t('child.hidden')); return; }
    settings.mode = 'advanced'; saveSettings(); render();
  });
  if ('serviceWorker' in navigator && location.protocol.indexOf('http') === 0) {
    navigator.serviceWorker.register('sw.js').catch(function () {});
  }
  render();
  migrateMedia();
  if (!settings.onboarded && !projects.length) {
    settings.onboarded = true; saveSettings();
    startWizard();
  }
})();
