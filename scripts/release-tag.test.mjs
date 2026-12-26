import { expect, test } from "vitest";

import { newTag } from "./release-tag.mjs";
const ref = "refs/tags/v1.2.3";
const zero = "0".repeat(40);
const sha = "a".repeat(40);
const push = [ref, sha, ref, zero].join(" ");
test("detects a new matching tag alongside a branch push", () => {
  expect(
    newTag("refs/heads/main " + sha + " refs/heads/main " + zero + "\n" + push + "\n", "1.2.3"),
  ).toBe("v1.2.3");
});
test("ignores branches, deletes, replacements and unrelated tags", () => {
  for (const line of [
    "",
    push.replaceAll(ref, "refs/heads/main"),
    push.replace(sha, zero),
    push.replace(zero, sha),
    push.replace(ref, "HEAD"),
    push.replaceAll("1.2.3", "1.2.4"),
  ])
    expect(newTag(line, "1.2.3")).toBeUndefined();
  expect(newTag(push, "1.2.3-beta")).toBeUndefined();
});
