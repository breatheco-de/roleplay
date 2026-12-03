import { readdirSync, readFileSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";
import {
  findUnknownTemplateTokens,
  validateRoleplayPackage,
} from "../index.js";

const here = path.dirname(fileURLToPath(import.meta.url));
const repoRoot = path.resolve(here, "../../../../");
const fixturesDir = path.join(repoRoot, "packages/fixtures");
const esOverlayPath = path.join(
  repoRoot,
  "packages/player/src/i18n/content/packages.es.ts",
);

function collectStrings(value: unknown, out: string[] = []): string[] {
  if (typeof value === "string") out.push(value);
  else if (Array.isArray(value)) for (const v of value) collectStrings(v, out);
  else if (value && typeof value === "object") {
    for (const v of Object.values(value as Record<string, unknown>)) {
      collectStrings(v, out);
    }
  }
  return out;
}

describe("package template token scan", () => {
  it("fixtures only use allowlisted {{tokens}}", () => {
    const files = readdirSync(fixturesDir).filter(
      (f) => f.endsWith(".json") && f !== "package.json",
    );
    expect(files.length).toBeGreaterThan(0);
    const bad: string[] = [];
    for (const file of files) {
      const raw = readFileSync(path.join(fixturesDir, file), "utf8");
      const pkg = validateRoleplayPackage(JSON.parse(raw));
      for (const s of collectStrings(pkg)) {
        for (const hit of findUnknownTemplateTokens(s)) {
          bad.push(`${file}: ${hit.token} (${hit.context})`);
        }
      }
    }
    expect(bad).toEqual([]);
  });

  it("ES package overlays only use allowlisted {{tokens}}", () => {
    const src = readFileSync(esOverlayPath, "utf8");
    const bad = findUnknownTemplateTokens(src).map(
      (h) => `${h.token} (${h.context})`,
    );
    expect(bad).toEqual([]);
  });
});
