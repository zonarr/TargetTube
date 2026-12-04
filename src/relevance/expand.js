// Topic expansion from search results ("pseudo-relevance feedback").
//
// When you start a session from a YouTube search, YouTube has already found
// videos about your topic. Words that keep appearing across the titles of the
// top results are very likely related to the topic, so they become the
// session's related words. Nothing leaves the browser.

import { normalize, stem } from "./keyword.js";

// Common words that appear everywhere and say nothing about a topic.
const STOPWORDS = new Set(`
a an the and or but of in on at to for from with by about as into is are was
were be been it its this that these those you your we our they their i my me
how what why when where who which vs versus explained explain tutorial
tutorials course full beginner beginners part ep episode video videos
minute minutes min hour hours learn learning guide intro introduction basic
basics easy best new free complete step 2024 2025 2026 2027 official
`.trim().split(/\s+/));

const segmenter = new Intl.Segmenter(undefined, { granularity: "word" });

/** Split a title into words. Intl.Segmenter also splits Thai, which has no spaces. */
export function words(text) {
  return [...segmenter.segment(normalize(text))]
    .filter((s) => s.isWordLike)
    .map((s) => s.segment);
}

/**
 * Pick related words from result titles.
 * A word counts once per title, must appear in at least `minTitles` titles,
 * and can't be a stopword, a number, a very short English word (like "ip",
 * which would match inside "tips"), or a word already in the query.
 */
export function expandFromTitles(query, titles, { max = 8, minTitles = 2 } = {}) {
  const queryStems = new Set(words(query).map(stem));
  const counts = new Map(); // stem -> { word, titles }

  for (const title of titles) {
    const seen = new Set();
    for (const word of words(title)) {
      const s = stem(word);
      if (seen.has(s)) continue;
      seen.add(s);
      if (/^\d+$/.test(word) || (/^[a-z]+$/.test(word) && word.length < 3)) continue;
      if (STOPWORDS.has(word) || queryStems.has(s)) continue;
      const entry = counts.get(s) || { word, titles: 0 };
      entry.titles += 1;
      counts.set(s, entry);
    }
  }

  return [...counts.values()]
    .filter((e) => e.titles >= minTitles)
    .sort((a, b) => b.titles - a.titles || a.word.localeCompare(b.word))
    .slice(0, max)
    .map((e) => e.word);
}
