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
    catch (e) { toast('裝置儲存空間不足，圖片可能未保存到。請匯出項目備份。'); return false; }
  }
  var settings = Object.assign({ fontScale: 1, contrast: false, reduceMotion: false, sen: false, ageMode: 'adult', mode: 'simple', onboarded: false },
    loadJSON('oms-settings', {}));
  var projects = loadJSON('oms-projects', []);
  var currentId = loadJSON('oms-current', null);
  function project() { return projects.filter(function (p) { return p.id === currentId; })[0] || null; }
  function saveProjects() {
    projects.forEach(function (p) { p.updatedAt = new Date().toISOString(); });
    saveJSON('oms-projects', projects); saveJSON('oms-current', currentId);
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
  function keyForRole(role) {
    return keys.filter(function (k) { return k.role === role && k.enabled !== false; })[0] ||
           keys.filter(function (k) { return k.role === '通用' && k.enabled !== false; })[0] || null;
  }
  function aiChat(role, prompt) {
    var k = keyForRole(role);
    if (!k) return Promise.reject(new Error('no-key'));
    return fetch(k.baseUrl.replace(/\/$/, '') + '/chat/completions', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'Authorization': 'Bearer ' + k.key },
      body: JSON.stringify({ model: k.chatModel || k.model, messages: [{ role: 'user', content: prompt }], temperature: 0.7 })
    }).then(function (r) {
      if (!r.ok) throw new Error('HTTP ' + r.status);
      return r.json();
    }).then(function (j) { return j.choices[0].message.content; });
  }
  function aiImage(prompt, aspect) {
    var k = keyForRole('畫面生成');
    if (!k) return Promise.reject(new Error('no-key'));
    var size = aspect === '9:16' ? '1024x1536' : aspect === '16:9' ? '1536x1024' : '1024x1024';
    return fetch(k.baseUrl.replace(/\/$/, '') + '/images/generations', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'Authorization': 'Bearer ' + k.key },
      body: JSON.stringify({ model: k.imageModel || k.model, prompt: prompt, size: size, n: 1 })
    }).then(function (r) {
      if (!r.ok) throw new Error('HTTP ' + r.status);
      return r.json();
    }).then(function (j) {
      var d = j.data && j.data[0];
      if (!d) throw new Error('empty');
      return d.b64_json ? 'data:image/png;base64,' + d.b64_json : d.url;
    });
  }

  /* ---------- speech ---------- */
  function speak(text) {
    if (!('speechSynthesis' in window)) { toast(t('error.noVoice')); return; }
    speechSynthesis.cancel();
    var u = new SpeechSynthesisUtterance(text);
    u.lang = I18n.getLang() === 'en' ? 'en-US' : I18n.getLang() === 'zh-Hans' ? 'zh-CN' : 'zh-HK';
    u.rate = settings.ageMode === 'elder' ? 0.85 : 1;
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
      '<p class="muted">一次只問一條，唔明有解釋，可跳過可返回。小朋友、長者、SEN 都跟到。</p>' +
      '<div class="btnrow"><button type="button" class="btn primary" id="startWizard">' + esc(t('home.guide')) + '</button>' +
      '<button type="button" class="btn warm" id="startOneClick">⚡ ' + esc(t('home.oneclick')) + '</button></div>' +
      '<p class="muted small">' + esc(t('home.oneclickDesc')) + '</p></div>' +
      (p ? '<div class="card"><h2>📁 ' + esc(p.name) + '</h2><p class="muted">' + esc(p.idea || '') + '</p>' +
        '<div class="btnrow"><button type="button" class="btn primary" id="continueProject">' + esc(t('common.keep')) + '</button></div></div>' : '') +
      '<div class="card"><h2>💡 ' + esc(t('nav.ideas')) + '</h2><p class="muted">未有想法？抽靈感卡，或者答幾條引導問題，中心幫你整理成想法。</p>' +
      '<div class="btnrow"><button type="button" class="btn" id="goIdeas">' + esc(t('ideas.inspire')) + '</button></div></div>';
  }
  function outputLabel(id) {
    var map = { image: t('image.only'), video: '製作影片', both: '圖片加影片' };
    if (I18n.getLang() === 'en') map = { image: 'Images only', video: 'Make a video', both: 'Images + video' };
    if (I18n.getLang() === 'zh-Hans') map = { image: '只出图片', video: '制作影片', both: '图片加影片' };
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
        '<label class="field"><span class="sr-only">idea</span><textarea id="wizIdea" placeholder="例如：婆婆同孫女去海邊，學識分享">' + esc(d.idea) + '</textarea></label>' +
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
        '<label class="field"><span>' + esc(t('field.audience')) + '</span><input id="wizAudience" value="' + esc(d.brief.audience) + '" placeholder="例如：家長同小朋友"></label>' +
        (d.outputType !== 'image'
          ? '<label class="field"><span>' + esc(t('field.duration')) + '</span><select id="wizDuration">' +
            [15, 30, 60, 120, 180].map(function (s) { return '<option value="' + s + '"' + (d.brief.durationSec === s ? ' selected' : '') + '>' + s + ' 秒</option>'; }).join('') + '</select></label>'
          : '<label class="field"><span>' + esc(t('image.use')) + '</span><select id="wizImageUse">' +
            Core.IMAGE_USES.map(function (u) { return '<option value="' + u.id + '"' + (d.brief.imageUse === u.id ? ' selected' : '') + '>' + esc(u.label) + '</option>'; }).join('') + '</select></label>' +
            '<label class="field"><span>' + esc(t('image.count')) + '</span><input type="number" id="wizImageCount" min="1" max="12" value="' + d.brief.imageCount + '"></label>') +
        '<label class="field"><span>' + esc(t('field.aspect')) + '</span><select id="wizAspect">' + Core.ASPECTS.map(function (a) {
          return '<option value="' + a.id + '"' + (d.brief.aspect === a.id ? ' selected' : '') + '>' + esc(a.label) + '</option>'; }).join('') + '</select></label>';
    } else if (step === 'key') {
      body = '<h2>' + esc(t('wizard.key')) + '</h2><div class="notice">' + esc(t('wizard.keyHelp')) + '</div>' +
        (d.ageMode === 'child' ? '<p class="muted">' + esc(t('child.hidden')) + '</p>'
          : '<p class="muted">而家有 ' + keys.length + ' 個 Key。可以之後先喺「AI Key 中心」加，唔使而家決定。</p>' +
            '<div class="btnrow"><button type="button" class="btn warm" id="wizAgentGuide">' +
            esc(t('agent.start')) + '</button></div>' +
            '<p class="muted small">' + esc(t('agent.intro')) + '</p>');
    } else if (step === 'confirm') {
      body = '<h2>' + esc(t('wizard.confirm')) + '</h2><dl class="kv">' +
        '<dt>' + esc(t('field.whoUses')) + '</dt><dd>' + esc((Core.AGE_MODES.filter(function (a) { return a.id === d.ageMode; })[0] || {}).label || d.ageMode) + (d.sen ? '＋SEN 易讀' : '') + '</dd>' +
        '<dt>整咩</dt><dd>' + esc(outputLabel(d.outputType)) + '</dd>' +
        '<dt>' + esc(t('field.idea')) + '</dt><dd>' + esc(d.idea || '（未填，會用溫暖小故事範例）') + '</dd>' +
        '<dt>' + esc(t('field.style')) + '</dt><dd>' + esc(Core.styleById(d.brief.style).label) + '</dd>' +
        '<dt>用途／受眾</dt><dd>' + esc(d.brief.purpose) + '／' + esc(d.brief.audience) + '</dd>' +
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
        who: '揀年齡唔係考試，係幫中心調校字體大小、步驟多少同範本。小朋友模式會收起 API Key 同外部連結，要大人陪同。',
        what: '只出圖片就唔使行影片步驟；製作影片會一步一步做劇本分鏡；兩樣都要就揀圖片加影片。中途可以改。',
        idea: '講一句就得，例如「介紹我間小店」或者「小貓學識分享」。唔完整唔緊要，創意工坊會引導你補完。',
        style: '風格決定顏色同畫面感覺，之後隨時可以換。',
        details: '用途同受眾幫中心揀啱語氣；比例跟發布平台揀，手機短片多數直度 9:16。',
        key: t('wizard.keyHelp'),
        confirm: '睇清楚先開始，開始之後每一步都可以返轉頭改，內容唔會唔見。'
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
    var body = '<h1>💡 ' + esc(t('nav.ideas')) + '</h1><p class="muted">創意教練只負責引導同整理，唔會覆蓋你原意。想法選定後一鍵入製作流程。</p>' +
      '<div class="steps" role="tablist">' + tabs.map(function (tb) {
        return '<button type="button" data-ideatab="' + tb[0] + '"' + (ideaTab === tb[0] ? ' aria-current="step"' : '') + '>' + esc(tb[1]) + '</button>';
      }).join('') + '</div>';
    if (ideaTab === 'inspire') {
      body += '<div class="card"><h2>🎴 靈感卡／故事骰</h2>' +
        '<p class="muted">每日一題：' + esc(Core.DAILY_TOPICS[new Date().getDate() % Core.DAILY_TOPICS.length]) +
        '｜限制挑戰：' + esc(Core.CONSTRAINTS[new Date().getDate() % Core.CONSTRAINTS.length]) + '</p>' +
        (inspCards ? '<div class="grid cols3">' + Object.keys(inspCards).map(function (cat) {
          return '<div class="shot"><strong>' + esc(cat) + '</strong><p>' + esc(inspCards[cat]) + '</p>' +
            '<button type="button" class="chip" data-lock="' + esc(cat) + '" aria-pressed="' + !!inspLocked[cat] + '">' +
            (inspLocked[cat] ? '🔒 已鎖定' : '🔓 ' + esc(t('ideas.lock'))) + '</button></div>';
        }).join('') + '</div><div class="notice">' + esc(Core.inspirationToIdea(inspCards)) + '</div>' : '<p class="muted">撳掣抽六張卡：題材、角色、地點、物件、情緒、轉折。鍾意嘅卡可以鎖定，其餘再抽。</p>') +
        '<div class="btnrow"><button type="button" class="btn primary" id="drawCards">🎴 ' + esc(t('ideas.draw')) + '</button>' +
        (inspCards ? '<button type="button" class="btn warm" id="useInsp">' + esc(t('ideas.useThis')) + '</button>' +
          '<button type="button" class="btn" id="saveInsp">存入想法庫</button>' : '') + '</div></div>';
    } else if (ideaTab === 'fragment') {
      var q = Core.GUIDED_QUESTIONS[guidedIdx];
      body += '<div class="card"><h2>🧭 引導問題 (' + (guidedIdx + 1) + '/' + Core.GUIDED_QUESTIONS.length + ')</h2>';
      if (q) {
        body += '<p style="font-size:1.25rem;font-weight:700">' + esc(q.q) + '</p><p class="muted">' + esc(q.hint) + '</p>' +
          '<label class="field"><span class="sr-only">answer</span><input id="guidedAns" value="' + esc(guidedAnswers[q.id] || '') + '" placeholder="打一句，或者撳下面範例"></label>' +
          '<div>' + q.examples.map(function (e) { return '<button type="button" class="chip" data-example="' + esc(e) + '">' + esc(e) + '</button>'; }).join('') + '</div>' +
          '<div class="btnrow"><button type="button" class="btn" id="guidedVoice">🎙️ ' + esc(t('common.voice')) + '</button>' +
          '<button type="button" class="btn" id="guidedRead">🔊 ' + esc(t('common.read')) + '</button>' +
          (guidedIdx > 0 ? '<button type="button" class="btn" id="guidedBack">' + esc(t('common.back')) + '</button>' : '') +
          '<button type="button" class="btn" id="guidedSkip">' + esc(t('common.skip')) + '</button>' +
          '<button type="button" class="btn primary" id="guidedNext">' + esc(t('common.next')) + '</button></div>';
      } else {
        var idea = Core.guidedToIdea(guidedAnswers);
        body += '<div class="notice">' + esc(idea || '未有答案，返去答一兩條都得。') + '</div>' +
          '<div class="btnrow"><button type="button" class="btn" id="guidedRestart">重新答</button>' +
          '<button type="button" class="btn warm" id="useGuided">' + esc(t('ideas.useThis')) + '</button>' +
          '<button type="button" class="btn" id="saveGuided">存入想法庫</button></div>';
      }
      body += '</div>';
    } else if (ideaTab === 'improve') {
      body += '<div class="card"><h2>🔧 SCAMPER 改進想法</h2>' +
        '<label class="field"><span>原本嘅想法</span><textarea id="scamperBase">' + esc(p ? p.idea : '') + '</textarea></label>' +
        Core.SCAMPER.map(function (s) {
          return '<label class="field"><span>' + esc(s.label) + '：' + esc(s.q) + '</span>' +
            '<input data-scamper="' + s.id + '" value="' + esc(scamperAnswers[s.id] || '') + '" placeholder="可跳過"></label>';
        }).join('') +
        '<div class="btnrow"><button type="button" class="btn primary" id="scamperMake">整理成新想法</button></div><div id="scamperOut"></div></div>';
    } else {
      var ideas = p ? (p.ideas || []) : loadJSON('oms-ideas', []);
      body += '<div class="card"><h2>📚 ' + esc(t('ideas.library')) + '（' + ideas.length + '）</h2>' +
        (ideas.length ? ideas.map(function (it, i) {
          return '<div class="shot"><p>' + esc(it.text) + '</p><p class="muted small">' +
            esc(it.tags || '') + '｜鍾意 ' + (it.like || 3) + '/5｜易做 ' + (it.easy || 3) + '/5｜啱觀眾 ' + (it.fit || 3) + '/5</p>' +
            '<div class="btnrow"><button type="button" class="btn primary" data-useidea="' + i + '">' + esc(t('ideas.useThis')) + '</button>' +
            '<button type="button" class="btn" data-mergeidea="' + i + '">同下一個合併</button>' +
            '<button type="button" class="btn danger" data-delidea="' + i + '">' + esc(t('common.delete')) + '</button></div></div>';
        }).join('') : '<p class="muted">未有想法。去抽靈感卡或者答引導問題，存低之後喺度揀。</p>') + '</div>';
    }
    if (advanced()) {
      body += '<div class="card"><h2>🎓 創意技法庫（進階）</h2><p class="muted">SCAMPER、故事圈、英雄旅程、起承轉合、AIDA 廣告結構、受眾同理心圖。開頭 3 秒鈎子：用問題、反差或者結果先行留住觀眾。</p>' +
        '<div class="btnrow"><button type="button" class="btn" id="hookGen">生成鈎子／標題</button></div><div id="hookOut"></div></div>';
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
    store.save(); toast('已存入想法庫');
  }
  function useIdea(text) {
    var p = project();
    if (!p) { startWizard(); wiz.draft.idea = text; wiz.step = 3; render(); return; }
    p.idea = text; p.ideaSource = '創意工坊';
    buildProjectContent(p);
    view = 'studio'; studioStep = 1; render(); toast('想法已帶入製作流程');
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
      var text = base + (extras ? '（改進版——' + extras + '）' : '');
      $('#scamperOut').innerHTML = '<div class="notice">' + esc(text) + '</div>' +
        '<div class="btnrow"><button type="button" class="btn warm" id="useScamper">' + esc(t('ideas.useThis')) + '</button>' +
        '<button type="button" class="btn" id="saveScamper">存入想法庫（保留原版）</button></div>';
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
      else toast('冇下一個想法可以合併');
    }); });
    var hook = $('#hookGen'); if (hook) hook.addEventListener('click', function () {
      var idea = (project() && project().idea) || '呢個故事';
      $('#hookOut').innerHTML = '<div class="notice">鈎子：<br>1. 你估唔估到結局？' + esc(idea) + '<br>2. 三秒睇到最重要一幕<br>3. 如果係你，你會點揀？<br>標題：' + esc(idea.slice(0, 18)) + '｜完整版</div>';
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
    if (!p) return '<h1>' + esc(t('nav.create')) + '</h1><div class="card"><p>未有項目。撳下面開始引導，逐步問你，唔使填空白表單。</p>' +
      '<div class="btnrow"><button type="button" class="btn primary" id="studioStart">' + esc(t('home.guide')) + '</button></div></div>';
    var steps = studioSteps(p);
    if (studioStep >= steps.length) studioStep = steps.length - 1;
    var missing = Core.missingGuidance(p);
    var head = '<h1>' + esc(p.name) + ' <span class="muted small">' + esc(outputLabel(p.outputType)) + ' · ' + esc(t('common.saved')) + '</span></h1>' +
      '<div class="steps">' + steps.map(function (s, i) {
        return '<button type="button" data-step="' + i + '"' + (i === studioStep ? ' aria-current="step"' : '') + '>' + (i + 1) + '. ' + esc(s.label) + '</button>';
      }).join('') + '</div>' +
      '<div class="btnrow"><button type="button" class="btn" data-switch-output="image">🖼️ ' + esc(t('image.only')) + '</button>' +
      '<button type="button" class="btn" data-switch-output="video">🎬 製作影片</button>' +
      '<button type="button" class="btn" data-switch-output="both">🖼️🎬 圖片加影片</button></div>' +
      (missing.length && steps[studioStep].id !== 'brief'
        ? '<div class="notice warnbox"><strong>補充資料引導：</strong>' + esc(missing[0].q) +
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
      '<div class="btnrow"><button type="button" class="btn primary" id="rebuildContent">按需求重新生成</button>' +
      (p.outputType !== 'image' ? '<button type="button" class="btn warm" id="oneClickBtn">⚡ ' + esc(t('home.oneclick')) + '</button>' : '') + '</div></div>';
  }
  function stepScript(p) {
    return '<div class="card"><h2>' + esc(t('step.script')) + '</h2>' +
      '<p class="muted">廣東話旁白、繁體字幕。逐場可改，總長 ' + Core.fmtTime(Core.totalDuration(p.scenes)) +
      '（目標 ' + Core.fmtTime(p.brief.durationSec) + '）。</p>' +
      p.scenes.map(function (s, i) {
        return '<div class="shot"><strong>' + esc(s.title) + '</strong>' +
          '<label class="field"><span>' + esc(t('field.sceneDesc')) + '</span><textarea data-scene-desc="' + i + '">' + esc(s.desc) + '</textarea></label>' +
          '<label class="field"><span>' + esc(t('field.narration')) + '</span><textarea data-scene-narr="' + i + '">' + esc(s.narration) + '</textarea></label>' +
          '<label class="field"><span>' + esc(t('field.seconds')) + '</span><input type="number" min="2" max="60" data-scene-dur="' + i + '" value="' + s.durationSec + '"></label>' +
          '<div class="btnrow"><button type="button" class="btn" data-speak-scene="' + i + '">🔊 ' + esc(t('common.read')) + '</button>' +
          '<button type="button" class="btn" data-del-scene="' + i + '">' + esc(t('common.delete')) + '</button></div></div>';
      }).join('') +
      '<div class="btnrow"><button type="button" class="btn" id="addScene">＋ 加一場</button>' +
      '<button type="button" class="btn" id="regenScript">' + esc(t('common.regen')) + '成個劇本</button>' +
      (!isChild() ? '<button type="button" class="btn" id="aiScript">🤖 用 AI 優化劇本（自帶 Key）</button>' : '') + '</div>' +
      '<div id="aiScriptOut"></div></div>';
  }
  function stepCharacters(p) {
    return '<div class="card"><h2>' + esc(t('step.characters')) + '</h2>' +
      '<p class="muted">角色卡加畫風鎖定，令每個鏡頭嘅角色唔變樣。風格：' + esc(Core.styleById(p.brief.style).label) + '</p>' +
      p.characters.map(function (c, i) {
        return '<div class="shot"><label class="field"><span>' + esc(t('field.charName')) + '</span><input data-char-name="' + i + '" value="' + esc(c.name) + '"></label>' +
          '<label class="field"><span>' + esc(t('field.charLook')) + '</span><textarea data-char-look="' + i + '">' + esc(c.look) + '</textarea></label>' +
          (advanced() ? '<label class="field"><span>' + esc(t('field.charToken')) + '</span><textarea data-char-token="' + i + '">' + esc(c.token) + '</textarea></label>' : '') +
          '</div>';
      }).join('') +
      '<div class="btnrow"><button type="button" class="btn" id="addChar">＋ 加角色</button>' +
      '<button type="button" class="btn primary" id="applyChars">套用到分鏡提示詞</button></div></div>';
  }
  function stepStoryboard(p) {
    return '<div class="card"><h2>' + esc(t('step.storyboard')) + '</h2>' +
      '<p class="muted">共 ' + p.shots.length + ' 鏡，總長 ' + Core.fmtTime(Core.totalDuration(p.shots)) + '。</p>' +
      (advanced() ? '<div class="timeline">' + p.shots.map(function (s, i) {
        return '<div class="segbar" style="flex-grow:' + s.durationSec + '">鏡' + (i + 1) + '<br>' + s.durationSec + 's</div>';
      }).join('') + '</div>' : '') +
      p.shots.map(function (s, i) {
        var recs = Core.recommendPlatforms(s, p);
        return '<div class="shot"><strong>鏡 ' + (i + 1) + '｜' + esc(s.title) + '</strong>' +
          (s.imageData ? '<img class="thumb" alt="分鏡圖" src="' + s.imageData + '">' : '') +
          '<label class="field"><span>' + esc(t('field.shotDesc')) + '</span><textarea data-shot-desc="' + i + '">' + esc(s.desc) + '</textarea></label>' +
          '<label class="field"><span>' + esc(t('field.subtitle')) + '</span><input data-shot-sub="' + i + '" value="' + esc(s.subtitle) + '"></label>' +
          '<label class="field"><span>' + esc(t('field.seconds')) + '</span><input type="number" min="2" max="30" data-shot-dur="' + i + '" value="' + s.durationSec + '"></label>' +
          '<label class="field"><span>' + esc(t('field.camera')) + '</span><select data-shot-cam="' + i + '">' + Core.CAMERAS.map(function (c) {
            return '<option ' + (s.camera === c ? 'selected' : '') + '>' + esc(c) + '</option>'; }).join('') + '</select></label>' +
          '<label class="field"><span>' + esc(t('field.transition')) + '</span><select data-shot-trans="' + i + '">' + Core.TRANSITIONS.map(function (c) {
            return '<option ' + (s.transition === c ? 'selected' : '') + '>' + esc(c) + '</option>'; }).join('') + '</select></label>' +
          (advanced() ? '<details><summary>提示詞（進階）</summary>' +
            '<label class="field"><span>' + esc(t('field.promptImage')) + '</span><textarea data-shot-ip="' + i + '">' + esc(s.imagePrompt) + '</textarea></label>' +
            '<label class="field"><span>' + esc(t('field.promptVideo')) + '</span><textarea data-shot-vp="' + i + '">' + esc(s.videoPrompt) + '</textarea></label>' +
            '<label class="field"><span>' + esc(t('field.promptNegative')) + '</span><textarea data-shot-neg="' + i + '">' + esc(s.negative) + '</textarea></label>' +
            '<label class="field"><span>seed</span><input type="number" data-shot-seed="' + i + '" value="' + s.seed + '"></label>' +
            '<div class="btnrow"><button type="button" class="btn" data-copy-prompt="' + i + '">' + esc(t('common.copy')) + '提示詞</button></div></details>' : '') +
          '<p class="muted small">平台推薦：' + recs.map(function (r) { return '<strong>' + esc(r.name) + '</strong>（' + esc(r.reason) + '）'; }).join('；') + '</p>' +
          '<div class="btnrow"><button type="button" class="btn" data-move-shot="' + i + ':-1">↑ 上移</button>' +
          '<button type="button" class="btn" data-move-shot="' + i + ':1">↓ 下移</button>' +
          '<button type="button" class="btn danger" data-del-shot="' + i + '">' + esc(t('common.delete')) + '</button></div></div>';
      }).join('') +
      '<div class="btnrow"><button type="button" class="btn" id="addShot">＋ 加一鏡</button>' +
      '<button type="button" class="btn" id="copyAllPrompts">' + esc(t('common.copy')) + '全部提示詞</button></div></div>';
  }
  function imageItemCard(p, item, i, kind) {
    return '<div class="shot imgitem"><strong>' + esc(item.title) + '</strong>' +
      (item.imageData ? '<img class="thumb" alt="' + esc(item.title) + '" src="' + item.imageData + '">' : '<p class="muted">未有圖</p>') +
      '<p class="muted small">' + esc(item.imageSource === 'ai' ? 'AI 生成（自帶 Key）' : item.imageSource === 'upload' ? '自己上載' : '本機插圖生成') + '</p>' +
      '<label class="field"><span>' + esc(t('field.shotDesc')) + '</span><textarea data-item-desc="' + kind + ':' + i + '">' + esc(item.desc) + '</textarea></label>' +
      (kind === 'image' ? '<label class="field"><span>' + esc(t('field.imageText')) + '</span><input data-item-text="' + i + '" value="' + esc(item.text || '') + '"></label>' : '') +
      '<label class="field"><span>' + esc(t('field.colorGrade')) + '</span><select data-item-filter="' + kind + ':' + i + '">' +
      [['none', '原色'], ['film', '電影'], ['fresh', '清新'], ['retro', '懷舊'], ['vivid', '鮮豔'], ['bw', '黑白']].map(function (f) {
        return '<option value="' + f[0] + '"' + (item.filter === f[0] ? ' selected' : '') + '>' + f[1] + '</option>'; }).join('') + '</select></label>' +
      (advanced() ? '<label class="field"><span>' + esc(t('field.brightness')) + ' ' + item.brightness + '</span><input type="range" min="50" max="150" data-item-bright="' + kind + ':' + i + '" value="' + item.brightness + '"></label>' +
        '<label class="field"><span>' + esc(t('field.contrast')) + ' ' + item.contrast + '</span><input type="range" min="50" max="150" data-item-contrast="' + kind + ':' + i + '" value="' + item.contrast + '"></label>' +
        '<label class="field"><span>' + esc(t('field.saturate')) + ' ' + item.saturate + '</span><input type="range" min="0" max="200" data-item-sat="' + kind + ':' + i + '" value="' + item.saturate + '"></label>' +
        '<details><summary>提示詞（進階）</summary><pre>' + esc(item.imagePrompt) + '</pre></details>' : '') +
      '<div class="btnrow">' +
      '<button type="button" class="btn" data-gen-local="' + kind + ':' + i + '">🎨 本機生成／換一款</button>' +
      (!isChild() ? '<button type="button" class="btn" data-gen-ai="' + kind + ':' + i + '">🤖 ' + esc(t('image.aiGenerate')) + '</button>' : '') +
      '<label class="btn">📤 ' + esc(t('image.upload')) + '<input type="file" accept="image/*" hidden data-upload="' + kind + ':' + i + '"></label>' +
      (item.imageData ? '<a class="btn" download="' + esc(item.title) + '.png" href="' + item.imageData + '">⬇ PNG</a>' : '') +
      '</div><div data-item-msg="' + kind + ':' + i + '"></div></div>';
  }
  function stepVisuals(p) {
    var isImage = p.outputType === 'image';
    var items = isImage ? p.imageItems : p.shots;
    var kind = isImage ? 'image' : 'shot';
    return '<div class="card"><h2>' + esc(t('step.visuals')) + '</h2>' +
      '<div class="notice">' + esc(t('image.localNote')) + '</div>' +
      '<div class="btnrow"><button type="button" class="btn primary" id="genAllLocal">🎨 全部本機生成</button>' +
      (!isChild() ? '<button type="button" class="btn" id="genAllAi">🤖 全部 AI 生圖（批量）</button>' : '') +
      (isImage ? '<button type="button" class="btn warm" id="downloadZip">⬇ ' + esc(t('image.downloadAll')) + '</button>' +
        '<button type="button" class="btn" id="toVideo">🎬 ' + esc(t('image.makeVideo')) + '</button>' : '') +
      '</div><div id="batchMsg"></div>' +
      '<div class="imggrid">' + items.map(function (it, i) { return imageItemCard(p, it, i, kind); }).join('') + '</div></div>';
  }
  function stepAudio(p) {
    return '<div class="card"><h2>' + esc(t('step.audio')) + '</h2>' +
      '<label class="field"><span>' + esc(t('field.music')) + '</span><select id="musicType">' +
      [['generated', '本機生成配樂（無版權問題）'], ['upload', '上載自己音樂'], ['none', '無音樂']].map(function (m) {
        return '<option value="' + m[0] + '"' + (p.settings.music === m[0] ? ' selected' : '') + '>' + m[1] + '</option>'; }).join('') + '</select></label>' +
      '<label class="field"><span>' + esc(t('field.musicMood')) + '</span><select id="musicMood">' +
      [['warm', '溫暖'], ['happy', '開心'], ['calm', '平靜'], ['film', '電影感']].map(function (m) {
        return '<option value="' + m[0] + '"' + (p.settings.musicMood === m[0] ? ' selected' : '') + '>' + m[1] + '</option>'; }).join('') + '</select></label>' +
      '<label class="field"><span>' + esc(t('field.musicUpload')) + '</span><input type="file" id="musicFile" accept="audio/*"></label>' +
      '<label class="field"><span><input type="checkbox" id="subtitlesOn" style="width:auto" ' + (p.settings.subtitles ? 'checked' : '') + '> ' + esc(t('field.subtitlesOn')) + '</span></label>' +
      '<h3>逐鏡旁白</h3><p class="muted">可以錄自己聲音逐鏡錄，或者用朗讀預覽。錄音只存喺呢部裝置嘅今次工作階段。</p>' +
      p.shots.map(function (s, i) {
        return '<div class="shot"><strong>鏡 ' + (i + 1) + '</strong><p>' + esc(s.narration) + '</p>' +
          '<div class="btnrow"><button type="button" class="btn" data-speak-shot="' + i + '">🔊 朗讀預覽</button>' +
          '<button type="button" class="btn" data-record-shot="' + i + '">🎙️ 錄旁白</button>' +
          '<span class="muted" data-record-status="' + i + '">' + (narrationBlobs[s.id] ? '✅ 已錄' : '') + '</span></div></div>';
      }).join('') +
      '<div class="btnrow"><button type="button" class="btn" id="downloadSrt">⬇ SRT 字幕</button></div></div>';
  }
  var narrationBlobs = {}, musicBuffer = null, lastVideo = null, renderSignal = null;
  function stepVideo(p) {
    var missingImg = p.shots.filter(function (s) { return !s.imageData; }).length;
    var mime = Engine.pickMimeType();
    return '<div class="card"><h2>' + esc(t('step.video')) + '</h2>' +
      '<h3>' + esc(t('video.precheck')) + '</h3><dl class="kv">' +
      '<dt>鏡數</dt><dd>' + p.shots.length + '</dd><dt>總長</dt><dd>' + Core.fmtTime(Core.totalDuration(p.shots) + 4) + '（連標題片尾）</dd>' +
      '<dt>未有圖嘅鏡</dt><dd>' + missingImg + (missingImg ? '（會用本機插圖補上）' : '') + '</dd>' +
      '<dt>音樂</dt><dd>' + esc(p.settings.music) + '</dd>' +
      '<dt>輸出格式</dt><dd>' + esc(mime ? mime.split(';')[0] : '呢部瀏覽器唔支援 MediaRecorder') + '</dd></dl>' +
      '<p class="muted small">' + esc(t('video.formatNote')) + '渲染時間大約等於片長，請保持頁面開啟。</p>' +
      '<div class="btnrow"><button type="button" class="btn primary" id="renderBtn">🎬 ' + esc(t('video.render')) + '</button>' +
      '<button type="button" class="btn danger" id="renderCancel" hidden>取消</button></div>' +
      '<div class="progress" hidden id="renderProgressWrap"><i id="renderProgress" style="width:0%"></i></div>' +
      '<p id="renderStatus" class="muted"></p><div id="videoOut">' +
      (lastVideo && lastVideo.projectId === p.id
        ? '<p>' + esc(t('video.done')) + '</p><video class="preview" controls src="' + lastVideo.url + '"></video>' +
          '<div class="btnrow"><a class="btn primary" download="' + esc(p.name) + '.' + lastVideo.ext + '" href="' + lastVideo.url + '">⬇ 下載影片（' + lastVideo.ext.toUpperCase() + '）</a></div>'
        : '') + '</div></div>';
  }
  function stepExport(p) {
    var items = p.outputType === 'image' ? p.imageItems : p.shots;
    return '<div class="card"><h2>' + esc(t('step.export')) + '</h2>' +
      '<div class="btnrow">' +
      '<button type="button" class="btn primary" id="expZip">⬇ 圖片 ZIP（' + items.length + ' 張）</button>' +
      '<button type="button" class="btn" id="expCover">⬇ 封面圖 PNG</button>' +
      (p.outputType !== 'image' ? '<button type="button" class="btn" id="expSrt">⬇ SRT 字幕</button>' +
        '<button type="button" class="btn" id="expCsv">⬇ CSV 分鏡表</button>' : '') +
      '<button type="button" class="btn" id="expMd">⬇ 製作包 Markdown</button>' +
      '<button type="button" class="btn" id="expJson">⬇ 項目 JSON（不含 Key）</button></div>' +
      (p.outputType === 'image' ? '<div class="btnrow"><button type="button" class="btn warm" id="toVideo2">🎬 ' + esc(t('image.makeVideo')) + '</button></div>' : '') +
      '<h3>發布草稿</h3><div class="notice">標題：' + esc(p.name) + '<br>簡介：' + esc(p.idea) +
      '<br>Hashtag：#一站式製作中心 #' + esc(p.brief.purpose) + ' #香港創作</div>' +
      '<h3>QC 檢查清單</h3><ul><li>角色跨鏡頭一致？</li><li>字幕同旁白同步？</li><li>音樂／圖片版權確認？</li>' +
      '<li>比例啱發布平台？</li><li>AI 生成內容有冇需要披露？</li></ul>' +
      (advanced() ? '<h3>互通匯出（進階）</h3><div class="btnrow">' +
        '<button type="button" class="btn" data-interop="comfy">ComfyUI 提示詞包</button>' +
        '<button type="button" class="btn" data-interop="mpt">MoneyPrinterTurbo 設定</button>' +
        '<button type="button" class="btn" data-interop="remotion">Remotion props</button>' +
        '<button type="button" class="btn" data-interop="ffmpeg">FFmpeg 指令</button></div>' +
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
    if (!files.length) { toast('未有圖片可以打包'); return; }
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
      saveProjects(); studioStep = 0; render(); toast('已切換輸出類型，內容保留');
    }); });
    $$('[data-fill-missing]').forEach(function (b) { b.addEventListener('click', function () {
      if (!p.idea) p.idea = b.dataset.fillMissing; else if (!p.brief.audience) p.brief.audience = b.dataset.fillMissing;
      buildProjectContent(p); render();
    }); });
    var back = $('#stepBack'); if (back) back.addEventListener('click', function () { collectStudio(); studioStep--; render(); });
    var next = $('#stepNext'); if (next) next.addEventListener('click', function () { collectStudio(); studioStep++; render(); });
    var iv = $('#ideaVoice'); if (iv) iv.addEventListener('click', function () { listen(function (txt) { $('#pIdea').value = txt; }); });
    var gw = $('#goWorkshop'); if (gw) gw.addEventListener('click', function () { collectStudio(); view = 'ideas'; render(); });
    var rb = $('#rebuildContent'); if (rb) rb.addEventListener('click', function () { collectStudio(); buildProjectContent(p); render(); toast('已按需求重新生成'); });
    var oc = $('#oneClickBtn'); if (oc) oc.addEventListener('click', function () { collectStudio(); buildProjectContent(p); oneClickRender(); });
    var addScene = $('#addScene'); if (addScene) addScene.addEventListener('click', function () {
      collectStudio(); p.scenes.push({ id: Core.uid('scene'), title: '新一場', desc: '', narration: '', subtitle: '', durationSec: 5 }); saveProjects(); render();
    });
    $$('[data-del-scene]').forEach(function (b) { b.addEventListener('click', function () { collectStudio(); p.scenes.splice(Number(b.dataset.delScene), 1); saveProjects(); render(); }); });
    $$('[data-speak-scene]').forEach(function (b) { b.addEventListener('click', function () { speak(p.scenes[Number(b.dataset.speakScene)].narration); }); });
    var regen = $('#regenScript'); if (regen) regen.addEventListener('click', function () {
      collectStudio(); p.scenes = Core.generateScript(p); p.shots = Core.storyboardFromScenes(p);
      p.shots.forEach(function (s) { genLocalImage(p, s); }); saveProjects(); render();
    });
    var aiS = $('#aiScript'); if (aiS) aiS.addEventListener('click', function () {
      if (!keyForRole('編劇')) { toast('未有編劇 Key，去 AI Key 中心加，或者繼續用本機劇本'); return; }
      if (!confirm(t('keys.costWarn'))) return;
      $('#aiScriptOut').innerHTML = '<p class="muted">AI 思考緊…</p>';
      aiChat('編劇', '你係編劇。請將以下劇本優化，保留廣東話旁白同繁體字幕，逐場輸出。想法：' + p.idea + '\n' +
        p.scenes.map(function (s) { return s.title + '：' + s.narration; }).join('\n'))
        .then(function (txt) {
          $('#aiScriptOut').innerHTML = '<div class="notice"><strong>AI 建議（預覽，未套用）</strong><pre style="white-space:pre-wrap;background:none;color:inherit">' + esc(txt) + '</pre></div>';
        })
        .catch(function () { $('#aiScriptOut').innerHTML = '<div class="notice warnbox">' + esc(t('error.aiFailed')) + '</div>'; });
    });
    var addChar = $('#addChar'); if (addChar) addChar.addEventListener('click', function () {
      collectStudio(); p.characters.push({ id: Core.uid('char'), name: '新角色', look: '', token: 'consistent character design' }); saveProjects(); render();
    });
    var applyChars = $('#applyChars'); if (applyChars) applyChars.addEventListener('click', function () {
      collectStudio();
      p.shots.forEach(function (s) { var pr = Core.buildPrompts(p, s); s.imagePrompt = pr.imagePrompt; s.videoPrompt = pr.videoPrompt; s.negative = pr.negative; });
      saveProjects(); toast('已套用到分鏡提示詞');
    });
    $$('[data-del-shot]').forEach(function (b) { b.addEventListener('click', function () { collectStudio(); p.shots.splice(Number(b.dataset.delShot), 1); saveProjects(); render(); }); });
    $$('[data-move-shot]').forEach(function (b) { b.addEventListener('click', function () {
      collectStudio(); var parts = b.dataset.moveShot.split(':'), i = Number(parts[0]), j = i + Number(parts[1]);
      if (j < 0 || j >= p.shots.length) return;
      var tmp = p.shots[i]; p.shots[i] = p.shots[j]; p.shots[j] = tmp; saveProjects(); render();
    }); });
    var addShot = $('#addShot'); if (addShot) addShot.addEventListener('click', function () {
      collectStudio();
      var s = { id: Core.uid('shot'), title: '新鏡頭', desc: p.idea, narration: '', subtitle: '', durationSec: 4,
        camera: Core.CAMERAS[0], transition: '淡入淡出', seed: Math.floor(Math.random() * 100000), imageData: '', imageSource: '',
        filter: 'none', brightness: 100, contrast: 100, saturate: 100, sceneType: Core.sceneTypeFor(p.idea).scene };
      var pr = Core.buildPrompts(p, s); s.imagePrompt = pr.imagePrompt; s.videoPrompt = pr.videoPrompt; s.negative = pr.negative;
      genLocalImage(p, s); p.shots.push(s); saveProjects(); render();
    });
    $$('[data-copy-prompt]').forEach(function (b) { b.addEventListener('click', function () {
      navigator.clipboard.writeText(p.shots[Number(b.dataset.copyPrompt)].imagePrompt); toast(t('common.copied'));
    }); });
    var cap = $('#copyAllPrompts'); if (cap) cap.addEventListener('click', function () {
      navigator.clipboard.writeText(p.shots.map(function (s, i) { return '鏡' + (i + 1) + '：' + s.imagePrompt; }).join('\n')); toast(t('common.copied'));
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
      if (!keyForRole('畫面生成')) { toast('未有畫面生成 Key，去 AI Key 中心加，或者用本機生成'); return; }
      if (!confirm(t('keys.costWarn'))) return;
      var msg = document.querySelector('[data-item-msg="' + kind + ':' + i + '"]');
      if (msg) msg.innerHTML = '<p class="muted">AI 生圖中…</p>';
      var old = item.imageData;
      aiImage(item.imagePrompt, p.brief.aspect).then(function (url) {
        item.imageData = url; item.imageSource = 'ai'; saveProjects(); render(); toast('AI 圖生成完成');
      }).catch(function () {
        item.imageData = old;
        if (msg) msg.innerHTML = '<div class="notice warnbox">' + esc(t('error.aiFailed')) + '</div>';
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
      items.forEach(function (it) { genLocalImage(p, it); }); saveProjects(); render(); toast('全部本機生成完成');
    });
    var gaa = $('#genAllAi'); if (gaa) gaa.addEventListener('click', function () {
      collectStudio();
      if (!keyForRole('畫面生成')) { toast('未有畫面生成 Key'); return; }
      var items = p.outputType === 'image' ? p.imageItems : p.shots;
      if (!confirm(t('keys.costWarn') + '（共 ' + items.length + ' 張）')) return;
      var done = 0, failed = 0;
      $('#batchMsg').innerHTML = '<p class="muted">批量 AI 生圖中 0/' + items.length + '…</p>';
      items.reduce(function (chain, item) {
        return chain.then(function () {
          return aiImage(item.imagePrompt, p.brief.aspect).then(function (url) {
            item.imageData = url; item.imageSource = 'ai'; done++;
          }).catch(function () { failed++; }).then(function () {
            var m = $('#batchMsg'); if (m) m.innerHTML = '<p class="muted">批量 AI 生圖中 ' + (done + failed) + '/' + items.length + '（成功 ' + done + '，失敗 ' + failed + '，失敗保留本機圖）</p>';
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
          return Object.assign({}, it, { id: Core.uid('shot'), title: '鏡 ' + (i + 1), narration: (p.scenes[i] || {}).narration || '', subtitle: (p.scenes[i] || {}).narration || '' });
        });
      }
      saveProjects(); studioStep = studioSteps(p).findIndex(function (s) { return s.id === 'video'; }); render();
    }
    var tv = $('#toVideo'); if (tv) tv.addEventListener('click', toVideo);
    var tv2 = $('#toVideo2'); if (tv2) tv2.addEventListener('click', toVideo);
    /* audio */
    $$('[data-speak-shot]').forEach(function (b) { b.addEventListener('click', function () { speak(p.shots[Number(b.dataset.speakShot)].narration); }); });
    $$('[data-record-shot]').forEach(function (b) { b.addEventListener('click', function () { recordNarration(p, Number(b.dataset.recordShot), b); }); });
    var mf = $('#musicFile'); if (mf) mf.addEventListener('change', function () {
      var file = mf.files[0]; if (!file) return;
      file.arrayBuffer().then(function (buf) {
        var ctx = new (window.AudioContext || window.webkitAudioContext)();
        return ctx.decodeAudioData(buf);
      }).then(function (decoded) { musicBuffer = decoded; p.settings.music = 'upload'; saveProjects(); toast('音樂已載入'); })
        .catch(function () { toast('音樂檔讀取失敗，請換一個檔案'); });
    });
    var ds = $('#downloadSrt'); if (ds) ds.addEventListener('click', function () { collectStudio(); downloadText(p.name + '.srt', Core.buildSRT(p.shots)); });
    /* video */
    var rb2 = $('#renderBtn'); if (rb2) rb2.addEventListener('click', function () { collectStudio(); doRender(p); });
    var rc = $('#renderCancel'); if (rc) rc.addEventListener('click', function () { if (renderSignal) renderSignal.cancelled = true; });
    /* export */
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
    var up = $('#unitPrice'); if (up) up.addEventListener('input', function () {
      var n = (p.outputType === 'image' ? p.imageItems.length : p.shots.length);
      $('#costOut').textContent = '預計 ' + n + ' 次生成 × ' + up.value + ' = ' + Core.estimateCost(n, up.value) + '（貨幣單位由你決定，實際以供應商為準）';
    });
  }
  function recordNarration(p, idx, btn) {
    if (!navigator.mediaDevices || !window.MediaRecorder) { toast('呢部裝置唔支援錄音'); return; }
    if (btn.dataset.recording) { btn._rec.stop(); return; }
    navigator.mediaDevices.getUserMedia({ audio: true }).then(function (stream) {
      var rec = new MediaRecorder(stream), chunks = [];
      btn._rec = rec; btn.dataset.recording = '1'; btn.textContent = '⏹ 停止錄音';
      rec.ondataavailable = function (e) { chunks.push(e.data); };
      rec.onstop = function () {
        stream.getTracks().forEach(function (tr) { tr.stop(); });
        narrationBlobs[p.shots[idx].id] = new Blob(chunks, { type: rec.mimeType });
        btn.textContent = '🎙️ 錄旁白'; delete btn.dataset.recording;
        var st = document.querySelector('[data-record-status="' + idx + '"]');
        if (st) st.textContent = '✅ 已錄';
      };
      rec.start();
    }).catch(function () { toast('攞唔到麥克風權限'); });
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
          if (status) status.textContent = '剪緊片… ' + Math.round(frac * 100) + '%（' + Core.fmtTime(t) + ' / ' + Core.fmtTime(total) + '）';
        }
      });
    }).then(function (res) {
      lastVideo = { projectId: p.id, url: URL.createObjectURL(res.blob), ext: res.ext };
      if (status) status.textContent = t('video.done');
      if (out) out.innerHTML = '<video class="preview" controls src="' + lastVideo.url + '"></video>' +
        '<div class="btnrow"><a class="btn primary" download="' + esc(p.name) + '.' + res.ext + '" href="' + lastVideo.url + '">⬇ 下載影片（' + res.ext.toUpperCase() + '，' + res.width + '×' + res.height + '）</a>' +
        '<button type="button" class="btn" id="dlCoverAfter">⬇ 封面圖</button></div>';
      var dc = $('#dlCoverAfter');
      if (dc) dc.addEventListener('click', function () {
        var a = document.createElement('a');
        a.href = Engine.generateImageDataUrl({ style: p.brief.style, seed: p.shots[0].seed, sceneType: p.shots[0].sceneType, aspect: p.brief.aspect, text: p.name, fullSize: true });
        a.download = p.name + '-cover.png'; a.click();
      });
    }).catch(function (err) {
      if (status) status.textContent = err.message === 'cancelled' ? '已取消渲染。' : '渲染失敗：' + err.message + '。可以試下縮短片長或者換瀏覽器。';
    }).then(function () {
      if (btn) btn.disabled = false;
      if (cancel) cancel.hidden = true;
    });
  }
  function oneClickRender() {
    var p = project(); if (!p) return;
    studioStep = studioSteps(p).findIndex(function (s) { return s.id === 'video'; });
    view = 'studio'; render();
    toast('⚡ 一鍵成片：寫好故事、畫好圖，而家剪緊片…');
    setTimeout(function () { doRender(p); }, 350);
  }

  /* ---------- projects ---------- */
  function viewProjects() {
    return '<h1>📁 ' + esc(t('nav.projects')) + '</h1>' +
      '<div class="btnrow"><button type="button" class="btn primary" id="newProject">＋ 新項目（引導）</button>' +
      '<label class="btn">📥 匯入項目 JSON<input type="file" id="importJson" accept=".json,application/json" hidden></label></div>' +
      (projects.length ? projects.map(function (p) {
        return '<div class="card"><strong>' + esc(p.name) + '</strong> <span class="muted small">' + esc(outputLabel(p.outputType)) +
          '｜' + esc(new Date(p.updatedAt).toLocaleString()) + '</span><p class="muted">' + esc(p.idea || '') + '</p>' +
          '<div class="btnrow"><button type="button" class="btn primary" data-open-project="' + p.id + '">開啟</button>' +
          '<button type="button" class="btn" data-dup-project="' + p.id + '">複製</button>' +
          '<button type="button" class="btn" data-export-project="' + p.id + '">匯出 JSON</button>' +
          '<button type="button" class="btn danger" data-del-project="' + p.id + '">' + esc(t('common.delete')) + '</button></div></div>';
      }).join('') : '<div class="card"><p class="muted">未有項目，撳上面開始引導。</p></div>');
  }
  function bindProjects() {
    $('#newProject').addEventListener('click', function () { startWizard(); });
    $$('[data-open-project]').forEach(function (b) { b.addEventListener('click', function () {
      currentId = b.dataset.openProject; saveProjects(); view = 'studio'; studioStep = 0; render();
    }); });
    $$('[data-dup-project]').forEach(function (b) { b.addEventListener('click', function () {
      var src = projects.filter(function (p) { return p.id === b.dataset.dupProject; })[0];
      var copy = JSON.parse(JSON.stringify(src)); copy.id = Core.uid('proj'); copy.name += '（副本）';
      projects.unshift(copy); saveProjects(); render();
    }); });
    $$('[data-export-project]').forEach(function (b) { b.addEventListener('click', function () {
      var src = projects.filter(function (p) { return p.id === b.dataset.exportProject; })[0];
      downloadText(src.name + '-project.json', Core.exportProjectJSON(src), 'application/json');
    }); });
    $$('[data-del-project]').forEach(function (b) { b.addEventListener('click', function () {
      if (!confirm('真係刪除呢個項目？')) return;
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
        currentId = obj.id; saveProjects(); view = 'studio'; render(); toast('匯入完成（Key 已剔除）');
      }).catch(function () { toast('匯入失敗：檔案格式唔啱'); });
    });
  }

  /* ---------- resources ---------- */
  var resFilter = '全部';
  function viewResources() {
    var routes = ['全部', '免費優先', '本地免費', '本地 GPU', '自帶帳戶', '專業付費'];
    var list = Core.PLATFORMS.filter(function (pl) { return resFilter === '全部' || pl.route === resFilter; });
    return '<h1>🧭 ' + esc(t('resources.title')) + '</h1><div class="notice">' + esc(t('resources.note')) + '</div>' +
      '<div class="steps">' + routes.map(function (r) {
        return '<button type="button" data-resfilter="' + r + '"' + (resFilter === r ? ' aria-current="step"' : '') + '>' + esc(r) + '</button>';
      }).join('') + '</div>' +
      '<div class="grid cols2">' + list.map(function (pl) {
        return '<div class="card"><h3>' + esc(pl.name) + '</h3><dl class="kv">' +
          '<dt>適合步驟</dt><dd>' + esc(pl.step) + '</dd><dt>路線</dt><dd>' + esc(pl.route) + '</dd>' +
          '<dt>強項</dt><dd>' + esc(pl.strength) + '</dd><dt>限制</dt><dd>' + esc(pl.limit) + '</dd>' +
          '<dt>授權</dt><dd>' + esc(pl.license) + '</dd></dl>' +
          '<div class="btnrow"><a class="btn" href="' + esc(pl.url) + '" target="_blank" rel="noopener noreferrer">官方網站 ↗</a></div></div>';
      }).join('') + '</div>' +
      '<div class="card"><h2>三條製作路線</h2><div class="tablewrap"><table><tr><th>路線</th><th>成本</th><th>質素</th><th>適合</th></tr>' +
      '<tr><td>無 Key 本機</td><td>免費</td><td>插圖風格，即時出圖出片</td><td>小白、小朋友、長者、快速試作</td></tr>' +
      '<tr><td>自帶 Key</td><td>按供應商收費</td><td>AI 生圖／編劇，質素視乎模型</td><td>想升級畫面同劇本嘅用家</td></tr>' +
      '<tr><td>專業平台接力</td><td>訂閱／點數</td><td>電影級影片生成</td><td>專業用家，用互通匯出交接</td></tr></table></div></div>';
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
    return { 'Authorization': 'Bearer ' + key };
  }
  /* Test a key directly from the browser. Resolves {ok, status} or {ok:null}
     when the provider has no simple test endpoint. Never sends the key anywhere
     except the provider base URL the user confirmed. */
  function testKeyConnection(entry) {
    var pr = Core.providerById(entry.provider);
    var testPath = pr ? pr.testPath : '/models';
    if (!testPath || !entry.baseUrl) return Promise.resolve({ ok: null });
    return fetch(entry.baseUrl.replace(/\/$/, '') + testPath, { headers: authHeaders(entry.provider, entry.key) })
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
    return '<div class="card"><h2>🔑 ' + esc(t('agent.pasteTitle')) + '</h2>' +
      '<p class="muted">' + esc(t('agent.pasteHelp')) + '</p>' +
      '<label class="field"><span>API Key</span>' +
      '<input id="gfKey" type="password" autocomplete="off" placeholder="sk-… / gsk_… / r8_…"></label>' +
      '<div id="gfDetect" class="muted" aria-live="polite"></div>' +
      '<label class="field"><span>' + esc(t('field.provider')) + '</span><select id="gfProvider">' +
      providers.map(function (x) {
        return '<option value="' + x.id + '"' + (x.id === sel ? ' selected' : '') + '>' + esc(providerLabel(x)) + '</option>';
      }).join('') + '</select></label>' +
      '<div id="gfHkWarn"></div>' +
      '<label class="field"><span>' + esc(t('agent.rolePick')) + '</span><select id="gfRole">' +
      Core.KEY_ROLES.map(function (r) {
        return '<option value="' + esc(r) + '"' + (r === pastePrefill.role ? ' selected' : '') + '>' + esc(roleLabel(r)) + '</option>';
      }).join('') + '</select></label>' +
      '<label class="field"><span>' + esc(t('field.keyName')) + '</span>' +
      '<input id="gfName" placeholder="' + esc(providerLabel(pr)) + '"></label>' +
      '<details' + (advanced() ? ' open' : '') + '><summary>' + esc(t('agent.advancedManual')) + '</summary>' +
      '<label class="field"><span>' + esc(t('field.baseUrl')) + '</span><input id="gfBase" value="' + esc(pr.baseUrl) + '"></label>' +
      '<label class="field"><span>' + esc(t('field.chatModel')) + '</span><input id="gfChatModel" value="' + esc(pr.chatModel) + '"></label>' +
      '<label class="field"><span>' + esc(t('field.imageModel')) + '</span><input id="gfImageModel" value="' + esc(pr.imageModel) + '"></label></details>' +
      '<label class="field"><span><input type="checkbox" id="gfRemember" style="width:auto"> ' + esc(t('field.remember')) + '</span></label>' +
      '<div class="btnrow"><button type="button" class="btn" id="gfTest">🧪 ' + esc(t('agent.testFirst')) + '</button>' +
      '<button type="button" class="btn primary" id="gfSave">' + esc(t('agent.saveKey')) + '</button></div>' +
      '<p class="muted small">' + esc(t('keys.costWarn')) + '</p>' +
      '<p id="gfMsg" class="muted" aria-live="polite"></p></div>';
  }
  function gfEntry() {
    var pr = Core.providerById($('#gfProvider').value);
    return {
      id: Core.uid('key'),
      name: $('#gfName').value.trim() || (pr ? providerLabel(pr) : 'AI Key'),
      role: $('#gfRole').value, provider: $('#gfProvider').value,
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
      if (!entry.key || entry.key.length < 8) { msg.textContent = t('agent.pasteTitle') + '…'; return; }
      if (!confirm(t('keys.costWarn'))) return;
      msg.textContent = t('agent.testing');
      testKeyConnection(entry).then(function (res) {
        if (res.ok === null) msg.textContent = t('agent.testNoPath');
        else if (res.ok) msg.textContent = t('agent.testOk');
        else msg.textContent = t('agent.testFail') + (res.status ? ' (HTTP ' + res.status + ')' : '');
      });
    });
    $('#gfSave').addEventListener('click', function () {
      var entry = gfEntry();
      var errors = Core.validateKeyEntry(entry, keys);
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
        '<p class="muted">' + esc(t('agent.resultsNote')) + '</p></div>' +
        recs.map(function (rec) {
          var pr = Core.providerById(rec.providerId);
          return '<div class="card agentcard"><h2>' + esc(providerLabel(pr)) + '</h2>' +
            '<p><strong>' + esc(t('agent.why')) + '：</strong>' +
            rec.reasons.map(function (r) { return esc(t('agent.reason.' + r)); }).join('；') + '</p>' +
            '<dl class="kv"><dt>' + esc(t('agent.roles')) + '</dt><dd>' +
            pr.roles.map(roleLabel).map(esc).join('、') + '</dd>' +
            '<dt>' + esc(t('agent.pricing')) + '</dt><dd>' + esc(t('agent.pricing.' + pr.pricing)) + '</dd>' +
            '<dt>' + esc(t('agent.difficulty')) + '</dt><dd>' + esc(t('agent.diff' + pr.difficulty)) + '</dd>' +
            '<dt>' + esc(t('agent.card')) + '</dt><dd>' + esc(t('agent.card.' + pr.card)) + '</dd></dl>' +
            (pr.hkUnsupported ? '<div class="notice warnbox">' + esc(t('agent.hkUnsupported')) + '</div>' : '') +
            '<div class="btnrow">' +
            (pr.id === 'local'
              ? '<button type="button" class="btn primary" id="agentUseLocal">' + esc(t('agent.useLocal')) + '</button>'
              : '<button type="button" class="btn primary" data-agent-apply="' + pr.id + '">' + esc(t('agent.apply')) + '</button>' +
                (pr.signupUrl ? '<a class="btn" href="' + esc(pr.signupUrl) + '" target="_blank" rel="noopener noreferrer">' +
                  esc(t('agent.official')) + '</a>' : '')) +
            '</div></div>';
        }).join('') +
        '<div class="btnrow"><button type="button" class="btn" id="agentRestart">↺ ' + esc(t('agent.restart')) + '</button>' +
        '<button type="button" class="btn" id="agentExit">' + esc(t('agent.backToKeys')) + '</button></div>';
    }
    if (guide.phase === 'signup') {
      var pr2 = Core.providerById(guide.providerId);
      var steps = Core.signupSteps(guide.providerId);
      return head + '<div class="card"><h2>' + esc(t('agent.signupTitle')) + '：' + esc(providerLabel(pr2)) + '</h2>' +
        '<div class="notice warnbox">' + esc(t('agent.safety')) + '</div>' +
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
        '<button type="button" class="btn primary" id="agentGotKey">' + esc(t('agent.gotKey')) + '</button></div></div>';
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
      pastePrefill = { providerId: guide.providerId, role: guide.role || '通用' };
      guide.phase = 'paste'; render();
    });
    var backSignup = $('#agentBackSignup');
    if (backSignup) backSignup.addEventListener('click', function () { guide.phase = 'signup'; render(); });
    if (guide.phase === 'paste') bindPasteForm(function () { guide.phase = 'done'; render(); });
    if (guide.phase === 'done') bindCoverage();
    var doneKeys = $('#agentDoneKeys');
    if (doneKeys) doneKeys.addEventListener('click', function () { view = 'keys'; render(); });
    var doneWizard = $('#agentDoneWizard');
    if (doneWizard) doneWizard.addEventListener('click', function () { view = wiz ? 'wizard' : 'keys'; render(); });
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
      coverageHtml() +
      pasteFormHtml() +
      '<details class="card"><summary>' + esc(t('agent.advancedManual')) + '</summary>' +
      '<h2>' + esc(t('keys.add')) + '（' + keys.length + '/' + Core.MAX_KEYS + '）</h2>' +
      '<label class="field"><span>' + esc(t('field.keyName')) + '</span><input id="kName" placeholder="OpenAI"></label>' +
      '<label class="field"><span>' + esc(t('field.keyRole')) + '</span><select id="kRole">' +
      Core.KEY_ROLES.map(function (r) { return '<option value="' + esc(r) + '">' + esc(roleLabel(r)) + '</option>'; }).join('') + '</select></label>' +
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
        return '<div class="card"><strong>' + esc(k.name) + '</strong> <span class="muted">' + esc(roleLabel(k.role)) + '｜' + esc(Core.maskKey(k.key)) +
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
    bindPasteForm(null);
    var prov = $('#kProvider');
    if (prov) prov.addEventListener('change', function () {
      var pr = Core.providerById(prov.value);
      $('#kBase').value = pr.baseUrl; $('#kChatModel').value = pr.chatModel; $('#kImageModel').value = pr.imageModel;
    });
    var add = $('#kAdd');
    if (add) add.addEventListener('click', function () {
      var entry = {
        id: Core.uid('key'), name: $('#kName').value.trim(), role: $('#kRole').value,
        provider: $('#kProvider').value, baseUrl: $('#kBase').value.trim(),
        chatModel: $('#kChatModel').value.trim(), imageModel: $('#kImageModel').value.trim(),
        model: $('#kChatModel').value.trim(), key: $('#kKey').value.trim(),
        remember: $('#kRemember').checked, enabled: true
      };
      var errors = Core.validateKeyEntry(entry, keys);
      if (errors.length) { $('#kMsg').textContent = errors.join('；'); return; }
      keys.push(entry); saveKeys(); render(); toast(t('agent.savedKey'));
    });
    $$('[data-del-key]').forEach(function (b) { b.addEventListener('click', function () {
      keys.splice(Number(b.dataset.delKey), 1); saveKeys(); render();
    }); });
    $$('[data-test-key]').forEach(function (b) { b.addEventListener('click', function () {
      var k = keys[Number(b.dataset.testKey)];
      var msg = document.querySelector('[data-key-msg="' + b.dataset.testKey + '"]');
      if (!confirm(t('keys.costWarn'))) return;
      msg.textContent = t('agent.testing');
      testKeyConnection(k).then(function (res) {
        if (res.ok === null) msg.textContent = t('agent.testNoPath');
        else if (res.ok) msg.textContent = t('agent.testOk');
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
      [[1, '標準'], [2, '大'], [3, '特大']].map(function (f) {
        return '<option value="' + f[0] + '"' + (settings.fontScale === f[0] ? ' selected' : '') + '>' + f[1] + '</option>'; }).join('') + '</select></label>' +
      '<label class="field"><span><input type="checkbox" id="setContrast" style="width:auto" ' + (settings.contrast ? 'checked' : '') + '> ' + esc(t('settings.contrast')) + '</span></label>' +
      '<label class="field"><span><input type="checkbox" id="setMotion" style="width:auto" ' + (settings.reduceMotion ? 'checked' : '') + '> ' + esc(t('settings.motion')) + '</span></label>' +
      '<label class="field"><span><input type="checkbox" id="setSen" style="width:auto" ' + (settings.sen ? 'checked' : '') + '> ' + esc(t('settings.sen')) + '</span></label>' +
      '<div class="btnrow"><button type="button" class="btn primary" id="setSave">' + esc(t('common.save')) + '</button>' +
      '<button type="button" class="btn" id="setWizard">🧭 ' + esc(t('home.guide')) + '</button></div></div>' +
      '<div class="card"><h2>私隱</h2><p class="muted">項目存喺你部裝置（localStorage），API Key 只存瀏覽器。冇帳戶、冇追蹤、唔會自動上載或者公開發布任何嘢。</p></div>';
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
  if (!settings.onboarded && !projects.length) {
    settings.onboarded = true; saveSettings();
    startWizard();
  }
})();
