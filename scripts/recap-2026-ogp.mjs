// 2026 Recap の表紙を 1200×630 で撮影し、OGP 画像として保存する。
// 使い方: 開発サーバーを起動してから
//   node scripts/recap-2026-ogp.mjs [--base http://localhost:5173] [--channel chrome] [--draft]
// 人気記事や登壇の日付など未入力のデータがあると撮影しない。--draft を付けると確認用に撮影する。
// --channel chrome を付けると、Playwright のブラウザの代わりにインストール済みの Chrome で撮影する。
import path from "node:path";
import { chromium } from "playwright";

const root = path.resolve(import.meta.dirname, "..");
const outDir = path.join(root, "app/static/recap/2026");
const args = process.argv.slice(2);
const baseIndex = args.indexOf("--base");
const base = baseIndex >= 0 ? args[baseIndex + 1] : "http://localhost:5173";
const draft = args.includes("--draft");
const channelIndex = args.indexOf("--channel");
const channel = channelIndex >= 0 ? args[channelIndex + 1] : undefined;

const pages = [
  { locale: "ja", path: "/recap/2026/cover/" },
  { locale: "en", path: "/en/recap/2026/cover/" },
];

const browser = await chromium.launch({ channel });
try {
  // 紙の色はダークモードでも変わらないが、撮影は明るいテーマに揃える
  const context = await browser.newContext({
    viewport: { width: 1200, height: 630 },
    deviceScaleFactor: 1,
    colorScheme: "light",
  });
  const page = await context.newPage();

  for (const { locale, path: pagePath } of pages) {
    await page.goto(new URL(pagePath, base).href, { waitUntil: "networkidle" });
    await page.evaluate(() => document.fonts.ready);
    const cover = page.locator("[data-recap-cover]");
    const missing = (await cover.getAttribute("data-missing")) ?? "";

    if (missing !== "" && !draft) {
      console.error(
        `未入力のデータがあるため撮影しません: ${missing.split(",").join(", ")}`,
      );
      console.error("確認用に撮影するときは --draft を付けてください。");
      process.exitCode = 1;
      break;
    }

    const file = path.join(outDir, `ogp-${locale}.png`);
    await cover.screenshot({ path: file });
    console.log(`${draft ? "[draft] " : ""}${file}`);
  }
} finally {
  await browser.close();
}
