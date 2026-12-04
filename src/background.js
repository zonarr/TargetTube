// Service worker: the extension's coordinator.
//
// It has no page of its own. Chrome starts it when a message arrives and puts
// it to sleep after about 30 seconds of quiet, so anything kept in variables
// here (like the cache below) can vanish at any time. That's fine for a cache.

import { judge } from "./relevance/keyword.js";
import { expandFromTitles } from "./relevance/expand.js";

// videoId + topic -> verdict, so a title is only judged once per topic.
const cache = new Map();

chrome.runtime.onMessage.addListener((message, sender, sendResponse) => {
  if (message?.type === "judge") {
    handleJudge(message.items).then(sendResponse);
    return true; // tells Chrome we'll call sendResponse later (async)
  }
  if (message?.type === "startFromSearch") {
    startFromSearch(message.query, message.titles).then(sendResponse);
    return true;
  }
  return false;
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

/**
 * Start a session from a YouTube search: the query becomes the topic and
 * words that repeat across the top results' titles become the related words.
 * A running session is never replaced, so searching can't switch the topic.
 */
async function startFromSearch(query, titles) {
  const { session } = await chrome.storage.local.get("session");
  if (session?.active) return { started: false, session };

  const topic = query.trim();
  if (!topic) return { started: false };
  const keywords = expandFromTitles(topic, titles || []);
  const next = { active: true, topic, keywords, source: "search", startedAt: Date.now() };
  await chrome.storage.local.set({ session: next });
  return { started: true, session: next };
}
