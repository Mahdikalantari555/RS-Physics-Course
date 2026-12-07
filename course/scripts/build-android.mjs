/**
 * Build the course as a self-contained static bundle for the offline
 * Capacitor Android APK (`https://localhost/`).
 *
 * Unlike `build-pages.mjs` (which prefixes assets with `/RS-Physics-Course/`
 * for GitHub Pages), Capacitor serves `course/.output/public` from the root
 * path `/`. This script removes any stale `.output/public` directory first so
 * prefixed GitHub Pages artifacts cannot leak into an Android build.
 */
import { existsSync } from "node:fs";
import { cp, readdir, readFile, rm } from "node:fs/promises";
import { spawnSync } from "node:child_process";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";

const EXTERNAL_CDN_RE = /https?:\/\/(?:fonts\.googleapis\.com|fonts\.gstatic\.com|cdn\.jsdelivr\.net|unpkg\.com|cdnjs\.cloudflare\.com|static\.cloudflareinsights\.com|cloud\.umami\.is)/i;
const PAGES_BASE_RE = /\/RS-Physics-Course\//;

/**
 * Validate a built HTML/CSS/JS text snippet for offline Android readiness.
 * Returns a list of human-readable issues (empty when clean).
 */
export function validateOfflineAssetContent(relPath, content) {
  const issues = [];
  if (relPath.endsWith(".html") && PAGES_BASE_RE.test(content)) {
    issues.push(`${relPath}: contains GitHub Pages prefix /RS-Physics-Course/`);
  }
  if ((relPath.endsWith(".html") || relPath.endsWith(".css")) && EXTERNAL_CDN_RE.test(content)) {
    issues.push(`${relPath}: references external CDN URL (would fail offline)`);
  }
  return issues;
}

/**
 * Validate `capacitor.config.json` object for offline Android builds.
 */
export function validateCapacitorConfig(config) {
  const issues = [];
  if (!config || typeof config !== "object") {
    return ["capacitor.config.json must be an object"];
  }
  if (!/^[a-z][a-z0-9_]*(\.[a-z][a-z0-9_]*)+$/i.test(String(config.appId ?? ""))) {
    issues.push(`Invalid appId: ${String(config.appId ?? "")}`);
  }
  if (!String(config.appName ?? "").trim()) {
    issues.push("appName must be non-empty");
  }
  if (config.webDir !== "course/.output/public") {
    issues.push(`Unexpected webDir: ${String(config.webDir ?? "")}`);
  }
  if (config.server?.url) {
    issues.push("server.url must not be set for an offline APK build");
  }
  if (config.server?.androidScheme !== "https") {
    issues.push("server.androidScheme should be 'https'");
  }
  return issues;
}

/**
 * Scan the built output directory for offline readiness issues.
 */
export async function validateOfflineOutputDir(dir, baseDir = dir) {
  const issues = [];
  for (const entry of await readdir(dir, { withFileTypes: true })) {
    const full = join(dir, entry.name);
    if (entry.isDirectory()) {
      issues.push(...(await validateOfflineOutputDir(full, baseDir)));
    } else if (entry.name.endsWith(".html") || entry.name.endsWith(".css")) {
      const rel = full.slice(baseDir.length + 1).replace(/\\/g, "/");
      const text = await readFile(full, "utf8");
      issues.push(...validateOfflineAssetContent(rel, text));
    }
  }
  return issues;
}

async function runBuild() {
  const courseRoot = resolve(dirname(fileURLToPath(import.meta.url)), "..");
  const publicDir = join(courseRoot, ".output/public");

  // Clean prior static output (e.g. GitHub Pages prefixed build).
  await rm(publicDir, { recursive: true, force: true });

  const viteBin = existsSync(join(courseRoot, "node_modules/vite/bin/vite.js"))
    ? join(courseRoot, "node_modules/vite/bin/vite.js")
    : join(courseRoot, "..", "node_modules/vite/bin/vite.js");

  const env = { ...process.env };
  delete env.VITE_BASE;
  env.NITRO_PRESET = "static";
  env.DISABLE_GROK_PWA = "1";
  env.VITE_AUTH_ENABLED = "false";
  env.VITE_DISABLE_ANALYTICS = "true";

  const result = spawnSync(process.execPath, [viteBin, "build"], {
    cwd: courseRoot,
    stdio: "inherit",
    env,
  });

  if (result.status !== 0) {
    console.error(`[build-android] vite build failed (exit ${result.status ?? "unknown"})`);
    process.exit(result.status ?? 1);
  }

  const indexPath = join(publicDir, "index.html");
  if (!existsSync(indexPath)) {
    console.error("[build-android] missing static output (.output/public/index.html)");
    process.exit(1);
  }

  // Provide 404.html copy of index.html for fallback parity.
  await cp(indexPath, join(publicDir, "404.html"));

  const issues = await validateOfflineOutputDir(publicDir);
  if (issues.length > 0) {
    console.error("[build-android] offline readiness check failed:");
    for (const issue of issues) console.error(`  - ${issue}`);
    process.exit(1);
  }

  console.log("[build-android] offline static bundle ready in course/.output/public");
}

if (process.argv[1] && import.meta.url === pathToFileURL(resolve(process.argv[1])).href) {
  await runBuild();
}
