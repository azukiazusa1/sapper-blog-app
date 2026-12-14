import { createReadStream } from "node:fs";
import contentful, { MetaLinkProps } from "contentful-management";
import { BetaAnalyticsDataClient } from "@google-analytics/data";
import slugify from "slugify";
import { Env } from "./env.ts";
import { searchRelatedArticles } from "./searchRelatedArticles.ts";
import {
  BlogPostSchema,
  isSelfAssessment,
  type BlogPost,
  type ContentfulBlogPost,
  type ContentfulTag,
  type FieldValue,
  type Locale,
  type PopularPost,
  type Thumbnail,
} from "./types";

type Cache = {
  tags?: ContentfulTag[];
  environment?: contentful.Environment;
  assets?: contentful.Asset[];
};

let cache: Cache = {};

const createClient = async () => {
  if (cache.environment) {
    return cache.environment;
  }
  const client = contentful.createClient({
    accessToken: Env.accessToken,
  });

  const space = await client.getSpace(Env.space);
  const environment = await space.getEnvironment(Env.environments);
  cache = {
    ...cache,
    environment,
  };
  return environment;
};

const fetchTags = async (): Promise<ContentfulTag[]> => {
  if (cache.tags) {
    return cache.tags;
  }
  const client = await createClient();

  const tags = await client.getEntries({
    content_type: "tag",
    limit: 500,
  });

  cache = {
    ...cache,
    tags: tags.items as unknown as ContentfulTag[],
  };

  return tags.items as unknown as ContentfulTag[];
};

const fetchAssets = async (): Promise<contentful.Asset[]> => {
  if (cache.assets) {
    return cache.assets;
  }

  const client = await createClient();

  let allAssets: contentful.Asset[] = [];
  let skip = 0;
  const limit = 1000;

  // eslint-disable-next-line no-constant-condition
  while (true) {
    const assets = await client.getAssets({
      limit,
      skip,
    });

    allAssets = [...allAssets, ...assets.items];

    // If we got less than the limit, we've reached the end
    if (assets.items.length < limit) {
      break;
    }

    skip += limit;
  }

  cache = {
    ...cache,
    assets: allAssets,
  };

  return allAssets;
};

/**
 * blogPost の article は 1 件あたり数十 KB ある。
 * limit: 1000 の単一リクエストは、原稿全体で CMA のレスポンス上限
 * (7340032B ≒ 7MiB) を超えて 400 になる。
 * 最大級の記事を 100 件集めても上限未満に収まる見積もりなので、このページサイズにする。
 * 全件は skip を進めて結合する。
 */
const BLOG_POST_PAGE_SIZE = 100;

const fetchBlogs = async (
  query: {
    "fields.createdAt[gte]"?: string;
    "fields.createdAt[lte]"?: string;
  } = {},
): Promise<ContentfulBlogPost[]> => {
  const client = await createClient();

  let allPosts: ContentfulBlogPost[] = [];
  let skip = 0;

  // eslint-disable-next-line no-constant-condition
  while (true) {
    const posts = await client.getEntries({
      content_type: "blogPost",
      // sys.createdAt は更新で動かないので、ページ途中の更新で取りこぼしにくい
      order: "sys.createdAt",
      limit: BLOG_POST_PAGE_SIZE,
      skip,
      ...query,
    });

    const items = posts.items as unknown as ContentfulBlogPost[];
    allPosts = [...allPosts, ...items];

    if (items.length < BLOG_POST_PAGE_SIZE) {
      break;
    }

    skip += BLOG_POST_PAGE_SIZE;
  }

  return allPosts;
};

const fetchBlogsByCreatedAt = async ({
  startDate,
  endDate,
}: {
  startDate: string;
  endDate: string;
}): Promise<ContentfulBlogPost[]> => {
  return fetchBlogs({
    "fields.createdAt[gte]": startDate,
    "fields.createdAt[lte]": endDate,
  });
};

