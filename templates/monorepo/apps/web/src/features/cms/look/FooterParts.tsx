import { useState, type ReactNode } from 'react';
import { arrayMove } from '@dnd-kit/sortable';
import { useTranslation } from 'react-i18next';
import type { MediaRef } from '@starter/api-types';
import { Button, IconButton } from '@/components/Button';
import { Field, Input } from '@/components/Field';
import { Icon } from '@/components/Icon';
import { Switch } from '@/components/Switch';
import { fieldError } from '@/lib/errors';
import { Choice } from '../components/Choice';
import { MediaPicker } from '../components/MediaPicker';
import { WordsFields } from '../components/WordsFields';
import { LinkField } from '../links/LinkField';
import { Thumb } from '../media/Thumb';
import { newLicence, newPicture, type FooterItem } from './values';

/** What the API takes at most in one item. */
const MOST = 12;

interface Editing {
  item: FooterItem;
  onChange: (item: FooterItem) => void;
  /** The last save's error, and where this item stands in what was sent. */
  error: unknown;
  path: string;
}

function Address({
  label,
  value,
  onChange,
  error,
  hint,
}: {
  label: string;
  value: string;
  onChange: (value: string) => void;
  error?: string;
  hint?: string;
}) {
  return (
    <Field label={label} error={error} hint={hint}>
      {(p) => (
        <Input
          {...p}
          dir="ltr"
          className="text-end"
          value={value}
          onChange={(e) => onChange(e.target.value)}
        />
      )}
    </Field>
  );
}

function Size({ item, onChange, label }: Pick<Editing, 'item' | 'onChange'> & { label: string }) {
  const { t } = useTranslation();
  return (
    <Choice
      label={label}
      value={item.size}
      onChange={(size) => onChange({ ...item, size })}
      options={(['small', 'medium', 'large'] as const).map((value) => ({
        value,
        label: t(`cms.look.header.sizes.${value}`),
      }))}
    />
  );
}

/** One of an item's pictures or licences: its picture and name, its place in the list, its fields. */
function Card({
  name,
  media,
  at,
  count,
  onMove,
  onRemove,
  children,
}: {
  name: string;
  media: MediaRef | null;
  at: number;
  count: number;
  onMove: (to: number) => void;
  onRemove: () => void;
  children: ReactNode;
}) {
  const { t } = useTranslation();
  return (
    <li
      role="group"
      aria-label={name}
      className="flex flex-col gap-3 rounded-[10px] border border-line p-2.5"
    >
      {/* In a narrow part the buttons go under the name: it is what tells one from another. */}
      <div className="flex flex-wrap items-center justify-end gap-1">
        <span className="flex min-w-40 flex-1 items-center gap-2">
          {media && (
            <span className="size-11 shrink-0 overflow-hidden rounded-lg border border-line bg-sunken p-1">
              <Thumb media={media} fit="object-contain" />
            </span>
          )}
          <span className="line-clamp-2 min-w-0 text-[13.5px] font-semibold wrap-anywhere">
            {name}
          </span>
        </span>
        <IconButton
          icon="up"
          label={t('cms.look.parts.up', { name })}
          disabled={at === 0}
          className="size-9 border-0 disabled:opacity-30"
          onClick={() => onMove(at - 1)}
        />
        <IconButton
          icon="down"
          label={t('cms.look.parts.down', { name })}
          disabled={at === count - 1}
          className="size-9 border-0 disabled:opacity-30"
          onClick={() => onMove(at + 1)}
        />
        <IconButton
          icon="trash"
          tone="danger"
          label={t('cms.look.columns.remove', { name })}
          className="size-9 border-0"
          onClick={onRemove}
        />
      </div>
      {children}
    </li>
  );
}

/** A place on Google Maps: its link, whether the map itself is drawn, the address in words. */
export function MapFields({ item, onChange, error, path }: Editing) {
  const { t } = useTranslation();
  const { map } = item;
  const set = (change: Partial<FooterItem['map']>) =>
    onChange({ ...item, map: { ...map, ...change } });
  return (
    <>
      <Address
        label={t('cms.look.parts.mapUrl')}
        hint={t('cms.look.parts.mapHint')}
        error={fieldError(error, `${path}.map.url`)}
        value={map.url}
        // The map drawn is this link's own: another link's is found when it is saved.
        onChange={(url) => set({ url, embed: null })}
      />
      <Switch checked={map.show} onChange={(show) => set({ show })}>
        <span className="font-medium">{t('cms.look.parts.mapShow')}</span>
      </Switch>
      {map.show && map.url.trim() && !map.embed && (
        <p className="flex items-start gap-2 text-[12.5px] text-muted">
          <Icon name="info" size={16} className="mt-0.5 shrink-0" />
          {t('cms.look.parts.mapLater')}
        </p>
      )}
      <WordsFields
        label={t('cms.look.parts.mapAddress')}
        value={map.address}
        onChange={(address) => set({ address })}
      />
    </>
  );
}

