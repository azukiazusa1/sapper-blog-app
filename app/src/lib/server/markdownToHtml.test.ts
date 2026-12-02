import { describe, expect, it } from "vitest";
import { markdownToHtml } from "./markdownToHtml";
import { resolveHtmlEmbed } from "./remarkHtmlEmbed";

describe("html> 記法", () => {
  it("contents/embeds の HTML を段落の代わりにそのまま埋め込む", async () => {
    const { html } = await markdownToHtml(
      "前の段落\n\nhtml> elm-architecture\n\n後の段落\n",
    );
    expect(html).toContain('<figure class="elm-arch">');
    expect(html).not.toContain("html&#x3E; elm-architecture");
    expect(html).toMatch(/<\/figure>\s*<p>後の段落<\/p>/);
  });

  it("文中の html> は記法として扱わない", async () => {
    const { html } = await markdownToHtml(
      "説明の html> elm-architecture です\n",
    );
    expect(html).not.toContain("<figure");
  });

  it("存在しない名前はビルドを失敗させる", async () => {
    await expect(markdownToHtml("html> not-found\n")).rejects.toThrow(
      "contents/embeds/not-found.html",
    );
  });

  it("英語ページでは .en.html を優先し、なければ日本語版を使う", () => {
    const embeds = { diagram: "ja", "diagram.en": "en", "only-ja": "ja" };
    expect(resolveHtmlEmbed("diagram", { embeds, locale: "en" })).toBe("en");
    expect(resolveHtmlEmbed("diagram", { embeds, locale: "ja" })).toBe("ja");
    expect(resolveHtmlEmbed("only-ja", { embeds, locale: "en" })).toBe("ja");
  });
});