const flattenField = <T>(field: FieldValue<T>, locale: Locale = "en-US"): T => {
  const value = field[locale];

  if (value === undefined) {
    throw new Error(`Field for locale ${locale} is not found`);
  }

  return value;
};

const flattenOptionalField = <T>(
  field: FieldValue<T> | undefined,
  locale: Locale = "en-US",
): T | undefined => {
  return field ? field[locale] : undefined;
};

/**
 * Contentful の Asset の ID を URL から取得する
 * Contentful の URL の形式は次の通り
 * https://images.ctfassets.net/{spaceId}/{assetId}/{token}{fileName}
 * なので、assetId は 3 番目のパスを取得すればよい
 * @param url Contentful の Asset の URL
 * @returns Contentful の Asset の ID
 */
const getAssetIdFromUrl = (url: string): string => {
  // prettier-ignore
  const [
    , /* https: */
    , /* '' */
    , /* images.ctfassets.net */
    , /* {spaceId} */
    assetId,
  ] = url.split('/')

  if (!assetId) {
    throw new Error("Invalid asset url" + url);
  }

  return assetId;
};

const createLocalizedBlogPost = async (
  blog: ContentfulBlogPost,
  tags: ContentfulTag[],
  assets: contentful.Asset[],
  locale: Locale,
): Promise<BlogPost | undefined> => {
  let thumbnail: Thumbnail | undefined;
  const thumbnailField = flattenOptionalField(blog.fields.thumbnail);

  if (thumbnailField) {
    const asset = assets.find((a) => a.sys.id === thumbnailField.sys.id);

    if (!asset) {
      const title = flattenOptionalField(blog.fields.title) ?? blog.sys.id;
      console.warn(
        `Asset not found for blog post "${title}" with asset ID: ${thumbnailField.sys.id}`,
      );
      thumbnail = undefined;
    } else {
      thumbnail = {
        url: asset.fields.file["en-US"]?.url
          ? "https:" + asset.fields.file["en-US"].url
          : "",
        title: asset.fields.title["en-US"] || "",
      };
    }
  }

  const blogTags: string[] =
    blog.fields.tags?.["en-US"]?.map((tag) => {
      const foundTag = tags.find((t) => t.sys.id === tag.sys.id);
      return foundTag ? flattenField(foundTag.fields.name) : "";
    }) ?? [];

  const translatedTitle = flattenOptionalField(blog.fields.title, locale);
  const translatedAbout = flattenOptionalField(blog.fields.about, locale);
  const translatedArticle = flattenOptionalField(blog.fields.article, locale);
  const translatedSelfAssessment = flattenOptionalField(
    blog.fields.selfAssessment,
    locale,
  );
  const maybeSelfAssessment = isSelfAssessment(translatedSelfAssessment)
    ? translatedSelfAssessment
    : undefined;

  const localizedBlogPost = contentful.isPublished(blog)
    ? {
        id: blog.sys.id,
        title: translatedTitle,
        slug: flattenOptionalField(blog.fields.slug),
        about: translatedAbout,
        article: translatedArticle,
        createdAt: flattenOptionalField(blog.fields.createdAt),
        updatedAt: flattenOptionalField(blog.fields.updatedAt),
        published: true,
        tags: blogTags,
        thumbnail,
        audio: flattenOptionalField(blog.fields.audio),
        selfAssessment: maybeSelfAssessment,
      }
    : {
        id: blog.sys.id,
        title: translatedTitle,
        slug: flattenOptionalField(blog.fields.slug),
        about: translatedAbout,
        article: translatedArticle,
        createdAt: flattenOptionalField(blog.fields.createdAt),
        updatedAt: flattenOptionalField(blog.fields.updatedAt),
        published: false,
        tags: blogTags,
        thumbnail,
        audio: flattenOptionalField(blog.fields.audio),
        selfAssessment: maybeSelfAssessment,
      };

  if (
    locale !== "en-US" &&
    !localizedBlogPost.title &&
    !localizedBlogPost.about &&
    !localizedBlogPost.article &&
    !localizedBlogPost.selfAssessment
  ) {
    return undefined;
  }

  if (locale === "en-US") {
    if (contentful.isPublished(blog) && thumbnail === undefined) {
      throw new Error(
        "公開済みの記事なら thumbnail は必ず存在するはず" + blog.sys.id,
      );
    }

    return localizedBlogPost as BlogPost;
  }

  const result = BlogPostSchema.safeParse(localizedBlogPost);
  return result.success ? result.data : undefined;
};

