import { useTranslation } from 'react-i18next';
import { Button, IconButton } from '@/components/Button';
import { Field, Input } from '@/components/Field';
import { Icon } from '@/components/Icon';
import { Card, CardHeader } from '@/components/Layout';
import { SortableList } from '@/components/Sortable';
import { fieldError } from '@/lib/errors';
import { WordsFields } from '../components/WordsFields';
import { mapLinkIn, OFFICES_MAX, type OfficeValues } from './offices';

let made = 0;
const newOffice = (): OfficeValues => ({
  id: `new-${(made += 1)}`,
  name: { ar: '', en: '' },
  address: { ar: '', en: '' },
  mapUrl: '',
  phone: '',
});

/** The site's offices: added, removed, put in order, each a name and its place on Google Maps. */
export function OfficesCard({
  offices,
  onChange,
  error,
  editable,
}: {
  offices: OfficeValues[];
  onChange: (offices: OfficeValues[]) => void;
  error: unknown;
  editable: boolean;
}) {
  const { t } = useTranslation();
  const nameOf = (o: OfficeValues) => o.name.ar.trim() || t('cms.settings.offices.new');

  const office = (o: OfficeValues) => {
    const at = `offices.${offices.findIndex((x) => x.id === o.id)}`;
    const wrong = (field: string) => fieldError(error, `${at}.${field}`);
    const change = (patch: Partial<OfficeValues>) =>
      onChange(offices.map((x) => (x.id === o.id ? { ...x, ...patch } : x)));
    return (
      <div
        role="group"
        aria-label={nameOf(o)}
        className="flex min-w-0 flex-col gap-3 rounded-xl border border-line p-3"
      >
        <div className="flex items-center justify-between gap-2">
          <span className="min-w-0 truncate font-semibold">{nameOf(o)}</span>
          {editable && (
            <IconButton
              icon="trash"
              tone="danger"
              label={t('cms.settings.offices.remove', { name: nameOf(o) })}
              onClick={() => onChange(offices.filter((x) => x.id !== o.id))}
            />
          )}
        </div>
        <WordsFields
          label={t('cms.settings.offices.name')}
          value={o.name}
          onChange={(name) => change({ name })}
          error={(l) => wrong(`name.${l}`)}
        />
        <Field
          label={t('cms.settings.offices.mapUrl')}
          hint={t('cms.settings.offices.mapUrlHint')}
          error={wrong('mapUrl') && t('cms.settings.offices.mapUrlWrong')}
        >
          {(p) => (
            <Input
              {...p}
              dir="ltr"
              placeholder="https://maps.app.goo.gl/"
              value={o.mapUrl}
              onChange={(e) => change({ mapUrl: mapLinkIn(e.target.value) })}
            />
          )}
        </Field>
        <details
          className="group"
          open={wrong('address.ar') || wrong('address.en') || wrong('phone') ? true : undefined}
        >
          <summary className="inline-flex min-h-11 cursor-pointer items-center gap-1.5 text-[13.5px] font-semibold text-brand">
            {t('cms.settings.offices.more')}
            <Icon name="down" size={16} className="group-open:rotate-180" />
          </summary>
          <div className="flex flex-col gap-3 pt-1">
            <WordsFields
              label={t('cms.settings.offices.address')}
              value={o.address}
              onChange={(address) => change({ address })}
              error={(l) => wrong(`address.${l}`)}
            />
            <Field label={t('cms.settings.offices.phone')} error={wrong('phone')}>
              {(p) => (
                <Input
                  {...p}
                  type="tel"
                  dir="ltr"
                  className="text-end"
                  maxLength={30}
                  value={o.phone}
                  onChange={(e) => change({ phone: e.target.value })}
                />
              )}
            </Field>
          </div>
        </details>
      </div>
    );
  };

  return (
    <Card className="flex flex-col gap-3 pb-4">
      <CardHeader title={t('cms.settings.offices.title')} />
      <div className="flex flex-col gap-3 px-4">
        <p className="text-[13.5px] text-muted">{t('cms.settings.offices.hint')}</p>
        <SortableList
          items={offices}
          nameOf={nameOf}
          onReorder={onChange}
          className="flex flex-col gap-3"
          align="start"
          locked={!editable}
        >
          {office}
        </SortableList>
        {editable && (
          <Button
            variant="outline"
            icon="plus"
            className="self-start"
            disabled={offices.length >= OFFICES_MAX}
            onClick={() => onChange([...offices, newOffice()])}
          >
            {t('cms.settings.offices.add')}
          </Button>
        )}
      </div>
    </Card>
  );
}
