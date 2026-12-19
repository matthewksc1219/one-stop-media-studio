/* One-Stop Media Studio — core logic (no DOM, testable in Node & browser) */
(function (global) {
  'use strict';
  var VERSION = '1.4.0';
  /* Agent slots: 5 by default (plenty with multi-role agents); users who need
     more can add slots up to 10, because different platforms have different
     strengths. Existing users with >5 keys keep them all. */
  var DEFAULT_KEY_SLOTS = 5;
  var MAX_KEYS = 10;


  /* No-ads edition (2026-12-19): never sells ads, reserves no ad space,
     and every feature (including advanced mode) is open to everyone. */

  function uid(p) { return (p || 'id') + '-' + Date.now().toString(36) + '-' + Math.random().toString(36).slice(2, 8); }
  function clamp(n, a, b) { return Math.max(a, Math.min(b, n)); }
  function hashSeed(str) { var h = 2166136261; str = String(str || ''); for (var i = 0; i < str.length; i++) { h ^= str.charCodeAt(i); h = Math.imul(h, 16777619); } return h >>> 0; }
  function rng(seed) { var s = (typeof seed === 'number' ? seed : hashSeed(seed)) || 1; return function () { s ^= s << 13; s ^= s >>> 17; s ^= s << 5; s >>>= 0; return s / 4294967296; }; }
  function pick(rand, arr) { return arr[Math.floor(rand() * arr.length) % arr.length]; }

  var AGE_MODES = [
    { id: 'child', label: '小朋友（家長／教師陪同）', desc: '圖多字少、朗讀每一步、適齡範本，收起 API Key 同外部連結。' },
    { id: 'teen', label: '青少年', desc: '創作、校園、興趣範本，加私隱同版權提示。' },
    { id: 'adult', label: '成年人', desc: '一般／進階雙模式全開，工作、宣傳、教學都得。' },
    { id: 'elder', label: '長者', desc: '特大字、超大掣、高對比，語音講一句就得，唔使打字。' }
  ];
  var OUTPUT_TYPES = [
    { id: 'image', label: '只出圖片', icon: '🖼️', desc: '主圖、海報、社交帖、封面、故事圖卡，唔使行影片步驟。' },
    { id: 'video', label: '製作影片', icon: '🎬', desc: '由劇本、分鏡、畫面到成片，一步一步嚟。' },
    { id: 'both', label: '圖片加影片', icon: '🖼️🎬', desc: '出片之餘，同時出封面同逐鏡圖。' }
  ];
  var STYLES = [
    { id: 'warm', label: '溫暖故事', palette: ['#f7c873', '#e8845f', '#7fb069', '#38618c'], mood: 'warm, gentle, hopeful' },
    { id: 'social', label: '活力社交', palette: ['#ff5d8f', '#ffb703', '#00b4d8', '#3a0ca3'], mood: 'bright, energetic, pop' },
    { id: 'teach', label: '教學清晰', palette: ['#90e0ef', '#ffffff', '#0077b6', '#ffb703'], mood: 'clean, clear, friendly educational' },
    { id: 'film', label: '電影感', palette: ['#22223b', '#4a4e69', '#c9ada7', '#f2e9e4'], mood: 'cinematic, dramatic lighting, film still' },
    { id: 'anime', label: '日系動漫電影', palette: ['#a8dadc', '#f1faee', '#e63946', '#457b9d'], mood: 'Japanese anime film style, clean line art, cel shading with soft gradients, adult proportions, not chibi' },
    { id: 'cute', label: '可愛動畫', palette: ['#ffd6e0', '#c1f0f6', '#fff3b0', '#b8f1cc'], mood: 'cute cartoon, soft shapes, cheerful' },
    { id: 'retro', label: '懷舊回憶', palette: ['#e9d8a6', '#ca6702', '#9b2226', '#005f73'], mood: 'nostalgic, warm film grain, memory' },
    { id: 'nature', label: '自然清新', palette: ['#d8f3dc', '#74c69d', '#1b4332', '#f4f1de'], mood: 'fresh nature, calm, daylight' }
  ];
  var PURPOSES = ['社交短片', '廣告宣傳', '教學講解', '故事動畫', '基督教動畫', '產品演示', '資訊影片', '家庭回憶', '社區／教會活動', '其他'];
  var ASPECTS = [
    { id: '9:16', w: 720, h: 1280, label: '直度 9:16（手機短片）' },
    { id: '16:9', w: 1280, h: 720, label: '橫度 16:9（YouTube／電視）' },
    { id: '1:1', w: 1080, h: 1080, label: '正方形 1:1（社交帖）' },
    { id: '4:5', w: 1080, h: 1350, label: '直度 4:5（社交帖）' },
    { id: 'a4', w: 1240, h: 1754, label: 'A4 直度（海報／列印）' }
  ];
  var IMAGE_USES = [
    { id: 'main', label: '一張主圖', count: 1 }, { id: 'poster', label: '海報', count: 1 },
    { id: 'social', label: '社交帖圖', count: 1 }, { id: 'cover', label: '封面／縮圖', count: 1 },
    { id: 'storycards', label: '故事圖卡（一組）', count: 4 }, { id: 'carousel', label: '社交輪播（一組）', count: 5 },
    { id: 'teaching', label: '教學圖卡（一組）', count: 4 }, { id: 'character', label: '角色設定圖', count: 1 },
    { id: 'comic', label: '漫畫分格（一組）', count: 4 }, { id: 'greeting', label: '賀卡／回憶卡', count: 1 },
    { id: 'coloring', label: '填色圖', count: 1 }
  ];
  var KEY_ROLES = ['創意教練', '編劇', '分鏡', '畫面生成', '影片', '旁白', '審核', '通用'];
  /* AI agent providers. Pricing / free tiers / region availability change often:
     UI must always say "check the official site". No prices are hard-coded here.
     card: 'yes' usually needs a payment method, 'no' can start without, 'maybe' varies.
     region: 'hk' works for Hong Kong users, 'mainland' mainland-China platforms,
     'intl' international. hkUnsupported providers are never recommended to HK users. */
  var PROVIDERS = [
    { id: 'local', label: '本機引擎（唔使 Key）', strength: '完全免費、私隱最好、即時出圖出片，唔使申請', bestFor: '小白、長者、小朋友、快速試作、私隱優先', baseUrl: '', chatModel: '', imageModel: '',
      roles: ['創意教練', '編劇', '分鏡', '畫面生成', '影片', '旁白', '審核'], purposes: ['script', 'image', 'video', 'voice', 'review', 'all'],
      budget: ['free'], region: 'hk', card: 'no', difficulty: 1, pricing: 'free', signupUrl: '', keysUrl: '', testPath: '' },
    /* Local agents (v1.3.0): run on the user's own computer — data never
       leaves the device, no key, no card, free. Trade-off: needs a computer
       with enough RAM/VRAM, quality depends on the downloaded model, and
       phones usually cannot run them. Ports/models are common defaults;
       always confirm on the official site. */
    { id: 'ollama', label: 'Ollama', strength: '本地運行最易上手，一句指令下載模型，完全本機唔上傳', bestFor: '私隱優先嘅編劇、創意教練、審核', baseUrl: 'http://localhost:11434/v1', chatModel: 'qwen2.5:7b', imageModel: '',
      roles: ['創意教練', '編劇', '分鏡', '審核', '通用'], purposes: ['script', 'review', 'all'],
      budget: ['free'], region: 'local', card: 'no', difficulty: 1, pricing: 'free',
      local: true, noKey: true, kind: 'local-agent', hardware: 'medium', modelSize: 'small',
      signupUrl: 'https://ollama.com', keysUrl: '', testPath: '/models' },
    { id: 'lmstudio', label: 'LM Studio', strength: '圖形介面揀模型同開本地服務，新手友善，完全本機唔上傳', bestFor: '唔想打指令嘅本地編劇同審核', baseUrl: 'http://localhost:1234/v1', chatModel: 'qwen2.5-7b-instruct', imageModel: '',
      roles: ['創意教練', '編劇', '分鏡', '審核', '通用'], purposes: ['script', 'review', 'all'],
      budget: ['free'], region: 'local', card: 'no', difficulty: 1, pricing: 'free',
      local: true, noKey: true, kind: 'local-agent', hardware: 'medium', modelSize: 'small',
      signupUrl: 'https://lmstudio.ai', keysUrl: '', testPath: '/models' },
    { id: 'jan', label: 'Jan', strength: '開源桌面 App，介面簡單，模型同對話全部留喺自己部機', bestFor: '私隱優先、新手本地文字任務', baseUrl: 'http://localhost:1337/v1', chatModel: 'qwen2.5-7b-instruct', imageModel: '',
      roles: ['創意教練', '編劇', '分鏡', '審核', '通用'], purposes: ['script', 'review', 'all'],
      budget: ['free'], region: 'local', card: 'no', difficulty: 1, pricing: 'free',
      local: true, noKey: true, kind: 'local-agent', hardware: 'medium', modelSize: 'small',
      signupUrl: 'https://jan.ai', keysUrl: '', testPath: '/models' },
    { id: 'gpt4all', label: 'GPT4All', strength: '專為普通電腦設計，細模型都行到，完全離線', bestFor: '硬件一般嘅電腦做本地編劇起步', baseUrl: 'http://localhost:4891/v1', chatModel: 'Meta-Llama-3.1-8B-Instruct-128k-Q4_0', imageModel: '',
      roles: ['創意教練', '編劇', '審核', '通用'], purposes: ['script', 'review', 'all'],
      budget: ['free'], region: 'local', card: 'no', difficulty: 1, pricing: 'free',
      local: true, noKey: true, kind: 'local-agent', hardware: 'light', modelSize: 'small',
      signupUrl: 'https://gpt4all.io', keysUrl: '', testPath: '/models' },
    { id: 'llamacpp', label: 'llama.cpp server', strength: '輕量高效，進階用家可精細調校，完全本機運行', bestFor: '識少少技術、想慳資源嘅本地推理', baseUrl: 'http://localhost:8080/v1', chatModel: 'local-model', imageModel: '',
      roles: ['創意教練', '編劇', '分鏡', '審核', '通用'], purposes: ['script', 'review', 'all'],
      budget: ['free'], region: 'local', card: 'no', difficulty: 3, pricing: 'free',
      local: true, noKey: true, kind: 'local-agent', hardware: 'medium', modelSize: 'small',
      signupUrl: 'https://github.com/ggml-org/llama.cpp', keysUrl: '', testPath: '/models' },
    { id: 'localai', label: 'LocalAI', strength: '本地一站式：文字、生圖、語音多種模型自己部機行', bestFor: '想一個本地服務包辦文字同生圖', baseUrl: 'http://localhost:8080/v1', chatModel: 'llama-3.1-8b-instruct', imageModel: 'stablediffusion', 
      roles: ['創意教練', '編劇', '分鏡', '畫面生成', '審核', '通用'], purposes: ['script', 'image', 'review', 'all'],
      budget: ['free'], region: 'local', card: 'no', difficulty: 3, pricing: 'free',
      local: true, noKey: true, kind: 'local-agent', hardware: 'heavy', modelSize: 'medium',
      signupUrl: 'https://localai.io', keysUrl: '', testPath: '/models' },
    { id: 'koboldcpp', label: 'KoboldCpp', strength: '單一程式本地運行，寫故事同角色扮演社群常用', bestFor: '本地創意寫作同劇本草稿', baseUrl: 'http://localhost:5001/v1', chatModel: 'koboldcpp', imageModel: '',
      roles: ['創意教練', '編劇', '審核', '通用'], purposes: ['script', 'review', 'all'],
      budget: ['free'], region: 'local', card: 'no', difficulty: 2, pricing: 'free',
      local: true, noKey: true, kind: 'local-agent', hardware: 'medium', modelSize: 'small',
      signupUrl: 'https://github.com/LostRuins/koboldcpp', keysUrl: '', testPath: '/models' },
    { id: 'oobabooga', label: 'text-generation-webui', strength: '功能最齊嘅本地文字介面，模型同參數選擇多', bestFor: '進階用家本地試唔同文字模型', baseUrl: 'http://localhost:5000/v1', chatModel: 'local-model', imageModel: '',
      roles: ['創意教練', '編劇', '分鏡', '審核', '通用'], purposes: ['script', 'review', 'all'],
      budget: ['free'], region: 'local', card: 'no', difficulty: 3, pricing: 'free',
      local: true, noKey: true, kind: 'local-agent', hardware: 'medium', modelSize: 'small',
      signupUrl: 'https://github.com/oobabooga/text-generation-webui', keysUrl: '', testPath: '/models' },
    { id: 'comfyui', label: 'ComfyUI（本地生圖）', strength: '本地生圖質素同控制最強，節點工作流，圖片唔出自己部機', bestFor: '私隱優先高質生圖、角色一致工作流', baseUrl: 'http://localhost:8188', chatModel: '', imageModel: 'flux1-schnell',
      roles: ['畫面生成', '影片'], purposes: ['image', 'video'],
      budget: ['free'], region: 'local', card: 'no', difficulty: 3, pricing: 'free',
      local: true, noKey: true, kind: 'local-image', hardware: 'heavy', modelSize: 'large',
      signupUrl: 'https://github.com/comfyanonymous/ComfyUI', keysUrl: '', testPath: '/system_stats' },
    { id: 'a1111', label: 'AUTOMATIC1111 / Forge（本地生圖）', strength: '經典本地生圖介面，模型同插件生態大，完全本機', bestFor: '本地生圖、想用現成模型同 LoRA', baseUrl: 'http://localhost:7860', chatModel: '', imageModel: 'stable-diffusion',
      roles: ['畫面生成'], purposes: ['image'],
      budget: ['free'], region: 'local', card: 'no', difficulty: 2, pricing: 'free',
      local: true, noKey: true, kind: 'local-image', hardware: 'heavy', modelSize: 'large',
      signupUrl: 'https://github.com/AUTOMATIC1111/stable-diffusion-webui', keysUrl: '', testPath: '/sdapi/v1/sd-models' },
    { id: 'whisper', label: 'Whisper（本地轉寫）', strength: '語音轉文字本地運行，錄音唔使上傳，字幕對齊好幫手', bestFor: '本地旁白轉寫、字幕製作、私隱錄音', baseUrl: 'http://localhost:8000/v1', chatModel: 'whisper-small', imageModel: '',
      roles: ['旁白'], purposes: ['voice'],
      budget: ['free'], region: 'local', card: 'no', difficulty: 2, pricing: 'free',
      local: true, noKey: true, kind: 'local-voice', hardware: 'light', modelSize: 'small',
      signupUrl: 'https://github.com/openai/whisper', keysUrl: '', testPath: '/models' },
    { id: 'groq', label: 'Groq', strength: '速度快、有免費額度，寫劇本諗橋段反應快', bestFor: '編劇、創意教練、審核（要快）', baseUrl: 'https://api.groq.com/openai/v1', chatModel: 'llama-3.3-70b-versatile', imageModel: '',
      roles: ['創意教練', '編劇', '分鏡', '審核'], purposes: ['script', 'review'],
      budget: ['free', 'low'], region: 'hk', card: 'no', difficulty: 1, pricing: 'free-tier',
      signupUrl: 'https://console.groq.com', keysUrl: 'https://console.groq.com/keys', testPath: '/models' },
    { id: 'openrouter', label: 'OpenRouter', strength: '一個 Key 用到好多唔同模型，方便比較同切換', bestFor: '編劇、審核，想試唔同模型嘅用家', baseUrl: 'https://openrouter.ai/api/v1', chatModel: 'openai/gpt-4o-mini', imageModel: '',
      roles: ['創意教練', '編劇', '分鏡', '審核', '通用'], purposes: ['script', 'review', 'all'],
      budget: ['free', 'low', 'pro'], region: 'hk', card: 'maybe', difficulty: 2, pricing: 'free-tier',
      signupUrl: 'https://openrouter.ai', keysUrl: 'https://openrouter.ai/settings/keys', testPath: '/models' },
    { id: 'deepseek', label: 'DeepSeek', strength: '中文理解同寫作強，價錢相宜', bestFor: '中文劇本、分鏡文字', baseUrl: 'https://api.deepseek.com/v1', chatModel: 'deepseek-chat', imageModel: '',
      roles: ['創意教練', '編劇', '分鏡', '審核'], purposes: ['script', 'review'],
      budget: ['low', 'pro'], region: 'mainland', card: 'maybe', difficulty: 2, pricing: 'usage',
      signupUrl: 'https://platform.deepseek.com', keysUrl: 'https://platform.deepseek.com/api_keys', testPath: '/models' },
    { id: 'siliconflow', label: 'SiliconFlow 硅基流動', strength: '中文平台、免費額度、文字同生圖一個 Key 搞掂', bestFor: '編劇加畫面生成，一個 Key 兩用', baseUrl: 'https://api.siliconflow.cn/v1', chatModel: 'Qwen/Qwen2.5-7B-Instruct', imageModel: 'black-forest-labs/FLUX.1-schnell',
      roles: ['編劇', '分鏡', '畫面生成', '審核'], purposes: ['script', 'image', 'review', 'all'],
      budget: ['free', 'low'], region: 'mainland', card: 'no', difficulty: 2, pricing: 'free-tier',
      signupUrl: 'https://cloud.siliconflow.cn', keysUrl: 'https://cloud.siliconflow.cn/account/ak', testPath: '/models' },
    { id: 'dashscope', label: '阿里雲百煉（通義）', strength: '通義系列中文強，文字、生圖、語音都有', bestFor: '中文劇本、生圖、旁白', baseUrl: 'https://dashscope.aliyuncs.com/compatible-mode/v1', chatModel: 'qwen-plus', imageModel: '',
      roles: ['編劇', '分鏡', '畫面生成', '旁白', '審核'], purposes: ['script', 'image', 'voice', 'review', 'all'],
      budget: ['free', 'low', 'pro'], region: 'mainland', card: 'maybe', difficulty: 2, pricing: 'free-tier',
      signupUrl: 'https://dashscope.console.aliyun.com', keysUrl: 'https://dashscope.console.aliyun.com/apiKey', testPath: '/models' },
    { id: 'moonshot', label: 'Moonshot（Kimi）', strength: '長文本處理好，啱長劇本同資料整理', bestFor: '長劇本、長資料整理', baseUrl: 'https://api.moonshot.cn/v1', chatModel: 'moonshot-v1-8k', imageModel: '',
      roles: ['創意教練', '編劇', '分鏡', '審核'], purposes: ['script', 'review'],
      budget: ['low', 'pro'], region: 'mainland', card: 'maybe', difficulty: 2, pricing: 'usage',
      signupUrl: 'https://platform.moonshot.cn', keysUrl: 'https://platform.moonshot.cn/console/api-keys', testPath: '/models' },
    { id: 'zhipu', label: '智譜 GLM', strength: 'GLM 中文模型，有免費模型可開始', bestFor: '中文編劇、分鏡、生圖起步', baseUrl: 'https://open.bigmodel.cn/api/paas/v4', chatModel: 'glm-4-flash', imageModel: '',
      roles: ['創意教練', '編劇', '分鏡', '畫面生成', '審核'], purposes: ['script', 'image', 'review'],
      budget: ['free', 'low'], region: 'mainland', card: 'no', difficulty: 2, pricing: 'free-tier',
      signupUrl: 'https://open.bigmodel.cn', keysUrl: 'https://open.bigmodel.cn/usercenter/apikeys', testPath: '/models' },
    { id: 'openai', label: 'OpenAI', strength: '綜合質素高，文字、生圖、語音一站式', bestFor: '高質素劇本、生圖、旁白', baseUrl: 'https://api.openai.com/v1', chatModel: 'gpt-4o-mini', imageModel: 'gpt-image-1',
      roles: ['創意教練', '編劇', '分鏡', '畫面生成', '旁白', '審核', '通用'], purposes: ['script', 'image', 'voice', 'review', 'all'],
      budget: ['low', 'pro'], region: 'hk', card: 'yes', difficulty: 2, pricing: 'usage',
      signupUrl: 'https://platform.openai.com', keysUrl: 'https://platform.openai.com/api-keys', testPath: '/models' },
    { id: 'replicate', label: 'Replicate', strength: '開源模型選擇多，生圖同影片模型齊全', bestFor: '畫面生成、影片模型試驗', baseUrl: 'https://api.replicate.com/v1', chatModel: '', imageModel: 'black-forest-labs/flux-schnell',
      roles: ['畫面生成', '影片'], purposes: ['image', 'video'],
      budget: ['low', 'pro'], region: 'intl', card: 'yes', difficulty: 3, pricing: 'usage',
      signupUrl: 'https://replicate.com', keysUrl: 'https://replicate.com/account/api-tokens', testPath: '/account' },
    { id: 'fal', label: 'fal.ai', strength: '生圖同影片生成速度快，模型更新快', bestFor: '快速生圖、影片生成', baseUrl: 'https://fal.run', chatModel: '', imageModel: 'fal-ai/flux/schnell',
      roles: ['畫面生成', '影片'], purposes: ['image', 'video'],
      budget: ['low', 'pro'], region: 'intl', card: 'yes', difficulty: 3, pricing: 'usage',
      signupUrl: 'https://fal.ai', keysUrl: 'https://fal.ai/dashboard/keys', testPath: '' },
    { id: 'elevenlabs', label: 'ElevenLabs', strength: '旁白聲音自然，多語言同聲音克隆係強項', bestFor: '旁白配音', baseUrl: 'https://api.elevenlabs.io/v1', chatModel: '', imageModel: '',
      roles: ['旁白'], purposes: ['voice'],
      budget: ['free', 'low', 'pro'], region: 'intl', card: 'maybe', difficulty: 2, pricing: 'free-tier',
      signupUrl: 'https://elevenlabs.io', keysUrl: 'https://elevenlabs.io/app/settings/api-keys', testPath: '/voices' },
    { id: 'kling', label: 'Kling AI 可靈', strength: '影片主體一致同運鏡表現好，中文提示詞友好', bestFor: '角色一致嘅影片鏡頭', baseUrl: 'https://api.klingai.com', chatModel: '', imageModel: '', videoModel: 'kling-v1',
      roles: ['影片'], purposes: ['video'],
      budget: ['low', 'pro'], region: 'mainland', card: 'maybe', difficulty: 3, pricing: 'usage', keyPair: true,
      signupUrl: 'https://klingai.com', keysUrl: 'https://klingai.com', testPath: '' },
    { id: 'runway', label: 'Runway', strength: '專業影片生成同運鏡控制，電影感強', bestFor: '電影感運鏡鏡頭', baseUrl: 'https://api.dev.runwayml.com', chatModel: '', imageModel: '', videoModel: 'gen4_turbo',
      roles: ['影片'], purposes: ['video'],
      budget: ['pro'], region: 'intl', card: 'yes', difficulty: 3, pricing: 'subscription',
      signupUrl: 'https://runwayml.com', keysUrl: 'https://dev.runwayml.com', testPath: '' },
    { id: 'gemini', label: 'Google Gemini API', strength: '多模態理解強（注意：香港不支援）', bestFor: '非香港地區嘅多模態任務', baseUrl: 'https://generativelanguage.googleapis.com/v1beta/openai', chatModel: 'gemini-2.0-flash', imageModel: '',
      roles: ['創意教練', '編劇', '分鏡', '審核'], purposes: ['script', 'review'],
      budget: ['free', 'low'], region: 'intl', card: 'maybe', difficulty: 2, pricing: 'free-tier', hkUnsupported: true,
      signupUrl: 'https://aistudio.google.com', keysUrl: 'https://aistudio.google.com/apikey', testPath: '/models' },
    /* Stock libraries (v1.4.0, borrowed pattern from one-click short-video
       tools): free API keys the user applies for themselves. We never embed
       or share any built-in key — a shared key is a security / rate-limit
       risk. purposes:['stock'] keeps them out of AI agent recommendations;
       they only fill the 素材 (stock) slot. Licence terms: official sites. */
    { id: 'pexels', label: 'Pexels（素材庫）', strength: '免費申請 API Key，影片同相片素材質素高、搜尋準', bestFor: '逐場配真實素材影片／相片', baseUrl: 'https://api.pexels.com/v1', chatModel: '', imageModel: '',
      roles: ['素材'], purposes: ['stock'], budget: ['free', 'low'], region: 'intl', card: 'no', difficulty: 1, pricing: 'free-tier', kind: 'stock',
      signupUrl: 'https://www.pexels.com/api/', keysUrl: 'https://www.pexels.com/api/', testPath: '/search?query=nature&per_page=1' },
    { id: 'pixabay', label: 'Pixabay（素材庫）', strength: '免費申請 API Key，影片、相片、插圖選擇多', bestFor: '逐場配素材，插圖同相片都得', baseUrl: 'https://pixabay.com/api', chatModel: '', imageModel: '',
      roles: ['素材'], purposes: ['stock'], budget: ['free', 'low'], region: 'intl', card: 'no', difficulty: 1, pricing: 'free-tier', kind: 'stock',
      signupUrl: 'https://pixabay.com/api/docs/', keysUrl: 'https://pixabay.com/api/docs/', testPath: '' },
    { id: 'custom', label: '自訂（OpenAI 相容）', strength: '自己揀任何 OpenAI 相容供應商，彈性最大', bestFor: '進階用家自訂供應商', baseUrl: '', chatModel: '', imageModel: '',
      roles: ['通用'], purposes: ['all'], budget: ['free', 'low', 'pro'], region: 'hk', card: 'maybe', difficulty: 3, pricing: 'usage',
      signupUrl: '', keysUrl: '', testPath: '/models' }
  ];
  function providerById(id) { return PROVIDERS.filter(function (x) { return x.id === id; })[0] || null; }
  /* Local agent = runs on the user's own computer (Ollama, LM Studio, …):
     data never leaves the device, no key, no card. The built-in local
     engine is separate (id 'local') and needs no install at all. */
  function isLocalProvider(pr) { return !!pr && pr.local === true; }
  function localProviders() { return PROVIDERS.filter(isLocalProvider); }
  function isLocalUrl(url) {
    return /^https?:\/\/(localhost|127\.0\.0\.1|\[::1\]|10\.\d{1,3}\.\d{1,3}\.\d{1,3}|192\.168\.\d{1,3}\.\d{1,3}|172\.(1[6-9]|2\d|3[01])\.\d{1,3}\.\d{1,3})(:\d+)?(\/|$)/.test(String(url || ''));
  }
  /* Free-first policy (Kenny): free-tier / no-card providers are always
     recommended before paid ones. Paid providers are optional extras and
     never take the first recommendation slot unless the user explicitly
     chose a professional budget. */
  function isFreeStart(pr) { return !!pr && (pr.pricing === 'free' || pr.pricing === 'free-tier'); }
  function isPaidOptional(pr) { return !!pr && (pr.pricing === 'usage' || pr.pricing === 'subscription'); }
  function freeRank(pr) {
    if (!pr) return 9;
    if (pr.id === 'local' || pr.local || (pr.pricing === 'free-tier' && pr.card === 'no')) return 0;
    if (pr.pricing === 'free') return 1;
    if (pr.pricing === 'free-tier') return 2;
    if (pr.card !== 'yes') return 3;
    return 4;
  }
  /* Advantage table order: local options first (privacy), then free-first. */
  function sortedProvidersFreeFirst() {
    return PROVIDERS.slice().sort(function (x, y) {
      var lx = (x.id === 'local' || x.local) ? 0 : 1, ly = (y.id === 'local' || y.local) ? 0 : 1;
      if (lx !== ly) return lx - ly;
      if (lx === 0 && (x.id === 'local') !== (y.id === 'local')) return x.id === 'local' ? -1 : 1;
      return freeRank(x) - freeRank(y) || x.difficulty - y.difficulty;
    });
  }
  /* Quota / rate-limit errors degrade gently to the local engine.
     Never an upsell: the UI suggests waiting for the free quota to reset
     or continuing locally, with an optional usage-page link. */
  function classifyApiError(status, message) {
    var msg = String(message || '');
    if (status === 429 || /quota|rate.?limit|insufficient|exceeded|额度|額度|余额|餘額|用量上限/i.test(msg))
      return { kind: 'quota', messageKey: 'error.quotaGentle', fallback: 'local', upsell: false };
    return { kind: 'generic', messageKey: 'error.aiFailed', fallback: 'local', upsell: false };
  }

  /* Guided agent finder: answers -> 1-3 recommendations with reason codes.
     answers: {purpose, budget, region, tech, privacy}
       purpose: script|image|video|voice|review|all
       budget:  free|low|pro
       region:  hk|mainland|intl|nocard
       tech:    beginner|some|pro
       privacy: local|normal
     Hard rules: Hong Kong users are never recommended hkUnsupported providers
     (e.g. Gemini API is not supported in Hong Kong) and we never suggest
     bypassing region limits. "nocard" excludes providers that need a card. */
  var AGENT_QUESTIONS = [
    { id: 'purpose', options: ['script', 'image', 'video', 'voice', 'review', 'all'] },
    { id: 'budget', options: ['free', 'low', 'pro'] },
    { id: 'region', options: ['hk', 'mainland', 'intl', 'nocard'] },
    { id: 'tech', options: ['beginner', 'some', 'pro'] },
    { id: 'privacy', options: ['local', 'normal'] }
  ];
  var PURPOSE_ROLE = { script: '編劇', image: '畫面生成', video: '影片', voice: '旁白', review: '審核', all: '通用' };
  function recommendAgents(answers) {
    var a = answers || {};
    var purpose = a.purpose || 'all', budget = a.budget || 'free',
        region = a.region || 'hk', tech = a.tech || 'beginner', privacy = a.privacy || 'normal';
    var scored = [];
    PROVIDERS.forEach(function (pr) {
      if (pr.id === 'custom') return;
      if (region === 'hk' && pr.hkUnsupported) return;
      if (region === 'nocard' && pr.card === 'yes') return;
      if (budget === 'free' && pr.id !== 'local' && pr.budget.indexOf('free') < 0) return;
      var score = 0, reasons = [];
      if (pr.purposes.indexOf(purpose) >= 0) { score += 40; reasons.push('purpose'); }
      else if (purpose === 'all' && pr.purposes.length >= 3) { score += 25; reasons.push('allround'); }
      else if (pr.id !== 'local') score -= 120;
      if (pr.budget.indexOf(budget) >= 0) { score += 20; reasons.push(budget === 'free' ? 'free' : 'budget'); }
      if (region === 'hk' && pr.region === 'hk') { score += 15; reasons.push('hk'); }
      if (region === 'mainland' && pr.region === 'mainland') { score += 15; reasons.push('mainland'); }
      if (region === 'intl' && pr.region !== 'mainland') { score += 8; reasons.push('intl'); }
      if (region === 'nocard' && pr.card === 'no') { score += 15; reasons.push('nocard'); }
      if (tech === 'beginner' && pr.difficulty === 1) { score += 15; reasons.push('easy'); }
      if (tech === 'beginner' && pr.difficulty === 3) score -= 15;
      if (tech === 'pro' && pr.difficulty === 3) { score += 8; reasons.push('pro'); }
      if (privacy === 'local' && pr.id === 'local') { score += 60; reasons.push('privacy'); }
      if (pr.id === 'local' && privacy !== 'local') score -= 25;
      /* Local agents first when privacy matters, no card wanted, or the
         budget is free: data stays on the user's computer, no key, no card.
         Trade-off (own hardware, model quality) is shown on the card. */
      if (pr.local) {
        reasons.push('privacy');
        if (privacy === 'local') score += 55;
        else if (budget === 'free' || region === 'nocard') score += 35;
        else score += 5;
        if (region === 'hk' || region === 'nocard') reasons.push('nocard');
      }
      if (budget !== 'pro') {
        if (isFreeStart(pr)) { score += 30; if (reasons.indexOf('free') < 0) reasons.push('free'); }
        if (pr.card === 'no') score += 10;
        if (isPaidOptional(pr)) score -= 40;
      } else if (isPaidOptional(pr)) reasons.push('proPaid');
      if (score > 0) scored.push({ providerId: pr.id, score: score, reasons: reasons,
        freeStart: isFreeStart(pr), paidOptional: isPaidOptional(pr), freeRank: freeRank(pr),
        local: !!pr.local });
    });
    scored.sort(function (x, y) {
      if (privacy === 'local') {
        var ex = x.providerId === 'local', ey = y.providerId === 'local';
        if (ex !== ey) return ex ? -1 : 1;
        if (!!x.local !== !!y.local) return x.local ? -1 : 1;
        return y.score - x.score;
      }
      if (budget !== 'pro' && x.freeRank !== y.freeRank) return x.freeRank - y.freeRank;
      return y.score - x.score;
    });
    /* Keep some variety: at most two local agents in the top 3, so a free
       cloud option is still visible for comparison. */
    var top = [], localCount = 0;
    scored.forEach(function (r) {
      if (top.length >= 3) return;
      if (r.local && localCount >= 2) return;
      if (r.local) localCount++;
      top.push(r);
    });
    if (top.length < 3) scored.forEach(function (r) {
      if (top.length < 3 && top.indexOf(r) < 0) top.push(r);
    });
    if (!top.length) top = [{ providerId: 'local', score: 1, reasons: ['privacy', 'free'], freeStart: true, paidOptional: false, freeRank: 1 }];
    return top;
  }
  /* Estimate provider from a pasted key's prefix. Honest: many providers share
     the sk- prefix, so those return several candidates for the user to pick. */
  function detectProvider(key) {
    var k = String(key || '').trim();
    if (!k) return { providerId: null, candidates: [], confidence: 'unknown' };
    if (/^sk-or-/.test(k)) return { providerId: 'openrouter', candidates: ['openrouter'], confidence: 'high' };
    if (/^gsk_/.test(k)) return { providerId: 'groq', candidates: ['groq'], confidence: 'high' };
    if (/^r8_/.test(k)) return { providerId: 'replicate', candidates: ['replicate'], confidence: 'high' };
    if (/^AIza/.test(k)) return { providerId: 'gemini', candidates: ['gemini'], confidence: 'high' };
    if (/^sk_[0-9a-f]{20,}/i.test(k)) return { providerId: 'elevenlabs', candidates: ['elevenlabs'], confidence: 'high' };
    if (/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}:[0-9a-f]{16,}/i.test(k))
      return { providerId: 'fal', candidates: ['fal'], confidence: 'high' };
    if (/^sk-proj-/.test(k)) return { providerId: 'openai', candidates: ['openai'], confidence: 'high' };
    if (/^sk-/.test(k)) return { providerId: null, confidence: 'low',
      candidates: ['openai', 'deepseek', 'moonshot', 'siliconflow', 'dashscope', 'zhipu'] };
    return { providerId: null, candidates: [], confidence: 'unknown' };
  }
  /* Roles one key covers: roles[] (multi-role) or legacy single role. */
  function keyRoles(k) {
    if (!k) return [];
    if (Array.isArray(k.roles) && k.roles.length) return k.roles.slice();
    return k.role ? [k.role] : [];
  }
  /* Which agent roles are covered by saved keys (directly or via 通用)?
     One agent can cover several roles, so 5 agents can cover all 7 roles. */
  function roleCoverage(keys) {
    var list = (keys || []).filter(function (k) { return k.enabled !== false; });
    var hasGeneral = list.some(function (k) { return keyRoles(k).indexOf('通用') >= 0; });
    return KEY_ROLES.filter(function (r) { return r !== '通用'; }).map(function (role) {
      var direct = list.filter(function (k) { return keyRoles(k).indexOf(role) >= 0; })[0] || null;
      return { role: role, status: direct ? 'direct' : hasGeneral ? 'via-general' : 'missing',
               keyName: direct ? direct.name : '' };
    });
  }
  /* Slot policy: default 5 slots, expandable to MAX_KEYS (10).
     Returns how many slots the user currently has / may add. */
  function keySlotInfo(keys, slots) {
    var count = (keys || []).length;
    var current = Math.max(DEFAULT_KEY_SLOTS, Math.min(MAX_KEYS, slots || DEFAULT_KEY_SLOTS), Math.min(count, MAX_KEYS));
    return { slots: current, count: count, max: MAX_KEYS, defaultSlots: DEFAULT_KEY_SLOTS,
             canAddSlot: current < MAX_KEYS, canAddKey: count < current, needsMoreSlots: count >= current && current < MAX_KEYS };
  }
  /* Recommended agent combos: free start (1), balanced (3), pro (5).
     Different platforms have different strengths, so each slot takes the
     jobs that platform does best. Never forces a full set: local engine
     covers everything with no key. */
  function recommendCombos(answers) {
    var a = answers || {};
    function bestForPurpose(purpose, budget, exclude) {
      var recs = recommendAgents({ purpose: purpose, budget: budget || a.budget || 'low',
        region: a.region || 'hk', tech: a.tech || 'beginner', privacy: a.privacy || 'normal' });
      for (var i = 0; i < recs.length; i++) {
        if (recs[i].providerId !== 'local' && exclude.indexOf(recs[i].providerId) < 0) return recs[i].providerId;
      }
      /* Fallback: any provider that does this job and is allowed here. */
      var cands = PROVIDERS.filter(function (pr) {
        return pr.id !== 'local' && pr.id !== 'custom' && pr.purposes.indexOf(purpose) >= 0 &&
          exclude.indexOf(pr.id) < 0 &&
          !(a.region === 'hk' && pr.hkUnsupported) &&
          !(a.region === 'nocard' && pr.card === 'yes') &&
          !(budget === 'free' && pr.budget.indexOf('free') < 0);
      }).sort(function (x, y) { return x.difficulty - y.difficulty; });
      if (cands.length) return cands[0].id;
      return recs.length ? recs[0].providerId : 'local';
    }
    function combo(tier, slotDefs) {
      var used = [], slots = [];
      slotDefs.forEach(function (def) {
        var pid = def.providerId || bestForPurpose(def.purpose, def.budget, used);
        if (pid !== 'local') used.push(pid);
        var slotPr = providerById(pid);
        slots.push({ providerId: pid, roles: def.roles, why: def.why,
          freeStart: isFreeStart(slotPr), paidOptional: isPaidOptional(slotPr) });
      });
      var covered = [];
      slots.forEach(function (s) { s.roles.forEach(function (r) { if (covered.indexOf(r) < 0) covered.push(r); }); });
      return { tier: tier, recommendedDefault: tier === 'free', count: slots.filter(function (s) { return s.providerId !== 'local'; }).length,
               slots: slots, coveredRoles: covered };
    }
    return [
      combo('free', [
        { purpose: 'all', budget: 'free', roles: ['創意教練', '編劇', '分鏡', '審核'], why: 'freeText' },
        { providerId: 'local', roles: ['畫面生成', '影片', '旁白'], why: 'localMedia' }
      ]),
      combo('privacy', [
        { providerId: 'ollama', roles: ['創意教練', '編劇', '分鏡', '審核'], why: 'localPrivate' },
        { providerId: 'comfyui', roles: ['畫面生成'], why: 'localImage' },
        { providerId: 'siliconflow', budget: 'free', roles: ['影片'], why: 'freeCloudMedia' },
        { providerId: 'local', roles: ['旁白'], why: 'localMedia' }
      ]),
      combo('balanced', [
        { purpose: 'script', roles: ['創意教練', '編劇', '分鏡', '審核'], why: 'scriptStrength' },
        { purpose: 'image', roles: ['畫面生成'], why: 'imageStrength' },
        { purpose: 'voice', roles: ['旁白', '影片'], why: 'voiceStrength' }
      ]),
      combo('pro', [
        { purpose: 'script', budget: 'pro', roles: ['創意教練', '編劇'], why: 'scriptStrength' },
        { purpose: 'review', budget: 'pro', roles: ['分鏡', '審核'], why: 'reviewStrength' },
        { purpose: 'image', budget: 'pro', roles: ['畫面生成'], why: 'imageStrength' },
        { purpose: 'video', budget: 'pro', roles: ['影片'], why: 'videoStrength' },
        { purpose: 'voice', budget: 'pro', roles: ['旁白'], why: 'voiceStrength' }
      ])
    ];
  }
  /* Per-task routing: which saved agent should handle a task, and why.
     Prefers a direct-role agent from a provider strong at that task. */
  var TASK_ROLE = { script: '編劇', coach: '創意教練', storyboard: '分鏡', image: '畫面生成',
                    video: '影片', voice: '旁白', review: '審核' };
  function routeTask(task, keys, opts) {
    var role = TASK_ROLE[task] || '通用';
    var list = (keys || []).filter(function (k) { return k.enabled !== false; });
    var direct = list.filter(function (k) { return keyRoles(k).indexOf(role) >= 0; });
    var general = list.filter(function (k) { return keyRoles(k).indexOf('通用') >= 0; });
    var pool = direct.length ? direct : general;
    if (!pool.length) return { task: task, role: role, providerId: 'local', keyName: '', why: 'localFallback' };
    var privacySensitive = !!(opts && opts.privacySensitive);
    pool.sort(function (x, y) {
      var px = providerById(x.provider), py = providerById(y.provider);
      if (privacySensitive && isLocalProvider(px) !== isLocalProvider(py))
        return isLocalProvider(px) ? -1 : 1;
      var sx = px && px.purposes.indexOf(task === 'coach' || task === 'storyboard' ? 'script' : task) >= 0 ? 1 : 0;
      var sy = py && py.purposes.indexOf(task === 'coach' || task === 'storyboard' ? 'script' : task) >= 0 ? 1 : 0;
      return sy - sx;
    });
    var chosen = pool[0];
    var chosenPr = providerById(chosen.provider);
    return { task: task, role: role, providerId: chosen.provider || 'custom', keyName: chosen.name,
             local: isLocalProvider(chosenPr),
             why: privacySensitive && isLocalProvider(chosenPr) ? 'localPrivacy'
               : direct.length ? 'directRole' : 'viaGeneral' };
  }
  function signupSteps(providerId) {
    var pr = providerById(providerId);
    if (pr && pr.local) return ['installDownload', 'installRun', 'installModel',
      'installServe', 'installSafety', 'installTest', 'installConnect'];
    var steps = ['openSite', 'register', 'checkFreeQuota', 'openKeys', 'createKey', 'copyKey', 'pasteBack'];
    if (pr && pr.keyPair) steps.splice(5, 0, 'keyPair');
    if (pr && pr.card === 'yes') steps.splice(3, 0, 'payment');
    return steps;
  }

  var INSPIRATION = {
    '題材': ['一次意想不到嘅相遇', '守護一個秘密', '第一次嘗試新事物', '搵返失落嘅嘢', '幫助陌生人', '跨越一個挑戰', '一個承諾', '回到舊地方'],
    '角色': ['好奇嘅小探險家', '溫柔嘅婆婆', '怕醜但勇敢嘅少年', '一隻識講嘢嘅貓', '退休老師', '新嚟嘅鄰居', '小小發明家', '街坊雜貨店老闆'],
    '地點': ['清晨嘅海邊', '舊式茶餐廳', '山頂日落', '雨後嘅街道', '圖書館角落', '天台花園', '渡輪上', '鄉村小路'],
    '物件': ['一封未寄出嘅信', '一把舊鎖匙', '一盞小燈', '一張舊相', '一粒種子', '一隻紙船', '一個音樂盒', '一條紅圍巾'],
    '情緒': ['溫暖', '期待', '釋懷', '驚喜', '勇氣', '思念', '歡笑', '平靜'],
    '轉折': ['原來答案一直喺身邊', '敵人變朋友', '失敗之後發現新路', '秘密揭曉', '時間倒流一日', '角色交換身份', '最後一刻趕到', '夢醒之後成真']
  };
  var GUIDED_QUESTIONS = [
    { id: 'hero', q: '主角係邊個？', hint: '可以係人、動物，甚至一件物件。', examples: ['一個怕醜嘅小學生', '我婆婆', '一隻流浪貓'] },
    { id: 'want', q: '主角最想要咩？', hint: '一個願望、一個目標，或者想解決嘅問題。', examples: ['想同朋友和好', '想學識游水', '想開一間小店'] },
    { id: 'obstacle', q: '遇到咩困難？', hint: '冇困難就冇故事，困難可以好小。', examples: ['唔敢開口', '落大雨去唔到', '俾人誤會'] },
    { id: 'feeling', q: '想觀眾睇完有咩感受？', hint: '開心、感動、學到嘢，或者想再睇一次。', examples: ['覺得溫暖', '有勇氣試新嘢', '笑出嚟'] },
    { id: 'scene', q: '邊一幕最想出現喺畫面？', hint: '諗一個最靚或者最重要嘅畫面。', examples: ['日落下兩個人握手', '雨停之後出彩虹'] },
    { id: 'ending', q: '結局想點？', hint: '可以圓滿、可以留個問號。', examples: ['終於做到，朋友一齊慶祝', '留低一個微笑'] }
  ];
  var SCAMPER = [
    { id: 'substitute', label: '換主角', q: '如果換另一個主角，故事會點唔同？' },
    { id: 'combine', label: '合併想法', q: '加多一個角色或者另一條線，會點？' },
    { id: 'adapt', label: '換地點年代', q: '搬去另一個地方或者年代，會點？' },
    { id: 'magnify', label: '放大／縮小', q: '將困難放大十倍，或者縮到好細，會點？' },
    { id: 'reverse', label: '調轉結局', q: '結局調轉嚟諗，會點？' },
    { id: 'eliminate', label: '刪走一樣嘢', q: '刪走最重要嗰樣嘢，主角點算？' }
  ];
  var DAILY_TOPICS = ['今日嘅天氣變成一個角色', '一件舊物件嘅回憶', '如果動物識講嘢一日', '街坊之間嘅小好事', '第一次學新嘢嘅感覺', '一個地方嘅聲音', '一句說話改變一日'];
  var CONSTRAINTS = ['30 秒講完', '完全無對白', '只用一個場景', '一鏡到底', '只用三種顏色', '結尾先講主題', '用一封信講故事'];

  function styleById(id) { return STYLES.filter(function (s) { return s.id === id; })[0] || STYLES[0]; }
  function aspectById(id) { return ASPECTS.filter(function (a) { return a.id === id; })[0] || ASPECTS[0]; }

  function newProject(partial) {
    var p = {
      id: uid('proj'), name: '未命名項目', createdAt: new Date().toISOString(), updatedAt: new Date().toISOString(),
      outputType: 'video', ageMode: 'adult', sen: false, mode: 'simple',
      idea: '', ideaSource: '', brief: { purpose: '社交短片', audience: '一般觀眾', durationSec: 60, aspect: '9:16', style: 'warm', imageUse: 'main', imageCount: 1 },
      characters: [], scenes: [], shots: [], ideas: [], imageItems: [],
      settings: { fontScale: 1, contrast: false, reduceMotion: false, subtitles: true, music: 'generated', musicMood: 'warm', voicePreset: 'normal' }
    };
    if (partial) Object.keys(partial).forEach(function (k) { p[k] = partial[k]; });
    return p;
  }

  function drawInspiration(seed, locked) {
    var rand = rng(seed == null ? Math.random() * 1e9 : seed);
    var out = {};
    Object.keys(INSPIRATION).forEach(function (cat) {
      out[cat] = (locked && locked[cat]) ? locked[cat] : pick(rand, INSPIRATION[cat]);
    });
    return out;
  }
  function inspirationToIdea(cards) {
    return '關於「' + cards['題材'] + '」嘅故事：' + cards['角色'] + '喺' + cards['地點'] + '，因為' + cards['物件'] + '展開一段' + cards['情緒'] + '嘅經歷，最後' + cards['轉折'] + '。';
  }
  function guidedToIdea(answers) {
    var a = answers || {};
    var parts = [];
    if (a.hero) parts.push('主角係' + a.hero);
    if (a.want) parts.push('佢最想要' + a.want);
    if (a.obstacle) parts.push('但遇到困難：' + a.obstacle);
    if (a.scene) parts.push('最重要一幕係' + a.scene);
    if (a.ending) parts.push('結局係' + a.ending);
    if (a.feeling) parts.push('希望觀眾睇完' + a.feeling);
    return parts.join('，') + (parts.length ? '。' : '');
  }

  function sceneCountFor(durationSec) { return clamp(Math.round(durationSec / 12), 3, 12); }

  function generateScript(project) {
    var idea = (project.idea || '一個溫暖嘅小故事').trim();
    var n = sceneCountFor(project.brief.durationSec || 60);
    var beats = [
      { title: '開場鈎子', desc: '用一個畫面或者問題留住觀眾', narration: '你有冇試過，' + idea.replace(/。$/, '') + '？故事就由呢度開始。' },
      { title: '主角登場', desc: '介紹主角同佢嘅日常', narration: '主角過住平凡嘅日子，心入面有一個小小嘅願望。' },
      { title: '遇到困難', desc: '困難出現，唔可以再等', narration: '但係，困難嚟得好突然，佢要做一個決定。' },
      { title: '嘗試同挫折', desc: '第一次嘗試未必成功', narration: '第一次嘗試，結果唔如理想。佢差啲想放棄。' },
      { title: '有人伸出援手', desc: '轉捩點：陪伴同鼓勵', narration: '就在呢個時候，有人行埋嚟，輕輕講咗一句說話。' },
      { title: '鼓起勇氣', desc: '主角再試一次', narration: '佢深呼吸，決定再試一次，今次唔同。' },
      { title: '高潮', desc: '最重要嘅一幕', narration: '最緊張嘅一刻到咗，所有人屏住呼吸。' },
      { title: '結局', desc: '願望達成或者釋懷', narration: '最後，佢做到了。原來勇氣，一直都喺自己心入面。' },
      { title: '金句收尾', desc: '一句說話留畀觀眾', narration: '每一個小小嘅開始，都值得被記住。' }
    ];
    var chosen;
    if (n <= 4) chosen = [beats[0], beats[2], beats[6], beats[8]].slice(0, n);
    else if (n <= 6) chosen = [beats[0], beats[1], beats[2], beats[5], beats[7], beats[8]].slice(0, n);
    else chosen = beats.slice(0, Math.min(n, beats.length));
    while (chosen.length < n) chosen.splice(chosen.length - 1, 0, { title: '發展', desc: '故事繼續發展', narration: '故事一步一步，行向最重要嘅一刻。' });
    var per = Math.max(3, Math.round((project.brief.durationSec || 60) / n));
    return chosen.map(function (b, i) {
      return { id: uid('scene'), title: '第 ' + (i + 1) + ' 場・' + b.title, desc: b.desc, narration: b.narration, subtitle: b.narration, durationSec: per };
    });
  }

  function defaultCharacters(project) {
    var style = styleById(project.brief.style);
    return [
      { id: uid('char'), name: '主角', look: '友善面孔、簡單衣著、標誌性紅圍巾', token: 'main character, friendly face, simple outfit, signature red scarf, consistent character design' },
      { id: uid('char'), name: '配角', look: '溫柔長者、圓框眼鏡、米色外套', token: 'supporting character, gentle elder, round glasses, beige coat, consistent character design' }
    ].map(function (c) { c.styleNote = style.mood; return c; });
  }

  var CAMERAS = ['遠景慢慢推近', '中景平視', '近景特寫', '低角度仰拍', '高角度俯瞰', '跟隨主角移動', '固定鏡頭', '慢慢拉遠'];
  var TRANSITIONS = ['淡入淡出', '滑動', '縮放', '直接切換', '遮罩擦除'];
  var SCENE_KEYWORDS = [
    { keys: ['海', '船', '渡輪', '沙灘'], scene: 'sea', en: 'seaside, ocean waves, boat' },
    { keys: ['山', '日落', '郊野', '鄉村'], scene: 'mountain', en: 'mountains, sunset, countryside' },
    { keys: ['城市', '街道', '茶餐廳', '雜貨', '鄰居', '街坊'], scene: 'city', en: 'Hong Kong street, small shops, warm street lights' },
    { keys: ['圖書館', '學校', '課室', '學習'], scene: 'room', en: 'cozy library interior, bookshelves, window light' },
    { keys: ['天台', '花園', '種子', '花'], scene: 'garden', en: 'rooftop garden, plants, city skyline behind' },
    { keys: ['雨', '彩虹'], scene: 'rain', en: 'after rain street, rainbow in sky, reflections' },
    { keys: ['夜', '燈', '星'], scene: 'night', en: 'night scene, warm lamps, stars' }
  ];
  function sceneTypeFor(text) {
    text = String(text || '');
    for (var i = 0; i < SCENE_KEYWORDS.length; i++) {
      if (SCENE_KEYWORDS[i].keys.some(function (k) { return text.indexOf(k) >= 0; })) return SCENE_KEYWORDS[i];
    }
    return { scene: 'meadow', en: 'open meadow, soft daylight, hopeful atmosphere' };
  }

  /* ---------- stock keywords (v1.4.0) ----------
     Borrowed pattern from one-click short-video tools: each scene gets
     search keywords so real stock footage/photos can be matched per scene.
     Our own implementation: Chinese scene words map to English search
     terms (stock libraries search best in English). No built-in/shared
     API key ever; users copy the keywords or use their own free key. */
  var STOCK_KEYWORD_MAP = [
    ['茶餐廳', 'hong kong cafe restaurant'], ['渡輪', 'ferry boat harbour'], ['圖書館', 'library books'],
    ['小朋友', 'children playing'], ['婆婆', 'elderly woman smiling'], ['爺爺', 'elderly man smiling'],
    ['長者', 'elderly people'], ['家庭', 'happy family home'], ['朋友', 'friends laughing'],
    ['海邊', 'seaside beach waves'], ['沙灘', 'sandy beach ocean'], ['日落', 'sunset sky'],
    ['日出', 'sunrise morning'], ['彩虹', 'rainbow after rain'], ['落雨', 'rain street umbrella'],
    ['街道', 'city street people'], ['城市', 'city skyline'], ['鄉村', 'countryside village'],
    ['山頂', 'mountain peak view'], ['森林', 'forest trees sunlight'], ['花園', 'garden flowers'],
    ['天台', 'rooftop city view'], ['學校', 'school students classroom'], ['課室', 'classroom learning'],
    ['市場', 'local market stalls'], ['雜貨店', 'small grocery shop'], ['小店', 'small shop owner'],
    ['教堂', 'church interior light'], ['醫院', 'hospital care'], ['農場', 'farm field harvest'],
    ['火車', 'train journey window'], ['飛機', 'airplane sky travel'], ['旅行', 'travel adventure'],
    ['音樂', 'music playing instrument'], ['運動', 'sport exercise outdoor'], ['游水', 'swimming pool'],
    ['跑步', 'running morning exercise'], ['食物', 'delicious food cooking'], ['煮食', 'cooking kitchen'],
    ['咖啡', 'coffee cafe morning'], ['科技', 'technology computer screen'], ['電腦', 'computer working desk'],
    ['手機', 'smartphone hand'], ['工作', 'office teamwork'], ['書', 'reading book cozy'],
    ['貓', 'cat cute home'], ['狗', 'dog happy park'], ['鳥', 'birds flying sky'],
    ['花', 'flowers blooming close up'], ['樹', 'green trees park'], ['種子', 'seedling growing hands'],
    ['雪', 'snow winter landscape'], ['島', 'island ocean aerial'], ['橋', 'bridge over water'],
    ['夜晚', 'night city lights'], ['星空', 'stars night sky'], ['燈', 'warm lamp light'],
    ['笑', 'people smiling happy'], ['海', 'ocean waves'], ['山', 'mountains nature'],
    ['雨', 'rain window'], ['夜', 'night lights'], ['船', 'boat sea']
  ];
  var STOCK_STOPWORDS = ['the', 'and', 'with', 'from', 'this', 'that', 'video', 'scene', 'shot', 'warm', 'gentle', 'hopeful', 'style', 'quality', 'aspect', 'ratio', 'text', 'watermark'];
  function extractStockKeywords(text, max) {
    var limit = max || 5;
    var src = String(text || '');
    var out = [];
    function add(term) {
      term = String(term || '').trim().toLowerCase();
      if (term && out.indexOf(term) < 0 && out.length < limit) out.push(term);
    }
    /* Longest Chinese terms first so 茶餐廳 wins over generic matches. */
    STOCK_KEYWORD_MAP.slice().sort(function (a, b) { return b[0].length - a[0].length; })
      .forEach(function (pair) { if (src.indexOf(pair[0]) >= 0) add(pair[1]); });
    /* English words already in the text (e.g. from prompts) are kept. */
    (src.toLowerCase().match(/[a-z][a-z-]{2,}/g) || []).forEach(function (w) {
      if (STOCK_STOPWORDS.indexOf(w) < 0) add(w);
    });
    if (!out.length) add(sceneTypeFor(src).en.split(',')[0]);
    return out;
  }
  function stockKeywordsForProject(project) {
    var p = project || {};
    var items = p.outputType === 'image' ? (p.imageItems || []) : (p.shots || []);
    return items.map(function (it, i) {
      var keywords = extractStockKeywords(
        [it.title, it.desc, it.narration, it.subtitle, p.idea].join(' '), 5);
      return { index: i, title: it.title || '', keywords: keywords, query: keywords.join(' ') };
    });
  }
  /* Official search pages only; the user searches/downloads themselves. */
  function stockSearchUrls(query, kind) {
    var q = encodeURIComponent(String(query || '').trim());
    if (kind === 'photo') return {
      pexels: 'https://www.pexels.com/search/' + q + '/',
      pixabay: 'https://pixabay.com/images/search/' + q + '/'
    };
    return {
      pexels: 'https://www.pexels.com/search/videos/' + q + '/',
      pixabay: 'https://pixabay.com/videos/search/' + q + '/'
    };
  }

  /* Narration voice presets for simple mode (v1.4.0): plain-language cards,
     no jargon. Rate/pitch feed read-aloud preview and the config export. */
  var VOICE_PRESETS = [
    { id: 'slow', rate: 0.8, pitch: 0.95 },
    { id: 'normal', rate: 1, pitch: 1 },
    { id: 'fast', rate: 1.25, pitch: 1.05 }
  ];
  function voicePresetById(id) {
    return VOICE_PRESETS.filter(function (v) { return v.id === id; })[0] || VOICE_PRESETS[1];
  }

  function buildPrompts(project, shot) {
    var style = styleById(project.brief.style);
    var chars = (project.characters || []).map(function (c) { return c.token; }).join('; ');
    var st = sceneTypeFor((project.idea || '') + ' ' + shot.desc + ' ' + shot.title);
    var aspect = project.brief.aspect;
    var imagePrompt = style.mood + ', ' + st.en + ', ' + shot.desc + (chars ? ', ' + chars : '') + ', aspect ratio ' + aspect + ', high quality, no text, no watermark';
    var videoPrompt = imagePrompt + ', camera: ' + shot.camera + ', gentle natural motion, consistent characters, ' + shot.durationSec + ' seconds';
    var negative = 'blurry, deformed hands, extra fingers, distorted face, random text, watermark, logo, low quality' +
      (project.ageMode === 'child' ? ', scary, violence, horror, inappropriate content' : '') +
      (project.brief.style === 'anime' ? ', chibi, photorealistic, 3D render' : '');
    return { imagePrompt: imagePrompt, videoPrompt: videoPrompt, negative: negative, sceneType: st.scene };
  }

  function storyboardFromScenes(project) {
    return (project.scenes || []).map(function (s, i) {
      var shot = {
        id: uid('shot'), sceneId: s.id, title: s.title, desc: s.desc, narration: s.narration, subtitle: s.subtitle || s.narration,
        durationSec: s.durationSec || 5, camera: CAMERAS[i % CAMERAS.length], transition: TRANSITIONS[i % TRANSITIONS.length],
        seed: hashSeed(project.id + i + s.title) % 100000, imageData: '', imageSource: '', imageAlt: '', filter: 'none',
        brightness: 100, contrast: 100, saturate: 100, narrationAudio: ''
      };
      var pr = buildPrompts(project, shot);
      shot.imagePrompt = pr.imagePrompt; shot.videoPrompt = pr.videoPrompt; shot.negative = pr.negative; shot.sceneType = pr.sceneType;
      return shot;
    });
  }

  function imageItemsFromIdea(project) {
    var use = IMAGE_USES.filter(function (u) { return u.id === project.brief.imageUse; })[0] || IMAGE_USES[0];
    var count = clamp(project.brief.imageCount || use.count, 1, 12);
    var idea = (project.idea || '一張溫暖嘅圖').trim();
    var labels = count === 1 ? [use.label] : Array.from({ length: count }, function (_, i) { return use.label + ' ' + (i + 1) + '/' + count; });
    return labels.map(function (label, i) {
      var item = {
        id: uid('img'), title: label, desc: idea + (count > 1 ? '（第 ' + (i + 1) + ' 張，故事發展）' : ''),
        text: i === 0 ? (project.name !== '未命名項目' ? project.name : '') : '',
        seed: hashSeed(project.id + 'img' + i + idea) % 100000, imageData: '', imageSource: '', filter: 'none',
        brightness: 100, contrast: 100, saturate: 100, durationSec: 4, camera: CAMERAS[i % CAMERAS.length],
        transition: '淡入淡出', narration: '', subtitle: '', sceneType: sceneTypeFor(idea).scene
      };
      var pr = buildPrompts(project, item);
      item.imagePrompt = pr.imagePrompt; item.videoPrompt = pr.videoPrompt; item.negative = pr.negative;
      return item;
    });
  }

  function totalDuration(shots) { return (shots || []).reduce(function (a, s) { return a + (Number(s.durationSec) || 0); }, 0); }
  function fmtTime(sec) { sec = Math.max(0, Math.round(sec)); var m = Math.floor(sec / 60), s = sec % 60; return m + ':' + (s < 10 ? '0' : '') + s; }
  function srtTime(sec) {
    var ms = Math.round((sec % 1) * 1000); sec = Math.floor(sec);
    var h = Math.floor(sec / 3600), m = Math.floor(sec % 3600 / 60), s = sec % 60;
    function p(n, l) { return String(n).padStart(l, '0'); }
    return p(h, 2) + ':' + p(m, 2) + ':' + p(s, 2) + ',' + p(ms, 3);
  }
  function buildSRT(shots) {
    var t = 0, out = [];
    (shots || []).forEach(function (s, i) {
      var d = Number(s.durationSec) || 4;
      out.push((i + 1) + '\n' + srtTime(t) + ' --> ' + srtTime(t + d) + '\n' + (s.subtitle || s.narration || '') + '\n');
      t += d;
    });
    return out.join('\n');
  }
  function csvEscape(v) { v = String(v == null ? '' : v); return /[",\n]/.test(v) ? '"' + v.replace(/"/g, '""') + '"' : v; }
  function buildCSV(shots) {
    var rows = [['鏡號', '標題', '秒數', '景別運鏡', '畫面描述', '旁白', '字幕', '轉場', '畫面提示詞', '影片提示詞', '負面提示詞', 'seed']];
    (shots || []).forEach(function (s, i) {
      rows.push([i + 1, s.title, s.durationSec, s.camera, s.desc, s.narration, s.subtitle, s.transition, s.imagePrompt, s.videoPrompt, s.negative, s.seed]);
    });
    return rows.map(function (r) { return r.map(csvEscape).join(','); }).join('\n');
  }
  function buildMarkdown(project) {
    var lines = ['# ' + project.name, '', '- 輸出類型：' + project.outputType, '- 用途：' + project.brief.purpose,
      '- 受眾：' + project.brief.audience, '- 比例：' + project.brief.aspect, '- 風格：' + styleById(project.brief.style).label,
      '- 想法：' + project.idea, '', '## 劇本', ''];
    (project.scenes || []).forEach(function (s) { lines.push('### ' + s.title + '（' + s.durationSec + ' 秒）', s.desc, '', '旁白：' + s.narration, ''); });
    lines.push('## 分鏡', '');
    (project.shots || []).forEach(function (s, i) {
      lines.push('### 鏡 ' + (i + 1) + ' ' + s.title, '- 秒數：' + s.durationSec + '｜運鏡：' + s.camera + '｜轉場：' + s.transition,
        '- 畫面：' + s.desc, '- 字幕：' + (s.subtitle || ''), '- 畫面提示詞：`' + s.imagePrompt + '`',
        '- 影片提示詞：`' + s.videoPrompt + '`', '- 負面提示詞：`' + s.negative + '`', '');
    });
    return lines.join('\n');
  }
  function stripSecrets(obj) {
    if (Array.isArray(obj)) return obj.map(stripSecrets);
    if (obj && typeof obj === 'object') {
      var out = {};
      Object.keys(obj).forEach(function (k) {
        if (/api[-_]?key|password|secret|token|authorization/i.test(k)) return;
        out[k] = stripSecrets(obj[k]);
      });
      return out;
    }
    return obj;
  }
  function exportProjectJSON(project) { return JSON.stringify(stripSecrets(project), null, 2); }

  function comfyPack(project) {
    return JSON.stringify({
      note: 'ComfyUI 逐鏡提示詞包：將每鏡 prompt 貼入 CLIP Text Encode，negative 貼入負面節點，seed 對應 KSampler。',
      aspect: project.brief.aspect, style: styleById(project.brief.style).label,
      shots: (project.shots || []).map(function (s, i) { return { shot: i + 1, title: s.title, positive: s.imagePrompt, negative: s.negative, seed: s.seed, durationSec: s.durationSec }; })
    }, null, 2);
  }
  /* MoneyPrinterTurbo config.toml template (v1.4.0): structure + subject +
     per-scene stock keywords only. Every key field is exported EMPTY —
     this function never receives or writes the user's keys. Field names
     follow the common config layout; always diff against the official
     config.example.toml of the version you install. */
  function tomlString(v) {
    return '"' + String(v == null ? '' : v).replace(/\\/g, '\\\\').replace(/"/g, '\\"').replace(/[\r\n]+/g, ' ') + '"';
  }
  function moneyPrinterConfig(project) {
    var p = project || {};
    var preset = voicePresetById(p.settings && p.settings.voicePreset);
    var lines = [
      '# MoneyPrinterTurbo config.toml 範本（由一站式製作中心匯出 v' + VERSION + '）',
      '# ⚠️ 所有 Key 欄位故意留空：請填你自己申請嘅 Key，唔好用任何共用／內置 Key。',
      '# ⚠️ 填咗 Key 之後，唔好分享呢個檔案、唔好上載去公開倉庫。',
      '# 欄位名稱以你安裝版本嘅官方 config.example.toml 為準，貼入前逐項核對。',
      '',
      '[app]',
      '# LLM（OpenAI 相容；例如通義 Qwen／阿里百煉，免費額度以官網為準）',
      'llm_provider = "openai"',
      'openai_api_key = ""',
      'openai_base_url = ""',
      'openai_model_name = ""',
      '# 素材庫（免費申請自己嘅 Key；授權條款以 Pexels／Pixabay 官網為準）',
      'pexels_api_keys = []',
      'pixabay_api_keys = []',
      '',
      '[video]',
      'video_subject = ' + tomlString(p.idea || p.name || ''),
      'video_aspect = ' + tomlString(p.brief && p.brief.aspect === '9:16' ? '9:16' : p.brief && p.brief.aspect === '1:1' ? '1:1' : '16:9'),
      'video_language = "zh-HK"',
      'voice_rate = ' + preset.rate,
      '',
      '# 逐場素材關鍵詞（video_terms 參考；旁白稿喺下面）'
    ];
    stockKeywordsForProject(p).forEach(function (s, i) {
      lines.push('# 第 ' + (i + 1) + ' 場 ' + String(s.title).replace(/[\r\n]+/g, ' ') +
        '：video_terms = [' + s.keywords.map(tomlString).join(', ') + ']');
    });
    lines.push('', '# 旁白稿（逐句）');
    (p.shots || []).forEach(function (s) { lines.push('# ' + String(s.narration || '').replace(/[\r\n]+/g, ' ')); });
    lines.push('# 注意：素材與 TTS 來源各自有條款，商用前請逐項核查；唔好用來歷不明嘅 exe。');
    return lines.join('\n');
  }
  function remotionProps(project) {
    return JSON.stringify({
      note: 'Remotion props：授權為自訂條款，營利規模可能需要公司授權，使用前請核查。',
      title: project.name, aspect: project.brief.aspect, fps: 30,
      shots: (project.shots || []).map(function (s) { return { title: s.title, durationSec: s.durationSec, subtitle: s.subtitle, transition: s.transition }; })
    }, null, 2);
  }
  function ffmpegCommands(project) {
    var n = (project.shots || []).length;
    return [
      '# FFmpeg 合成指令預覽（請自行核對檔名後先執行）',
      '# 1) 將逐鏡片段命名 clip01.mp4, clip02.mp4 ... 共 ' + n + ' 段',
      "printf \"file '%s'\\n\" clip*.mp4 > concat.txt",
      'ffmpeg -f concat -safe 0 -i concat.txt -c copy merged.mp4',
      '# 2) 燒入字幕（如需要）',
      'ffmpeg -i merged.mp4 -vf "subtitles=subtitles.srt" -c:a copy final.mp4'
    ].join('\n');
  }

  var PLATFORMS = [
    { name: 'LTX Studio', step: '劇本→分鏡', route: '專業付費', strength: '劇本自動拆鏡、Elements 角色一致、逐鏡 Retake', limit: '雲端訂閱，商用授權視乎計劃', url: 'https://ltx.io/studio', license: '商業服務' },
    { name: 'Runway', step: '影片生成', route: '專業付費', strength: '多模型貨架、reference 一致、運鏡控制', limit: '點數制，成本要預算', url: 'https://runwayml.com', license: '商業服務' },
    { name: 'Kling AI', step: '影片生成', route: '自帶帳戶', strength: '主體一致、多鏡頭、圖生影片', limit: '地區與條款以官網為準', url: 'https://klingai.com', license: '商業服務' },
    { name: 'Luma Dream Machine', step: '影片生成', route: '自帶帳戶', strength: '首尾 keyframe、camera path', limit: '免費版有水印／限制', url: 'https://lumalabs.ai/dream-machine', license: '商業服務' },
    { name: 'Pika', step: '影片特效', route: '自帶帳戶', strength: '簡單特效預設，新手易上手', limit: '長片同一致性較弱', url: 'https://pika.art', license: '商業服務' },
    { name: 'Google Flow / Veo', step: '影片生成', route: '專業付費', strength: '原生對白音效、scene builder', limit: '地區可用性以官方為準，唔好用 VPN 規避', url: 'https://labs.google/fx/tools/flow', license: '商業服務' },
    { name: 'CapCut', step: '剪接字幕', route: '免費優先', strength: '時間軸、自動字幕、範本多', limit: '素材授權要逐項睇', url: 'https://www.capcut.com', license: '商業服務' },
    { name: 'Pictory / Fliki', step: '題目成片', route: '自帶帳戶', strength: '題目一鍵成片、素材庫配畫面', limit: '畫面多為素材片，獨特性較低', url: 'https://pictory.ai', license: '商業服務' },
    { name: 'HeyGen', step: '數字人主播', route: '專業付費', strength: 'AI 主播講稿', limit: '肖像授權同 AI 披露要做足', url: 'https://www.heygen.com', license: '商業服務' },
    { name: 'MoneyPrinterTurbo (GitHub)', step: '快速短片', route: '本地免費', strength: '題目→劇本→素材→TTS→字幕→成片一條龍、批量', limit: '素材與 TTS 來源各自條款', url: 'https://github.com/harry0703/MoneyPrinterTurbo', license: 'MIT（程式）；素材另計' },
    /* Checked 2026-12-19. Design reference only: borrow the one-click /
       keyword-stock / config pattern, never copy code (no licence found). */
    { name: 'MoneyPrinterTurboEasy (GitHub)', step: '快速短片', route: '參考借鑑', warn: true,
      strength: '一句話主題一鍵成片、免安裝綠色版 exe、config.toml 設定簡單、關鍵詞自動配 Pexels／Pixabay 素材、旁白語速音色可調、橫豎屏切換',
      limit: '風險：只限 Windows exe、經網盤派發來歷要小心、倉庫冇 LICENSE 授權不明唔可抄碼、聲稱預設共用內置素材 Key（安全／限速風險，唔好學唔好用）、營銷案例聲稱未核實、冇全年齡／三語／私隱設計。查核日期 2026-12-19',
      url: 'https://github.com/yl365/MoneyPrinterTurboEasy', license: '授權不明（冇 LICENSE 檔）；只借鑑模式，唔抄程式碼' },
    { name: 'Pexels / Pixabay 素材庫', step: '素材配畫面', route: '免費優先', strength: '免費申請自己嘅 API Key，逐場關鍵詞配真實影片／相片素材', limit: '素材授權逐項睇，條款以官網為準；唔好用任何共用／內置 Key', url: 'https://www.pexels.com', license: '素材各自條款（以官網為準）' },
    { name: 'ComfyUI + Wan (GitHub)', step: '本地生圖生片', route: '本地 GPU', strength: '節點工作流、本地運行、私隱好', limit: '需要較高 VRAM；模型授權逐個唔同', url: 'https://github.com/comfyanonymous/ComfyUI', license: 'ComfyUI GPL-3.0；Wan Apache-2.0（以 repo 為準）' },
    { name: 'VideoLingo / Whisper (GitHub)', step: '字幕配音', route: '本地免費', strength: '字幕對齊、翻譯、配音、逐字時間戳', limit: '要自己安裝同調校', url: 'https://github.com/Huanshere/VideoLingo', license: '以 repo 為準' },
    { name: 'Remotion (GitHub)', step: '程式化渲染', route: '本地免費', strength: '用 React 模板批量出片', limit: '自訂授權，營利規模可能要付費公司授權', url: 'https://github.com/remotion-dev/remotion', license: '自訂授權（非 OSI）' }
  ];
  function recommendPlatforms(shot, project) {
    var text = ((shot && shot.desc) || '') + ' ' + ((project && project.idea) || '');
    var recs = [];
    if (/對白|講嘢|主播|介紹/.test(text)) recs.push({ name: 'Google Flow / Veo', reason: '呢鏡有對白，原生音訊可以一次過生成對白同環境聲。' });
    if (/角色|主角|一致/.test(text) || (project && project.characters && project.characters.length)) recs.push({ name: 'Kling AI', reason: '有固定角色，Elements 主體一致幫到跨鏡頭唔變樣。' });
    recs.push({ name: 'LTX Studio', reason: '想逐鏡改到滿意先渲染，Retake 唔使成條片重做。' });
    recs.push({ name: 'ComfyUI + Wan (GitHub)', reason: '有本地 GPU 又想慳成本同保私隱，可以本地生成。' });
    recs.push({ name: '本中心內置渲染', reason: '唔想開其他帳戶，用本機插圖即刻出到片。' });
    return recs.slice(0, 3);
  }

  function validateKeyEntry(entry, existing, slots) {
    var errors = [];
    var pr = providerById(entry.provider);
    var noKey = !!(pr && pr.noKey) || isLocalUrl(entry.baseUrl);
    if (!entry.name) errors.push('請填名稱');
    if (!noKey && (!entry.key || entry.key.length < 8)) errors.push('Key 太短，請檢查');
    var info = keySlotInfo(existing || [], slots);
    if (existing && existing.length >= MAX_KEYS && !entry.id) errors.push('最多 ' + MAX_KEYS + ' 個 Agent');
    else if (existing && existing.length >= info.slots && !entry.id) errors.push('slots-full');
    if (entry.baseUrl && !/^https:\/\//.test(entry.baseUrl) && !isLocalUrl(entry.baseUrl))
      errors.push('Base URL 要用 https:// 開頭（本地 Agent 可用 http://localhost）');
    return errors;
  }
  function maskKey(key) { if (!key) return ''; return key.length <= 8 ? '••••' : key.slice(0, 3) + '••••' + key.slice(-4); }
  function estimateCost(count, unitPrice) { return Math.round(count * (Number(unitPrice) || 0) * 100) / 100; }

  function missingGuidance(project) {
    var missing = [];
    if (!project.idea) missing.push({ field: 'idea', q: '你想整一個咩故事／畫面？講一句就得。', examples: ['婆婆同孫女去海邊', '介紹我間小店', '小貓學識分享'] });
    if (!project.brief.purpose) missing.push({ field: 'purpose', q: '呢條片／呢張圖用嚟做咩？', examples: PURPOSES.slice(0, 4) });
    if (!project.brief.audience) missing.push({ field: 'audience', q: '主要俾邊個睇？', examples: ['小朋友', '家長', '街坊', '顧客'] });
    return missing;
  }

  /* Store-only ZIP writer (no compression) */
  var CRC_TABLE = null;
  function crc32(bytes) {
    if (!CRC_TABLE) {
      CRC_TABLE = [];
      for (var n = 0; n < 256; n++) { var c = n; for (var k = 0; k < 8; k++) c = c & 1 ? 0xEDB88320 ^ (c >>> 1) : c >>> 1; CRC_TABLE[n] = c >>> 0; }
    }
    var crc = 0xFFFFFFFF;
    for (var i = 0; i < bytes.length; i++) crc = CRC_TABLE[(crc ^ bytes[i]) & 0xFF] ^ (crc >>> 8);
    return (crc ^ 0xFFFFFFFF) >>> 0;
  }
  function makeZip(files) {
    var enc = new TextEncoder();
    var chunks = [], central = [], offset = 0;
    files.forEach(function (f) {
      var nameBytes = enc.encode(f.name);
      var data = f.data instanceof Uint8Array ? f.data : enc.encode(String(f.data));
      var crc = crc32(data);
      var local = new DataView(new ArrayBuffer(30));
      local.setUint32(0, 0x04034b50, true); local.setUint16(4, 20, true); local.setUint16(6, 0x0800, true);
      local.setUint16(8, 0, true); local.setUint32(14, crc, true);
      local.setUint32(18, data.length, true); local.setUint32(22, data.length, true);
      local.setUint16(26, nameBytes.length, true);
      chunks.push(new Uint8Array(local.buffer), nameBytes, data);
      var cen = new DataView(new ArrayBuffer(46));
      cen.setUint32(0, 0x02014b50, true); cen.setUint16(4, 20, true); cen.setUint16(6, 20, true);
      cen.setUint16(8, 0x0800, true); cen.setUint32(16, crc, true);
      cen.setUint32(20, data.length, true); cen.setUint32(24, data.length, true);
      cen.setUint16(28, nameBytes.length, true); cen.setUint32(42, offset, true);
      central.push(new Uint8Array(cen.buffer), nameBytes);
      offset += 30 + nameBytes.length + data.length;
    });
    var centralSize = central.reduce(function (a, c) { return a + c.length; }, 0);
    var end = new DataView(new ArrayBuffer(22));
    end.setUint32(0, 0x06054b50, true);
    end.setUint16(8, files.length, true); end.setUint16(10, files.length, true);
    end.setUint32(12, centralSize, true); end.setUint32(16, offset, true);
    var all = chunks.concat(central, [new Uint8Array(end.buffer)]);
    var total = all.reduce(function (a, c) { return a + c.length; }, 0);
    var out = new Uint8Array(total), pos = 0;
    all.forEach(function (c) { out.set(c, pos); pos += c.length; });
    return out;
  }
  function dataUrlToBytes(dataUrl) {
    var parts = String(dataUrl).split(',');
    var bin = atob(parts[1] || '');
    var bytes = new Uint8Array(bin.length);
    for (var i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
    return bytes;
  }


  /* ---------- upload / sharing guide (user uploads themselves; we never
     collect passwords or upload user work automatically) ---------- */
  var UPLOAD_PLATFORMS = [
    { id: 'youtube', label: 'YouTube', kinds: ['video'], aspects: ['16:9', '9:16'],
      steps: ['openApp', 'uploadFile', 'titleDesc', 'audience', 'visibility', 'publish'] },
    { id: 'instagram', label: 'Instagram', kinds: ['video', 'image'], aspects: ['9:16', '1:1', '4:5'],
      steps: ['openApp', 'uploadFile', 'captionTags', 'cover', 'publish'] },
    { id: 'xiaohongshu', label: '小紅書', kinds: ['video', 'image'], aspects: ['9:16', '4:5', '1:1'],
      steps: ['openApp', 'uploadFile', 'titleDesc', 'tags', 'publish'] },
    { id: 'whatsapp', label: 'WhatsApp 分享', kinds: ['video', 'image'], aspects: ['9:16', '16:9', '1:1', '4:5'],
      steps: ['openApp', 'pickChat', 'attachFile', 'sendNote'] },
    { id: 'cloud', label: '雲端私人收藏', kinds: ['video', 'image'], aspects: ['9:16', '16:9', '1:1', '4:5', 'a4'],
      steps: ['openCloud', 'uploadFile', 'checkPrivate', 'backup'] }
  ];
  function recommendUpload(project) {
    var p = project || {}, brief = p.brief || {};
    var kind = p.outputType === 'image' ? 'image' : 'video';
    var family = /家庭|回憶|婆婆|爺爺|孫|小朋友|生日/.test((brief.purpose || '') + (p.idea || '')) ||
                 p.ageMode === 'child' || p.ageMode === 'elder';
    var scored = UPLOAD_PLATFORMS.map(function (pl) {
      var score = 0, reasons = [];
      if (pl.kinds.indexOf(kind) >= 0) score += 30; else score -= 50;
      if (pl.aspects.indexOf(brief.aspect) >= 0) { score += 20; reasons.push('aspect'); }
      if (family && (pl.id === 'whatsapp' || pl.id === 'cloud')) { score += 40; reasons.push('familyPrivate'); }
      if (family && pl.id === 'youtube') reasons.push('unlisted');
      if (/教學|資訊/.test(brief.purpose || '') && pl.id === 'youtube') { score += 25; reasons.push('teaching'); }
      if (/社交|廣告|產品/.test(brief.purpose || '') && (pl.id === 'instagram' || pl.id === 'xiaohongshu')) { score += 25; reasons.push('social'); }
      if (kind === 'video' && brief.aspect === '9:16' && (brief.durationSec || 60) <= 180 && pl.id === 'youtube') reasons.push('shorts');
      return { platformId: pl.id, score: score, reasons: reasons, privateDefault: family };
    }).filter(function (x) { return x.score > 0; });
    scored.sort(function (x, y) { return y.score - x.score; });
    return scored.slice(0, 3);
  }
  function buildUploadText(project, platformId) {
    var p = project || {}, brief = p.brief || {};
    var title = (p.name && p.name !== '未命名項目') ? p.name : (p.idea || '我的作品').slice(0, 40);
    var tags = ['#一站式製作中心', '#' + (brief.purpose || '香港創作'), '#香港創作'];
    if (platformId === 'xiaohongshu') tags.push('#短片', '#創作日常');
    if (platformId === 'instagram') tags.push('#reels', '#hkcreator');
    return { title: title, description: (p.idea || '') + '\n\n用一站式影片／圖片製作中心製作。',
             tags: tags.join(' ') };
  }

  /* ---------- media storage split/merge (IndexedDB migration) ----------
     Project metadata stays in localStorage; heavy image/audio data URLs
     move to IndexedDB. Pure functions so migration is testable. */
  function splitProjectMedia(project) {
    var media = {};
    var meta = JSON.parse(JSON.stringify(project || {}, function (k, v) { return v; }));
    ['shots', 'imageItems'].forEach(function (listName) {
      (meta[listName] || []).forEach(function (item) {
        ['imageData', 'narrationAudio'].forEach(function (field) {
          if (item[field]) {
            var mid = meta.id + ':' + item.id + ':' + field;
            media[mid] = item[field];
            item[field] = '';
            item[field + 'Ref'] = mid;
          }
        });
      });
    });
    return { meta: meta, media: media };
  }
  function mergeProjectMedia(meta, media) {
    var p = JSON.parse(JSON.stringify(meta || {}));
    ['shots', 'imageItems'].forEach(function (listName) {
      (p[listName] || []).forEach(function (item) {
        ['imageData', 'narrationAudio'].forEach(function (field) {
          var ref = item[field + 'Ref'];
          if (ref && media && media[ref]) item[field] = media[ref];
        });
      });
    });
    return p;
  }
  function projectHasInlineMedia(project) {
    return ['shots', 'imageItems'].some(function (listName) {
      return ((project || {})[listName] || []).some(function (it) { return it.imageData || it.narrationAudio; });
    });
  }

  var api = {
    VERSION: VERSION, MAX_KEYS: MAX_KEYS, DEFAULT_KEY_SLOTS: DEFAULT_KEY_SLOTS, AGE_MODES: AGE_MODES, OUTPUT_TYPES: OUTPUT_TYPES, STYLES: STYLES,
    PURPOSES: PURPOSES, ASPECTS: ASPECTS, IMAGE_USES: IMAGE_USES, KEY_ROLES: KEY_ROLES, PROVIDERS: PROVIDERS,
    INSPIRATION: INSPIRATION, GUIDED_QUESTIONS: GUIDED_QUESTIONS, SCAMPER: SCAMPER, DAILY_TOPICS: DAILY_TOPICS,
    CONSTRAINTS: CONSTRAINTS, CAMERAS: CAMERAS, TRANSITIONS: TRANSITIONS, PLATFORMS: PLATFORMS,
    uid: uid, clamp: clamp, hashSeed: hashSeed, rng: rng, styleById: styleById, aspectById: aspectById,
    newProject: newProject, drawInspiration: drawInspiration, inspirationToIdea: inspirationToIdea,
    guidedToIdea: guidedToIdea, generateScript: generateScript, defaultCharacters: defaultCharacters,
    sceneTypeFor: sceneTypeFor, buildPrompts: buildPrompts, storyboardFromScenes: storyboardFromScenes,
    imageItemsFromIdea: imageItemsFromIdea, totalDuration: totalDuration, fmtTime: fmtTime,
    buildSRT: buildSRT, buildCSV: buildCSV, buildMarkdown: buildMarkdown, stripSecrets: stripSecrets,
    exportProjectJSON: exportProjectJSON, comfyPack: comfyPack, moneyPrinterConfig: moneyPrinterConfig,
    remotionProps: remotionProps, ffmpegCommands: ffmpegCommands, recommendPlatforms: recommendPlatforms,
    validateKeyEntry: validateKeyEntry, maskKey: maskKey, estimateCost: estimateCost,
    providerById: providerById, isLocalProvider: isLocalProvider, localProviders: localProviders, isLocalUrl: isLocalUrl,
    AGENT_QUESTIONS: AGENT_QUESTIONS, PURPOSE_ROLE: PURPOSE_ROLE,
    recommendAgents: recommendAgents, detectProvider: detectProvider,
    isFreeStart: isFreeStart, isPaidOptional: isPaidOptional, freeRank: freeRank,
    sortedProvidersFreeFirst: sortedProvidersFreeFirst, classifyApiError: classifyApiError,
    roleCoverage: roleCoverage, signupSteps: signupSteps, keyRoles: keyRoles, keySlotInfo: keySlotInfo,
    recommendCombos: recommendCombos, routeTask: routeTask, TASK_ROLE: TASK_ROLE,
    UPLOAD_PLATFORMS: UPLOAD_PLATFORMS, recommendUpload: recommendUpload, buildUploadText: buildUploadText,
    splitProjectMedia: splitProjectMedia, mergeProjectMedia: mergeProjectMedia, projectHasInlineMedia: projectHasInlineMedia,
    STOCK_KEYWORD_MAP: STOCK_KEYWORD_MAP, extractStockKeywords: extractStockKeywords,
    stockKeywordsForProject: stockKeywordsForProject, stockSearchUrls: stockSearchUrls,
    VOICE_PRESETS: VOICE_PRESETS, voicePresetById: voicePresetById,
    missingGuidance: missingGuidance, crc32: crc32, makeZip: makeZip, dataUrlToBytes: dataUrlToBytes
  };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  global.MediaCore = api;
})(typeof window !== 'undefined' ? window : globalThis);
