/* DOM-stub smoke test: loads all browser scripts, renders wizard, generates a local image.
   (Headless browser screenshots unavailable in this environment; see README/report.) */
'use strict';
const fs = require('fs');
const path = require('path');
const vm = require('vm');
const assert = require('assert');
const root = path.join(__dirname, '..');

function makeCtx() {
  const grad = { addColorStop() {} };
  return new Proxy({}, {
    get(t, prop) {
      if (prop === 'createLinearGradient' || prop === 'createRadialGradient') return () => grad;
      if (prop === 'measureText') return () => ({ width: 10 });
      if (prop === 'canvas') return t._canvas;
      return typeof prop === 'string' ? (t[prop] !== undefined ? t[prop] : function () {}) : undefined;
    },
    set(t, prop, v) { t[prop] = v; return true; }
  });
}
function makeEl(tag) {
  const el = {
    tagName: (tag || 'div').toUpperCase(), children: [], dataset: {}, style: {},
    classList: { add() {}, remove() {}, toggle() {}, contains: () => false },
    innerHTML: '', textContent: '', value: '', hidden: false, disabled: false,
    setAttribute() {}, getAttribute() { return null; },
    addEventListener() {}, removeEventListener() {},
    appendChild(c) { return c; }, remove() {}, click() {},
    querySelector() { return makeEl('div'); }, querySelectorAll() { return []; },
    getContext() { const c = makeCtx(); c._canvas = el; return c; },
    toDataURL() { return 'data:image/png;base64,iVBORw0KGgo='; },
    captureStream() { return { getAudioTracks: () => [] }; }
  };
  return el;
}
const store = () => {
  const m = new Map();
  return { getItem: k => (m.has(k) ? m.get(k) : null), setItem: (k, v) => m.set(k, String(v)), removeItem: k => m.delete(k) };
};
const elements = {};
const documentStub = {
  documentElement: makeEl('html'), body: makeEl('body'), title: '',
  querySelector(sel) { return elements[sel] || (elements[sel] = makeEl('div')); },
  querySelectorAll() { return []; },
  createElement(tag) { return makeEl(tag); }
};
const sandbox = {
  console, setTimeout, clearTimeout, setInterval, clearInterval,
  document: documentStub,
  localStorage: store(), sessionStorage: store(),
  location: { protocol: 'file:', origin: 'null' },
  navigator: {},
  URL, Blob, TextEncoder, atob, btoa,
  requestAnimationFrame: () => 0,
  performance: { now: () => 0 },
  confirm: () => true, alert: () => {}, scrollTo: () => {}
};
sandbox.window = sandbox;
sandbox.globalThis = sandbox;
vm.createContext(sandbox);

for (const f of ['js/core.js', 'js/i18n.js', 'js/media.js', 'js/app.js']) {
  vm.runInContext(fs.readFileSync(path.join(root, f), 'utf8'), sandbox, { filename: f });
  console.log('  ok - loaded ' + f);
}
const mainHtml = elements['#main'].innerHTML;
assert.ok(mainHtml.includes('開始引導'), 'wizard title rendered');
assert.ok(mainHtml.includes('邊個用'), 'wizard first question rendered');
console.log('  ok - first launch renders guided wizard (who step)');
assert.ok(elements['#mainNav'].innerHTML.includes('創意工坊'), 'nav rendered');
console.log('  ok - navigation rendered');

const url = sandbox.MediaEngine.generateImageDataUrl({ style: 'warm', seed: 7, sceneType: 'sea', aspect: '9:16', text: '測試' });
assert.ok(url.startsWith('data:image/png'));
console.log('  ok - local illustration generation returns PNG data URL');
assert.strictEqual(sandbox.MediaEngine.pickMimeType(), '');
console.log('  ok - MediaRecorder absence handled honestly (empty mime)');
console.log('\nSmoke test passed');
