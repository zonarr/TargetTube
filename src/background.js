// Service worker: the extension's coordinator.
//
// It has no page of its own. Chrome starts it when a message arrives and puts
// it to sleep after about 30 seconds of quiet, so anything kept in variables
// here (like the cache below) can vanish at any time. That's fine for a cache.

import { judge } from "./relevance/keyword.js";

// videoId + topic -> verdict, so a title is only judged once per topic.
const cache = new Map();

chrome.runtime.onMessage.addListener((message, sender, sendResponse) => {
  if (message?.type !== "judge") return false;

  handleJudge(message.items).then(sendResponse);
  return true; // tells Chrome we'll call sendResponse later (async)
});

async function handleJudge(items) {
  const { session } = await chrome.storage.local.get("session");
  if (!session?.active) return { active: false, verdicts: {} };

  const verdicts = {};
  for (const { id, title } of items) {
    const key = `${session.topic}|${(session.keywords || []).join(",")}|${id}`;
    if (!cache.has(key)) cache.set(key, judge(title, session));
    verdicts[id] = cache.get(key);
  }
  return { active: true, verdicts };
}
