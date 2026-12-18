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
test('key validation + max 10 + mask', () => {
  assert.ok(Core.validateKeyEntry({ name: '', key: 'short' }, []).length >= 2);
  const many = Array.from({ length: 10 }, (_, i) => ({ id: i }));
  assert.ok(Core.validateKeyEntry({ name: 'a', key: '123456789', baseUrl: 'https://x' }, many).some(e => e.includes('10')));
  assert.ok(Core.validateKeyEntry({ name: 'a', key: '123456789', baseUrl: 'http://x' }, []).length);
  assert.strictEqual(Core.maskKey('sk-1234567890abcd'), 'sk-••••abcd');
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
  assert.ok(['groq', 'openrouter', 'local'].includes(recs[0].providerId), recs[0].providerId);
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
    'aistudio.google.com'];
  Core.PROVIDERS.forEach(pr => {
    [pr.signupUrl, pr.keysUrl].forEach(u => {
      if (!u) return;
      const host = new URL(u).hostname;
      assert.ok(allowed.includes(host), pr.id + ' -> ' + host);
      assert.ok(u.startsWith('https://'), u);
    });
    if (pr.baseUrl) assert.ok(pr.baseUrl.startsWith('https://'), pr.id);
  });
  assert.strictEqual(Core.providerById('gemini').hkUnsupported, true);
});
test('version is 1.1.0', () => assert.strictEqual(Core.VERSION, '1.1.0'));

console.log('i18n completeness');
test('all UI strings have zh-Hant / zh-Hans / en', () => {
  const missing = [];
  Object.keys(I18n.STRINGS).forEach(k => {
    ['zh-Hant', 'zh-Hans', 'en'].forEach(lang => {
      if (!I18n.STRINGS[k][lang]) missing.push(k + ':' + lang);
    });
  });
  assert.strictEqual(missing.length, 0, 'missing: ' + missing.join(', '));
  assert.ok(Object.keys(I18n.STRINGS).length >= 200);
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