/** Pictures side by side, from the library: what each says, and where it leads. */
export function PicturesFields({ item, onChange, error, path }: Editing) {
  const { t } = useTranslation();
  const [picking, setPicking] = useState(false);
  const { images } = item;
  const set = (next: FooterItem['images']) => onChange({ ...item, images: next });
  return (
    <>
      <Size item={item} onChange={onChange} label={t('cms.look.parts.pictureSize')} />
      {images.length > 0 && (
        <ul className="flex flex-col gap-2">
          {images.map((x, i) => (
            <Card
              key={x.id}
              name={x.alt.ar.trim() || x.media?.name || t('cms.look.parts.picture', { n: i + 1 })}
              media={x.media}
              at={i}
              count={images.length}
              onMove={(to) => set(arrayMove(images, i, to))}
              onRemove={() => set(images.filter((y) => y.id !== x.id))}
            >
              <WordsFields
                label={t('cms.look.parts.alt')}
                value={x.alt}
                onChange={(alt) => set(images.map((y) => (y.id === x.id ? { ...y, alt } : y)))}
              />
              <LinkField
                label={t('cms.look.parts.pictureHref')}
                error={fieldError(error, `${path}.images.${i}.href`)}
                value={x.href}
                onChange={(href) => set(images.map((y) => (y.id === x.id ? { ...y, href } : y)))}
              />
            </Card>
          ))}
        </ul>
      )}
      <Button
        variant="secondary"
        icon="image"
        className="self-start"
        disabled={images.length >= MOST}
        onClick={() => setPicking(true)}
      >
        {t('cms.look.parts.addPicture')}
      </Button>
      <p className="text-[12.5px] text-faint">{t('cms.look.parts.pictureTypes')}</p>
      <MediaPicker
        open={picking}
        onPick={(media) => set([...images, newPicture(media)])}
        onClose={() => setPicking(false)}
      />
    </>
  );
}

/** The licences: each whose it is, its number, its mark, and where a visitor checks it. */
export function LicencesFields({ item, onChange, error, path }: Editing) {
  const { t } = useTranslation();
  const [picking, setPicking] = useState<string | null>(null);
  const { licences } = item;
  const set = (next: FooterItem['licences']) => onChange({ ...item, licences: next });
  const change = (id: string, part: Partial<FooterItem['licences'][number]>) =>
    set(licences.map((x) => (x.id === id ? { ...x, ...part } : x)));
  return (
    <>
      <Size item={item} onChange={onChange} label={t('cms.look.parts.markSize')} />
      {licences.length > 0 && (
        <ul className="flex flex-col gap-2">
          {licences.map((x, i) => (
            <Card
              key={x.id}
              name={x.name.ar.trim() || t('cms.look.parts.licence', { n: i + 1 })}
              media={x.media}
              at={i}
              count={licences.length}
              onMove={(to) => set(arrayMove(licences, i, to))}
              onRemove={() => set(licences.filter((y) => y.id !== x.id))}
            >
              <WordsFields
                label={t('cms.look.parts.licenceName')}
                hint={t('cms.look.parts.licenceNameHint')}
                error={(l) => fieldError(error, `${path}.licences.${i}.name.${l}`)}
                value={x.name}
                onChange={(name) => change(x.id, { name })}
              />
              <Address
                label={t('cms.look.parts.licenceNumber')}
                error={fieldError(error, `${path}.licences.${i}.number`)}
                value={x.number}
                onChange={(number) => change(x.id, { number })}
              />
              <span className="flex flex-wrap gap-2">
                <Button variant="secondary" icon="image" onClick={() => setPicking(x.id)}>
                  {t(x.media ? 'cms.look.parts.changeMark' : 'cms.look.parts.pickMark')}
                </Button>
                {x.media && (
                  <Button variant="ghost" onClick={() => change(x.id, { media: null })}>
                    {t('cms.look.parts.noMark')}
                  </Button>
                )}
              </span>
              <LinkField
                label={t('cms.look.parts.licenceHref')}
                hint={t('cms.look.parts.licenceHrefHint')}
                error={fieldError(error, `${path}.licences.${i}.href`)}
                value={x.href}
                onChange={(href) => change(x.id, { href })}
              />
            </Card>
          ))}
        </ul>
      )}
      <Button
        variant="secondary"
        icon="plus"
        className="self-start"
        disabled={licences.length >= MOST}
        onClick={() => set([...licences, newLicence()])}
      >
        {t('cms.look.parts.addLicence')}
      </Button>
      <p className="text-[12.5px] text-faint">{t('cms.look.parts.pictureTypes')}</p>
      <MediaPicker
        open={picking !== null}
        onPick={(media) => picking && change(picking, { media })}
        onClose={() => setPicking(null)}
      />
    </>
  );
}
