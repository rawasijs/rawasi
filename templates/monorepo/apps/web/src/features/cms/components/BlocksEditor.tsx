import { useRef, useState, type ReactNode } from 'react';
import { useTranslation } from 'react-i18next';
import { videoEmbedUrl } from '@rawasi/cms';
import type { Block, MediaRef } from '@starter/api-types';
import { Button, IconButton } from '@/components/Button';
import { Field, Input, Select, Textarea } from '@/components/Field';
import {
  BLOCK_CHOICES,
  itemsToText,
  linkAt,
  moveItem,
  newBlock,
  type PlainBlockType,
  removeItem,
  replaceItem,
  textToItems,
  withLink,
  withoutLink,
  wrapSelection,
  type TextLink,
  type Typed,
} from '../editing';
import { LinkDialog } from '../links/LinkDialog';
import { LinkField } from '../links/LinkField';
import { MediaPicker } from './MediaPicker';
import { partError } from '../partError';

interface BlocksEditorProps {
  blocks: Block[];
  onChange: (blocks: Block[]) => void;
  /** The library's images the blocks show, by id (thumbnails). */
  media: Record<string, MediaRef>;
  /** An image picked for a block: the editor keeps it for its thumbnail. */
  onMedia: (media: MediaRef) => void;
  /** The last save's error: each block's fields show theirs (`blocks.3.text`). */
  error: unknown;
}

/**
 * A body as a list of blocks: add one of any type at the end, change it in place, move it up or
 * down, remove it. What is typed is checked by the API on save; its field errors show here.
 */
export function BlocksEditor({ blocks, onChange, media, onMedia, error }: BlocksEditorProps) {
  const { t } = useTranslation();
  const set = (i: number, block: Block) => onChange(replaceItem(blocks, i, block));
  return (
    <div className="flex flex-col gap-3">
      {blocks.length === 0 ? (
        <p className="rounded-[14px] border border-dashed border-line-strong px-4 py-8 text-center text-muted">
          {t('cms.blocks.empty')}
        </p>
      ) : (
        <ol className="flex flex-col gap-3">
          {blocks.map((block, i) => {
            const n = i + 1;
            const label = t('cms.blocks.block', { n, type: t(`cms.blocks.types.${block.type}`) });
            return (
              <li
                key={i}
                aria-label={label}
                className="flex flex-col gap-3 rounded-[14px] border border-line bg-surface p-3.5"
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="text-[13px] font-semibold text-muted">{label}</span>
                  <span className="flex gap-1">
                    <IconButton
                      icon="up"
                      label={t('cms.blocks.moveUp', { n })}
                      disabled={i === 0}
                      onClick={() => onChange(moveItem(blocks, i, -1))}
                      className="size-9 disabled:opacity-40"
                    />
                    <IconButton
                      icon="down"
                      label={t('cms.blocks.moveDown', { n })}
                      disabled={i === blocks.length - 1}
                      onClick={() => onChange(moveItem(blocks, i, 1))}
                      className="size-9 disabled:opacity-40"
                    />
                    <IconButton
                      icon="trash"
                      tone="danger"
                      label={t('cms.blocks.remove', { n })}
                      onClick={() => onChange(removeItem(blocks, i))}
                      className="size-9"
                    />
                  </span>
                </div>
                <BlockFields
                  block={block}
                  path={`blocks.${i}`}
                  onChange={(b) => set(i, b)}
                  media={media}
                  onMedia={onMedia}
                  error={error}
                />
              </li>
            );
          })}
        </ol>
      )}
      <AddBlock onAdd={(type) => onChange([...blocks, newBlock(type)])} />
    </div>
  );
}

function AddBlock({ onAdd }: { onAdd: (type: PlainBlockType) => void }) {
  const { t } = useTranslation();
  return (
    <div
      role="group"
      aria-label={t('cms.blocks.add')}
      className="flex flex-wrap items-center gap-1.5"
    >
      <span className="me-1 text-[13px] font-semibold text-ink-2">{t('cms.blocks.add')}:</span>
      {BLOCK_CHOICES.map((type) => (
        <button
          key={type}
          type="button"
          onClick={() => onAdd(type)}
          className="min-h-10 rounded-full border border-line-strong bg-surface px-3 text-[13.5px] font-medium text-ink-2 hover:border-brand hover:text-brand"
        >
          + {t(`cms.blocks.types.${type}`)}
        </button>
      ))}
    </div>
  );
}

