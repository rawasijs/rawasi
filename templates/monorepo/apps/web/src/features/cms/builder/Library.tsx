import { useDraggable } from '@dnd-kit/core';
import { useTranslation } from 'react-i18next';
import type { SectionDefinition } from '@starter/api-types';
import { Icon, type IconName } from '@/components/Icon';
import { BLOCK_CHOICES, newBlock } from '../editing';
import type { LibraryItem } from './parts';
import { partIcon, sectionIcon, useSectionWords } from './words';

const GROUPS = ['cinema', 'content', 'action'] as const;
/** The picture on a section's card: a film's dark ground, content's light one, a call's brand. */
const TILES = {
  cinema: 'bg-nav text-nav-ink',
  content: 'bg-brand-wash text-brand',
  action: 'bg-brand text-on-brand',
} as const;

/** Every part a page may have: dragged onto the page where it goes, or clicked to add it. */
export function Library({
  sections,
  after,
  onAdd,
}: {
  sections: readonly SectionDefinition[];
  /** The chosen part, by its name: one clicked goes after it. */
  after?: string;
  onAdd: (item: LibraryItem) => void;
}) {
  const { t } = useTranslation();
  const words = useSectionWords();
  return (
    <div className="flex flex-col gap-4">
      <p className="text-[12.5px] text-faint">
        {after ? t('cms.builder.libraryAfter', { name: after }) : t('cms.builder.libraryHint')}
      </p>
      {GROUPS.map((group) => {
        const list = sections.filter((s) => s.group === group);
        if (list.length === 0) return null;
        return (
          <section key={group} className="flex flex-col gap-1.5">
            <h3 className="text-[13px] font-semibold text-muted">
              {t(`cms.builder.groups.${group}`)}
            </h3>
            <div className="grid grid-cols-2 gap-2.5">
              {list.map((section) => (
                <Item
                  tile={TILES[group]}
                  key={section.type}
                  id={`section:${section.type}`}
                  item={{ section }}
                  icon={sectionIcon(section.type)}
                  name={words.name(section.type)}
                  about={words.about(section.type)}
                  onAdd={onAdd}
                />
              ))}
            </div>
          </section>
        );
      })}
      <section className="flex flex-col gap-1.5">
        <h3 className="text-[13px] font-semibold text-muted">{t('cms.builder.groups.text')}</h3>
        <div className="grid grid-cols-2 gap-1.5">
          {BLOCK_CHOICES.map((block) => (
            <Item
              key={block}
              id={`block:${block}`}
              item={{ block }}
              icon={partIcon(newBlock(block))}
              name={t(`cms.blocks.types.${block}`)}
              onAdd={onAdd}
            />
          ))}
        </div>
      </section>
    </div>
  );
}

function Item({
  id,
  item,
  icon,
  name,
  about,
  tile,
  onAdd,
}: {
  id: string;
  item: LibraryItem;
  icon: IconName;
  name: string;
  about?: string;
  /** Drawn as a card with a picture of its kind: a section. */
  tile?: string;
  onAdd: (item: LibraryItem) => void;
}) {
  const { t } = useTranslation();
  const { setNodeRef, listeners, isDragging } = useDraggable({ id, data: { item, name, icon } });
  const common = {
    ref: setNodeRef,
    ...listeners,
    type: 'button' as const,
    onClick: () => onAdd(item),
    'aria-label': t('cms.builder.addPart', { name }),
  };
  if (tile)
    return (
      <button
        {...common}
        className={`flex cursor-grab touch-manipulation flex-col overflow-hidden rounded-[12px] border border-line bg-surface text-start hover:border-brand ${isDragging ? 'opacity-40' : ''}`}
      >
        <span className={`flex h-[68px] items-center justify-center ${tile}`}>
          <Icon name={icon} size={26} />
        </span>
        <span className="flex flex-col gap-0.5 p-2.5">
          <span className="text-[14px] leading-snug font-semibold">{name}</span>
          {about && <span className="text-[12.5px] leading-snug text-muted">{about}</span>}
        </span>
      </button>
    );
  return (
    <button
      {...common}
      className={`flex min-h-11 cursor-grab touch-manipulation items-center gap-2 rounded-[10px] border border-line bg-surface px-2.5 text-start hover:border-brand ${isDragging ? 'opacity-40' : ''}`}
    >
      <Icon name={icon} size={18} className="shrink-0 text-brand" />
      <span className="truncate text-[14px] font-semibold">{name}</span>
    </button>
  );
}
