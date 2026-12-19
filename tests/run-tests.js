/* Automated tests: core logic, i18n completeness, file integrity, secret scan, HTML structure */
'use strict';
const fs = require('fs');
const path = require('path');
const assert = require('assert');
const root = path.join(__dirname, '..');
const Core = require(path.join(root, 'js/core.js'));
const I18n = require(path.join(root, 'js/i18n.js'));

let passed = 0, failed = 0;
function test(name, fn) {
  try { fn(); passed++; console.log('  ok - ' + name); }
  catch (e) { failed++; console.log('  FAIL - ' + name + ': ' + e.message); }
}

console.log('Core logic');
test('project factory defaults', () => {
  const p = Core.newProject();
  assert.strictEqual(p.outputType, 'video');
  assert.ok(p.id && p.brief && p.settings);
});
test('inspiration draw + locked cards', () => {
  const cards = Core.drawInspiration(42, { '角色': '一隻識講嘢嘅貓' });
  assert.strictEqual(cards['角色'], '一隻識講嘢嘅貓');
  assert.strictEqual(Object.keys(cards).length, 6);
  assert.ok(Core.inspirationToIdea(cards).includes('一隻識講嘢嘅貓'));
});
test('guided answers to idea', () => {
  const idea = Core.guidedToIdea({ hero: '小明', want: '學游水', obstacle: '怕水' });
  assert.ok(idea.includes('小明') && idea.includes('學游水'));
});
test('script generation duration + Cantonese narration', () => {
  const p = Core.newProject({ idea: '婆婆同孫女去海邊' });
  p.brief.durationSec = 60;
  const scenes = Core.generateScript(p);
  assert.ok(scenes.length >= 3 && scenes.length <= 12);
  assert.ok(scenes.every(s => s.narration && s.durationSec > 0));
});
test('storyboard prompts + negative + child safety', () => {
  const p = Core.newProject({ idea: '小貓去海邊', ageMode: 'child' });
  p.characters = Core.defaultCharacters(p);
  p.scenes = Core.generateScript(p);
  p.shots = Core.storyboardFromScenes(p);
  assert.ok(p.shots.length === p.scenes.length);
  assert.ok(p.shots[0].imagePrompt.includes('aspect ratio'));
  assert.ok(p.shots[0].negative.includes('scary'));
  assert.strictEqual(p.shots[0].sceneType, 'sea');
});
test('image items count + prompts', () => {
  const p = Core.newProject({ idea: '海邊日落', outputType: 'image' });
  p.brief.imageUse = 'storycards'; p.brief.imageCount = 4;
  const items = Core.imageItemsFromIdea(p);
  assert.strictEqual(items.length, 4);
  assert.ok(items.every(i => i.imagePrompt && i.seed));
});
test('SRT + CSV + Markdown exports', () => {
  const p = Core.newProject({ idea: '測試' });
  p.scenes = Core.generateScript(p); p.shots = Core.storyboardFromScenes(p);
  const srt = Core.buildSRT(p.shots);
  assert.ok(srt.includes('-->') && srt.includes('00:00:00,000'));
  const csv = Core.buildCSV(p.shots);
  assert.ok(csv.split('\n').length === p.shots.length + 1);
  assert.ok(Core.buildMarkdown(p).includes('## 分鏡'));
});
test('interop exports', () => {
  const p = Core.newProject({ idea: '測試' });
  p.scenes = Core.generateScript(p); p.shots = Core.storyboardFromScenes(p);
  assert.ok(JSON.parse(Core.comfyPack(p)).shots.length);
  assert.ok(Core.moneyPrinterConfig(p).includes('video_subject'));
  assert.ok(JSON.parse(Core.remotionProps(p)).shots.length);
  assert.ok(Core.ffmpegCommands(p).includes('ffmpeg'));
});
test('export strips secrets recursively', () => {
  const dirty = { name: 'x', apiKey: 'sk-secret', nested: { password: 'p', token: 't', ok: 1 }, list: [{ secret: 's', v: 2 }] };
  const clean = Core.stripSecrets(dirty);
  const s = JSON.stringify(clean);
  assert.ok(!s.includes('sk-secret') && !s.includes('"password"') && clean.nested.ok === 1);
  const p = Core.newProject(); p.apiKey = 'should-not-export';
  assert.ok(!Core.exportProjectJSON(p).includes('should-not-export'));
});
test('key slots: default 5, expandable to 10, never over 10', () => {
  assert.strictEqual(Core.DEFAULT_KEY_SLOTS, 5);
  assert.strictEqual(Core.MAX_KEYS, 10);
  const five = Array.from({ length: 5 }, (_, i) => ({ id: i }));
  // 6th key blocked at default slots with slots-full signal
  assert.ok(Core.validateKeyEntry({ name: 'a', key: '123456789', baseUrl: 'https://x' }, five, 5).includes('slots-full'));
  // after adding a slot it fits
  assert.strictEqual(Core.validateKeyEntry({ name: 'a', key: '123456789', baseUrl: 'https://x' }, five, 6).length, 0);
  const ten = Array.from({ length: 10 }, (_, i) => ({ id: i }));
  assert.ok(Core.validateKeyEntry({ name: 'a', key: '123456789', baseUrl: 'https://x' }, ten, 10).some(e => e.includes('10')));
  // existing users with >5 keys keep them: slot info grows to fit, nothing disabled
  const info = Core.keySlotInfo(Array.from({ length: 7 }, (_, i) => ({ id: i })), 5);
  assert.strictEqual(info.slots, 7); assert.strictEqual(info.count, 7);
  assert.strictEqual(Core.keySlotInfo([], 5).canAddSlot, true);
  assert.strictEqual(Core.keySlotInfo([], 10).canAddSlot, false);
  assert.ok(Core.validateKeyEntry({ name: '', key: 'short' }, []).length >= 2);
  assert.ok(Core.validateKeyEntry({ name: 'a', key: '123456789', baseUrl: 'http://x' }, []).length);
  assert.strictEqual(Core.maskKey('sk-1234567890abcd'), 'sk-••••abcd');
});
test('multi-role agent covers several roles (5 agents, 7 roles)', () => {
  const keys = [
    { name: 'Text', roles: ['創意教練', '編劇', '分鏡', '審核'], provider: 'groq' },
    { name: 'Img', roles: ['畫面生成'], provider: 'siliconflow' },
    { name: 'Voice', roles: ['旁白', '影片'], provider: 'elevenlabs' }
  ];
  const cov = Core.roleCoverage(keys);
  assert.ok(cov.every(c => c.status === 'direct'), JSON.stringify(cov));
  assert.deepStrictEqual(Core.keyRoles({ role: '編劇' }), ['編劇']);
  assert.deepStrictEqual(Core.keyRoles({ roles: ['編劇', '審核'], role: '編劇' }), ['編劇', '審核']);
});
test('zip writer produces valid store zip', () => {
  const zip = Core.makeZip([
    { name: 'a.txt', data: 'hello' },
    { name: '圖.png', data: new Uint8Array([137, 80, 78, 71]) }
  ]);
  assert.strictEqual(zip[0], 0x50); assert.strictEqual(zip[1], 0x4b); // PK
  const tail = Buffer.from(zip.slice(-22));
  assert.strictEqual(tail.readUInt32LE(0), 0x06054b50);
  assert.strictEqual(tail.readUInt16LE(10), 2);
});
test('platform recommendations', () => {
  const p = Core.newProject({ idea: '主角講嘢介紹小店' });
  p.characters = Core.defaultCharacters(p);
  const recs = Core.recommendPlatforms({ desc: '主角對白' }, p);
  assert.ok(recs.length >= 2 && recs.length <= 3);
  assert.ok(Core.PLATFORMS.length >= 10);
});
test('missing guidance prompts', () => {
  const p = Core.newProject({ idea: '' });
  p.brief.audience = '';
  assert.ok(Core.missingGuidance(p).length >= 2);
});
test('cost estimate', () => { assert.strictEqual(Core.estimateCost(4, 0.5), 2); });


