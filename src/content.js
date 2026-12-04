// Content script: runs inside every youtube.com tab.
//
// Job: find video cards on the page, ask the service worker whether each one
// fits the focus topic, then hide or dim the ones that don't.
//
// YouTube is a "single-page app": clicking around and scrolling adds new
// cards without reloading the page, and YouTube even reuses old card
// elements for new videos. So we keep watching the page and re-check a card
// whenever the video inside it changes.

(() => {
  // The different kinds of video cards YouTube uses.
  const CARD_SELECTOR = [
    "ytd-rich-item-renderer",     // home feed
    "ytd-video-renderer",         // search results
    "ytd-compact-video-renderer", // sidebar "Up next" (older layout)
    "ytd-grid-video-renderer",    // channel pages
    "yt-lockup-view-model",       // newer layout, used in sidebar and home
  ].join(",");

  const TITLE_SELECTOR = [
    "#video-title",
    ".yt-lockup-metadata-view-model__title",
    "h3 a",
  ].join(",");

  let session = null; // the saved focus session, or null
  let scanTimer = null;

  /** Read the video id and title out of one card, or null if it isn't a regular video. */
  function readCard(card) {
    const link = card.querySelector('a[href*="/watch?v="]');
    if (!link) return null; // Shorts, ads, playlists: left alone in the MVP
    const id = new URL(link.href, location.origin).searchParams.get("v");
    const titleEl = card.querySelector(TITLE_SELECTOR);
    const title = (titleEl?.getAttribute("title") || titleEl?.textContent || link.getAttribute("aria-label") || "").trim();
    if (!id || !title) return null;
    return { id, title };
  }

  /** All cards on the page, skipping cards nested inside another card. */
  function findCards() {
    return [...document.querySelectorAll(CARD_SELECTOR)].filter(
      (el) => !el.parentElement?.closest(CARD_SELECTOR)
    );
  }

  function applyVerdict(card, verdict) {
    card.classList.toggle("tt-hide", verdict === "hide");
    card.classList.toggle("tt-dim", verdict === "dim");
    card.dataset.ttVerdict = verdict;
  }

  function clearAll() {
    for (const card of document.querySelectorAll("[data-tt-id]")) {
      card.classList.remove("tt-hide", "tt-dim");
      delete card.dataset.ttId;
      delete card.dataset.ttVerdict;
    }
  }

  async function scan() {
    if (!session?.active) return;

    // Only cards we haven't judged yet, or whose video changed (recycled card).
    const pending = [];
    for (const card of findCards()) {
      const info = readCard(card);
      if (!info || card.dataset.ttId === info.id) continue;
      card.dataset.ttId = info.id;
      pending.push({ card, ...info });
    }
    if (pending.length === 0) return;

    let reply;
    try {
      reply = await chrome.runtime.sendMessage({
        type: "judge",
        items: pending.map(({ id, title }) => ({ id, title })),
      });
    } catch (err) {
      // Happens if the extension was reloaded while this tab stayed open.
      console.warn("[TargetTube] could not reach the service worker", err);
      pending.forEach(({ card }) => delete card.dataset.ttId);
      return;
    }
    if (!reply?.active) return;

    for (const { card, id } of pending) {
      // The card may have been reused for another video while we waited.
      if (card.dataset.ttId !== id) continue;
      const result = reply.verdicts[id];
      if (result) applyVerdict(card, result.verdict);
    }
  }

  // ---- Starting a session from YouTube's search bar ----

  const BUTTON_ID = "tt-focus-button";

  /** The search text on a results page, or "" on any other page. */
  function searchQuery() {
    if (location.pathname !== "/results") return "";
    return new URLSearchParams(location.search).get("search_query") || "";
  }

  /**
   * Show "🎯 Focus on this" next to the search bar on results pages, or
   * "🎯 Focusing: <topic>" while a session runs. Only touches the page when
   * something actually changed, because every change we make wakes our own
   * MutationObserver again.
   */
  function updateFocusButton() {
    const query = searchQuery();
    const active = Boolean(session?.active);
    let button = document.getElementById(BUTTON_ID);

    if (!query && !active) {
      button?.remove();
      return;
    }
    if (!button) {
      button = document.createElement("button");
      button.id = BUTTON_ID;
      button.type = "button";
      button.addEventListener("click", onFocusClick);
    }

    // Sit next to the search box if we can find it, otherwise float top-right.
    const anchor = document.querySelector("ytd-masthead #center");
    if (anchor && button.parentElement !== anchor) {
      button.classList.remove("tt-floating");
      anchor.appendChild(button);
    } else if (!anchor && !button.isConnected) {
      button.classList.add("tt-floating");
      document.body.appendChild(button);
    }

    const label = active ? `🎯 Focusing: ${session.topic}` : "🎯 Focus on this";
    if (button.textContent !== label) button.textContent = label;
    if (button.disabled !== active) button.disabled = active;
    button.title = active
      ? "Open the TargetTube popup to edit the related words or end the session"
      : `Start a focus session on “${query}”`;
  }

  /** Start a session: the query is the topic, the top results teach related words. */
  async function onFocusClick() {
    const query = searchQuery();
    if (!query || session?.active) return;
    const titles = findCards()
      .map(readCard)
      .filter(Boolean)
      .slice(0, 10)
      .map((info) => info.title);
    try {
      await chrome.runtime.sendMessage({ type: "startFromSearch", query, titles });
      // No need to do more here: the service worker saves the session, and
      // storage.onChanged below reloads it in every YouTube tab.
    } catch (err) {
      console.warn("[TargetTube] could not start a session", err);
    }
  }

  // ---- Scheduling ----

  /** Wait until the page stops changing for a moment, then update once. */
  function scheduleScan() {
    clearTimeout(scanTimer);
    scanTimer = setTimeout(() => {
      updateFocusButton();
      scan();
    }, 250);
  }

  async function loadSession() {
    ({ session } = await chrome.storage.local.get("session"));
    clearAll(); // topic may have changed, so judge everything again
    scheduleScan();
  }

  // 1. When the popup starts or stops a session, storage changes.
  chrome.storage.onChanged.addListener((changes, area) => {
    if (area === "local" && changes.session) loadSession();
  });

  // 2. When YouTube adds or swaps cards (scrolling, navigation).
  new MutationObserver(scheduleScan).observe(document.documentElement, {
    childList: true,
    subtree: true,
  });

  // 3. YouTube's own "finished navigating to a new page" event.
  document.addEventListener("yt-navigate-finish", scheduleScan);

  loadSession();
})();
