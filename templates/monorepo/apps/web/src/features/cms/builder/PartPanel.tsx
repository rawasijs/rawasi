import { useState, type ReactNode } from 'react';
import { useTranslation } from 'react-i18next';
import { Link } from 'react-router';
import type { SectionData } from '@rawasi/cms';
import { useCan } from '@rawasi/react-hooks';
import type { Block, MediaRef, SectionBlock, SectionDefinition } from '@starter/api-types';
import { Button, IconButton } from '@/components/Button';
import { useFromPage } from '@/components/records/address';
import { SHARED, sharedIdOf } from '../shared-sections/kinds';
import { BlockFields } from '../components/BlocksEditor';
import { Icon, type IconName } from '@/components/Icon';
import { TabsLine } from '../components/Choice';
import { PhoneForm } from './PhoneForm';
import { SectionForm, type Moved } from './SectionForm';
import { LookForm, ShowForm } from './StyleForm';
import { partIcon, useSectionWords } from './words';

/** A phone's own words for a list's entries, after the computer's moved, came or went. */
function phoneAfter(block: SectionBlock, moved: Moved | undefined): Partial<SectionBlock> {
  const own = block.phone?.[moved?.field ?? ''];
  if (!moved || !block.phone || !Array.isArray(own)) return {};
  const list = moved.from.map((i) => (i >= 0 ? ((own[i] as SectionData | undefined) ?? {}) : {}));
  while (list.length > 0 && Object.keys(list.at(-1)!).length === 0) list.pop();
  const { [moved.field]: _old, ...rest } = block.phone;
  return { phone: list.length > 0 ? { ...rest, [moved.field]: list } : rest };
}

const TABS = ['content', 'look', 'show'] as const;

const Note = ({ icon, children }: { icon: IconName; children: ReactNode }) => (
  <p className="flex gap-2 rounded-[10px] bg-brand-wash px-3 py-2.5 text-[13.5px] text-ink-2">
    <Icon name={icon} size={18} className="mt-0.5 shrink-0 text-brand" />
    <span>{children}</span>
  </p>
);

/** The latest posts write themselves: what is changed here is only their heading. */
function FromTheBlog() {
  const { t } = useTranslation();
  const { can } = useCan();
  return (
    <Note icon="post">
      {t('cms.builder.fromPosts')}{' '}
      {can('cms-posts:view') && (
        <Link to="/cms/posts" target="_blank" className="font-semibold text-brand">
          {t('cms.builder.openPosts')}
        </Link>
      )}
    </Note>
  );
}

/** A section kept once: what it says is changed at its own page, for every page that shows it. */
function KeptElsewhere({ id }: { id: string | null }) {
  const { t } = useTranslation();
  const { can } = useCan();
  const from = useFromPage(t('cms.pages.page'));
  return (
    <Note icon="copy">
      {t('cms.shared.keptNote')}{' '}
      {id && can('cms-shared-sections:view') && (
        <Link to={`/cms/shared-sections/${id}`} state={from} className="font-semibold text-brand">
          {t('cms.shared.open')}
        </Link>
      )}
    </Note>
  );
}

