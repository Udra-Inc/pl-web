// W6 (D66): the internal app and the pay app never import each other. Anything both need lives in @tpl/shared.
// Checks every import in apps/*/ (relative paths resolved, plus package names) and fails on one that leaves its app,
// except into packages/shared or node_modules. Run by `npm run lint` at the root and in CI.
import { readdirSync, readFileSync, statSync } from "node:fs";
import { dirname, join, relative, resolve, sep } from "node:path";

const ROOT = resolve(dirname(new URL(import.meta.url).pathname), "..");
const APPS = readdirSync(join(ROOT, "apps"));
const SKIP = new Set(["node_modules", ".next", "test-results", "playwright-report"]);
const IMPORT = /(?:import|export)\s[^"']*?from\s*["']([^"']+)["']|import\(\s*["']([^"']+)["']\s*\)|require\(\s*["']([^"']+)["']\s*\)/g;

function* files(dir) {
  for (const name of readdirSync(dir)) {
    if (SKIP.has(name)) continue;
    const path = join(dir, name);
    if (statSync(path).isDirectory()) yield* files(path);
    else if (/\.(m?[jt]sx?)$/.test(name)) yield path;
  }
}

const problems = [];
for (const app of APPS) {
  const appDir = join(ROOT, "apps", app);
  for (const file of files(appDir)) {
    for (const match of readFileSync(file, "utf8").matchAll(IMPORT)) {
      const spec = match[1] ?? match[2] ?? match[3];
      const otherApp = APPS.find((other) => other !== app && (spec === `@tpl/${other}` || spec.startsWith(`@tpl/${other}/`)));
      let outside = false;
      if (spec.startsWith(".")) {
        const target = resolve(dirname(file), spec);
        outside = !target.startsWith(appDir + sep) && !target.startsWith(join(ROOT, "packages", "shared") + sep);
      }
      if (otherApp || outside) problems.push(`${relative(ROOT, file)}: imports "${spec}"`);
    }
  }
}
if (problems.length > 0) {
  console.error("Imports that leave their app (put shared code in packages/shared, W6, D66):\n  " + problems.join("\n  "));
  process.exit(1);
}
console.log(`check-boundaries: OK (${APPS.join(", ")})`);