/** One block's fields, by its type. A section has its own form (`builder/SectionForm`). */
export function BlockFields({
  block,
  path,
  onChange,
  media,
  onMedia,
  error,
}: {
  block: Block;
  path: string;
  onChange: (block: Block) => void;
  media: Record<string, MediaRef>;
  onMedia: (media: MediaRef) => void;
  error: unknown;
}) {
  const { t } = useTranslation();
  const err = (field: string) => partError(error, `${path}.${field}`);
  if (block.type === 'section') return null;
  switch (block.type) {
    case 'heading':
      return (
        <div className="flex flex-wrap gap-3">
          <Field label={t('cms.blocks.level')} className="flex-[0_0_160px]">
            {(p) => (
              <Select
                {...p}
                value={block.level}
                onChange={(e) => onChange({ ...block, level: Number(e.target.value) as 2 | 3 | 4 })}
              >
                <option value={2}>{t('cms.blocks.levels.h2')}</option>
                <option value={3}>{t('cms.blocks.levels.h3')}</option>
                <option value={4}>{t('cms.blocks.levels.h4')}</option>
              </Select>
            )}
          </Field>
          <Field label={t('cms.blocks.text')} error={err('text')} className="flex-[1_1_240px]">
            {(p) => (
              <Input
                {...p}
                value={block.text}
                onChange={(e) => onChange({ ...block, text: e.target.value })}
                className="font-semibold"
              />
            )}
          </Field>
        </div>
      );
    case 'paragraph':
      return (
        <InlineText
          label={t('cms.blocks.text')}
          value={block.text}
          onChange={(text) => onChange({ ...block, text })}
          error={err('text')}
          rows={4}
        />
      );
    case 'list':
      return (
        <div className="flex flex-col gap-3">
          <Field label={t('cms.blocks.style')} className="max-w-[200px]">
            {(p) => (
              <Select
                {...p}
                value={block.style}
                onChange={(e) =>
                  onChange({ ...block, style: e.target.value === 'number' ? 'number' : 'bullet' })
                }
              >
                <option value="bullet">{t('cms.blocks.bullet')}</option>
                <option value="number">{t('cms.blocks.number')}</option>
              </Select>
            )}
          </Field>
          <InlineText
            label={t('cms.blocks.items')}
            hint={t('cms.blocks.itemsHint')}
            value={itemsToText(block.items)}
            onChange={(text) => onChange({ ...block, items: textToItems(text) })}
            error={err('items') ?? firstError(error, `${path}.items.`)}
            rows={4}
          />
        </div>
      );
    case 'quote':
      return (
        <div className="flex flex-col gap-3">
          <InlineText
            label={t('cms.blocks.text')}
            value={block.text}
            onChange={(text) => onChange({ ...block, text })}
            error={err('text')}
            rows={3}
          />
          <Field label={`${t('cms.blocks.cite')} ${t('common.optional')}`} error={err('cite')}>
            {(p) => (
              <Input
                {...p}
                value={block.cite ?? ''}
                onChange={(e) => onChange({ ...block, cite: e.target.value || undefined })}
              />
            )}
          </Field>
        </div>
      );
    case 'image':
      return (
        <ImageBlockFields
          block={block}
          onChange={onChange}
          media={media}
          onMedia={onMedia}
          error={err('mediaId')}
          captionError={err('caption')}
        />
      );
    case 'video': {
      const invalid = block.url.trim() !== '' && !videoEmbedUrl(block.url);
      return (
        <div className="flex flex-col gap-3">
          <Field
            label={t('cms.blocks.videoUrl')}
            hint={t('cms.blocks.videoHint')}
            error={err('url') ?? (invalid ? t('cms.blocks.videoInvalid') : undefined)}
          >
            {(p) => (
              <Input
                {...p}
                dir="ltr"
                inputMode="url"
                placeholder="https://www.youtube.com/watch?v=…"
                value={block.url}
                onChange={(e) => onChange({ ...block, url: e.target.value })}
                className="text-end"
              />
            )}
          </Field>
          <Field label={`${t('cms.blocks.caption')} ${t('common.optional')}`}>
            {(p) => (
              <Input
                {...p}
                value={block.caption ?? ''}
                onChange={(e) => onChange({ ...block, caption: e.target.value || undefined })}
              />
            )}
          </Field>
        </div>
      );
    }
    case 'button':
      return (
        <div className="flex flex-wrap gap-3">
          <Field label={t('cms.blocks.label')} error={err('label')} className="flex-[1_1_200px]">
            {(p) => (
              <Input
                {...p}
                value={block.label}
                onChange={(e) => onChange({ ...block, label: e.target.value })}
              />
            )}
          </Field>
          <div className="min-w-0 flex-[1_1_240px]">
            <LinkField
              label={t('cms.blocks.href')}
              error={err('href')}
              value={block.href}
              onChange={(href, picked) =>
                onChange({
                  ...block,
                  href,
                  label: block.label.trim() ? block.label : (picked?.title ?? ''),
                })
              }
            />
          </div>
        </div>
      );
    case 'divider':
      return <hr className="border-line-strong" />;
    case 'faq':
      return (
        <div className="flex flex-col gap-3">
          {block.items.map((item, i) => (
            <div key={i} className="flex flex-col gap-2 rounded-xl bg-sunken p-3">
              <div className="flex items-end gap-2">
                <Field
                  label={t('cms.blocks.question')}
                  error={err(`items.${i}.question`)}
                  className="flex-1"
                >
                  {(p) => (
                    <Input
                      {...p}
                      value={item.question}
                      onChange={(e) =>
                        onChange({
                          ...block,
                          items: replaceItem(block.items, i, { ...item, question: e.target.value }),
                        })
                      }
                    />
                  )}
                </Field>
                <IconButton
                  icon="trash"
                  tone="danger"
                  label={t('cms.blocks.removeQuestion', { n: i + 1 })}
                  disabled={block.items.length === 1}
                  onClick={() => onChange({ ...block, items: removeItem(block.items, i) })}
                  className="disabled:opacity-40"
                />
              </div>
              <InlineText
                label={t('cms.blocks.answer')}
                value={item.answer}
                onChange={(answer) =>
                  onChange({ ...block, items: replaceItem(block.items, i, { ...item, answer }) })
                }
                error={err(`items.${i}.answer`)}
                rows={2}
              />
            </div>
          ))}
          <Button
            variant="secondary"
            icon="plus"
            className="self-start"
            onClick={() =>
              onChange({ ...block, items: [...block.items, { question: '', answer: '' }] })
            }
          >
            {t('cms.blocks.addQuestion')}
          </Button>
        </div>
      );
  }
}

