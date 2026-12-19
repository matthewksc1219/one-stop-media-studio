# One-Stop Media Studio

From one idea to images and video, step by step. A pure front-end static web app with zero dependencies and zero CDN. Works offline; projects stay on your device.

[繁體中文](README.md) · [简体中文](README.zh-CN.md) · [English](README.en.md)

## Quick start

- **Simplest**: download and open `index.html` in a browser (works offline; PWA install needs http/https hosting).
- **Local server**: `python3 -m http.server 8000`, then open `http://localhost:8000`.
- **Deploy**: any static host works (GitHub Pages, Cloudflare Pages, etc.). See [docs/PLATFORM_RECOMMENDATION.md](docs/PLATFORM_RECOMMENDATION.md). Get the project owner's approval before public deployment.

## Guided input (no blank forms)

On first launch a guided wizard asks one question at a time — skippable, reversible, with plain-language explanations:

1. Who is using it (child with parent/teacher, teen, adult, elder; optional SEN easy-read)
2. What to make (images only / video / images + video; switchable anytime)
3. Your idea (one sentence, voice, or an inspiration card from the Idea Workshop)
4. Pick a style card
5. Purpose, audience, length, aspect ratio
6. Add an AI key? (what a key is, works without one, costs are yours, stored on-device only; skippable)
7. Confirm and start

Whenever a later step is missing data, the same guided cards ask for it instead of showing a blank form.

## Features

- **Idea Workshop**: guided questions for rough ideas, inspiration cards (lock and redraw), daily topic, constraint challenges, SCAMPER improvement, idea library (save / merge / compare / self-rate), one-click into production.
- **One-click video for beginners**: say one sentence, pick a style, and script, storyboard, visuals, subtitles, music and rendering happen automatically.
- **Eight-step flow**: brief → script (Cantonese narration, Traditional Chinese subtitles) → characters & style → storyboard → visuals → audio & subtitles → video → export.
- **Images only**: main image / poster / social post / cover / story cards / carousel / teaching cards / character sheet / comic / greeting card / colouring page, size presets, ZIP download, one-click upgrade to video.
- **Three image routes**: local Canvas scene illustrations (instant, free, illustration style — not photorealistic AI), bring-your-own-key AI images (per shot / batch / retake, local image kept on failure), or upload and edit your own.
- **Video rendering**: Canvas + MediaRecorder with camera moves, transitions, burned-in subtitles, title/end cards, colour grading, generated or uploaded music, per-shot recorded narration mixing; MP4/WebM labelled by browser support.
- **Simple / Advanced modes**: big text and few steps vs full prompts, seed, timeline, per-shot grading, batch queue, cost estimate, interoperability exports (ComfyUI prompt pack, MoneyPrinterTurbo config, Remotion props, FFmpeg commands, SRT, CSV storyboard).
- **All ages**: child companion mode (keys, external links and publishing hidden), elder extra-large text/buttons, high contrast, voice and read-aloud, SEN low-stimulation focus mode, three font sizes, keyboard focus, reduced motion, no horizontal overflow on phones.
- **Trilingual UI**: Traditional Chinese (default, Hong Kong wording), Simplified Chinese, English — instant switch, remembered.
- **Platform Resource Centre**: references existing products and GitHub open-source projects, recommends a platform per shot with reasons, licences and hardware labelled honestly.

## Guided AI agent sign-up & key entry (v1.3.0, free first + local privacy first)

Not sure which AI provider to apply for, how to sign up, or where to paste the key? The AI Key Centre and step 6 of first-run setup include "Find the right AI agent for you":

1. **Answer five questions** (one at a time, tap cards, no typing): what AI should do (scripts / images / video / voice / review / everything), budget (free first / small monthly / professional), region & payment (works in Hong Kong / mainland platforms / international card / no card binding), tech level, privacy.
2. **Get 1–3 recommendations**, each with suitable roles, why it fits you, pricing model, sign-up difficulty and whether a card is needed. Free tiers and prices change often, so only the model is shown — confirm on the official site before signing up; no made-up numbers. Services not supported in Hong Kong (e.g. the Gemini API) are never recommended to HK users, and we never teach bypassing region limits.
3. **Step-by-step sign-up checklist**: open the official site (official domains only) → register → (if adding payment, read the terms and set a usage limit) → API Keys page → create key → copy → paste it back. Tick each step; read-aloud available for elders.
4. **Guided key entry**: pasting a key detects the provider (if the format is ambiguous you choose — we never guess), auto-fills the base URL and suggested model (editable), pick a role, test the connection instantly (input is kept on failure), then save with masked display.
5. **Role coverage checklist**: see which roles already have an agent and which do not; fill gaps with one tap. Uncovered roles fall back to the local engine, so everything still works.

Child mode hides the whole sign-up guide and external links; teens are reminded to ask a parent/guardian before binding a card or subscribing.

## New in v1.2.1

- **Free first**: providers with a free tier or no card needed always rank first with a "🆓 Free to start" badge; paid providers are optional extras labelled "💳 Paid optional" with their pricing model, and never rank first unless you chose a professional budget. The free-start combo is the default recommendation; paid slots in balanced/pro combos can be skipped (local/free fallback). When a free quota runs out, the studio gently falls back to the local engine — no paid-upgrade upsell. Sign-up checklists remind you to check the free quota before binding any card.

## New in v1.2.0

- **Different platforms, different strengths**: each provider card states its unique strength and best roles/shots; suggested combos (free start 1, balanced 3, pro 5) explain the mix; a strengths-at-a-glance table compares roles, strengths, pricing, region and difficulty; per-task routing shows which agent does what and why, overridable per task. Details per official sites.
- **Upload / sharing guide** (Export step): recommends YouTube / Instagram / Xiaohongshu / WhatsApp / private cloud by purpose and aspect, with checklists and one-tap title/description/tags. Family videos default to private. We never collect passwords or upload your work.
- **Storage upgrade**: images/audio move to IndexedDB with automatic migration, avoiding quota blow-ups.
- **Trilingual completion**: UI copy fully in the string table (524 entries).

