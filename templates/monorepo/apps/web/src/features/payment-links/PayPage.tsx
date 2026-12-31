import { useEffect, type ReactNode } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useTranslation } from 'react-i18next';
import { useParams, useSearchParams } from 'react-router';
import type { PayPage as Asked } from '@starter/api-types';
import { civilDate, instantDate } from '@starter/shared';
import { api } from '@/api/client';
import { Button } from '@/components/Button';
import { Facts } from '@/components/Facts';
import { Icon, type IconName } from '@/components/Icon';
import { Card } from '@/components/Layout';
import { FormError, Skeleton } from '@/components/States';
import { useSar } from './words';

/** Set on the way back from the gateway: whether it was paid is asked, never read from here. */
const BACK = 'back';

/**
 * What someone was asked to pay, for whoever has the link: what it is for and who asks, the way to the
 * gateway's page, and the receipt once it is paid.
 */
export function PayPage() {
  const { token = '' } = useParams();
  const { t } = useTranslation();
  const client = useQueryClient();
  const [params] = useSearchParams();
  const back = params.has(BACK);
  const key = ['pay', token];
  const q = useQuery({
    queryKey: key,
    // Back from the gateway: the API asks it, so the first answer is already the true one.
    queryFn: () => (back ? api.paymentLinks.pay.confirm(token) : api.paymentLinks.pay.view(token)),
    retry: false,
  });
  const again = useMutation({
    mutationFn: () => api.paymentLinks.pay.confirm(token),
    onSuccess: (now) => client.setQueryData(key, now),
  });
  const pay = useMutation({
    mutationFn: () => api.paymentLinks.pay.checkout(token),
    onSuccess: ({ redirectUrl }) => window.location.assign(redirectUrl),
  });
  const link = q.data;
  useEffect(() => {
    if (link) document.title = `${t('pay.title')} | ${link.seller}`;
  }, [link, t]);

  if (q.isPending)
    return (
      <Frame>
        <Skeleton rows={4} />
        {back && <p className="pb-4 text-center text-muted">{t('pay.checking')}</p>}
      </Frame>
    );
  if (!link)
    return (
      <Frame>
        <State icon="alert" title={t('pay.notFound')} text={t('pay.notFoundText')} />
      </Frame>
    );
  const waits = link.status === 'pending' && !link.expired;
  return (
    <Frame>
      <Head link={link} />
      <div className="flex flex-col gap-5 p-6">
        <Facts
          facts={[
            [t('pay.for'), link.description],
            [t('pay.reference'), link.reference],
            [t('pay.payBy'), waits && link.payBy ? civilDate(link.payBy) : null],
            [t('pay.paidAt'), link.paidAt && instantDate(link.paidAt)],
          ]}
        />
        {waits && back && (
          <div
            role="status"
            className="flex flex-col gap-3 rounded-xl bg-amber-soft p-4 text-amber"
          >
            <p>{t('pay.notYet')}</p>
            <Button variant="secondary" busy={again.isPending} onClick={() => again.mutate()}>
              {t('pay.refresh')}
            </Button>
          </div>
        )}
        {waits &&
          (link.online ? (
            <>
              <Button
                icon="lock"
                variant={back ? 'secondary' : 'primary'}
                // It stays busy while the browser leaves for the gateway: a second press opens no other.
                busy={pay.isPending || pay.isSuccess}
                onClick={() => pay.mutate()}
              >
                {t('pay.pay')}
              </Button>
              <p className="text-center text-[13px] text-faint">{t('pay.safe')}</p>
            </>
          ) : (
            <p className="text-center text-muted">{t('pay.offline', { seller: link.seller })}</p>
          ))}
        {!waits && link.status !== 'paid' && (
          <p className="text-center text-muted">{t('pay.ask', { seller: link.seller })}</p>
        )}
        {link.status === 'paid' && (
          <Button
            variant="secondary"
            className="print:hidden"
            onClick={() => {
              window.print();
            }}
          >
            {t('pay.print')}
          </Button>
        )}
        <FormError error={pay.error ?? again.error} />
      </div>
    </Frame>
  );
}

/** Who asks and for how much; once it is over, how it ended. */
function Head({ link }: { link: Asked }) {
  const { t } = useTranslation();
  const sar = useSar();
  if (link.status === 'paid')
    return (
      <State
        icon="check"
        good
        title={t('pay.paid')}
        amount={sar(link.amount)}
        text={
          link.refundedAmount > 0
            ? t('pay.refundedPart', { amount: sar(link.refundedAmount) })
            : link.seller
        }
      />
    );
  if (link.status === 'refunded')
    return <State icon="undo" title={t('pay.refunded')} amount={sar(link.amount)} />;
  if (link.status === 'cancelled') return <State icon="close" title={t('pay.cancelled')} />;
  if (link.expired) return <State icon="clock" title={t('pay.expired')} />;
  return (
    <header className="flex flex-col gap-1 border-b border-line-soft px-6 pt-7 pb-6 text-center">
      <p className="text-muted">{t('pay.hello', { name: link.payerName })}</p>
      <h1 className="text-lg font-semibold">{t('pay.asks', { seller: link.seller })}</h1>
      <p className="num py-1 font-display text-[40px] leading-tight font-semibold">
        {sar(link.amount)}
      </p>
      <p className="text-[13px] text-faint">{t('pay.vat')}</p>
    </header>
  );
}

function State({
  icon,
  title,
  text,
  amount,
  good = false,
}: {
  icon: IconName;
  title: string;
  text?: string;
  amount?: string;
  good?: boolean;
}) {
  return (
    <header className="flex flex-col items-center gap-1.5 border-b border-line-soft px-6 pt-7 pb-6 text-center">
      <span
        className={`mb-1 inline-flex size-14 items-center justify-center rounded-full ${good ? 'bg-brand-soft text-brand' : 'bg-sunken text-muted'}`}
      >
        <Icon name={icon} size={28} />
      </span>
      <h1 className="text-xl font-semibold">{title}</h1>
      {amount && <p className="num font-display text-[32px] font-semibold">{amount}</p>}
      {text && <p className="text-muted">{text}</p>}
    </header>
  );
}

const Frame = ({ children }: { children: ReactNode }) => (
  <main className="flex min-h-screen items-center justify-center bg-ground px-4 py-10">
    <Card className="w-full max-w-[440px] overflow-hidden">{children}</Card>
  </main>
);