console.log('AI agent guide');
test('recommend: free + HK + script beginner, never Gemini', () => {
  const recs = Core.recommendAgents({ purpose: 'script', budget: 'free', region: 'hk', tech: 'beginner', privacy: 'normal' });
  assert.ok(recs.length >= 1 && recs.length <= 3);
  assert.ok(!recs.some(r => r.providerId === 'gemini'), 'Gemini must not be recommended to HK users');
  assert.ok(Core.isLocalProvider(Core.providerById(recs[0].providerId)), 'free budget puts local agent first: ' + recs[0].providerId);
  assert.ok(recs.every(r => r.reasons.length));
});
test('recommend: no-card excludes card-required providers', () => {
  const recs = Core.recommendAgents({ purpose: 'image', budget: 'low', region: 'nocard', tech: 'some', privacy: 'normal' });
  recs.forEach(r => assert.notStrictEqual(Core.providerById(r.providerId).card, 'yes', r.providerId));
});
test('recommend: mainland image prefers mainland platforms', () => {
  const recs = Core.recommendAgents({ purpose: 'image', budget: 'low', region: 'mainland', tech: 'some', privacy: 'normal' });
  assert.ok(['siliconflow', 'dashscope', 'zhipu'].includes(recs[0].providerId), recs[0].providerId);
});
test('recommend: voice and pro video', () => {
  const voice = Core.recommendAgents({ purpose: 'voice', budget: 'low', region: 'intl', tech: 'some', privacy: 'normal' });
  assert.ok(voice.some(r => r.providerId === 'elevenlabs'));
  const video = Core.recommendAgents({ purpose: 'video', budget: 'pro', region: 'intl', tech: 'pro', privacy: 'normal' });
  assert.ok(video.every(r => Core.providerById(r.providerId).purposes.includes('video')));
});
test('recommend: privacy-first puts local engine first', () => {
  const recs = Core.recommendAgents({ purpose: 'all', budget: 'free', region: 'hk', tech: 'beginner', privacy: 'local' });
  assert.strictEqual(recs[0].providerId, 'local');
});
test('detect provider from key prefix', () => {
  assert.strictEqual(Core.detectProvider('sk-or-v1-abcdef').providerId, 'openrouter');
  assert.strictEqual(Core.detectProvider('gsk_abcdef').providerId, 'groq');
  assert.strictEqual(Core.detectProvider('r8_abcdef').providerId, 'replicate');
  assert.strictEqual(Core.detectProvider('AIzaSyabcdef').providerId, 'gemini');
  assert.strictEqual(Core.detectProvider('sk-proj-abcdef').providerId, 'openai');
  const low = Core.detectProvider('sk-abcdef123456');
  assert.strictEqual(low.confidence, 'low');
  assert.ok(low.candidates.length > 1 && low.providerId === null);
  assert.strictEqual(Core.detectProvider('hello').confidence, 'unknown');
  assert.strictEqual(Core.detectProvider('').confidence, 'unknown');
});
test('role coverage direct / via-general / missing', () => {
  let cov = Core.roleCoverage([{ role: '編劇', name: 'A' }]);
  assert.strictEqual(cov.find(c => c.role === '編劇').status, 'direct');
  assert.strictEqual(cov.find(c => c.role === '影片').status, 'missing');
  cov = Core.roleCoverage([{ role: '通用', name: 'G' }]);
  assert.ok(cov.every(c => c.status === 'via-general'));
  cov = Core.roleCoverage([{ role: '通用', name: 'G', enabled: false }]);
  assert.ok(cov.every(c => c.status === 'missing'));
  assert.strictEqual(cov.length, 7);
});
test('signup steps include safety-relevant stages', () => {
  assert.ok(Core.signupSteps('openai').includes('payment'));
  assert.ok(Core.signupSteps('kling').includes('keyPair'));
  assert.ok(Core.signupSteps('groq').includes('pasteBack'));
});
test('provider links are official domains only', () => {
  const allowed = ['platform.openai.com', 'openrouter.ai', 'console.groq.com', 'platform.deepseek.com',
    'dashscope.console.aliyun.com', 'cloud.siliconflow.cn', 'platform.moonshot.cn', 'open.bigmodel.cn',
    'replicate.com', 'fal.ai', 'elevenlabs.io', 'klingai.com', 'runwayml.com', 'dev.runwayml.com',
    'aistudio.google.com',
    // local agents: official sites only
    'ollama.com', 'lmstudio.ai', 'jan.ai', 'gpt4all.io', 'github.com', 'localai.io',
    // stock libraries: official sites only
    'www.pexels.com', 'pixabay.com'];
  Core.PROVIDERS.forEach(pr => {
    [pr.signupUrl, pr.keysUrl].forEach(u => {
      if (!u) return;
      const host = new URL(u).hostname;
      assert.ok(allowed.includes(host), pr.id + ' -> ' + host);
      assert.ok(u.startsWith('https://'), u);
    });
    if (pr.baseUrl) assert.ok(pr.baseUrl.startsWith('https://') || Core.isLocalUrl(pr.baseUrl), pr.id + ' ' + pr.baseUrl);
  });
  assert.strictEqual(Core.providerById('gemini').hkUnsupported, true);
});
test('version is 1.4.0', () => assert.strictEqual(Core.VERSION, '1.4.0'));
test('recommended combos 1/3/5 with strengths split', () => {
  const combos = Core.recommendCombos({ region: 'hk', budget: 'low', tech: 'beginner' });
  assert.deepStrictEqual(combos.map(c => c.tier), ['free', 'privacy', 'balanced', 'pro']);
  assert.strictEqual(combos[0].count, 1);
  assert.strictEqual(combos[2].count, 3);
  assert.strictEqual(combos[3].count, 5);
  combos.forEach(c => {
    assert.strictEqual(c.coveredRoles.length, 7, c.tier);
    assert.ok(!c.slots.some(s => s.providerId === 'gemini'), 'no Gemini for HK');
    c.slots.forEach(s => assert.ok(s.why && s.roles.length));
  });
  const nocard = Core.recommendCombos({ region: 'nocard', budget: 'free' });
  nocard.forEach(c => c.slots.forEach(s =>
    assert.notStrictEqual(Core.providerById(s.providerId).card, 'yes', s.providerId)));
});
test('free-first: paid never first unless pro budget', () => {
  ['script','image','video','voice','review','all'].forEach(purpose => {
    ['free','low'].forEach(budget => {
      const recs = Core.recommendAgents({ purpose, budget, region: 'hk', tech: 'beginner', privacy: 'normal' });
      assert.strictEqual(recs[0].paidOptional, false, purpose + '/' + budget + ' -> ' + recs[0].providerId);
      assert.strictEqual(recs[0].freeStart, true, purpose + '/' + budget);
      // free-rank order is non-decreasing (free before paid)
      for (let i = 1; i < recs.length; i++)
        assert.ok(recs[i].freeRank >= recs[i-1].freeRank, purpose + '/' + budget);
      recs.forEach(r => assert.strictEqual(typeof r.freeStart, 'boolean'));
    });
  });
  const pro = Core.recommendAgents({ purpose: 'image', budget: 'pro', region: 'hk', tech: 'pro', privacy: 'normal' });
  if (pro[0].paidOptional) assert.ok(pro[0].reasons.includes('proPaid'), 'paid first must explain pro budget');
});
test('combos default to free, paid slots flagged optional', () => {
  const combos = Core.recommendCombos({ region: 'hk', budget: 'low', tech: 'beginner' });
  assert.strictEqual(combos[0].tier, 'free');
  assert.strictEqual(combos[0].recommendedDefault, true);
  assert.ok(combos.slice(1).every(c => !c.recommendedDefault));
  const privacyCombo = combos.find(c => c.tier === 'privacy');
  assert.ok(privacyCombo.slots.some(s => Core.isLocalProvider(Core.providerById(s.providerId))), 'privacy combo is local-led');
  assert.ok(privacyCombo.slots.every(s => !s.paidOptional), 'privacy combo has no paid slot');
  assert.ok(combos[0].slots.every(s => !s.paidOptional), 'free combo has no paid slot');
  combos.forEach(c => c.slots.forEach(s => {
    const pr = Core.providerById(s.providerId);
    assert.strictEqual(s.paidOptional, Core.isPaidOptional(pr), s.providerId);
    assert.strictEqual(s.freeStart, Core.isFreeStart(pr), s.providerId);
  }));
});
test('quota error degrades gently, no upsell', () => {
  [429, 0].forEach(st => {
    const c = Core.classifyApiError(st, st ? '' : 'insufficient_quota exceeded');
    assert.strictEqual(c.kind, 'quota');
    assert.strictEqual(c.messageKey, 'error.quotaGentle');
    assert.strictEqual(c.fallback, 'local');
    assert.strictEqual(c.upsell, false);
  });
  assert.strictEqual(Core.classifyApiError(401, 'invalid key').kind, 'generic');
  ['zh-Hant','zh-Hans','en'].forEach(lang => {
    const txt = I18n.STRINGS['error.quotaGentle'][lang];
    assert.ok(txt && !/升級|付費升級|upgrade now|立即購買/i.test(txt), lang);
  });
});
test('advantage table sorted free first + signup checks free quota before card', () => {
  const sorted = Core.sortedProvidersFreeFirst();
  for (let i = 1; i < sorted.length; i++)
    assert.ok(Core.freeRank(sorted[i]) >= Core.freeRank(sorted[i-1]));
  assert.strictEqual(Core.isFreeStart(sorted[0]), true);
  const steps = Core.signupSteps('openai');
  assert.ok(steps.indexOf('checkFreeQuota') >= 0);
  assert.ok(steps.indexOf('checkFreeQuota') < steps.indexOf('payment'), 'free-quota reminder before card step');
});
test('every provider declares strength + best-for', () => {
  Core.PROVIDERS.forEach(pr => {
    assert.ok(pr.strength && pr.bestFor, pr.id);
    ['zh-Hant', 'zh-Hans', 'en'].forEach(lang =>
      assert.ok(I18n.STRINGS['strength.' + pr.id][lang] && I18n.STRINGS['bestfor.' + pr.id][lang], pr.id + lang));
  });
});
test('per-task routing picks direct role, else local', () => {
  const keys = [{ name: 'SF', roles: ['畫面生成', '編劇'], provider: 'siliconflow' }];
  const r = Core.routeTask('image', keys);
  assert.strictEqual(r.providerId, 'siliconflow'); assert.strictEqual(r.why, 'directRole');
  assert.strictEqual(Core.routeTask('voice', keys).providerId, 'local');
  assert.strictEqual(Core.routeTask('voice', [{ name: 'G', role: '通用', provider: 'openai' }]).why, 'viaGeneral');
});
test('upload guide recommends private for family, text template', () => {
  const p = Core.newProject({ idea: '婆婆生日家庭回憶', outputType: 'video' });
  p.brief.purpose = '家庭回憶'; p.brief.aspect = '9:16';
  const recs = Core.recommendUpload(p);
  assert.ok(['whatsapp', 'cloud'].includes(recs[0].platformId), recs[0].platformId);
  assert.strictEqual(recs[0].privateDefault, true);
  const teach = Core.newProject({ idea: '認字教學示範' });
  teach.brief.purpose = '教學講解'; teach.brief.aspect = '16:9';
  assert.strictEqual(Core.recommendUpload(teach)[0].platformId, 'youtube');
  const txt = Core.buildUploadText(p, 'youtube');
  assert.ok(txt.title && txt.description && txt.tags.includes('#'));
  Core.UPLOAD_PLATFORMS.forEach(pl => pl.steps.forEach(st =>
    assert.ok(I18n.STRINGS['upload.step.' + st], st)));
});
test('media split/merge migration roundtrip', () => {
  const p = Core.newProject({ idea: 'x' });
  p.shots = [{ id: 's1', imageData: 'data:image/png;base64,AAA', narrationAudio: 'data:audio/wav;base64,BBB' }];
  p.imageItems = [{ id: 'i1', imageData: 'data:image/png;base64,CCC' }];
  assert.strictEqual(Core.projectHasInlineMedia(p), true);
  const split = Core.splitProjectMedia(p);
  assert.strictEqual(Core.projectHasInlineMedia(split.meta), false);
  assert.strictEqual(Object.keys(split.media).length, 3);
  const merged = Core.mergeProjectMedia(split.meta, split.media);
  assert.strictEqual(merged.shots[0].imageData, 'data:image/png;base64,AAA');
  assert.strictEqual(merged.shots[0].narrationAudio, 'data:audio/wav;base64,BBB');
  assert.strictEqual(merged.imageItems[0].imageData, 'data:image/png;base64,CCC');
  // missing media (e.g. cleared IndexedDB) merges honestly without crash
  assert.strictEqual(Core.mergeProjectMedia(split.meta, {}).shots[0].imageData, '');
});