/** The first error on a field under `prefix` (a list's lines: `blocks.2.items.`). */
function firstError(error: unknown, prefix: string): string | undefined {
  for (let i = 0; i < 100; i++) {
    const e = partError(error, `${prefix}${i}`);
    if (e) return e;
  }
  return undefined;
}

function ImageBlockFields({
  block,
  onChange,
  media,
  onMedia,
  error,
  captionError,
}: {
  block: Extract<Block, { type: 'image' }>;
  onChange: (block: Block) => void;
  media: Record<string, MediaRef>;
  onMedia: (media: MediaRef) => void;
  error?: string;
  captionError?: string;
}) {
  const { t } = useTranslation();
  const [open, setOpen] = useState(false);
  const image = block.mediaId ? media[block.mediaId] : undefined;
  return (
    <div className="flex flex-col gap-3">
      <div className="flex flex-wrap items-center gap-3">
        {image && (
          <img
            src={image.url}
            alt={block.alt ?? image.alt}
            className="h-28 max-w-[220px] rounded-[10px] border border-line bg-sunken object-contain"
          />
        )}
        <Button variant="secondary" icon="image" onClick={() => setOpen(true)}>
          {image ? t('cms.blocks.changeImage') : t('cms.blocks.pickImage')}
        </Button>
      </div>
      {error && <span className="text-[12.5px] text-danger">{error}</span>}
      <Field
        label={`${t('cms.blocks.alt')} ${t('common.optional')}`}
        hint={t('cms.blocks.altHint')}
      >
        {(p) => (
          <Input
            {...p}
            value={block.alt ?? ''}
            onChange={(e) => onChange({ ...block, alt: e.target.value || undefined })}
          />
        )}
      </Field>
      <Field label={`${t('cms.blocks.caption')} ${t('common.optional')}`} error={captionError}>
        {(p) => (
          <Input
            {...p}
            value={block.caption ?? ''}
            onChange={(e) => onChange({ ...block, caption: e.target.value || undefined })}
          />
        )}
      </Field>
      <MediaPicker
        open={open}
        onClose={() => setOpen(false)}
        onPick={(m) => {
          onMedia(m);
          onChange({ ...block, mediaId: m.id });
        }}
      />
    </div>
  );
}

