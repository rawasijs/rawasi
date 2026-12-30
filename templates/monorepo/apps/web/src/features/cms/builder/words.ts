import { inlineToText } from '@rawasi/cms';
import type { ParseKeys } from 'i18next';
import { useTranslation } from 'react-i18next';
import type { Block, SectionField } from '@starter/api-types';
import type { IconName } from '@/components/Icon';

const ICONS: Record<string, IconName> = {
  scenes: 'film',
  film: 'play',
  steps: 'steps',
  numbers: 'hash',
  cards: 'dashboard',
  split: 'columns',
  compare: 'redirect',
  questions: 'help',
  logos: 'building',
  posts: 'post',
  plans: 'wallet',
  action: 'megaphone',
  hero: 'star',
  gallery: 'image',
  stories: 'heart',
  offer: 'gift',
  form: 'mail',
  shared: 'copy',
  heading: 'post',
  image: 'image',
  video: 'play',
  faq: 'help',
  button: 'link',
};
export const partIcon = (block: Block): IconName =>
  ICONS[block.type === 'section' ? block.section : block.type] ?? 'page';
export const sectionIcon = (type: string): IconName => ICONS[type] ?? 'page';

/**
 * The builder's words for what a project may add to: a section, a field or a choice with no words
 * of its own in the strings (`cms.sections`) shows by the name it has in the code.
 */
export function useSectionWords() {
  const { t, i18n } = useTranslation();
  const word = (key: string, fallback: string): string =>
    i18n.exists(key) ? String(t(key as ParseKeys)) : fallback;
  return {
    name: (type: string) => word(`cms.sections.types.${type}.name`, type),
    about: (type: string) => word(`cms.sections.types.${type}.about`, ''),
    field: (f: Pick<SectionField, 'name' | 'kind' | 'accept'>) => {
      const picture = f.name === 'media' && f.accept === 'image';
      return word(`cms.sections.fields.${picture ? 'picture' : f.name}`, f.name);
    },
    hint: (f: Pick<SectionField, 'name'>) => word(`cms.sections.hints.${f.name}`, '') || undefined,
    option: (f: Pick<SectionField, 'name'>, option: string) =>
      word(`cms.sections.options.${f.name}.${option}`, option),
    /** What a `pick` with nothing chosen means. */
    none: (f: Pick<SectionField, 'name'>) => word(`cms.sections.none.${f.name}`, t('common.none')),
    part: (block: Block) =>
      block.type === 'section'
        ? word(`cms.sections.types.${block.section}.name`, block.section)
        : t(`cms.blocks.types.${block.type}`),
  };
}

/** Where the words that name a part with no title are, the likeliest first. */
const GIST = 'question name label value before quote caption text formTitle'.split(' ');
const firstText = (value: unknown, depth = 0): string => {
  if (typeof value !== 'object' || value === null || depth > 3) return '';
  const data = value as Record<string, unknown>;
  // A title's end is a field of its own (the accent colour): both are its words.
  const title = [data.title, data.accent].filter((x) => typeof x === 'string' && x).join(' ');
  if (title) return title;
  for (const name of GIST) if (typeof data[name] === 'string' && data[name]) return data[name];
  return Array.isArray(data.items) ? firstText(data.items[0], depth + 1) : '';
};

/** What tells a part, or an entry of a list, from the others: its first words, as they are read. */
export const gistOf = (value: Block | Record<string, unknown>): string =>
  inlineToText(firstText('type' in value && value.type === 'section' ? value.data : value));