console.log('i18n completeness');
test('all UI strings have zh-Hant / zh-Hans / en', () => {
  const missing = [];
  Object.keys(I18n.STRINGS).forEach(k => {
    ['zh-Hant', 'zh-Hans', 'en'].forEach(lang => {
      if (!I18n.STRINGS[k][lang]) missing.push(k + ':' + lang);
    });
  });
  assert.strictEqual(missing.length, 0, 'missing: ' + missing.join(', '));
  assert.ok(Object.keys(I18n.STRINGS).length >= 500);
});
test('language switch + fallback', () => {
  I18n.setLang('en'); assert.strictEqual(I18n.t('common.next'), 'Next');
  I18n.setLang('zh-Hans'); assert.strictEqual(I18n.t('common.next'), '下一步');
  I18n.setLang('zh-Hant'); assert.strictEqual(I18n.t('common.next'), '下一步');
  I18n.setLang('xx'); assert.strictEqual(I18n.getLang(), 'zh-Hant');
});

console.log('File integrity + HTML structure');
const required = ['index.html', 'css/app.css', 'js/core.js', 'js/i18n.js', 'js/media.js', 'js/app.js',
  'manifest.webmanifest', 'sw.js', 'assets/icon.svg', 'README.md', 'README.zh-CN.md', 'README.en.md',
  'LICENSE', 'docs/PRODUCT_COMPARISON.md', 'docs/PLATFORM_RECOMMENDATION.md',
  '.github/workflows/ci.yml', '.github/workflows/pages.yml', 'scripts/automate.py'];