/**
 * A textarea for text that may carry `**bold**`, `*italic*` and `[links](/x)`: its buttons wrap
 * the selected words in the markers, so nobody has to learn them.
 */
export function InlineText({
  label,
  hint,
  value,
  onChange,
  error,
  rows,
}: {
  label: ReactNode;
  hint?: string;
  value: string;
  onChange: (value: string) => void;
  error?: string;
  rows: number;
}) {
  const { t } = useTranslation();
  const ref = useRef<HTMLTextAreaElement>(null);
  // Where the link goes, kept while it is picked: the dialog takes the keyboard from the text.
  const [linking, setLinking] = useState<{ start: number; end: number; now: TextLink | null }>();
  const put = (next: Typed) => {
    onChange(next.text);
    requestAnimationFrame(() => {
      ref.current?.focus();
      ref.current?.setSelectionRange(next.start, next.end);
    });
  };
  const wrap = (before: string, after: string) => {
    const el = ref.current;
    if (el) put(wrapSelection(value, el.selectionStart, el.selectionEnd, before, after));
  };
  const link = () => {
    const el = ref.current;
    if (!el) return;
    const { selectionStart: start, selectionEnd: end } = el;
    setLinking({ start, end, now: linkAt(value, start, end) });
  };
  const change = (next: (at: NonNullable<typeof linking>) => Typed) => {
    if (linking) put(next(linking));
    setLinking(undefined);
  };
  const tool =
    'flex min-h-9 min-w-9 items-center justify-center rounded-lg px-2 text-[13px] text-ink-2 hover:bg-sunken';
  return (
    <>
      <Field label={label} hint={hint} error={error}>
        {(p) => (
          <div className="flex flex-col gap-1">
            <div role="toolbar" aria-label={t('cms.blocks.formatting')} className="flex gap-1">
              <button
                type="button"
                className={`${tool} font-bold`}
                title={t('cms.blocks.bold')}
                onClick={() => wrap('**', '**')}
              >
                <span aria-hidden="true">B</span>
                <span className="sr-only">{t('cms.blocks.bold')}</span>
              </button>
              <button
                type="button"
                className={`${tool} italic`}
                title={t('cms.blocks.italic')}
                onClick={() => wrap('*', '*')}
              >
                <span aria-hidden="true">I</span>
                <span className="sr-only">{t('cms.blocks.italic')}</span>
              </button>
              <button type="button" className={tool} title={t('cms.blocks.link')} onClick={link}>
                {t('cms.blocks.link')}
              </button>
            </div>
            <Textarea
              {...p}
              ref={ref}
              rows={rows}
              value={value}
              onChange={(e) => onChange(e.target.value)}
            />
          </div>
        )}
      </Field>
      <LinkDialog
        open={linking !== undefined}
        value={linking?.now?.href ?? ''}
        onPick={(picked) => change((at) => withLink(value, at, picked))}
        onClear={linking?.now ? () => change(({ now }) => withoutLink(value, now!)) : undefined}
        onClose={() => setLinking(undefined)}
      />
    </>
  );
}
