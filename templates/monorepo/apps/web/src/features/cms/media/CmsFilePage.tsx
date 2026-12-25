import { useTranslation } from 'react-i18next';
import type { CmsMedia } from '@starter/api-types';
import { fileSize, type FormErrors } from '@starter/shared';
import { api } from '@/api/client';
import { keys } from '@/api/keys';
import { ButtonLink } from '@/components/Button';
import { CopyButton } from '@/components/CopyButton';
import { Card } from '@/components/Layout';
import { TextField } from '@/components/records/fields';
import {
  AboutCard,
  FormSection,
  OpenRecord,
  RecordPage,
  type ListLink,
} from '@/components/records/RecordPage';
import { useRecord } from '@/components/records/useRecord';
import { isFilm } from './kinds';
import { Thumb } from './Thumb';
import { StillShown, UsesCard } from './Uses';
import { useUses } from './useUses';

interface Values {
  name: string;
  alt: string;
}

const start = (m: CmsMedia | undefined): Values => ({ name: m?.name ?? '', alt: m?.alt ?? '' });

function check(v: Values) {
  const errors: FormErrors<Values> = {};
  if (!v.name.trim()) errors.name = 'common.required';
  return { body: errors.name ? null : { name: v.name.trim(), alt: v.alt.trim() }, errors };
}

/** One file of the library: seen large, its name, what it shows in words, and its link. */
export function CmsFilePage() {
  const { t } = useTranslation();
  return (
    <OpenRecord
      queryKey={keys.cms.media}
      read={api.cms.media.get}
      back={{ to: '/cms/media', label: t('cms.media.title') }}
    >
      {(file, back) => file && <FileRecord file={file} back={back} />}
    </OpenRecord>
  );
}

function FileRecord({ file, back }: { file: CmsMedia; back: ListLink }) {
  const { t } = useTranslation();
  const form = useRecord({
    row: file,
    start,
    check,
    update: api.cms.media.update,
    queryKey: keys.cms.media,
  });
  const uses = useUses(file.id).data?.meta.total ?? 0;
  const seen = file.mime.startsWith('image/') || isFilm(file);
  return (
    <RecordPage
      resource="cms-media"
      queryKey={keys.cms.media}
      row={file}
      form={form}
      back={back}
      title={<bdi className="break-all">{file.name}</bdi>}
      actions={
        <CopyButton text={file.url} said={t('cms.media.copied')}>
          {t('cms.media.copy')}
        </CopyButton>
      }
      remove={{
        run: () => api.cms.media.remove(file.id),
        title: t('cms.media.remove.title', { name: file.name }),
        text: t('cms.media.remove.text'),
        done: t('cms.media.remove.done'),
        note: <StillShown id={file.id} />,
        stopped: uses > 0,
      }}
      before={<Preview file={file} />}
      aside={
        <>
          <UsesCard id={file.id} />
          <AboutCard
            row={file}
            facts={[
              [t('cms.media.kind'), <bdi key="mime">{file.mime}</bdi>],
              [t('cms.media.size'), fileSize(file.size)],
              [
                t('cms.media.dimensions'),
                file.width && file.height && <bdi key="px">{`${file.width}×${file.height}`}</bdi>,
              ],
            ]}
          >
            <ButtonLink
              to={file.url}
              target="_blank"
              rel="noreferrer"
              variant="secondary"
              icon="external"
            >
              {t('cms.media.openFile')}
            </ButtonLink>
          </AboutCard>
        </>
      }
    >
      <FormSection title={t('records.details')}>
        <TextField form={form} name="name" label={t('cms.media.name')} maxLength={200} dir="auto" />
        {seen && (
          <TextField
            form={form}
            name="alt"
            label={t('cms.media.alt')}
            hint={t('cms.media.altHint')}
            maxLength={300}
          />
        )}
      </FormSection>
    </RecordPage>
  );
}

/** The file as it is: an image whole, a film that plays, a document by its sign. */
function Preview({ file }: { file: CmsMedia }) {
  return (
    <Card className="flex justify-center overflow-hidden bg-sunken p-3">
      {isFilm(file) ? (
        <video
          src={file.url}
          poster={file.poster ?? undefined}
          controls
          muted
          playsInline
          preload="none"
          className="max-h-[56vh] max-w-full rounded-[10px]"
        />
      ) : file.mime.startsWith('image/') ? (
        <img
          src={file.url}
          alt={file.alt}
          width={file.width ?? undefined}
          height={file.height ?? undefined}
          className="h-auto max-h-[56vh] w-auto max-w-full rounded-[10px] object-contain"
        />
      ) : (
        <span className="size-40">
          <Thumb media={file} />
        </span>
      )}
    </Card>
  );
}
