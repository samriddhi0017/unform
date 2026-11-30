#!/usr/bin/env node
/**
 * Build @unform-ai/core and @unform-ai/react and pack them as tarballs into
 * .packs/ (tarballs are gitignored via *.tgz). Nothing is published.
 *
 * Usage: node scripts/pack-packages.mjs
 */
import { execFileSync } from "node:child_process";
import { mkdirSync, readdirSync, rmSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const outDir = path.join(root, ".packs");
const packages = ["packages/unform-core", "packages/unform-react"];
const npm = process.platform === "win32" ? "npm.cmd" : "npm";

function run(args) {
  console.log(`$ npm ${args.join(" ")}`);
  execFileSync(npm, args, { cwd: root, stdio: "inherit" });
}

rmSync(outDir, { recursive: true, force: true });
mkdirSync(outDir, { recursive: true });

for (const pkg of packages) run(["run", "build", "--workspace", pkg]);
for (const pkg of packages) run(["pack", "--workspace", pkg, "--pack-destination", outDir]);

const tarballs = readdirSync(outDir).filter((f) => f.endsWith(".tgz"));
console.log(`\nPacked ${tarballs.length} tarball(s) into ${path.relative(root, outDir)}/:`);
for (const t of tarballs) console.log(`  ${t}`);