/** The chosen part: what it says, how it looks, when it shows, and what can be done with it. */
export function PartPanel({
  block,
  index,
  definition,
  phone = false,
  onChange,
  onDuplicate,
  onRemove,
  onShare,
  onClose,
  media,
  onMedia,
  error,
}: {
  block: Block;
  index: number;
  /** A section's description; undefined for one the API no longer knows. */
  definition: SectionDefinition | undefined;
  /** The phone's version is the one changed (the preview shows a phone). */
  phone?: boolean;
  onChange: (block: Block, about?: string) => void;
  /** What a part among others is asked: left out where it stands alone (a shared section's page). */
  onDuplicate?: () => void;
  onRemove?: () => void;
  onClose?: () => void;
  /** Keeps it once, for other pages too. */
  onShare?: () => void;
  media: Record<string, MediaRef>;
  onMedia: (media: MediaRef) => void;
  error: unknown;
}) {
  const { t } = useTranslation();
  const words = useSectionWords();
  const [tab, setTab] = useState<(typeof TABS)[number]>('content');
  const path = `blocks.${index}`;
  const name = words.part(block);
  const isShared = block.type === 'section' && block.section === SHARED;
  // A shared section's look is its own; and when one shows is each page's to say.
  const tabs = TABS.filter((x) => (isShared ? x !== 'look' : x !== 'show' || onRemove));
  return (
    <>
      <div className="-mt-1 flex items-center gap-1">
        {onClose && (
          <IconButton
            icon="back"
            label={t('cms.builder.toParts')}
            className="-ms-2 border-0"
            onClick={onClose}
          />
        )}
        <Icon name={partIcon(block)} size={20} className="shrink-0 text-brand" />
        <h2 className="min-w-0 flex-1 truncate font-display text-[17px] font-semibold">{name}</h2>
        {block.type === 'section' && onRemove && (
          <IconButton
            icon={block.style.hidden ? 'hidden' : 'eye'}
            label={t(block.style.hidden ? 'cms.builder.show' : 'cms.builder.hide')}
            className="border-0"
            onClick={() =>
              onChange({ ...block, style: { ...block.style, hidden: !block.style.hidden } })
            }
          />
        )}
        {onDuplicate && (
          <IconButton
            icon="copy"
            label={t('cms.builder.duplicate')}
            className="border-0"
            onClick={onDuplicate}
          />
        )}
        {onRemove && (
          <IconButton
            icon="trash"
            tone="danger"
            label={t('cms.builder.remove')}
            className="border-0"
            onClick={onRemove}
          />
        )}
      </div>
      {block.type !== 'section' ? (
        <BlockFields
          block={block}
          path={path}
          onChange={(b) => onChange(b, path)}
          media={media}
          onMedia={onMedia}
          error={error}
        />
      ) : (
        <>
          <TabsLine
            label={name}
            value={tab}
            options={tabs.map((value) => ({ value, label: t(`cms.builder.tabs.${value}`) }))}
            onChange={setTab}
          />
          {tab === 'content' && phone && !isShared ? (
            <>
              <Note icon="mobile">{t('cms.builder.phone.note')}</Note>
              <PhoneForm
                fields={definition?.fields ?? []}
                base={block.data}
                phone={block.phone ?? {}}
                path={`${path}.phone`}
                onChange={(next, about) => {
                  const { phone: _old, ...rest } = block;
                  onChange(Object.keys(next).length > 0 ? { ...rest, phone: next } : rest, about);
                }}
                media={media}
                onMedia={onMedia}
                error={error}
              />
            </>
          ) : tab === 'content' ? (
            <>
              {block.section === 'posts' && <FromTheBlog />}
              {isShared && <KeptElsewhere id={sharedIdOf(block)} />}
              <SectionForm
                fields={definition?.fields ?? []}
                data={block.data}
                path={`${path}.data`}
                onChange={(data, about, moved) =>
                  onChange({ ...block, data, ...phoneAfter(block, moved) }, about)
                }
                media={media}
                onMedia={onMedia}
                error={error}
              />
              {onShare && !isShared && (
                <Button
                  variant="ghost"
                  icon="copy"
                  className="self-start"
                  title={t('cms.shared.makeText')}
                  onClick={onShare}
                >
                  {t('cms.shared.make')}
                </Button>
              )}
            </>
          ) : tab === 'look' ? (
            <LookForm
              style={block.style}
              ownGround={definition?.ownGround ?? false}
              path={`${path}.style`}
              error={error}
              onChange={(patch) => onChange({ ...block, style: { ...block.style, ...patch } })}
            />
          ) : (
            <ShowForm
              style={block.style}
              path={`${path}.style`}
              error={error}
              onChange={(patch) =>
                onChange({ ...block, style: { ...block.style, ...patch } }, `${path}.style`)
              }
            />
          )}
        </>
      )}
    </>
  );
}
