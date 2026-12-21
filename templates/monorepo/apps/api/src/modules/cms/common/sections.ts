import { sectionCatalog, type SectionCatalog } from '@rawasi/cms';

/**
 * The section types this site's pages are built from: the core ones and the project's own. A new
 * one is described here, named in `packages/strings` (`cms.sections`) and drawn by a component in
 * `apps/site/app/components/sections`.
 */
export const SECTIONS: SectionCatalog = sectionCatalog();