## Local agents (v1.3.0, privacy first)

Don't want scripts, images or recordings sent to the cloud? The studio now includes mainstream local agents, all running on your own computer with a "🔒 Fully on-device, no upload" badge:

- **Local text**: Ollama (localhost:11434), LM Studio (1234), Jan (1337), GPT4All (4891), llama.cpp server (8080), LocalAI, KoboldCpp (5001), text-generation-webui (5000) — mostly OpenAI-compatible APIs.
- **Local images**: ComfyUI (8188), AUTOMATIC1111 / Forge (7860).
- **Local transcription**: Whisper route — subtitles without uploading recordings.
- **No key, no card, completely free**: pick a local agent and the localhost address plus a suggested model are filled in (editable). Keep the program running and test the connection; failures explain what to check (program running, local server started, CORS/firewall). Phones usually cannot run local models, but can connect to a computer on the same Wi-Fi via its internal IP.
- **Guided install**: local agents rank first when privacy matters, no card is wanted, or the budget is free. The checklist walks through downloading the official program → installing → downloading a model (start small, a few GB) → starting the local server → testing. Cards state rough hardware tiers, model-size concepts and trade-offs (needs a capable computer; quality depends on the model) — no made-up precise numbers; confirm on official sites.
- **Privacy-first combo**: a new suggested combo led by local agents (Ollama text + ComfyUI images + free cloud video fill-in + local voice). The strengths table gains a Local/Cloud column with local first; per-task routing can pick local agents, with privacy tips for family/children/unreleased content.
- **Safety**: keep local services for your own computer/home network only — never expose them to the internet or open ports to outsiders. Child mode hides local install guides and external links.

## AI key safety

- **5 agent slots by default**, expandable one by one with "Add more agents" up to **10**. One agent can cover several roles (e.g. script + review), so five usually cover all 7 roles; existing users with more than five keep them all.
- Keys **stay in your browser only**: session-only by default (gone when the browser closes); ticking "remember" stores them on-device (localStorage, not encrypted — avoid on shared computers).
- Keys are never uploaded and are stripped from project JSON exports; masked display, one-click delete all.
- AI calls go directly from your browser to the provider at your cost, stated before you click; failures are shown honestly and local results are kept.
- Never share your key; this studio never asks for your password.

## Route comparison

| Route | Cost | Quality | Best for |
|---|---|---|---|
| No key, local | Free | Illustration style, instant | Beginners, children, elders, quick drafts |
| Bring your own key | Provider pricing | AI images/writing, model-dependent | Upgrading visuals and script |
| Pro platform handoff | Subscription/credits | Cinematic video generation | Professionals, via interop exports |

See [docs/PRODUCT_COMPARISON.md](docs/PRODUCT_COMPARISON.md) for the item-by-item comparison.

## v1.4.0 Stock keywords + voice presets (pattern borrowed from MoneyPrinterTurboEasy)

- **Stock keywords**: each scene auto-extracts suggested search terms (Chinese scene words mapped to English). Copy them or open the official Pexels/Pixabay sites; or apply for your own free Pexels/Pixabay key slot (stored on your device only — this studio never embeds or shares any key) and search in-app, then open the official page to check the licence and download. Without a key, local illustrations are used and honestly labelled.
- **config.toml export**: interop export can copy/download a MoneyPrinterTurbo `config.toml` template (subject, aspect, voice rate, per-scene keywords; every key field left empty with a warning never to share a file containing keys) for advanced users who prefer the desktop tool.
- **Voice preset cards**: three big simple-mode cards — slow and warm / normal / fast-paced — no jargon, tap to preview.
- **Reference and safety**: the resource centre now covers MoneyPrinterTurboEasy (checked 2026-12-19): strengths, gaps and risks (Windows exe only, file-host distribution, unclear licence — no code copied, shared built-in key risk, unverified marketing claims). Avoid executables of unknown origin and shared keys; check each stock licence, official terms prevail.

## No-ads edition (decided v1.3.2, kept in v1.4.0)

This app is a no-ads edition: no ads are sold, no ad space is reserved, and every feature (including advanced mode) is open to everyone, with no paywall. No-ads edition, free, and open for anyone to use. See [docs/MONETIZATION.md](docs/MONETIZATION.md).

## Development

```bash
node tests/run-tests.js     # automated tests (core logic, i18n completeness, file integrity, secret scan)
python3 scripts/automate.py # one-click: checks, tests, zip packaging, SHA-256, manifest, combined report
```

Structure: `index.html` + `css/app.css` + `js/core.js` (testable core logic) + `js/i18n.js` (trilingual strings) + `js/media.js` (local image + rendering engine) + `js/app.js` (UI) + `sw.js` (offline cache).

## FAQ

- **Can I use it without a key?** Yes — all basic features run locally; a key is only an AI upgrade option.
- **Output formats?** Images PNG/JPG/ZIP; video MP4 (usually Safari) or WebM (other browsers), labelled in the UI.
- **Where are projects stored?** Your device's localStorage; export JSON (no keys) to back up or move devices.
- **Can children use it?** Yes, in parent/teacher companion mode with keys, external links and publishing hidden, plus personal-data reminders.
- **AI content copyright?** Check provider terms and asset licences yourself; confirm disclosure requirements before publishing.

## Licence

Open source under the MIT License. See [LICENSE](LICENSE): free for anyone to use. Referenced platform trademarks belong to their owners; this studio is not affiliated with or endorsed by them.
