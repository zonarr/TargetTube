# TargetTube

Keep YouTube on your chosen topic during a focus session. Type a topic, press Start, and off-topic videos disappear from the home feed, search and sidebar. Borderline videos are dimmed.

> Early development. Relevance is currently judged with simple keyword matching as a stand-in; an on-device AI model comes next.

## Try it in Chrome (or Edge / Brave)

1. Download or clone this repository.
2. Open `chrome://extensions` (Edge: `edge://extensions`, Brave: `brave://extensions`).
3. Turn on **Developer mode** (top right).
4. Click **Load unpacked** and choose this folder (the one containing `manifest.json`).
5. Click the puzzle-piece icon in the toolbar and pin **TargetTube**.
6. Click it, type a topic (for example `computer networks`) and some related words (`TCP, router, subnet, DNS`), then press **Start focus session**.
7. Open youtube.com. Off-topic videos are hidden and borderline ones dimmed.

After editing the code, press the reload icon on the TargetTube card in `chrome://extensions`, then refresh your YouTube tab.

## Run the tests

```
npm test
```

Needs Node.js 20 or newer. No dependencies to install.