required.forEach(f => test('exists ' + f, () => assert.ok(fs.existsSync(path.join(root, f)), f)));
test('index.html structure + no CDN', () => {
  const html = fs.readFileSync(path.join(root, 'index.html'), 'utf8');
  assert.ok(html.includes('<html lang="zh-Hant">'));
  assert.ok(html.includes('manifest.webmanifest'));
  assert.ok(!/https?:\/\/(cdn|unpkg|jsdelivr|cdnjs)/.test(html), 'CDN found');
  ['js/core.js', 'js/i18n.js', 'js/media.js', 'js/app.js'].forEach(s => assert.ok(html.includes(s), s));
});
test('pages workflow is manual-only', () => {
  const y = fs.readFileSync(path.join(root, '.github/workflows/pages.yml'), 'utf8');
  assert.ok(y.includes('workflow_dispatch'));
  assert.ok(!/^\s*push:/m.test(y), 'pages must not auto-deploy on push');
});
test('manifest valid JSON', () => {
  const m = JSON.parse(fs.readFileSync(path.join(root, 'manifest.webmanifest'), 'utf8'));
  assert.ok(m.name && m.start_url && m.icons.length);
});

test('agent guide wired into UI with child guard', () => {
  const app = fs.readFileSync(path.join(root, 'js/app.js'), 'utf8');
  ['startAgentGuide', 'viewAgent', 'bindPasteForm', 'roleCoverage', 'detectProvider', 'testKeyConnection'].forEach(fn =>
    assert.ok(app.includes(fn), fn));
  assert.ok(app.includes("view === 'agent'"), 'agent view routed');
  assert.ok(app.includes('wizAgentGuide'), 'wizard key step entry');
});

