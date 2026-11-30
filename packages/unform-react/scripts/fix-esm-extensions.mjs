#!/usr/bin/env node
/**
 * Post-build step for the Unform packages.
 *
 * The TypeScript sources use extensionless relative imports so they resolve
 * unchanged under the host app's `moduleResolution: "bundler"` path aliases.
 * Plain Node ESM requires fully specified paths, so after `tsc` emits `dist/`
 * this script rewrites relative specifiers in .js and .d.ts files:
 *   "./protocol"  -> "./protocol.js"
 *   "./renderers" -> "./renderers/index.js" (directory imports)
 *
 * Usage: node fix-esm-extensions.mjs <distDir>
 */
import { existsSync, readdirSync, readFileSync, statSync, writeFileSync } from "node:fs";
import path from "node:path";

const distDir = path.resolve(process.argv[2] ?? "dist");
if (!existsSync(distDir)) {
  console.error(`fix-esm-extensions: ${distDir} does not exist`);
  process.exit(1);
}

const SPECIFIER = /(\bfrom\s*|\bimport\s*\(\s*|\bimport\s+)(["'])(\.{1,2}\/[^"']*)\2/g;

function walk(dir) {
  return readdirSync(dir).flatMap((name) => {
    const full = path.join(dir, name);
    return statSync(full).isDirectory() ? walk(full) : [full];
  });
}

function fixSpecifier(file, spec) {
  if (/\.(m?js|cjs|json)$/.test(spec)) return spec;
  const isDts = file.endsWith(".d.ts");
  const target = path.resolve(path.dirname(file), spec);
  const fileExt = isDts ? ".d.ts" : ".js";
  if (existsSync(target + fileExt)) return `${spec}.js`;
  if (existsSync(path.join(target, `index${fileExt}`))) return `${spec}/index.js`;
  throw new Error(`fix-esm-extensions: cannot resolve "${spec}" from ${file}`);
}

let changed = 0;
for (const file of walk(distDir)) {
  if (!file.endsWith(".js") && !file.endsWith(".d.ts")) continue;
  const src = readFileSync(file, "utf8");
  const out = src.replace(SPECIFIER, (_m, lead, quote, spec) => `${lead}${quote}${fixSpecifier(file, spec)}${quote}`);
  if (out !== src) {
    writeFileSync(file, out);
    changed++;
  }
}
console.log(`fix-esm-extensions: updated ${changed} file(s) in ${path.relative(process.cwd(), distDir) || "."}`);
