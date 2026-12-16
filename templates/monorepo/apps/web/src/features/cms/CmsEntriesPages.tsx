import { EntriesPage } from './entries/EntriesPage';
import { EntryEditorPage } from './entries/EntryEditorPage';

/** The site's pages: the list, and one page's editor. */
export const CmsPagesPage = () => <EntriesPage kind="page" />;
export const CmsPageEditorPage = () => <EntryEditorPage kind="page" />;

/** The blog's posts: the list, and one post's editor. */
export const CmsPostsPage = () => <EntriesPage kind="post" />;
export const CmsPostEditorPage = () => <EntryEditorPage kind="post" />;
