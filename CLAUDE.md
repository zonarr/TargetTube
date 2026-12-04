# TargetTube

A Chrome / Chromium (Manifest V3) extension that keeps YouTube on-topic during a focus session. The user types a topic (e.g. "computer networks") and starts a session. Until it ends, YouTube only shows videos related to that topic across search, the home feed, the sidebar / Up Next, and direct video links. Off-topic videos are hidden, borderline ones are dimmed, and a deliberate "watch anyway" escape exists so it never feels like a prison.

Audience: the author's personal use first, then the Chrome Web Store.

## Decisions (made by the project owner, Nov 2026)

- **MVP focus:** a relevance judge that actually works well. Session timers, stats and history are out of the MVP.
- **Relevance approach:** on-device hybrid. A small multilingual embedding model (transformers.js, run in an offscreen document) compares each title to an expanded topic description, plus a keyword boost. Thresholds start at roughly ≥0.50 show, 0.35–0.50 dim, <0.35 hide, and must be tuned on real titles (English and Thai).
- **Starting a session:** from YouTube's search bar. On a results page a "🎯 Focus on this" button next to the search box starts a session with the search query as the topic. Once running, the topic is **locked**: later searches never change it (otherwise searching becomes the escape hatch). The popup still shows the session, lets you edit related words, start manually, and stop.
- **Topic expansion:** related words are learned on-device from the titles of the top search results (words repeating across ≥2 titles, minus stopwords and query words), editable in the popup. Sessions started from the popup use words the user types. Chrome's built-in AI (Gemini Nano) is **not** used for now.
- **Privacy:** everything stays on the device. No titles or browsing data leave the browser. A cloud mode may come later only as an opt-in.
- **Borderline videos:** dimmed, not hidden.
- **"Watch anyway":** a calm 10-second pause with the topic shown, then a one-tap reason ("It's on topic after all" / "Planned break" / "Just curious"). "On topic after all" whitelists the video for the session. No hard blocks; the pause may grow mildly with repeated use. Dimmed videos open with no pause.
- **Scope:** Chrome plus other Chromium browsers (Edge, Brave, Opera). Regular videos only: Shorts and embeds are left alone.

## Layout

```
manifest.json              Extension ID card: parts, permissions, where scripts run
src/background.js          Service worker: receives titles, returns verdicts
src/relevance/keyword.js   Current relevance judge (keyword stand-in, to be replaced)
src/relevance/expand.js    Learns related words from search-result titles
src/content.js / .css      Runs in youtube.com tabs: finds cards, hides / dims them
src/popup/                 Toolbar popup: set topic + related words, start / stop
test/                      node:test unit tests (run with `npm test`)
```

Data flow: the 🎯 button (content script) sends `startFromSearch` to the service worker, or the popup writes `session` to `chrome.storage.local` → content script sees `storage.onChanged`, collects card titles → `chrome.runtime.sendMessage({type: "judge"})` → service worker judges → content script applies `tt-hide` / `tt-dim`.

## Working rules

- The owner is new to extension development and wants to learn: every change comes with a plain-language explanation of the code, using diagrams or animations where they help.
- Keep the judge interface `judge(title, session) -> { verdict, score }` stable so the embedding model can replace the keyword stand-in without touching the content script.
- YouTube is a single-page app and recycles card elements: always key work on the video id inside a card, never on the element alone.
- No remote code (MV3 rule). Model weights are data and may be bundled or downloaded.
- Run `npm test` before opening a PR.
