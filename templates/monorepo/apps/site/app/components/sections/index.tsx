import { hasPhone, phoneData } from '@rawasi/cms';
import type { Block, MediaRef, PostCard, PublicForm, SectionBlock } from '@starter/api-types';
import { Fragment, type ComponentType } from 'react';
import { NARROW } from '../../lib/ui';
import { Blocks } from '../Blocks';
import { StudioTools } from '../StudioTools';
import { useEditing } from '../useStudio';
import { Gallery, Hero, Offer, RequestForm, Stories } from './Campaign';
import { FilmBand, Scenes, Steps } from './Cinema';
import { Action, Cards, Compare, Logos, Numbers, Plans, Posts, Questions, Split } from './Content';
import { items, SectionPlace, type Data, type SectionProps } from './data';

/**
 * A component for each section type of the API's catalogue (`modules/cms/common/sections.ts`). A
 * project's own section: its description there, its component here.
 */
const SECTIONS: Record<string, ComponentType<SectionProps & { first: boolean }>> = {
  scenes: Scenes,
  film: FilmBand,
  steps: Steps,
  numbers: Numbers,
  cards: Cards,
  split: Split,
  compare: Compare,
  questions: Questions,
  logos: Logos,
  posts: Posts,
  plans: Plans,
  action: Action,
  hero: Hero,
  gallery: Gallery,
  stories: Stories,
  offer: Offer,
  form: RequestForm,
};

/** Sections whose ground is a film or a picture of their own: edge to edge, always dark. */
const OWN_GROUND = new Set(['scenes', 'film', 'action']);
const GROUNDS = {
  plain: 'bg-ground',
  tint: 'ground-tint',
  dark: 'ground-dark',
  brand: 'ground-brand',
} as const;
const SPACES = {
  tight: 'py-10 lg:py-14',
  normal: 'py-16 lg:py-24',
  wide: 'py-24 lg:py-40',
} as const;
const SCREENS = { all: '', phone: 'md:hidden', desktop: 'max-md:hidden' } as const;

type Run = { at: number } & ({ section: SectionBlock } | { prose: Block[] });

/** The body in runs: each section alone, the plain blocks between two together. */
function runsOf(blocks: readonly Block[]): Run[] {
  const runs: Run[] = [];
  blocks.forEach((b, at) => {
    const last = runs.at(-1);
    if (b.type === 'section') runs.push({ at, section: b });
    else if (last && 'prose' in last) last.prose.push(b);
    else runs.push({ at, prose: [b] });
  });
  return runs;
}

/** A page's body from edge to edge: its sections, and its plain blocks in a column of text. */
export function Sections({
  blocks,
  media,
  page,
  posts = [],
  forms,
}: {
  blocks: readonly Block[];
  media: readonly MediaRef[];
  /** The page they make: what a form on it sends says where it is from. */
  page?: { id?: string; title: string };
  /** For a `posts` section. */
  posts?: readonly PostCard[];
  /** For a `form` section that names one of the staff's. */
  forms?: readonly PublicForm[];
}) {
  const studio = useEditing();
  const files = new Map(media.map((m) => [m.id, m]));
  return (
    <>
      {runsOf(blocks).map((run, order) => {
        const mark = studio
          ? `studio-part ${studio.selected === run.at ? 'studio-selected' : ''}`
          : '';
        const line = studio?.drop === run.at && <div className="studio-drop" />;
        if ('prose' in run)
          return (
            <Fragment key={run.at}>
              {line}
              <div className="bg-ground">
                <div className={`${NARROW} py-12`}>
                  <Blocks blocks={run.prose} media={media} from={studio ? run.at : undefined} />
                </div>
              </div>
            </Fragment>
          );
        const { section, data, style } = run.section;
        const Body = SECTIONS[section];
        // The latest posts before there is one, or while the blog is closed: a title over nothing.
        const empty = section === 'posts' && !studio && posts.length === 0;
        // One this site has no component for is left out, as one the studio was told is hidden.
        if (!Body || empty || (studio && style.hidden))
          return <Fragment key={run.at}>{line}</Fragment>;
        const own = OWN_GROUND.has(section);
        // In the studio, always: what is typed on a phone goes to the phone's version.
        const twice = style.screens === 'all' && (studio !== null || hasPhone(run.section));
        const versions: ['data' | 'phone', Data, string][] = twice
          ? [
              ['data', data, 'max-md:hidden'],
              ['phone', phoneData(run.section), 'md:hidden'],
            ]
          : style.screens === 'phone'
            ? [['phone', phoneData(run.section), SCREENS.phone]]
            : [['data', data, SCREENS[style.screens]]];
        return (
          <Fragment key={run.at}>
            {line}
            {/* Two versions where phones have their own: each screen shows its own one. */}
            {twice && style.anchor && <span id={style.anchor} aria-hidden="true" />}
            {versions.map(([layer, shown, screens]) => (
              <section
                key={layer}
                id={twice ? undefined : (style.anchor ?? undefined)}
                data-block={studio ? run.at : undefined}
                data-items={studio && section === 'scenes' ? items(shown).length : undefined}
                className={`relative ${own ? 'ground-dark' : `${GROUNDS[style.ground]} ${SPACES[style.space]}`} ${screens} ${mark}`}
              >
                <StudioTools index={run.at} />
                <SectionPlace
                  value={{
                    index: run.at,
                    layer,
                    media: files,
                    posts,
                    forms,
                    page,
                    fixed: studio?.draft?.fixed?.includes(run.at),
                  }}
                >
                  <Body data={shown} style={style} first={order === 0} />
                </SectionPlace>
              </section>
            ))}
          </Fragment>
        );
      })}
      {studio?.drop === blocks.length && <div className="studio-drop" />}
    </>
  );
}
