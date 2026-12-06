/**
 * Capture real product screenshots for the marketing site.
 *
 * Uses the app's built-in demo preview routes (`/landing-capture/<variant>`),
 * which seed representative demo trades client-side and require NO login — so
 * no real credentials are ever read or guessed.
 *
 * Output: public/screenshots/*.png + manifest.json
 *
 * Config (all optional, read from env / .env.local):
 *   BASE_URL        dev server origin (default http://localhost:3000)
 *   SHARE_TRADE_SECRET or NEXT_PUBLIC_SUPABASE_ANON_KEY  (for the share card token)
 */
import { createHmac } from "node:crypto";
import { existsSync, mkdirSync, readFileSync, statSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { chromium, type Browser, type Page } from "playwright";

const ROOT = process.cwd();
const OUT_DIR = join(ROOT, "public", "screenshots");

/** Minimal .env.local loader (no extra deps). */
function loadEnvLocal() {
  const envPath = join(ROOT, ".env.local");
  if (!existsSync(envPath)) return;
  for (const raw of readFileSync(envPath, "utf8").split("\n")) {
    const line = raw.trim();
    if (!line || line.startsWith("#")) continue;
    const eq = line.indexOf("=");
    if (eq === -1) continue;
    const key = line.slice(0, eq).trim();
    let val = line.slice(eq + 1).trim();
    if (
      (val.startsWith('"') && val.endsWith('"')) ||
      (val.startsWith("'") && val.endsWith("'"))
    ) {
      val = val.slice(1, -1);
    }
    if (!(key in process.env)) process.env[key] = val;
  }
}

loadEnvLocal();

const BASE_URL = (process.env.BASE_URL || "http://localhost:3000").replace(/\/$/, "");
const DESKTOP = { width: 1440, height: 900 };
const MOBILE = { width: 390, height: 844 };

type Shot = { name: string; width: number; height: number };

function base64url(buf: Buffer): string {
  return buf.toString("base64").replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
}

/** Mirror of src/lib/share-trade.ts createShareTradeToken (HMAC-SHA256). */
function createShareTradeToken(): string {
  const payload = {
    v: 1 as const,
    ticker: "TATAMOTORS",
    direction: "Long",
    entryPrice: 920.5,
    exitPrice: 1012.3,
    roi: 9.97,
    pnl: 9180,
    holdTimeHours: 168,
    outcome: "Win",
    strategy: "Breakout",
    plannedRisk: 4500,
  };
  const secret =
    process.env.SHARE_TRADE_SECRET ||
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY ||
    "dev-only-share-trade-secret";
  const body = base64url(Buffer.from(JSON.stringify(payload), "utf8"));
  const sig = base64url(createHmac("sha256", secret).update(body).digest());
  return `${body}.${sig}`;
}

async function settle(page: Page, ms = 1200) {
  await page.waitForLoadState("networkidle").catch(() => {});
  await page.waitForTimeout(ms);
}

async function captureCaptureRoute(
  browser: Browser,
  variant: string,
  fileName: string,
  viewport: { width: number; height: number }
): Promise<Shot> {
  const context = await browser.newContext({
    viewport,
    deviceScaleFactor: 2,
    colorScheme: "dark",
    reducedMotion: "reduce",
  });
  const page = await context.newPage();
  const url = `${BASE_URL}/landing-capture/${variant}`;
  const res = await page.goto(url, { waitUntil: "domcontentloaded", timeout: 60000 });
  if (!res || !res.ok()) {
    await context.close();
    throw new Error(`${variant}: ${url} returned ${res ? res.status() : "no response"}`);
  }
  // Wait for the seeded app shell to render.
  await page.waitForSelector("#app-scroll-main", { timeout: 30000 });
  await settle(page);
  const outPath = join(OUT_DIR, fileName);
  await page.screenshot({ path: outPath });
  await context.close();
  return { name: fileName, width: viewport.width, height: viewport.height };
}

async function captureOptionsJournal(browser: Browser): Promise<Shot> {
  const context = await browser.newContext({
    viewport: { width: 1440, height: 980 },
    deviceScaleFactor: 2,
    colorScheme: "dark",
    reducedMotion: "reduce",
  });
  const page = await context.newPage();
  const url = `${BASE_URL}/landing-capture/options-journal`;
  const res = await page.goto(url, { waitUntil: "domcontentloaded", timeout: 60000 });
  if (!res || !res.ok()) {
    await context.close();
    throw new Error(`options-journal: ${url} returned ${res ? res.status() : "no response"}`);
  }
  await page.waitForSelector("#app-scroll-main", { timeout: 30000 });
  await settle(page, 1500);
  await page.getByText("TITAN", { exact: true }).first().click();
  await page.getByText("You can lose").first().waitFor({ timeout: 15000 });
  await page.getByText("You can lose").first().scrollIntoViewIfNeeded();
  await settle(page, 800);
  const outPath = join(OUT_DIR, "options-journal.png");
  await page.locator("#app-scroll-main").screenshot({ path: outPath });
  await context.close();
  return { name: "options-journal.png", width: 1440, height: 980 };
}

async function captureShareCard(browser: Browser): Promise<Shot> {
  const context = await browser.newContext({
    viewport: DESKTOP,
    deviceScaleFactor: 2,
    colorScheme: "dark",
    reducedMotion: "reduce",
  });
  const page = await context.newPage();
  const token = createShareTradeToken();
  const url = `${BASE_URL}/share/${encodeURIComponent(token)}`;
  const res = await page.goto(url, { waitUntil: "domcontentloaded", timeout: 60000 });
  if (!res || !res.ok()) {
    await context.close();
    throw new Error(`share-card: ${url} returned ${res ? res.status() : "no response"}`);
  }
  const img = page.locator("img[alt*='share card']");
  await img.waitFor({ state: "visible", timeout: 30000 });
  await settle(page, 800);
  const outPath = join(OUT_DIR, "share-card.png");
  await img.screenshot({ path: outPath });
  const box = await img.boundingBox();
  await context.close();
  return {
    name: "share-card.png",
    width: Math.round(box?.width ?? 0) * 2,
    height: Math.round(box?.height ?? 0) * 2,
  };
}

async function main() {
  mkdirSync(OUT_DIR, { recursive: true });

  const browser = await chromium.launch();
  const shots: Shot[] = [];
  const failures: string[] = [];

  const jobs: Array<() => Promise<Shot>> = [
    () => captureCaptureRoute(browser, "dashboard", "dashboard.png", DESKTOP),
    () => captureCaptureRoute(browser, "journal", "journal.png", DESKTOP),
    () => captureCaptureRoute(browser, "analytics", "analytics.png", DESKTOP),
    () => captureCaptureRoute(browser, "calendar", "calendar.png", DESKTOP),
    () => captureOptionsJournal(browser),
    () => captureCaptureRoute(browser, "dashboard", "dashboard-mobile.png", MOBILE),
    () => captureShareCard(browser),
  ];

  for (const job of jobs) {
    try {
      const shot = await job();
      shots.push(shot);
      console.log(`✓ ${shot.name}`);
    } catch (err) {
      const msg = err instanceof Error ? err.message : String(err);
      failures.push(msg);
      console.error(`✗ ${msg}`);
    }
  }

  await browser.close();

  // Verify files exist and are non-empty.
  for (const shot of shots) {
    const p = join(OUT_DIR, shot.name);
    const size = existsSync(p) ? statSync(p).size : 0;
    if (size === 0) failures.push(`${shot.name}: file missing or empty`);
    else console.log(`  ${shot.name} — ${size} bytes`);
  }

  writeFileSync(
    join(OUT_DIR, "manifest.json"),
    JSON.stringify({ baseUrl: BASE_URL, generatedAt: new Date().toISOString(), screenshots: shots }, null, 2)
  );

  if (failures.length > 0) {
    console.error(`\n${failures.length} capture issue(s):`);
    for (const f of failures) console.error(` - ${f}`);
    process.exitCode = 1;
  } else {
    console.log(`\nAll ${shots.length} screenshots captured to public/screenshots/`);
  }
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
