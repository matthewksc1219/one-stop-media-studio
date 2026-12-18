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

## AI key safety

- Up to 10 keys with roles (idea coach / writer / storyboard / image generation / video / narration / reviewer / general).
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

All rights reserved; formal licence to be decided. See [LICENSE](LICENSE). Referenced platform trademarks belong to their owners; this studio is not affiliated with or endorsed by them.
