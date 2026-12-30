import { useTranslation } from 'react-i18next';
import { useSearchParams } from 'react-router';
import type { CmsRedirect } from '@starter/api-types';
import type { FormErrors } from '@starter/shared';
import { api } from '@/api/client';
import { keys } from '@/api/keys';
import { TextField } from '@/components/records/fields';
import {
  AboutCard,
  FormSection,
  OpenRecord,
  RecordPage,
  type ListLink,
} from '@/components/records/RecordPage';
import { useRecord } from '@/components/records/useRecord';
import { LinkField } from '../links/LinkField';
import { LinksOf } from '../links/LinksOf';

/** An address leads to another, on the site or elsewhere: it cannot call or write to anyone. */
const WAYS = ['site', 'web'] as const;

interface Values {
  fromPath: string;
  toPath: string;
}

const start = (r: CmsRedirect | undefined, from = ''): Values => ({
  fromPath: r?.fromPath ?? from,
  toPath: r?.toPath ?? '',
});

function check(v: Values) {
  const body = { fromPath: v.fromPath.trim(), toPath: v.toPath.trim() };
  const errors: FormErrors<Values> = {};
  if (!body.fromPath) errors.fromPath = 'common.required';
  if (!body.toPath) errors.toPath = 'common.required';
  return { body: Object.keys(errors).length ? null : body, errors };
}

/** An old address, and where its visitors are sent. */
export function CmsRedirectPage() {
  const { t } = useTranslation();
  return (
    <OpenRecord
      queryKey={keys.cms.redirects}
      read={api.cms.redirects.get}
      back={{ to: '/cms/redirects', label: t('cms.redirects.title') }}
    >
      {(redirect, back) => <RedirectRecord redirect={redirect} back={back} />}
    </OpenRecord>
  );
}

function RedirectRecord({ redirect, back }: { redirect: CmsRedirect | undefined; back: ListLink }) {
  const { t } = useTranslation();
  // «حوّله» on an address asked for in vain (`CmsMissingPathsPage`): only where it leads is left.
  const [params] = useSearchParams();
  const from = params.get('from') ?? '';
  const form = useRecord({
    row: redirect,
    start: (r: CmsRedirect | undefined) => start(r, from),
    check,
    create: api.cms.redirects.create,
    update: api.cms.redirects.update,
    queryKey: keys.cms.redirects,
    also: [keys.cms.missingPaths],
  });
  return (
    <RecordPage
      resource="cms-redirects"
      queryKey={keys.cms.redirects}
      row={redirect}
      form={form}
      back={back}
      title={redirect ? <bdi dir="ltr">{redirect.fromPath}</bdi> : t('cms.redirects.add')}
      subtitle={redirect ? undefined : t('cms.redirects.note')}
      submit={t('cms.redirects.submit')}
      again
      remove={
        redirect && {
          run: () => api.cms.redirects.remove(redirect.id),
          title: t('cms.redirects.remove.title', { name: redirect.fromPath }),
          text: t('cms.redirects.remove.text'),
          done: t('cms.redirects.remove.done'),
        }
      }
      aside={redirect && <AboutCard row={redirect} />}
    >
      <FormSection title={t('records.details')}>
        <TextField
          form={form}
          name="fromPath"
          label={t('cms.redirects.from')}
          hint={t('cms.redirects.fromHint')}
          placeholder="/old-page"
          ltr
        />
        <LinksOf locale="ar" targets={redirect?.target ? [redirect.target] : undefined}>
          <LinkField
            label={t('cms.redirects.to')}
            error={form.error('toPath')}
            ways={WAYS}
            required
            value={form.values.toPath}
            onChange={(href) => form.set('toPath', href)}
          />
        </LinksOf>
      </FormSection>
    </RecordPage>
  );
}
