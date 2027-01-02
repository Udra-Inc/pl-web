// Which code may import which (W6 D66, D90). Run by `npm run lint` at the root and in CI; fails on the first list of breaks.
//
//   apps/app, apps/pay  ->  packages/ui  ->  packages/shared
//
// - The two apps never import each other: a bug on a payer page can't run where approvers sign.
// - packages/ui is looks only: no wallet, chain or API library, and its atoms never use its molecules.
// - packages/shared is plain TypeScript: no React, no packages/ui.
// Relative paths are resolved, so "../../other-app/x" is caught too.
import { existsSync, readdirSync, readFileSync, statSync } from "node:fs";
import { dirname, join, relative, resolve, sep } from "node:path";

const ROOT = resolve(dirname(new URL(import.meta.url).pathname), "..");
const APPS = readdirSync(join(ROOT, "apps"));
const SKIP = new Set(["node_modules", ".next", "test-results", "playwright-report"]);
const IMPORT =
  /(?:import|export)\s[^"']*?from\s*["']([^"']+)["']|import\s*["']([^"']+)["']|import\(\s*["']([^"']+)["']\s*\)|require\(\s*["']([^"']+)["']\s*\)/g;

const shared = join(ROOT, "packages", "shared");
const ui = join(ROOT, "packages", "ui");
const isPackage = (spec, name) => spec === name || spec.startsWith(`${name}/`);
const isAnyOf = (spec, names) => names.some((name) => isPackage(spec, name));
const isInside = (path, folder) => path.startsWith(folder + sep);

function* files(dir) {
  for (const name of readdirSync(dir)) {
    if (SKIP.has(name)) continue;
    const path = join(dir, name);
    if (statSync(path).isDirectory()) yield* files(path);
    else if (/\.(m?[jt]sx?)$/.test(name)) yield path;
  }
}

/** `target`: the file a relative import points at, or undefined for a package import. Returns why it isn't allowed. */
const RULES = [
  ...APPS.map((app) => ({
    folder: join(ROOT, "apps", app),
    problem(spec, target) {
      if (target && ![join(ROOT, "apps", app), shared, ui].some((folder) => isInside(target, folder))) return "leaves its app";
      if (
        isAnyOf(
          spec,
          APPS.filter((other) => other !== app).map((other) => `@tpl/${other}`),
        )
      )
        return "imports the other app";
    },
  })),
  {
    folder: ui,
    problem(spec, target, file) {
      if (target && !isInside(target, ui)) return "leaves packages/ui";
      if (isAnyOf(spec, ["wagmi", "@wagmi", "viem", "@reown", "@tanstack", "next", ...APPS.map((app) => `@tpl/${app}`)]))
        return "packages/ui is looks only";
      const atoms = join(ui, "src", "atoms");
      if (isInside(file, atoms) && (isPackage(spec, "@tpl/ui") || (target && !isInside(target, atoms)))) return "an atom uses only other atoms";
      if (target === atoms) return "inside packages/ui, import the atom's own file";
    },
  },
  {
    folder: shared,
    problem(spec, target) {
      if (target && !isInside(target, shared)) return "leaves packages/shared";
      if (isAnyOf(spec, ["react", "react-dom", "next", "@tpl/ui", ...APPS.map((app) => `@tpl/${app}`)])) return "packages/shared has no screens";
    },
  },
];

const problems = [];
for (const { folder, problem } of RULES) {
  if (!existsSync(folder)) throw new Error(`check-boundaries: ${relative(ROOT, folder)} is missing`);
  for (const file of files(folder)) {
    for (const match of readFileSync(file, "utf8").matchAll(IMPORT)) {
      const spec = match[1] ?? match[2] ?? match[3] ?? match[4];
      const why = problem(spec, spec.startsWith(".") ? resolve(dirname(file), spec) : undefined, file);
      if (why) problems.push(`${relative(ROOT, file)}: "${spec}" (${why})`);
    }
  }
}
if (problems.length > 0) {
  console.error("Imports that break the rules at the top of scripts/check-boundaries.mjs (D66, D90):\n  " + problems.join("\n  "));
  process.exit(1);
}
console.log(`check-boundaries: OK (${APPS.join(", ")}, packages/ui, packages/shared)`);