export const getLocalizedBlogPosts = async (
  locale: Locale,
  {
    createdAt,
  }: {
    createdAt?: {
      startDate: string;
      endDate: string;
    };
  } = {},
): Promise<BlogPost[]> => {
  const tags = await fetchTags();
  const blogs =
    createdAt !== undefined
      ? await fetchBlogsByCreatedAt({
          startDate: createdAt.startDate,
          endDate: createdAt.endDate,
        })
      : await fetchBlogs();
  const assets = await fetchAssets();

  const result = await Promise.all(
    blogs.map((blog) => createLocalizedBlogPost(blog, tags, assets, locale)),
  );

  return result.filter(
    (blogPost): blogPost is BlogPost => blogPost !== undefined,
  );
};

export const getBlogPosts = async ({
  createdAt,
}: {
  createdAt?: {
    startDate: string;
    endDate: string;
  };
} = {}): Promise<BlogPost[]> => {
  return createdAt
    ? getLocalizedBlogPosts("en-US", { createdAt })
    : getLocalizedBlogPosts("en-US");
};

const createTag = async (tagName: string): Promise<contentful.Entry> => {
  const slug = slugify(tagName, { lower: true });
  const tags = await fetchTags();
  // slug は /tags ページの each ブロックのキーになるため、空や重複を作るとページがクラッシュする
  if (!slug || tags.some((t) => flattenField(t.fields.slug) === slug)) {
    throw new Error(
      `タグ「${tagName}」から一意な slug を生成できません（"${slug}"）。Contentful で英語の slug を付けたタグを先に作成してください。`,
    );
  }
  const client = await createClient();
  const tag = await client.createEntry("tag", {
    fields: {
      name: {
        "en-US": tagName,
      },
      slug: {
        "en-US": slug,
      },
    },
  });
  await tag.publish().catch(() => {
    // テスト時にでなぜかライブラリ側のバグで publish が失敗するので無視する
  });
  return tag;
};

/**
 * タグの名前から Contentful で登録されている ID を取得する
 * case insensitive で比較する
 * 存在しないタグ名があれば新しく作成する
 * @param tagNames タグの名前
 * @returns Contentful の MetaLink の形式
 */
const tagNamesToTagIds = async (
  tagNames: string[],
): Promise<{ sys: MetaLinkProps }[]> => {
  const tags = await fetchTags();
  return Promise.all(
    tagNames.map(async (tagName) => {
      const tag = tags.find(
        (t) =>
          flattenField(t.fields.name).toLowerCase() === tagName.toLowerCase(),
      );
      if (tag) {
        return {
          sys: {
            type: "Link",
            linkType: "Entry",
            id: tag.sys.id,
          },
        };
      } else {
        const result = await createTag(tagName);
        return {
          sys: {
            type: "Link",
            linkType: "Entry",
            id: result.sys.id,
          },
        };
      }
    }),
  );
};

