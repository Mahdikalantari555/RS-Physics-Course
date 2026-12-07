import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import {
  validateCapacitorConfig,
  validateOfflineAssetContent,
} from "./build-android.mjs";

const repoRoot = resolve(dirname(fileURLToPath(import.meta.url)), "../..");

test("capacitor.config.json is valid for offline Android builds", () => {
  const raw = readFileSync(resolve(repoRoot, "capacitor.config.json"), "utf8");
  const config = JSON.parse(raw);
  assert.deepEqual(validateCapacitorConfig(config), []);
});

test("validateCapacitorConfig rejects remote server.url in offline mode", () => {
  const issues = validateCapacitorConfig({
    appId: "ir.rsphysics.course",
    appName: "Test",
    webDir: "course/.output/public",
    server: { androidScheme: "https", url: "https://example.com" },
  });
  assert.equal(issues.length, 1);
  assert.match(issues[0], /server\.url/);
});

test("validateOfflineAssetContent accepts self-hosted root assets", () => {
  const html = '<html><head><link rel="stylesheet" href="/assets/app.css"></head></html>';
  assert.deepEqual(validateOfflineAssetContent("index.html", html), []);
});

test("validateOfflineAssetContent flags GitHub Pages prefix in HTML", () => {
  const html = '<script src="/RS-Physics-Course/assets/main.js"></script>';
  const issues = validateOfflineAssetContent("index.html", html);
  assert.equal(issues.length, 1);
  assert.match(issues[0], /RS-Physics-Course/);
});

test("validateOfflineAssetContent flags external CDN URLs in HTML and CSS", () => {
  const css = '@import url("https://fonts.googleapis.com/css2?family=Vazirmatn");';
  const issues = validateOfflineAssetContent("assets/app.css", css);
  assert.equal(issues.length, 1);
  assert.match(issues[0], /external CDN/);
});

test("validateOfflineAssetContent flags Cloudflare analytics beacon in offline HTML", () => {
  const html =
    '<script type="module" src="https://static.cloudflareinsights.com/beacon.min.js"></script>';
  const issues = validateOfflineAssetContent("index.html", html);
  assert.equal(issues.length, 1);
  assert.match(issues[0], /external CDN/);
});
