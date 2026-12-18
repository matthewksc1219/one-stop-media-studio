# 變現模式（廣告＋付費版）／ 变现模式（广告＋付费版）／ Monetization (ads + paid version)

> 現況：**只係預留架構同示範位，未接真廣告、未開通付費、未收款。**
> 现况：**只是预留架构和示范位，未接真广告、未开通付费、未收款。**
> Status: **architecture and placeholders only — no real ads connected, paid plans not open, nothing is charged.**

## 繁體中文

### 模式
- **免費版**：將來以廣告（例如 Google AdSense）支持運作，基本功能照常可用。
- **付費版**：冇廣告，加進階功能（進階模式專業控制、逐任務 Agent 路由、批量生成同重試、互通匯出、上載平台引導）。
- 而家程式入面嘅廣告位（首頁底部、完成頁）只係**清楚標示嘅「廣告示範位」**：可關閉（關閉後本次唔再顯示）、唔阻主要功能、**唔載入任何真廣告 script、唔收集資料、唔追蹤用戶**。設定檔 `adsenseClientId` 保持空值，唔填假發布商編號。
- 設定頁嘅「付費版去廣告」只係**本機示範開關**：唔收錢、唔收集付款資料，開啟後廣告位消失並記住選擇。

### 豁免原則（永遠跟足）
- 小朋友模式：**永不顯示廣告**，亦唔顯示付費推銷卡。
- 長者模式、SEN 易讀、專注模式：自動隱藏廣告。
- 青少年：只顯示非個人化示範，並加提示（唔好亂撳廣告、先問家長／老師）。
- 教會用途／敏感學習場景：按負責人原則唔賣廣告，正式接廣告前要再逐場景核實。
- 廣告唔可以阻主要功能、唔可以扮內容、唔可以誤導點擊。

### 接真廣告／正式收款前要做嘅事
1. 負責人（Kenny）**本人申請** Google AdSense 等廣告帳戶，通過審核；申請同收款帳戶唔可以代辦。
2. 逐次批准先接真廣告：填入真發布商編號、揀廣告位同格式，每次上線前核實。
3. 加**私隱政策**同**同意管理**（consent）：講清廣告 cookie／個人化、畀用戶選擇；青少年只用非個人化廣告。
4. 正式收款前處理**商業登記同稅務**，揀合適收款平台，講清價格、退款同取消條款。
5. 上線後定期檢查廣告內容質素同版面，唔合適就即刻停。

### 申請步驟概覽（負責人本人做）
1. 準備好公開網站（自有域名、原創內容、私隱政策頁）。
2. 去 Google AdSense 官方網站申請，填網站同收款資料，等待審核。
3. 審核通過後，喺 AdSense 後台建立廣告單位，取得發布商編號。
4. 將編號交回程式設定（`adsenseClientId`），經測試同批准後先部署。
5. 付費版：完成商業登記／稅務後，再揀收款平台接入，唔好喺程式入面自行收集信用卡資料。

## 简体中文

### 模式
- **免费版**：将来以广告（例如 Google AdSense）支持运作，基本功能照常可用。
- **付费版**：没有广告，加进阶功能（进阶模式专业控制、逐任务 Agent 路由、批量生成和重试、互通导出、上传平台引导）。
- 现在程序里面的广告位（主页底部、完成页）只是**清楚标示的「广告示范位」**：可关闭（关闭后本次不再显示）、不阻主要功能、**不载入任何真广告 script、不收集资料、不追踪用户**。设定档 `adsenseClientId` 保持空值，不填假发布商编号。
- 设置页的「付费版去广告」只是**本机示范开关**：不收钱、不收集付款资料，开启后广告位消失并记住选择。

### 豁免原则（永远跟足）
- 小朋友模式：**永不显示广告**，也不显示付费推销卡。
- 长者模式、SEN 易读、专注模式：自动隐藏广告。
- 青少年：只显示非个人化示范，并加提示（不要乱按广告、先问家长／老师）。
- 教会用途／敏感学习场景：按负责人原则不卖广告，正式接广告前要再逐场景核实。
- 广告不可以阻主要功能、不可以扮内容、不可以误导点击。

### 接真广告／正式收款前要做的事
1. 负责人（Kenny）**本人申请** Google AdSense 等广告账户，通过审核；申请和收款账户不可以代办。
2. 逐次批准才接真广告：填入真发布商编号、选广告位和格式，每次上线前核实。
3. 加**隐私政策**和**同意管理**（consent）：讲清广告 cookie／个人化、给用户选择；青少年只用非个人化广告。
4. 正式收款前处理**商业登记和税务**，选合适收款平台，讲清价格、退款和取消条款。
5. 上线后定期检查广告内容质素和版面，不合适就立刻停。

### 申请步骤概览（负责人本人做）
1. 准备好公开网站（自有域名、原创内容、隐私政策页）。
2. 去 Google AdSense 官方网站申请，填网站和收款资料，等待审核。
3. 审核通过后，在 AdSense 后台建立广告单位，取得发布商编号。
4. 将编号交回程序设定（`adsenseClientId`），经测试和批准后才部署。
5. 付费版：完成商业登记／税务后，再选收款平台接入，不要在程序里面自行收集信用卡资料。

## English

### Model
- **Free version**: supported by ads (e.g. Google AdSense) in future; basic features always work.
- **Paid version**: no ads, plus advanced features (professional controls, per-task agent routing, batch generation with retries, interop exports, upload-platform guidance).
- The ad slots in the app today (home bottom, done page) are **clearly labelled placeholders only**: closable (stays hidden for the visit), never blocking main actions, **loading no real ad script, collecting no data, tracking nobody**. The `adsenseClientId` config stays empty — no fake publisher ID is ever filled in.
- The "paid no-ads" switch in Settings is a **local demo only**: no charge, no payment details collected; turning it on hides the slots and remembers the choice.

### Exemption rules (always)
- Child mode: **ads are never shown**, and no paid upsell card either.
- Elder mode, SEN easy-read and focus mode: ads auto-hide.
- Teens: non-personalized placeholder only, with a notice (do not tap ads casually; ask a parent/teacher).
- Church use / sensitive learning contexts: no ads per the owner's principle; re-check each context before real ads.
- Ads must never block main features, mimic content, or trick users into clicking.

### Before real ads / real charging
1. The owner (Kenny) **personally applies** for an ad account such as Google AdSense and passes review; accounts and payout details cannot be delegated.
2. Real ads connect only with case-by-case approval: real publisher ID, chosen slots and formats, verified before each launch.
3. Add a **privacy policy** and **consent management**: explain ad cookies/personalization and offer choice; teens get non-personalized ads only.
4. Before charging, sort **business registration and tax**, choose a payment platform, and publish pricing/refund/cancellation terms.
5. After launch, review ad quality and layout regularly; stop immediately if unsuitable.

### Application outline (owner does this personally)
1. Prepare a public site (own domain, original content, privacy policy page).
2. Apply on the official Google AdSense site with site and payout details; wait for review.
3. After approval, create ad units in AdSense and get the publisher ID.
4. Put the ID into the app config (`adsenseClientId`); deploy only after testing and approval.
5. Paid version: after business registration/tax, connect a payment platform — never collect card details inside the app itself.