export const createBlogPost = async (
  blog: BlogPost,
  options?: { publish?: boolean },
): Promise<void> => {
  const client = await createClient();
  const entry = await client.createEntryWithId("blogPost", blog.id, {
    fields: {
      title: {
        "en-US": blog.title,
      },
      slug: {
        "en-US": blog.slug,
      },
      about: {
        "en-US": blog.about,
      },
      article: {
        "en-US": blog.article,
      },
      createdAt: {
        "en-US": blog.createdAt,
      },
      updatedAt: {
        "en-US": blog.updatedAt,
      },
      tags: {
        "en-US": await tagNamesToTagIds(blog.tags),
      },
      thumbnail: blog.thumbnail
        ? {
            "en-US": {
              sys: {
                type: "Link",
                linkType: "Asset",
                id: getAssetIdFromUrl(blog.thumbnail.url),
              },
            },
          }
        : undefined,
      audio: blog.audio
        ? {
            "en-US": blog.audio,
          }
        : undefined,
      selfAssessment: blog.selfAssessment
        ? { "en-US": blog.selfAssessment }
        : undefined,
      ["relatedArticle"]: {
        "en-US": await searchRelatedArticles(blog),
      },
    },
  });

  const shouldPublish = options?.publish ?? true;

  if (blog.published && shouldPublish) {
    await entry.publish();
  }
};

export const updateBlogPost = async (
  blog: BlogPost,
  locale: Locale = "en-US",
): Promise<void> => {
  const client = await createClient();
  const entry = await client.getEntry(blog.id);

  const fields = entry.fields;
  const isTranslation = locale !== "en-US";

  if (blog.title) {
    fields["title"] = { ...fields["title"], [locale]: blog.title };
  }
  if (blog.slug && !isTranslation) {
    fields["slug"] = { ...fields["slug"], [locale]: blog.slug };
  }
  if (blog.about) {
    fields["about"] = { ...fields["about"], [locale]: blog.about };
  }
  if (blog.article) {
    fields["article"] = { ...fields["article"], [locale]: blog.article };
  }
  if (blog.createdAt && !isTranslation) {
    fields["createdAt"] = { ...fields["createdAt"], [locale]: blog.createdAt };
  }
  if (blog.updatedAt && !isTranslation) {
    fields["updatedAt"] = { ...fields["updatedAt"], [locale]: blog.updatedAt };
  }

  if (!isTranslation) {
    fields["tags"] = {
      "en-US": await tagNamesToTagIds(blog.tags),
    };

    fields["relatedArticle"] = {
      "en-US": await searchRelatedArticles(blog),
    };

    if (blog.thumbnail) {
      fields["thumbnail"] = {
        "en-US": {
          sys: {
            type: "Link",
            linkType: "Asset",
            id: getAssetIdFromUrl(blog.thumbnail.url),
          },
        },
      };
    }

    if (blog.audio) {
      fields["audio"] = { "en-US": blog.audio };
    }
  }

  if (blog.selfAssessment) {
    fields["selfAssessment"] = {
      ...fields["selfAssessment"],
      [locale]: blog.selfAssessment,
    };
  }

  const updateEntry = await entry.update();

  if (blog.published) {
    await updateEntry.publish();
  }
};

const findBlogPostEntry = async (slugOrId: string) => {
  const client = await createClient();
  const entities = await client.getEntries({
    content_type: "blogPost",
    "fields.slug": slugOrId,
  });

  // slug で検索してもヒットしなかった場合は id で検索する
  return entities.items[0]
    ? entities.items[0]
    : await client.getEntry(slugOrId);
};

const removeLocaleValue = <T>(
  field: Record<string, T> | undefined,
  locale: string,
) => {
  if (!field || !(locale in field)) {
    return field;
  }
  // eslint-disable-next-line @typescript-eslint/no-unused-vars
  const { [locale]: _, ...rest } = field;
  return rest;
};

export const clearBlogPostLocale = async (
  slugOrId: string,
  locale: Locale,
): Promise<void> => {
  const entry = await findBlogPostEntry(slugOrId);

  const fields = entry.fields;

  fields["title"] = removeLocaleValue(fields["title"], locale);
  fields["about"] = removeLocaleValue(fields["about"], locale);
  fields["article"] = removeLocaleValue(fields["article"], locale);
  fields["selfAssessment"] = removeLocaleValue(
    fields["selfAssessment"],
    locale,
  );

  const updatedEntry = await entry.update();

  if (contentful.isPublished(entry)) {
    await updatedEntry.publish();
  }
};

