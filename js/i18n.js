/* i18n: zh-Hant (default, Hong Kong wording) / zh-Hans / en */
(function (global) {
  'use strict';
  var STRINGS = {
    'app.title': { 'zh-Hant': '一站式影片／圖片製作中心', 'zh-Hans': '一站式影片／图片制作中心', en: 'One-Stop Media Studio' },
    'app.tagline': { 'zh-Hant': '由一句想法，到圖片同影片，一步一步嚟', 'zh-Hans': '由一句话想法，到图片和影片，一步一步来', en: 'From one idea to images and video, step by step' },
    'nav.home': { 'zh-Hant': '主頁', 'zh-Hans': '主页', en: 'Home' },
    'nav.create': { 'zh-Hant': '開始製作', 'zh-Hans': '开始制作', en: 'Create' },
    'nav.ideas': { 'zh-Hant': '創意工坊', 'zh-Hans': '创意工坊', en: 'Idea Workshop' },
    'nav.projects': { 'zh-Hant': '我的項目', 'zh-Hans': '我的项目', en: 'My Projects' },
    'nav.resources': { 'zh-Hant': '平台資源', 'zh-Hans': '平台资源', en: 'Platforms' },
    'nav.keys': { 'zh-Hant': 'AI Key 中心', 'zh-Hans': 'AI Key 中心', en: 'AI Keys' },
    'nav.settings': { 'zh-Hant': '設定', 'zh-Hans': '设置', en: 'Settings' },
    'mode.simple': { 'zh-Hant': '一般模式', 'zh-Hans': '一般模式', en: 'Simple mode' },
    'mode.advanced': { 'zh-Hant': '進階模式', 'zh-Hans': '进阶模式', en: 'Advanced mode' },
    'home.welcome': { 'zh-Hant': '你想整咩？揀一張大卡就開始，唔使識任何術語。', 'zh-Hans': '你想做什么？选一张大卡就开始，不用懂任何术语。', en: 'What do you want to make? Pick a big card to start — no jargon needed.' },
    'home.guide': { 'zh-Hant': '開始引導（逐步問你）', 'zh-Hans': '开始引导（逐步问你）', en: 'Start guided setup' },
    'home.oneclick': { 'zh-Hant': '一鍵成片', 'zh-Hans': '一键成片', en: 'One-click video' },
    'home.oneclickDesc': { 'zh-Hant': '講一句想拍咩，揀風格，撳掣就幫你整好條片。', 'zh-Hans': '说一句想拍什么，选风格，按键就帮你做好影片。', en: 'Say one sentence, pick a style, and we build the video for you.' },
    'wizard.title': { 'zh-Hant': '開始引導', 'zh-Hans': '开始引导', en: 'Guided setup' },
    'wizard.who': { 'zh-Hant': '邊個用呢個中心？', 'zh-Hans': '谁使用这个中心？', en: 'Who is using this studio?' },
    'wizard.whoHelp': { 'zh-Hant': '揀啱年齡，介面會自動調校字體、步驟同範本。', 'zh-Hans': '选对年龄，界面会自动调整字体、步骤和模板。', en: 'Pick the right age group and the interface adapts fonts, steps and templates.' },
    'wizard.what': { 'zh-Hant': '你想整咩？', 'zh-Hans': '你想做什么？', en: 'What do you want to make?' },
    'wizard.idea': { 'zh-Hant': '你嘅想法係咩？講一句就得', 'zh-Hans': '你的想法是什么？说一句就行', en: 'What is your idea? One sentence is enough' },
    'wizard.ideaHelp': { 'zh-Hant': '唔完整都唔緊要，之後可以慢慢改。冇想法可以抽靈感卡。', 'zh-Hans': '不完整也没关系，之后可以慢慢改。没想法可以抽灵感卡。', en: 'It does not need to be complete. No idea yet? Draw an inspiration card.' },
    'wizard.style': { 'zh-Hant': '揀一個風格', 'zh-Hans': '选一个风格', en: 'Pick a style' },
    'wizard.details': { 'zh-Hant': '用途、受眾、片長、比例', 'zh-Hans': '用途、受众、片长、比例', en: 'Purpose, audience, length, aspect' },
    'wizard.key': { 'zh-Hant': '要唔要加 AI Key？（可跳過）', 'zh-Hans': '要不要加 AI Key？（可跳过）', en: 'Add an AI key? (optional)' },
    'wizard.keyHelp': { 'zh-Hant': 'AI Key 係你喺 AI 供應商申請嘅通行證，用嚟叫 AI 幫你寫劇本、生圖。冇 Key 一樣用到全部基本功能；有 Key 就多啲選擇，費用由你自己帳戶承擔，Key 只存喺你部裝置，唔會上傳。', 'zh-Hans': 'AI Key 是你在 AI 供应商申请的通行证，用来让 AI 帮你写剧本、生图。没有 Key 一样能用全部基本功能；有 Key 就多些选择，费用由你自己账户承担，Key 只存在你的设备，不会上传。', en: 'An AI key is a pass from an AI provider that lets AI write scripts and generate images for you. Everything basic works without a key. With a key you get more options; costs go to your own account and the key stays on your device only.' },
    'wizard.confirm': { 'zh-Hant': '確認一下，冇問題就開始', 'zh-Hans': '确认一下，没问题就开始', en: 'Check and start' },
    'common.next': { 'zh-Hant': '下一步', 'zh-Hans': '下一步', en: 'Next' },
    'common.back': { 'zh-Hant': '返上一步', 'zh-Hans': '返回上一步', en: 'Back' },
    'common.skip': { 'zh-Hant': '跳過', 'zh-Hans': '跳过', en: 'Skip' },
    'common.start': { 'zh-Hant': '開始製作', 'zh-Hans': '开始制作', en: 'Start creating' },
    'common.help': { 'zh-Hant': '唔明，解釋下', 'zh-Hans': '不明白，解释一下', en: 'Explain this' },
    'common.example': { 'zh-Hant': '用範例填入', 'zh-Hans': '用示例填入', en: 'Use an example' },
    'common.voice': { 'zh-Hant': '用語音講', 'zh-Hans': '用语音说', en: 'Speak instead' },
    'common.read': { 'zh-Hant': '讀俾我聽', 'zh-Hans': '读给我听', en: 'Read aloud' },
    'common.save': { 'zh-Hant': '保存', 'zh-Hans': '保存', en: 'Save' },
    'common.saved': { 'zh-Hant': '已自動保存', 'zh-Hans': '已自动保存', en: 'Auto-saved' },
    'common.delete': { 'zh-Hant': '刪除', 'zh-Hans': '删除', en: 'Delete' },
    'common.copy': { 'zh-Hant': '複製', 'zh-Hans': '复制', en: 'Copy' },
    'common.copied': { 'zh-Hant': '已複製', 'zh-Hans': '已复制', en: 'Copied' },
    'common.download': { 'zh-Hant': '下載', 'zh-Hans': '下载', en: 'Download' },
    'common.regen': { 'zh-Hant': '換一個', 'zh-Hans': '换一个', en: 'Try another' },
    'common.keep': { 'zh-Hant': '唔錯，繼續', 'zh-Hans': '不错，继续', en: 'Looks good, continue' },
    'common.undo': { 'zh-Hant': '復原', 'zh-Hans': '撤销', en: 'Undo' },
    'step.idea': { 'zh-Hant': '創意', 'zh-Hans': '创意', en: 'Idea' },
    'step.brief': { 'zh-Hant': '需求', 'zh-Hans': '需求', en: 'Brief' },
    'step.script': { 'zh-Hant': '劇本', 'zh-Hans': '剧本', en: 'Script' },
    'step.characters': { 'zh-Hant': '角色畫風', 'zh-Hans': '角色画风', en: 'Characters & Style' },
    'step.storyboard': { 'zh-Hant': '分鏡', 'zh-Hans': '分镜', en: 'Storyboard' },
    'step.visuals': { 'zh-Hant': '畫面', 'zh-Hans': '画面', en: 'Visuals' },
    'step.audio': { 'zh-Hant': '聲音字幕', 'zh-Hans': '声音字幕', en: 'Audio & Subtitles' },
    'step.video': { 'zh-Hant': '影片', 'zh-Hans': '影片', en: 'Video' },
    'step.export': { 'zh-Hant': '輸出', 'zh-Hans': '输出', en: 'Export' },
    'image.only': { 'zh-Hant': '只出圖片', 'zh-Hans': '只出图片', en: 'Images only' },
    'image.use': { 'zh-Hant': '圖片用途', 'zh-Hans': '图片用途', en: 'Image use' },
    'image.count': { 'zh-Hant': '張數', 'zh-Hans': '张数', en: 'Count' },
    'image.generate': { 'zh-Hant': '生成圖片', 'zh-Hans': '生成图片', en: 'Generate images' },
    'image.localNote': { 'zh-Hant': '本機插圖生成：即時、免費，係插圖風格，唔係相片級 AI 圖。', 'zh-Hans': '本机插图生成：即时、免费，是插图风格，不是照片级 AI 图。', en: 'Local illustration generation: instant and free, illustration style — not photorealistic AI images.' },
    'image.aiGenerate': { 'zh-Hant': '用 AI 生圖（自帶 Key）', 'zh-Hans': '用 AI 生图（自带 Key）', en: 'AI image (your key)' },
    'image.upload': { 'zh-Hant': '上載自己圖片', 'zh-Hans': '上传自己图片', en: 'Upload your image' },
    'image.downloadAll': { 'zh-Hant': '全部下載（ZIP）', 'zh-Hans': '全部下载（ZIP）', en: 'Download all (ZIP)' },
    'image.makeVideo': { 'zh-Hant': '用呢啲圖整埋影片', 'zh-Hans': '用这些图做成影片', en: 'Turn these into a video' },
    'video.render': { 'zh-Hant': '開始剪片出片', 'zh-Hans': '开始剪辑出片', en: 'Render video' },
    'video.precheck': { 'zh-Hant': '出片前檢查', 'zh-Hans': '出片前检查', en: 'Pre-render check' },
    'video.done': { 'zh-Hant': '條片整好喇！先播放睇一次，滿意先下載。', 'zh-Hans': '影片做好了！先播放看一次，满意再下载。', en: 'Your video is ready! Play it first, then download.' },
    'video.formatNote': { 'zh-Hant': '輸出格式按瀏覽器支援：Safari 多數 MP4，其他多數 WebM。', 'zh-Hans': '输出格式按浏览器支持：Safari 多数 MP4，其他多数 WebM。', en: 'Format depends on your browser: usually MP4 on Safari, WebM elsewhere.' },
    'keys.title': { 'zh-Hant': 'AI Key 中心（最多 10 個）', 'zh-Hans': 'AI Key 中心（最多 10 个）', en: 'AI Key Centre (max 10)' },
    'keys.security': { 'zh-Hant': 'Key 只存喺你部瀏覽器，唔會上傳去任何伺服器，匯出項目會自動剔除。預設關閉瀏覽器就消失；勾選「記住」先存喺裝置（非加密，共用電腦唔好勾）。唔好將 Key 話畀任何人知。', 'zh-Hans': 'Key 只存在你的浏览器，不会上传到任何服务器，导出项目会自动剔除。默认关闭浏览器就消失；勾选「记住」才存在设备（非加密，共用电脑不要勾）。不要把 Key 告诉任何人。', en: 'Keys stay in your browser only, never uploaded, and are stripped from exports. By default they vanish when the browser closes; ticking "remember" stores them on this device (not encrypted — avoid on shared computers). Never share your key.' },
    'keys.add': { 'zh-Hant': '加入 Key', 'zh-Hans': '加入 Key', en: 'Add key' },
    'keys.test': { 'zh-Hant': '測試連線', 'zh-Hans': '测试连接', en: 'Test connection' },
    'keys.deleteAll': { 'zh-Hant': '一鍵刪除全部 Key', 'zh-Hans': '一键删除全部 Key', en: 'Delete all keys' },
    'keys.costWarn': { 'zh-Hant': '撳掣之後會由你部瀏覽器直接連去供應商，費用由你帳戶承擔。', 'zh-Hans': '按键之后会由你的浏览器直接连去供应商，费用由你账户承担。', en: 'Your browser will connect directly to the provider; costs go to your account.' },
    'ideas.fragment': { 'zh-Hant': '我有想法，但未完整', 'zh-Hans': '我有想法，但未完整', en: 'I have a rough idea' },
    'ideas.inspire': { 'zh-Hant': '我未有想法，畀啲靈感我', 'zh-Hans': '我没有想法，给我灵感', en: 'Inspire me' },
    'ideas.improve': { 'zh-Hant': '我想改進現有想法', 'zh-Hans': '我想改进现有想法', en: 'Improve my idea' },
    'ideas.library': { 'zh-Hant': '我的想法庫', 'zh-Hans': '我的想法库', en: 'My idea library' },
    'ideas.draw': { 'zh-Hant': '抽靈感卡', 'zh-Hans': '抽灵感卡', en: 'Draw cards' },
    'ideas.lock': { 'zh-Hant': '鎖定', 'zh-Hans': '锁定', en: 'Lock' },
    'ideas.useThis': { 'zh-Hant': '用呢個想法開始', 'zh-Hans': '用这个想法开始', en: 'Use this idea' },
    'resources.title': { 'zh-Hant': '平台資源中心', 'zh-Hans': '平台资源中心', en: 'Platform Resource Centre' },
    'resources.note': { 'zh-Hant': '以下平台只作參考借鑑設計模式，本中心同該等公司無隸屬或認可關係，商標屬其擁有人。價格同免費額度以官網為準。', 'zh-Hans': '以下平台只作参考借鉴设计模式，本中心与该等公司无隶属或认可关系，商标属其拥有人。价格和免费额度以官网为准。', en: 'Platforms below are design references only. This studio is not affiliated with or endorsed by them; trademarks belong to their owners. Check official sites for pricing.' },
    'settings.language': { 'zh-Hant': '語言', 'zh-Hans': '语言', en: 'Language' },
    'settings.font': { 'zh-Hant': '字體大小', 'zh-Hans': '字体大小', en: 'Font size' },
    'settings.contrast': { 'zh-Hant': '高對比', 'zh-Hans': '高对比', en: 'High contrast' },
    'settings.motion': { 'zh-Hant': '減少動畫', 'zh-Hans': '减少动画', en: 'Reduce motion' },
    'settings.sen': { 'zh-Hant': 'SEN 易讀（低刺激、專注模式）', 'zh-Hans': 'SEN 易读（低刺激、专注模式）', en: 'SEN easy-read (low stimulation, focus)' },
    'error.generic': { 'zh-Hant': '出咗少少問題，請再試一次。', 'zh-Hans': '出了少少问题，请再试一次。', en: 'Something went wrong. Please try again.' },
    'error.aiFailed': { 'zh-Hant': 'AI 連線失敗（可能係 Key、網絡、地區或瀏覽器限制）。本機結果已保留，唔會唔見。', 'zh-Hans': 'AI 连接失败（可能是 Key、网络、地区或浏览器限制）。本机结果已保留，不会消失。', en: 'AI connection failed (key, network, region or browser limits). Your local result is kept.' },
    'error.noVoice': { 'zh-Hant': '呢部裝置／瀏覽器唔支援語音輸入，可以打字或者揀範例。', 'zh-Hans': '这部设备／浏览器不支持语音输入，可以打字或选示例。', en: 'Voice input is not supported here. Type or pick an example instead.' },
    'child.hidden': { 'zh-Hant': '小朋友模式：API Key、外部連結同發布功能已收起，需要家長／教師陪同。唔好輸入真名、學校、地址等個人資料。', 'zh-Hans': '小朋友模式：API Key、外部链接和发布功能已收起，需要家长／教师陪同。不要输入真名、学校、地址等个人资料。', en: 'Child mode: API keys, external links and publishing are hidden. A parent/teacher should be present. Do not enter personal details.' },
    'elder.tip': { 'zh-Hant': '長者模式：字大掣大，一次做一件事。唔明就撳「唔明，解釋下」，或者撳「讀俾我聽」。', 'zh-Hans': '长者模式：字大键大，一次做一件事。不明白就按「不明白，解释一下」，或按「读给我听」。', en: 'Elder mode: big text and buttons, one thing at a time. Use Explain or Read aloud anytime.' }
  };
  var current = 'zh-Hant';
  try { current = localStorage.getItem('oms-lang') || 'zh-Hant'; } catch (e) {}
  if (!['zh-Hant', 'zh-Hans', 'en'].includes(current)) current = 'zh-Hant';
  function t(key) {
    var s = STRINGS[key];
    if (!s) return key;
    return s[current] || s['zh-Hant'] || key;
  }
  function setLang(lang) {
    if (!['zh-Hant', 'zh-Hans', 'en'].includes(lang)) return;
    current = lang;
    try { localStorage.setItem('oms-lang', lang); } catch (e) {}
    if (typeof document !== 'undefined') document.documentElement.lang = lang;
  }
  function getLang() { return current; }
  var api = { t: t, setLang: setLang, getLang: getLang, STRINGS: STRINGS, LANGS: [
    { id: 'zh-Hant', label: '繁體中文' }, { id: 'zh-Hans', label: '简体中文' }, { id: 'en', label: 'English' }
  ] };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  global.MediaI18n = api;
})(typeof window !== 'undefined' ? window : globalThis);
