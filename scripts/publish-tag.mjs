import { execFileSync, spawnSync } from "node:child_process";
import { createHash } from "node:crypto";
import { readFileSync, writeFileSync, readdirSync } from "node:fs";
import { resolve } from "node:path";
import { setTimeout as delay } from "node:timers/promises";

import { checkSource, git } from "./release-tag.mjs";

const [, , tag, head] = process.argv;
const repo = "Philipp-Manhart/datsumi";
const remote = "https://github.com/" + repo + ".git";
const app = resolve("apps/extension");

const run = (bin, args, cwd = process.cwd()) =>
  execFileSync(bin, args, { cwd, stdio: ["ignore", "inherit", "inherit"] });
function remoteMatches() {
  const refs = new Map(
    git("ls-remote", remote, "refs/heads/main", "refs/tags/" + tag, "refs/tags/" + tag + "^{}")
      .split("\n")
      .map((line) => line.split("\t").reverse()),
  );
  return (
    refs.get("refs/heads/main") === head &&
    refs.get("refs/tags/" + tag) === git("rev-parse", "refs/tags/" + tag) &&
    (refs.get("refs/tags/" + tag + "^{}") ?? refs.get("refs/tags/" + tag)) === head
  );
}
function assertReady() {
  checkSource(tag, head);
  if (!remoteMatches()) throw new Error("Remote tag or main changed. Stopping.");
}
checkSource(tag, head);
console.log(new Date().toISOString(), tag, head);
for (let attempt = 0; !remoteMatches(); attempt++) {
  if (attempt >= 30) throw new Error("GitHub did not confirm the push.");
  // oxlint-disable-next-line no-await-in-loop -- Git has no post-push hook.
  await delay(3000);
}
assertReady();
const version = tag.slice(1);
const notes = readFileSync(app + "/CHANGELOG.md", "utf8")
  .split(/^## /m)
  .slice(1)
  .find((section) => section.startsWith(version + " "))
  ?.split("\n")
  .slice(1)
  .join("\n")
  .trim();
if (!notes) throw new Error("Add the version to the changelog first.");
const releaseArgs = ["--repo", repo];
const getRelease = () =>
  spawnSync("gh", ["release", "view", tag, ...releaseArgs, "--json", "assets,isDraft"], {
    encoding: "utf8",
  });
const existing = getRelease();
if (!existing.status)
  throw new Error(
    "A GitHub release or draft already exists. Never replace published assets. Use the verified VSIX for a Marketplace retry.",
  );
if (!/release not found/i.test(existing.stderr)) throw new Error(existing.stderr);
process.env.DATSUMI_TEST_HEADLESS = "1";
run("bun", ["run", "release:check", "--linux-only"]);
assertReady();
const results = resolve("test-results");
const dir =
  results +
  "/release/" +
  readdirSync(results + "/release")
    .sort()
    .at(-1);
const report = JSON.parse(readFileSync(dir + "/report.json", "utf8"));
const file = "apps/extension/datsumi-" + version + ".vsix";
function verifyArtifact() {
  if (
    !report.localChecksPassed ||
    report.dirty ||
    report.commit !== head ||
    report.artifact.file !== file ||
    report.artifact.sha256 !== createHash("sha256").update(readFileSync(file)).digest("hex")
  )
    throw new Error("Release evidence does not match the tagged VSIX.");
}
verifyArtifact();
for (const step of report.steps)
  step.command = step.command
    .replaceAll(process.cwd(), "<repository>")
    .replaceAll(/\/tmp\/datsumi-release-[^/ ]+/g, "<temporary-directory>");
const publicReport = results + "/report.json";
writeFileSync(publicReport, JSON.stringify(report, null, 2) + "\n");
run("bun", ["run", "publication:check", "--tag", tag]);
const evidence = JSON.parse(readFileSync(results + "/publication.json", "utf8"));
if (
  evidence.commit !== head ||
  evidence.artifact.sha256 !== report.artifact.sha256 ||
  !evidence.checks.publicDocumentation ||
  !evidence.checks.privateSecurityReporting
)
  throw new Error("Check public documentation and private reporting.");
assertReady();
verifyArtifact();
run("gh", [
  "release",
  "create",
  tag,
  ...releaseArgs,
  "--verify-tag",
  "--title",
  "Datsumi " + version,
  "--notes",
  notes,
  file,
  file + ".sha256",
  publicReport,
  results + "/result-benchmark.json",
]);
const published = JSON.parse(getRelease().stdout);
if (
  published.isDraft ||
  !published.assets.some(
    (asset) =>
      asset.name === file.split("/").at(-1) && asset.digest === "sha256:" + report.artifact.sha256,
  )
)
  throw new Error("GitHub asset verification failed.");
console.log("GitHub release verified:", tag);
assertReady();
verifyArtifact();
const { marketplace } = await import("./marketplace.mjs");
await marketplace(resolve(file), version);
console.log("Marketplace submitted:", tag);