console.log('i18n coverage + layout audit');
test('app.js Chinese UI literals mostly moved to i18n table', () => {
  const app = fs.readFileSync(path.join(root, 'js/app.js'), 'utf8');
  const lits = app.match(/'[^'\n]*[\u4e00-\u9fff][^'\n]*'/g) || [];
  console.log('    remaining Chinese literals in app.js: ' + lits.length +
    ' (internal role/filter IDs, example content, data values)');
  assert.ok(lits.length <= 60, 'too many untranslated literals: ' + lits.length);
  // no long UI sentences left outside the string table
  const long = lits.filter(l => l.length > 40);
  assert.strictEqual(long.length, 0, long.join(' | '));
});
test('CSS spacious responsive layout (mobile/tablet/desktop)', () => {
  const css = fs.readFileSync(path.join(root, 'css/app.css'), 'utf8');
  assert.ok(css.includes('@media(max-width:720px)'), 'mobile breakpoint');
  assert.ok(css.includes('@media(min-width:721px) and (max-width:1024px)'), 'tablet breakpoint');
  assert.ok(css.includes('max-width:1040px'), 'desktop container');
  assert.ok(css.includes('.rolechecks') && css.includes('.slotdot') && css.includes('.uploadcard'));
  const fixed = css.replace(/max-width:[^;]+/g, '').replace(/min-width:640px/g, '');
  assert.ok(!/(^|[^-])width:\s*(3[2-9]\d|[4-9]\d\d)px/.test(fixed), 'no wide fixed widths');
});
test('v1.2 UI wired: slots, combos, routing, upload, IndexedDB', () => {
  const app = fs.readFileSync(path.join(root, 'js/app.js'), 'utf8');
  ['slotsHtml', 'combosHtml', 'advantageTableHtml', 'routingHtml', 'uploadGuideHtml',
   'indexedDB', 'migrateMedia', 'splitProjectMedia', 'data-gf-role', 'addSlot'].forEach(fn =>
    assert.ok(app.includes(fn), fn));
});

