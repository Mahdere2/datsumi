import { mkdtemp, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { DatabaseSync } from "node:sqlite";

import { it, expect } from "vitest";

import { createSample, sampleQuery } from "./sample";
it("creates linked sample data once without replacing edits", async () => {
  const dir = await mkdtemp(join(tmpdir(), "datsumi-sample-"));
  try {
    const path = await createSample(dir);
    await expect(createSample(dir)).rejects.toMatchObject({ code: "EEXIST" });
    const db = new DatabaseSync(path, { readOnly: true });
    try {
      expect(db.prepare(sampleQuery).all()[0]).toMatchObject({
        name: "Ada",
        orders: 2,
        revenue: 144.5,
      });
    } finally {
      db.close();
    }
  } finally {
    await rm(dir, { recursive: true, force: true });
  }
});
