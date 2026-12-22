import { execFileSync } from "node:child_process";
import { readFileSync } from "node:fs";
import { pathToFileURL } from "node:url";

export function newTag(lines, version) {
  if (!/^\d+\.\d+\.\d+$/.test(version)) return;
  const ref = "refs/tags/v" + version;
  for (const line of lines.trim().split("\n")) {
    const [local, object, remote, old] = line.split(" ");
    if (
      local === ref &&
      remote === ref &&
      /^0{40}$/.test(old) &&
      /^[a-f0-9]{40}$/.test(object) &&
      !/^0+$/.test(object)
    )
      return "v" + version;
  }
}
export function git(...args) {
  return execFileSync("git", args, { encoding: "utf8" }).trim();
}
export function checkSource(tag, head) {
  if (!/^v\d+\.\d+\.\d+$/.test(tag) || !/^([a-f0-9]{40})$/.test(head))
    throw new Error("Invalid release ref");
  const manifest = JSON.parse(readFileSync("apps/extension/package.json", "utf8"));
  if (
    manifest.name !== "datsumi" ||
    manifest.publisher !== "philipp-manhart" ||
    tag !== "v" + manifest.version ||
    manifest.preview
  )
    throw new Error("Expected a matching stable Datsumi version");
  if (
    git("branch", "--show-current") !== "main" ||
    git("rev-parse", "HEAD") !== head ||
    git("rev-parse", "refs/tags/" + tag + "^{commit}") !== head ||
    git("status", "--porcelain")
  )
    throw new Error("Push the version tag from a clean main branch at the tagged commit.");
}
if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const tag = newTag(
    readFileSync(0, "utf8"),
    JSON.parse(readFileSync("apps/extension/package.json", "utf8")).version,
  );
  if (tag) {
    checkSource(tag, git("rev-parse", "HEAD"));
    console.log(tag);
  }
}