console.log('Local agents (v1.3.0)');
test('local agent catalogue complete with privacy metadata', () => {
  const ids = Core.localProviders().map(p => p.id);
  ['ollama', 'lmstudio', 'jan', 'gpt4all', 'llamacpp', 'localai', 'koboldcpp',
   'oobabooga', 'comfyui', 'a1111', 'whisper'].forEach(id =>
    assert.ok(ids.includes(id), id));
  Core.localProviders().forEach(pr => {
    assert.strictEqual(pr.noKey, true, pr.id);
    assert.strictEqual(pr.card, 'no', pr.id);
    assert.strictEqual(pr.pricing, 'free', pr.id);
    assert.ok(Core.isLocalUrl(pr.baseUrl), pr.id + ' ' + pr.baseUrl);
    assert.ok(['light', 'medium', 'heavy'].includes(pr.hardware), pr.id);
    assert.ok(['small', 'medium', 'large'].includes(pr.modelSize), pr.id);
    assert.ok(pr.roles.length && pr.purposes.length, pr.id);
    ['zh-Hant', 'zh-Hans', 'en'].forEach(lang =>
      assert.ok(I18n.STRINGS['strength.' + pr.id][lang] && I18n.STRINGS['bestfor.' + pr.id][lang], pr.id + lang));
  });
  assert.ok(Core.providerById('comfyui').purposes.includes('image'));
  assert.ok(Core.providerById('whisper').purposes.includes('voice'));
});
test('privacy / no-card / free budget puts local agents first', () => {
  const priv = Core.recommendAgents({ purpose: 'script', budget: 'low', region: 'hk', tech: 'beginner', privacy: 'local' });
  assert.ok(priv[0].providerId === 'local' || priv[0].local, priv[0].providerId);
  assert.ok(priv.slice(0, 2).every(r => r.providerId === 'local' || r.local), JSON.stringify(priv.map(r => r.providerId)));
  const free = Core.recommendAgents({ purpose: 'script', budget: 'free', region: 'hk', tech: 'beginner', privacy: 'normal' });
  assert.strictEqual(free[0].local, true, free[0].providerId);
  const nocard = Core.recommendAgents({ purpose: 'image', budget: 'low', region: 'nocard', tech: 'some', privacy: 'normal' });
  assert.strictEqual(nocard[0].local, true, nocard[0].providerId);
  // variety kept: a cloud option still visible in top 3
  assert.ok(free.some(r => !r.local && r.providerId !== 'local'), 'cloud option visible');
});
test('local agent needs no key; local URLs accepted, remote http rejected', () => {
  assert.strictEqual(Core.validateKeyEntry(
    { name: 'Ollama', provider: 'ollama', key: '', baseUrl: 'http://localhost:11434/v1' }, []).length, 0);
  assert.strictEqual(Core.validateKeyEntry(
    { name: 'LAN', provider: 'custom', key: '', baseUrl: 'http://192.168.1.20:1234/v1' }, []).length, 0);
  assert.ok(Core.validateKeyEntry(
    { name: 'x', provider: 'openai', key: '', baseUrl: 'https://api.openai.com/v1' }, []).length);
  assert.ok(Core.validateKeyEntry(
    { name: 'x', provider: 'custom', key: '123456789', baseUrl: 'http://example.com/v1' }, []).length);
  assert.ok(Core.isLocalUrl('http://127.0.0.1:8188'));
  assert.ok(!Core.isLocalUrl('http://8.8.8.8:11434'));
});
test('local install checklist steps + safety', () => {
  const steps = Core.signupSteps('ollama');
  ['installDownload', 'installRun', 'installModel', 'installServe', 'installSafety', 'installTest', 'installConnect']
    .forEach(st => assert.ok(steps.includes(st), st));
  steps.forEach(st => ['zh-Hant', 'zh-Hans', 'en'].forEach(lang =>
    assert.ok(I18n.STRINGS['agent.step.' + st][lang], st + lang)));
  assert.ok(I18n.STRINGS['agent.localSafety']['zh-Hant'].includes('唔好暴露'));
});
test('advantage table local first; routing can pick local, privacy prefers local', () => {
  const sorted = Core.sortedProvidersFreeFirst();
  const firstCloud = sorted.findIndex(pr => pr.id !== 'local' && !pr.local);
  assert.ok(sorted.slice(0, firstCloud).every(pr => pr.id === 'local' || pr.local));
  assert.ok(firstCloud >= 12, 'all local options before cloud: ' + firstCloud);
  const keys = [
    { name: 'Cloud', roles: ['編劇'], provider: 'groq' },
    { name: 'Ollama', roles: ['編劇'], provider: 'ollama' }
  ];
  const r = Core.routeTask('script', keys, { privacySensitive: true });
  assert.strictEqual(r.providerId, 'ollama');
  assert.strictEqual(r.why, 'localPrivacy');
  assert.strictEqual(r.local, true);
});
test('local UI wired: badge, install guide, no-key form, local/cloud column', () => {
  const app = fs.readFileSync(path.join(root, 'js/app.js'), 'utf8');
  ['localBadgeHtml', 'localInfoHtml', 'agent.localBadge', 'agent.installTitle',
   'agent.localTestFail', 'agent.colLocalCloud', 'agent.routingPrivacyNote',
   'isLocalProvider', 'isLocalUrl'].forEach(fn => assert.ok(app.includes(fn), fn));
  const css = fs.readFileSync(path.join(root, 'css/app.css'), 'utf8');
  assert.ok(css.includes('.badge.local'));
});


