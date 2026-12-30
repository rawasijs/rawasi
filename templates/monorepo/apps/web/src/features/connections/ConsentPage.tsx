import { useState } from 'react';
import { useMutation, useQuery } from '@tanstack/react-query';
import { useTranslation } from 'react-i18next';
import { useSearchParams } from 'react-router';
import type { OauthRequestInfo, PermissionGroup } from '@starter/api-types';
import { api } from '@/api/client';
import { keys } from '@/api/keys';
import { Button } from '@/components/Button';
// rawasi:feature organizations
import { Field, Select } from '@/components/Field';
// rawasi:end organizations
import { EmptyState, ErrorState, FormError, Skeleton } from '@/components/States';
import { useSession } from '@/features/auth/useSession';
import { Brand } from '@/layout/Brand';
import { permissionsOf } from './access';
import { AccessChoice } from './AccessChoice';
import { useChosenPlace, usePlaces, type Place } from './places';

/** What the program wrote in the address (OAuth's own names), or null when a part is missing. */
function readRequest(q: URLSearchParams) {
  const clientId = q.get('client_id');
  const redirectUri = q.get('redirect_uri');
  const codeChallenge = q.get('code_challenge');
  if (!clientId || !redirectUri || q.get('response_type') !== 'code') return null;
  // Without a proof (PKCE) the API lets in only an app that has a secret.
  if (codeChallenge && q.get('code_challenge_method') !== 'S256') return null;
  const [state, resource] = [q.get('state'), q.get('resource')];
  return {
    asked: { clientId, redirectUri, ...(state ? { state } : {}) },
    proof: {
      ...(codeChallenge ? { codeChallenge, codeChallengeMethod: 'S256' as const } : {}),
      ...(resource ? { resource } : {}),
    },
  };
}
type Asked = NonNullable<ReturnType<typeof readRequest>>;

/** Inside another site's page, where a press on «allow» may not be meant. */
const isFramed = () => window.top !== window.self;

/**
 * Where a program (Claude, ChatGPT…) sends the person who connects it: who asks, where the answer
 * goes, how far it may go. Yes sends them back with a code; No, with nothing.
 */
export function ConsentPage() {
  const { t } = useTranslation();
  const [params] = useSearchParams();
  const request = readRequest(params);
  const places = usePlaces();
  return (
    <main className="flex min-h-dvh flex-col items-center justify-center gap-6 bg-ground px-4 py-8">
      <div className="flex items-center gap-3 rounded-2xl bg-nav px-4 py-2.5 text-nav-ink">
        <Brand />
      </div>
      <div className="w-full max-w-[560px] rounded-2xl border border-line bg-surface p-5 sm:p-7">
        {isFramed() ? (
          <EmptyState icon="alert">{t('connections.consent.framed')}</EmptyState>
        ) : !request ? (
          <EmptyState icon="alert">{t('connections.consent.invalid')}</EmptyState>
        ) : places.length === 0 ? (
          <EmptyState icon="lock">{t('connections.consent.forbidden')}</EmptyState>
        ) : (
          <Consent request={request} places={places} />
        )}
      </div>
    </main>
  );
}

function Consent({ request, places }: { request: Asked; places: Place[] }) {
  const { t } = useTranslation();
  const { user } = useSession();
  const at = useChosenPlace(places);
  const { place } = at;
  const asked = useQuery({
    queryKey: [...keys.connections, 'request', request.asked],
    queryFn: () => api.connections.request(request.asked),
    staleTime: Infinity,
    retry: false,
  });
  const info = useQuery({
    queryKey: [...place.kind.queryKey, 'info', place.id],
    queryFn: place.kind.api.info,
  });
  if (asked.isError) return <ErrorState error={asked.error} onRetry={() => void asked.refetch()} />;
  if (!asked.data) return <Skeleton rows={5} />;
  const who = asked.data;
  const onDevice = who.returnsTo === 'localhost' || who.returnsTo === '127.0.0.1';
  return (
    <div className="flex flex-col gap-4">
      <h1 className="font-display text-[22px] leading-title font-semibold">
        {t('connections.consent.title', { name: who.name })}
      </h1>
      <p className="text-muted">{t('connections.consent.as', { name: user?.name ?? '' })}</p>
      <dl className="flex flex-wrap items-center gap-x-2 rounded-xl bg-sunken px-3.5 py-3 text-[14px]">
        <dt className="text-muted">{t('connections.consent.back')}</dt>
        <dd className="font-semibold">
          {onDevice ? t('connections.consent.device') : <bdi dir="ltr">{who.returnsTo}</bdi>}
        </dd>
        <dd className="basis-full pt-1 text-[13px] text-muted">{t('connections.consent.trust')}</dd>
      </dl>
      {/* rawasi:feature organizations */}
      <Field label={t('connections.consent.where')}>
        {(p) => (
          <Select {...p} value={place.id} onChange={(e) => at.choose(e.target.value)}>
            {at.offered.map((o) => (
              <option key={o.id} value={o.id}>
                {o.name}
              </option>
            ))}
          </Select>
        )}
      </Field>
      {/* rawasi:end organizations */}
      {info.isError ? (
        <ErrorState error={info.error} onRetry={() => void info.refetch()} />
      ) : info.data ? (
        <Answer
          key={place.id}
          request={request}
          who={who}
          place={place}
          groups={info.data.grantable}
        />
      ) : (
        <Skeleton rows={3} />
      )}
    </div>
  );
}

function Answer({
  request,
  who,
  place,
  groups,
}: {
  request: Asked;
  who: OauthRequestInfo;
  place: Place;
  groups: PermissionGroup[];
}) {
  const { t } = useTranslation();
  const [permissions, setPermissions] = useState(() => permissionsOf('read', groups));
  const [gone, setGone] = useState(false);
  const go = (url: string) => {
    setGone(true);
    window.location.assign(url);
  };
  const allow = useMutation({
    mutationFn: () => place.kind.api.allow({ ...request.asked, ...request.proof, permissions }),
    onSuccess: (answer) => go(answer.redirectTo),
  });
  if (gone)
    return (
      <p role="status" className="py-6 text-center text-muted">
        {t('connections.consent.going')}
      </p>
    );
  return (
    <>
      <h2 className="font-semibold">{t('connections.consent.choose')}</h2>
      <AccessChoice groups={groups} value={permissions} onChange={setPermissions} />
      <FormError error={allow.error} />
      <div className="flex flex-wrap gap-2.5">
        <Button
          className="flex-1"
          busy={allow.isPending}
          disabled={permissions.length === 0}
          onClick={() => allow.mutate()}
        >
          {t('connections.consent.allow')}
        </Button>
        <Button
          variant="secondary"
          className="flex-1"
          disabled={allow.isPending}
          onClick={() => go(who.refuseUrl)}
        >
          {t('connections.consent.refuse')}
        </Button>
      </div>
    </>
  );
}
