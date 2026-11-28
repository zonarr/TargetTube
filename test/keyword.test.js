import { test } from "node:test";
import assert from "node:assert/strict";
import { judge, stem } from "../src/relevance/keyword.js";

const session = { topic: "computer networks", keywords: ["TCP", "router", "subnet"] };

test("stem folds plurals and -ing", () => {
  assert.equal(stem("networks"), "network");
  assert.equal(stem("networking"), "network");
});

test("short acronyms are not stemmed", () => {
  assert.equal(stem("dns"), "dns");
  assert.equal(judge("How DNS works", session).verdict, "hide");
  assert.equal(judge("How DNS works", { ...session, keywords: ["DNS"] }).verdict, "show");
});

test("related word -> show", () => {
  assert.equal(judge("TCP vs UDP explained in 5 minutes", session).verdict, "show");
  assert.equal(judge("Subnetting made easy – CCNA practice", session).verdict, "show");
});

test("both topic words -> show, including Thai titles with English words", () => {
  assert.equal(judge("สอน Computer Network เบื้องต้น EP.1", session).verdict, "show");
});

test("one topic word -> dim", () => {
  assert.equal(judge("Neural networks from scratch in Python", session).verdict, "dim");
});

test("nothing matches -> hide", () => {
  assert.equal(judge("I tried living on $1 for a week", session).verdict, "hide");
});