console.log('No-ads edition (v1.3.2 decision, kept in v1.4.0)');
test('no ad slots, ad config or paid no-ads toggle in code', () => {
  assert.strictEqual(Core.MONETIZATION, undefined);
  assert.strictEqual(Core.adsVisible, undefined);
  assert.strictEqual(Core.adNoticeKey, undefined);
  const code = ['index.html', 'js/app.js', 'js/core.js', 'js/i18n.js', 'js/media.js', 'css/app.css', 'sw.js']
    .map(f => fs.readFileSync(path.join(root, f), 'utf8')).join('\n');
  // Forbidden identifiers below appear only in this assertion list.
  ['adSlotHtml', 'bindAdSlots', 'adsense', 'adSlots', 'data-ad-close', '.adslot',
   'setPremium', 'premium.', "'ads.", 'adsClosed', '廣告示範', '示範位', '去廣告'].forEach(x =>
    assert.ok(!code.includes(x), 'leftover: ' + x));
  assert.ok(!/ca-pub-\d+/.test(code), 'fake publisher id found');
  assert.ok(!/googlesyndication|pagead2|adsbygoogle|doubleclick/i.test(code), 'real ad script found');
  // Advanced mode stays available (not behind any paywall).
  const app = fs.readFileSync(path.join(root, 'js/app.js'), 'utf8');
  assert.ok(app.includes("settings.mode === 'advanced'"));
});
test('no-ads docs present in three languages', () => {
  const doc = fs.readFileSync(path.join(root, 'docs/MONETIZATION.md'), 'utf8');
  ['繁體中文', '简体中文', 'English', '冇廣告版', '无广告版', 'No-ads edition'].forEach(x => assert.ok(doc.includes(x), x));
});

