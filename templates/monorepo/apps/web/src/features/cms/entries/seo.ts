import {
  blocksToText,
  CORE_SECTIONS,
  excerptOf,
  mediaPointsOf,
  seoChecks,
  seoScore,
  type Block as CmsBlock,
  type SectionCatalog,
} from '@rawasi/cms';
import type { MediaRef, Site } from '@starter/api-types';
import type { Draft } from './draft';

/** How an entry will do in search as it is being written: the API's own checks, on the draft. */
export function seoOf(
  draft: Draft,
  site: Pick<Site, 'name' | 'seo' | 'logo'> | undefined,
  media: Readonly<Record<string, MediaRef>>,
  translated: boolean,
  catalog: SectionCatalog = CORE_SECTIONS,
) {
  const blocks = draft.blocks as unknown as CmsBlock[];
  const description =
    draft.seoDescription.trim() || draft.summary.trim() || excerptOf(blocks, 200, catalog);
  const shown = new Set(
    draft.blocks.flatMap((b) =>
      b.type === 'image'
        ? b.alt
          ? []
          : [b.mediaId]
        : b.type === 'section'
          ? mediaPointsOf(b.data).map((p) => p.id)
          : [],
    ),
  );
  const checks = seoChecks({
    siteName: site?.name ?? '',
    titlePattern: site?.seo.titlePattern ?? null,
    seoTitle: draft.seoTitle.trim() || null,
    title: draft.title.trim(),
    seoDescription: draft.seoDescription.trim() || null,
    fallbackDescription: description,
    hasImage: Boolean(draft.cover ?? site?.logo),
    translated,
    noindex: draft.noindex,
    words: blocksToText(blocks, catalog).split(/\s+/).filter(Boolean).length,
    imagesWithoutAlt: [...shown].filter((id) => {
      const file = media[id];
      return file?.mime.startsWith('image/') && !file.alt;
    }).length,
  });
  return { checks, score: seoScore(checks), description };
}
