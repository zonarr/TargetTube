// Stand-in relevance judge: simple keyword matching.
//
// This is a placeholder so the whole pipeline (popup -> storage -> content
// script -> service worker -> verdicts) can be built and tested end to end.
// The next step replaces it with an on-device embedding model, keeping the
// same function shape: judge(title, session) -> { verdict, score }.

/** Lowercase and normalize so "Ｎｅｔｗｏｒｋ" and "network" compare equal. */
export function normalize(text) {
  return text.normalize("NFKC").toLowerCase();
}

/** Turn "computer networks" + ["TCP/IP", "routers"] into a list of terms. */
export function termsFor(session) {
  const raw = [session.topic, ...(session.keywords || [])];
  const terms = new Set();
  for (const phrase of raw) {
    for (const word of normalize(phrase).split(/[\s,]+/)) {
      if (word.length >= 2) terms.add(stem(word));
    }
  }
  return [...terms];
}

/**
 * Very rough stemming: "networks" and "networking" both become "network".
 * Short words are left alone so acronyms like "DNS" don't turn into "dn".
 */
export function stem(word) {
  if (word.length <= 4) return word;
  return word.replace(/(ing|es|s)$/u, "");
}

/**
 * Score one title against the session.
 * - "show": a related word the user typed appears, or two or more topic words
 * - "dim":  exactly one topic word appears
 * - "hide": nothing matches
 */
export function judge(title, session) {
  const text = normalize(title);
  const topicTerms = termsFor({ topic: session.topic });
  const extraTerms = termsFor({ topic: "", keywords: session.keywords });

  const hits = (terms) => terms.filter((t) => text.includes(t));
  const topicHits = hits(topicTerms);
  const extraHits = hits(extraTerms);

  let verdict = "hide";
  if (extraHits.length > 0 || topicHits.length >= 2) verdict = "show";
  else if (topicHits.length === 1) verdict = "dim";

  const total = topicTerms.length + extraTerms.length || 1;
  const score = (topicHits.length + extraHits.length) / total;
  return { verdict, score, matched: [...topicHits, ...extraHits] };
}