console.log('Stock keywords + voice presets + Easy reference (v1.4.0)');
test('stock keyword extraction maps Chinese scenes to English terms', () => {
  const kw = Core.extractStockKeywords('婆婆同孫女去海邊睇日落，旁邊有隻貓');
  assert.ok(kw.some(k => k.includes('seaside')), kw.join(','));
  assert.ok(kw.some(k => k.includes('sunset')), kw.join(','));
  assert.ok(kw.some(k => k.includes('cat')), kw.join(','));
  assert.ok(kw.length <= 5);
  assert.strictEqual(new Set(kw).size, kw.length, 'deduped');
  const en = Core.extractStockKeywords('a happy dog running in the park');
  assert.ok(en.includes('dog') && en.includes('park'), en.join(','));
  assert.ok(Core.extractStockKeywords('').length >= 1, 'honest fallback, never empty');
  const p = Core.newProject({ idea: '婆婆去茶餐廳飲咖啡' });
  p.scenes = Core.generateScript(p); p.shots = Core.storyboardFromScenes(p);
  const rows = Core.stockKeywordsForProject(p);
  assert.strictEqual(rows.length, p.shots.length);
  rows.forEach(r => assert.ok(r.keywords.length && r.query === r.keywords.join(' ')));
});
test('stock search urls are official Pexels/Pixabay pages', () => {
  const v = Core.stockSearchUrls('ocean waves', 'video');
  assert.strictEqual(v.pexels, 'https://www.pexels.com/search/videos/ocean%20waves/');
  assert.strictEqual(v.pixabay, 'https://pixabay.com/videos/search/ocean%20waves/');
  const ph = Core.stockSearchUrls('cat', 'photo');
  assert.ok(ph.pexels.startsWith('https://www.pexels.com/search/'));
  assert.ok(ph.pixabay.startsWith('https://pixabay.com/images/search/'));
});
test('stock providers are free own-key slots, never AI-recommended', () => {
  ['pexels', 'pixabay'].forEach(id => {
    const pr = Core.providerById(id);
    assert.ok(pr, id);
    assert.strictEqual(pr.kind, 'stock');
    assert.strictEqual(pr.card, 'no');
    assert.strictEqual(Core.isFreeStart(pr), true, id + ' free start');
    assert.ok(pr.roles.includes('素材'));
    assert.ok(pr.signupUrl.startsWith('https://'), id);
  });
  ['script', 'image', 'video', 'voice', 'review', 'all'].forEach(purpose => {
    Core.recommendAgents({ purpose, budget: 'free', region: 'hk', tech: 'beginner', privacy: 'normal' })
      .forEach(r => assert.ok(!['pexels', 'pixabay'].includes(r.providerId), purpose));
  });
  Core.recommendCombos({ region: 'hk', budget: 'low' }).forEach(c =>
    c.slots.forEach(sl => assert.ok(!['pexels', 'pixabay'].includes(sl.providerId))));
});
test('config.toml export: structure + keywords, key fields empty, warning', () => {
  const p = Core.newProject({ idea: '婆婆同孫女去海邊 "睇日落"' });
  p.settings.voicePreset = 'slow';
  p.scenes = Core.generateScript(p); p.shots = Core.storyboardFromScenes(p);
  const cfg = Core.moneyPrinterConfig(p);
  assert.ok(cfg.includes('[app]') && cfg.includes('[video]'));
  assert.ok(cfg.includes('video_subject = '));
  assert.ok(cfg.includes('video_aspect = "9:16"'));
  assert.ok(cfg.includes('voice_rate = 0.8'), 'slow preset rate');
  assert.ok(cfg.includes('openai_api_key = ""'), 'llm key empty');
  assert.ok(cfg.includes('pexels_api_keys = []'), 'pexels keys empty');
  assert.ok(cfg.includes('pixabay_api_keys = []'), 'pixabay keys empty');
  assert.ok(cfg.includes('video_terms'), 'per-scene keywords');
  assert.ok(cfg.includes('唔好分享'), 'share warning');
  assert.ok(cfg.includes('唔好用任何共用'), 'no shared key warning');
  assert.ok(!/sk-[A-Za-z0-9]{8,}/.test(cfg), 'no key material');
  assert.ok(cfg.includes('\\"睇日落\\"'), 'quotes escaped in toml string');
});
test('voice presets: slow/normal/fast plain cards', () => {
  assert.deepStrictEqual(Core.VOICE_PRESETS.map(v => v.id), ['slow', 'normal', 'fast']);
  assert.ok(Core.voicePresetById('slow').rate < 1);
  assert.strictEqual(Core.voicePresetById('normal').rate, 1);
  assert.ok(Core.voicePresetById('fast').rate > 1);
  assert.strictEqual(Core.voicePresetById('bogus').id, 'normal');
  assert.strictEqual(Core.newProject().settings.voicePreset, 'normal');
  Core.VOICE_PRESETS.forEach(v => ['zh-Hant', 'zh-Hans', 'en'].forEach(lang =>
    assert.ok(I18n.STRINGS['voice.preset.' + v.id][lang], v.id + lang)));
});
test('MoneyPrinterTurboEasy reference entry with risks, checked 2026-12-19', () => {
  const easy = Core.PLATFORMS.find(pl => pl.name.includes('MoneyPrinterTurboEasy'));
  assert.ok(easy, 'entry present');
  assert.strictEqual(easy.url, 'https://github.com/yl365/MoneyPrinterTurboEasy');
  assert.strictEqual(easy.warn, true);
  ['Windows', '網盤', '共用', '未核實', '2026-12-19'].forEach(x =>
    assert.ok((easy.strength + easy.limit).includes(x), x));
  assert.ok(easy.license.includes('授權不明'));
  const doc = fs.readFileSync(path.join(root, 'docs/PRODUCT_COMPARISON.md'), 'utf8');
  ['MoneyPrinterTurboEasy', '2026-12-19', '授權不明', '共用內置'].forEach(x =>
    assert.ok(doc.includes(x), 'comparison doc: ' + x));
});
test('stock + voice + no-ads UI wired, child mode hides stock card', () => {
  const app = fs.readFileSync(path.join(root, 'js/app.js'), 'utf8');
  ['stockKeywordsHtml', 'data-copy-stock', 'data-stock-search', 'data-stock-apply',
   'stockSearch', 'resources.safety', 'stock.noSharedKey', 'data-voice-preset',
   'voice.presetTitle', 'settings.noAds', 'data-interop-dl', 'config.toml'].forEach(x =>
    assert.ok(app.includes(x), x));
  assert.ok(app.includes("if (isChild()) return '';"), 'child guard present');
  ['zh-Hant', 'zh-Hans', 'en'].forEach(lang => {
    assert.ok(I18n.STRINGS['settings.noAds'][lang], lang);
    assert.ok(I18n.STRINGS['resources.safety'][lang].includes('Pexels'), lang);
  });
  assert.ok(I18n.STRINGS['settings.noAds']['zh-Hant'].includes('冇廣告'));
});

console.log('Secret scan');
test('no real-looking secrets in repo', () => {
  const patterns = [
    /sk-[A-Za-z0-9]{20,}/, /ghp_[A-Za-z0-9]{30,}/, /github_pat_[A-Za-z0-9_]{30,}/,
    /AKIA[0-9A-Z]{16}/, /-----BEGIN (RSA |EC )?PRIVATE KEY-----/, /xox[baprs]-[A-Za-z0-9-]{10,}/
  ];
  const skipDirs = new Set(['.git', 'node_modules']);
  const hits = [];
  (function walk(dir) {
    fs.readdirSync(dir, { withFileTypes: true }).forEach(e => {
      if (skipDirs.has(e.name)) return;
      const fp = path.join(dir, e.name);
      if (e.isDirectory()) walk(fp);
      else if (/\.(js|html|css|md|json|yml|yaml|py|txt|webmanifest|svg)$/.test(e.name)) {
        const text = fs.readFileSync(fp, 'utf8');
        patterns.forEach(re => { if (re.test(text)) hits.push(path.relative(root, fp) + ' ~ ' + re); });
      }
    });
  })(root);
  assert.strictEqual(hits.length, 0, hits.join('; '));
});

console.log('\n' + passed + ' passed, ' + failed + ' failed');
process.exit(failed ? 1 : 0);