export const deleteBlogPost = async (slugOrId: string): Promise<void> => {
  const entry = await findBlogPostEntry(slugOrId);

  await entry.delete();
};

const analyticsDataClient = new BetaAnalyticsDataClient({
  credentials: {
    private_key: Env.privateKey,
    client_email: Env.clientEmail,
  },
});

export const getPopularPosts = async ({
  startDate,
  endDate,
}: {
  startDate: string;
  endDate: string;
}): Promise<PopularPost[]> => {
  const response = await analyticsDataClient.runReport({
    property: "properties/" + Env.propertyId,
    dimensions: [
      {
        name: "pagePath",
      },
      {
        name: "pageTitle",
      },
    ],
    metrics: [
      {
        name: "screenPageViews",
      },
    ],
    dateRanges: [
      {
        startDate: startDate,
        endDate: endDate,
      },
    ],
    dimensionFilter: {
      filter: {
        fieldName: "pagePath",
        stringFilter: {
          value: "^/blog/.+$",
          matchType: "FULL_REGEXP",
        },
      },
    },
    limit: 3,
  });

  const rows = response[0].rows ?? [];
  const popularPosts = rows.map((row) => {
    const [path, title] = row.dimensionValues!;
    const [views] = row.metricValues!;
    return {
      title: title?.value || "",
      path: path?.value || "",
      views: Number(views?.value ?? 0),
    };
  });
  return popularPosts;
};

/** 記事ページの日ごとの閲覧数。date は YYYY-MM-DD */
export const getPageViewsByDate = async ({
  startDate,
  endDate,
}: {
  startDate: string;
  endDate: string;
}): Promise<{ path: string; date: string; views: number }[]> => {
  const response = await analyticsDataClient.runReport({
    property: "properties/" + Env.propertyId,
    dimensions: [{ name: "pagePath" }, { name: "date" }],
    metrics: [{ name: "screenPageViews" }],
    dateRanges: [{ startDate, endDate }],
    dimensionFilter: {
      filter: {
        fieldName: "pagePath",
        stringFilter: { value: "^/blog/.+$", matchType: "FULL_REGEXP" },
      },
    },
    limit: 250000,
  });

  return (response[0].rows ?? []).map((row) => {
    const [path, date] = row.dimensionValues!;
    const ymd = date?.value ?? "";
    return {
      path: path?.value ?? "",
      date: `${ymd.slice(0, 4)}-${ymd.slice(4, 6)}-${ymd.slice(6, 8)}`,
      views: Number(row.metricValues![0]?.value ?? 0),
    };
  });
};

export type UploadedAsset = {
  url: string;
  assetId: string;
};

/**
 * ローカルのファイルを Contentful の Asset として登録し、公開して URL を返す。
 *
 * Asset は publish しないと URL が 403 を返すため、必ず publish まで行う。
 */
export const uploadAsset = async ({
  filePath,
  fileName,
  contentType,
  title,
}: {
  filePath: string;
  fileName: string;
  contentType: string;
  title: string;
}): Promise<UploadedAsset> => {
  const client = await createClient();

  const asset = await client.createAssetFromFiles({
    fields: {
      title: { "en-US": title },
      description: { "en-US": "" },
      file: {
        "en-US": {
          contentType,
          fileName,
          file: createReadStream(filePath),
        },
      },
    },
  });

  // 画像処理は非同期。既定の 500ms x 5 回では動画に足りないので待ち時間を伸ばす
  const processed = await asset.processForAllLocales({
    processingCheckWait: 2000,
    processingCheckRetries: 30,
  });

  const published = await processed.publish();

  const url = published.fields.file["en-US"]?.url;

  if (!url) {
    throw new Error(`Asset の URL を取得できませんでした: ${fileName}`);
  }

  // Contentful は "//images.ctfassets.net/..." のようなプロトコル相対 URL を返す
  return { url: `https:${url}`, assetId: published.sys.id };
};
