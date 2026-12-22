import { mkdir, access } from "node:fs/promises";
import { homedir } from "node:os";
import { basename, join } from "node:path";
import { pathToFileURL } from "node:url";

import { chromium } from "playwright-core";

// Use a dedicated profile. Never load a personal browser profile or export cookies.
const profile = join(homedir(), ".local/share/datsumi-publisher");
const dashboard = "https://marketplace.visualstudio.com/manage/publishers/philipp-manhart";

export async function marketplace(file, version, verifySession = false) {
  const login = !file && !verifySession;
  if (login) await mkdir(profile, { recursive: true, mode: 0o700 });
  else
    await access(profile).catch(() => {
      throw new Error("Run bun run marketplace:login first.");
    });
  const context = await chromium.launchPersistentContext(profile, {
    headless: !login,
    locale: "en-US",
    acceptDownloads: false,
    chromiumSandbox: true,
  });
  try {
    const page = context.pages()[0] ?? (await context.newPage());
    await page.goto(dashboard, { waitUntil: "domcontentloaded" });
    const row = page.getByRole("row").filter({ hasText: "Datsumi — SQL & NoSQL Database Client" });
    const menu = row.locator('button[aria-label="More Actions..."]');
    await menu.waitFor({ state: "attached", timeout: login ? 600000 : 45000 });
    function verifyPage() {
      if (page.url().split(/[?#]/)[0] !== dashboard) throw new Error("Unexpected publisher page");
    }
    verifyPage();
    if (!file) {
      console.log(login ? "Checking saved session…" : "Publisher login verified.");
      return;
    }
    await row.hover();
    await menu.click();
    await page.getByRole("menuitem", { name: "Update", exact: true }).click();
    verifyPage();
    await page.locator("input#file-upload").setInputFiles(file);
    await page.getByText(basename(file), { exact: false }).first().waitFor();
    verifyPage();
    await page.getByRole("button", { name: "Upload", exact: true }).click();
    await row.filter({ hasText: version }).waitFor({ timeout: 120000 });
    console.log("Marketplace dashboard shows", version);
  } finally {
    await context.close();
  }
}
if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  await marketplace();
  await marketplace(undefined, undefined, true);
}
