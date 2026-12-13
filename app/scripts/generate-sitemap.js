// ビルド済みの HTML から sitemap.xml を生成する。
// 載せるのは検索結果に出したいページだけ:
// - canonical が別の URL を指すページ（未翻訳記事の /en/ 版など）は除く
// - noindex のページ、404、ページ送り（/page/N）は除く
import { readdir, readFile, writeFile } from "node:fs/promises";
import { join, relative, sep } from "node:path";

const [outDir = ".svelte-kit/cloudflare"] = process.argv.slice(2);
const domain = process.env.PUBLIC_BASE_URL?.replace(/\/$/, "");
if (!domain) {
  throw new Error("PUBLIC_BASE_URL が設定されていません");
}

const EXCLUDED_PATHS = [/^\/404$/, /\/page\/\d+$/];

const toPath = (file) => {
  const path = relative(outDir, file)
    .split(sep)
    .join("/")
    .replace(/\.html$/, "")
    .replace(/(^|\/)index$/, "");
  return `/${path}`.replace(/(.)\/$/, "$1");
};

const normalize = (url) => url.replace(/(https?:\/\/[^/]+.*?)\/$/, "$1");

const findHtmlFiles = async (dir) => {
  const entries = await readdir(dir, { withFileTypes: true, recursive: true });
  return entries
    .filter((entry) => entry.isFile() && entry.name.endsWith(".html"))
    .map((entry) => join(entry.parentPath, entry.name));
};

const escapeXml = (value) =>
  value.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");

const shouldInclude = async (file, url) => {
  const html = await readFile(file, "utf-8");
  if (/<meta name="robots" content="[^"]*noindex/.test(html)) {
    return false;
  }
  const canonical = html.match(/<link rel="canonical" href="([^"]+)"/)?.[1];
  return canonical === undefined || normalize(canonical) === normalize(url);
};

const files = await findHtmlFiles(outDir);
const urls = [];
for (const file of files) {
  const path = toPath(file);
  if (EXCLUDED_PATHS.some((pattern) => pattern.test(path))) continue;
  const url = path === "/" ? `${domain}/` : `${domain}${path}`;
  if (await shouldInclude(file, url)) {
    urls.push(url);
  }
}
urls.sort();

const xml = `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">
${urls.map((url) => `  <url><loc>${escapeXml(url)}</loc></url>`).join("\n")}
</urlset>
`;

await writeFile(join(outDir, "sitemap.xml"), xml);
console.log(`sitemap.xml: ${urls.length} URLs (${files.length} HTML files)`);
