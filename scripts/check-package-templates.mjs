#!/usr/bin/env node
/**
 * Fail if fixtures or ES package overlays use unknown / malformed {{tokens}}.
 * Allowlist matches PACKAGE_TEMPLATE_TOKENS in roleplay-core.
 */
import { readdir, readFile } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";

const ALLOWED = new Set(["learnerName", "learnerFirstName", "npcName"]);
const BRACE_BLOCKS = /\{\{[^}]*\}\}/g;

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");

function findBadTokens(text, source) {
  const bad = [];
  let m;
  const re = new RegExp(BRACE_BLOCKS.source, "g");
  while ((m = re.exec(text)) !== null) {
    const block = m[0];
    const exact = /^\{\{([a-zA-Z][a-zA-Z0-9_]*)\}\}$/.exec(block);
    const name = exact?.[1];
    if (name && ALLOWED.has(name)) continue;
    bad.push({ source, token: name ?? block, at: m.index });
  }
  return bad;
}

function collectStrings(value, out = []) {
  if (typeof value === "string") out.push(value);
  else if (Array.isArray(value)) for (const v of value) collectStrings(v, out);
  else if (value && typeof value === "object") {
    for (const v of Object.values(value)) collectStrings(v, out);
  }
  return out;
}

async function main() {
  const errors = [];

  const fixturesDir = path.join(root, "packages/fixtures");
  const files = (await readdir(fixturesDir)).filter(
    (f) => f.endsWith(".json") && f !== "package.json",
  );
  for (const file of files) {
    const full = path.join(fixturesDir, file);
    const raw = await readFile(full, "utf8");
    let data;
    try {
      data = JSON.parse(raw);
    } catch (e) {
      errors.push(`${file}: invalid JSON (${e.message})`);
      continue;
    }
    for (const s of collectStrings(data)) {
      errors.push(
        ...findBadTokens(s, file).map(
          (b) => `${file}: unknown template token ${b.token}`,
        ),
      );
    }
  }

  const esPath = path.join(
    root,
    "packages/player/src/i18n/content/packages.es.ts",
  );
  const esSrc = await readFile(esPath, "utf8");
  errors.push(
    ...findBadTokens(esSrc, "packages.es.ts").map(
      (b) => `packages.es.ts: unknown template token ${b.token}`,
    ),
  );

  if (errors.length) {
    console.error("check:templates failed:\n" + errors.map((e) => `  - ${e}`).join("\n"));
    process.exit(1);
  }
  console.log(
    `check:templates ok (${files.length} fixtures + packages.es.ts)`,
  );
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
