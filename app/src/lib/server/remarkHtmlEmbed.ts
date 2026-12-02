import type { Root } from "mdast";

const EMBED_LINE = /^html>\s*([\w-]+)\s*$/;

export type HtmlEmbedOptions = {
  embeds: Record<string, string>;
  locale?: string;
};

export const resolveHtmlEmbed = (
  name: string,
  { embeds, locale }: HtmlEmbedOptions,
): string => {
  const html =
    (locale && locale !== "ja" ? embeds[`${name}.${locale}`] : undefined) ??
    embeds[name];
  if (html === undefined) {
    throw new Error(
      `html> ${name}: contents/embeds/${name}.html が見つかりません`,
    );
  }
  return html;
};

export default function remarkHtmlEmbed(options: HtmlEmbedOptions) {
  return (tree: Root) => {
    tree.children = tree.children.map((node) => {
      if (node.type !== "paragraph" || node.children.length !== 1) return node;
      const [child] = node.children;
      if (child.type !== "text") return node;
      const match = EMBED_LINE.exec(child.value);
      if (match === null) return node;
      return { type: "html", value: resolveHtmlEmbed(match[1], options) };
    });
  };
}
