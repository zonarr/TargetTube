import { test } from "node:test";
import assert from "node:assert/strict";
import { expandFromTitles, words } from "../src/relevance/expand.js";

const titles = [
  "Computer Networks full course for beginners | TCP/IP, OSI, Subnetting",
  "TCP/IP model explained | OSI vs TCP/IP",
  "Subnetting in 10 minutes – CCNA",
  "How routers and switches work | CCNA basics",
  "DNS explained: how the internet finds websites (routers, IP)",
];

test("words splits Thai titles without spaces", () => {
  assert.ok(words("สอน Computer Network เบื้องต้น").includes("สอน"));
});

test("keeps words that repeat across titles", () => {
  const related = expandFromTitles("computer networks", titles);
  for (const w of ["tcp", "osi", "subnetting", "ccna", "routers"]) {
    assert.ok(related.includes(w), `${w} missing from ${related}`);
  }
});

test("drops query words, stopwords and one-off words", () => {
  const related = expandFromTitles("computer networks", titles);
  for (const w of ["computer", "networks", "explained", "how", "dns", "ip"]) {
    assert.ok(!related.includes(w), `${w} should not be in ${related}`);
  }
});

test("caps the number of related words", () => {
  assert.ok(expandFromTitles("computer networks", titles, { max: 3 }).length <= 3);
});
