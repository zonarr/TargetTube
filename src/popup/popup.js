// Popup: the small window that opens when you click the toolbar icon.
// It only reads and writes the session in chrome.storage. The content script
// notices the change on its own (chrome.storage.onChanged), so the popup
// never has to talk to YouTube tabs directly.

const form = document.getElementById("form");
const topicInput = document.getElementById("topic");
const keywordsInput = document.getElementById("keywords");
const toggle = document.getElementById("toggle");
const status = document.getElementById("status");

function render(session) {
  const active = Boolean(session?.active);
  topicInput.value = session?.topic || "";
  keywordsInput.value = (session?.keywords || []).join(", ");
  topicInput.disabled = keywordsInput.disabled = active;
  toggle.textContent = active ? "Stop session" : "Start focus session";
  toggle.classList.toggle("stop", active);
  status.textContent = active ? `Focusing on “${session.topic}”.` : "";
}

form.addEventListener("submit", async (event) => {
  event.preventDefault();
  const { session } = await chrome.storage.local.get("session");

  if (session?.active) {
    await chrome.storage.local.set({ session: { ...session, active: false } });
  } else {
    const keywords = keywordsInput.value.split(",").map((w) => w.trim()).filter(Boolean);
    await chrome.storage.local.set({
      session: { active: true, topic: topicInput.value.trim(), keywords, startedAt: Date.now() },
    });
  }
  const { session: updated } = await chrome.storage.local.get("session");
  render(updated);
});

chrome.storage.local.get("session").then(({ session }) => render(session));
