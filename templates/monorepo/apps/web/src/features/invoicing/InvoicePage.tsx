import { useState } from 'react';
import { useCan } from '@rawasi/react-hooks';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useTranslation } from 'react-i18next';
import { Link, useNavigate, useParams } from 'react-router';
import type { TaxInvoice, InvoicingSeller } from '@starter/api-types';
import { COMMA, instantDate, invoiceStatusTone, money, zatcaTone } from '@starter/shared';
import { api } from '@/api/client';
import { keys } from '@/api/keys';
import { Button, ButtonLink } from '@/components/Button';
import { Chip } from '@/components/Chip';
import { ConfirmDialog, Dialog } from '@/components/Dialog';
import { Field, Input } from '@/components/Field';
import { Card, PageHeader, TableBox } from '@/components/Layout';
import { QrCode } from '@/components/QrCode';
import { ErrorState, FormError, Skeleton } from '@/components/States';
import { useToast } from '@/components/useToast';
// rawasi:feature payment-links
import { PaymentCard } from '@/features/payment-links/PaymentCard';
// rawasi:end payment-links
import { fieldError } from '@/lib/errors';

/** An invoice or a credit note: printable, and what can be done with it now. */
export function InvoicePage() {
  const { id = '' } = useParams();
  const { t } = useTranslation();
  const q = useQuery({
    queryKey: [...keys.invoicing, id],
    queryFn: () => api.invoicing.get(id),
  });
  const seller = useQuery({
    queryKey: [...keys.invoicing, 'seller'],
    queryFn: api.invoicing.seller,
  });
  return (
    <>
      <Link to="/invoicing" className="print:hidden text-[13.5px]">
        {t('invoicing.view.back')}
      </Link>
      {q.isPending ? (
        <Skeleton rows={8} />
      ) : q.isError ? (
        <ErrorState error={q.error} onRetry={() => void q.refetch()} />
      ) : (
        <>
          <PageHeader
            title={`${t(`invoicing.kinds.${q.data.kind}`)} ${q.data.number ?? t('invoicing.draftNumber')}`}
            subtitle={t(`invoicing.types.${q.data.type}`)}
            actions={<Actions invoice={q.data} />}
          />
          <ZatcaNotes invoice={q.data} />
          {/* rawasi:feature payment-links */}
          {q.data.kind === 'invoice' && q.data.status === 'issued' && (
            <div className="print:hidden">
              <PaymentCard record={{ subjectType: 'invoicing-invoices', subjectId: q.data.id }} />
            </div>
          )}
          {/* rawasi:end payment-links */}
          <Document invoice={q.data} seller={seller.data} />
        </>
      )}
    </>
  );
}

function Actions({ invoice }: { invoice: TaxInvoice }) {
  const { t } = useTranslation();
  const { can } = useCan();
  const toast = useToast();
  const navigate = useNavigate();
  const client = useQueryClient();
  const [asking, setAsking] = useState<'issue' | 'remove' | 'credit' | 'send' | null>(null);
  const refresh = () => client.invalidateQueries({ queryKey: keys.invoicing });
  const issue = useMutation({
    mutationFn: () => api.invoicing.issue(invoice.id),
    onSuccess: (issued) => {
      setAsking(null);
      void refresh();
      toast(t('invoicing.view.issued', { number: issued.number }));
    },
  });
  const remove = useMutation({
    mutationFn: () => api.invoicing.remove(invoice.id),
    onSuccess: () => {
      void refresh();
      toast(t('invoicing.view.removed'));
      void navigate('/invoicing');
    },
  });
  const resend = useMutation({
    mutationFn: () => api.invoicing.resend(invoice.id),
    onSuccess: () => toast(t('invoicing.view.resent')),
  });
  const pdf = useMutation({
    mutationFn: () => api.invoicing.pdf(invoice.id),
    onSuccess: (blob) => download(blob, `${invoice.number ?? invoice.id}.pdf`),
  });
  const xml = useMutation({
    mutationFn: () => api.invoicing.xml(invoice.id),
    onSuccess: (blob) => download(blob, `${invoice.number ?? invoice.id}.xml`),
  });
  const draft = invoice.status === 'draft';

  return (
    <div className="flex flex-wrap gap-2.5 print:hidden">
      {draft && can('invoicing-invoices:update') && (
        <ButtonLink to={`/invoicing/${invoice.id}/edit`} variant="secondary" icon="edit">
          {t('common.edit')}
        </ButtonLink>
      )}
      {draft && can('invoicing-invoices:delete') && (
        <Button variant="secondary" icon="trash" onClick={() => setAsking('remove')}>
          {t('invoicing.view.remove')}
        </Button>
      )}
      {draft && can('invoicing-invoices:issue') && (
        <Button icon="check" onClick={() => setAsking('issue')}>
          {t('invoicing.view.issue')}
        </Button>
      )}
      {!draft && (
        <Button variant="secondary" onClick={() => window.print()}>
          {t('invoicing.view.print')}
        </Button>
      )}
      {!draft && (
        <Button variant="secondary" busy={pdf.isPending} onClick={() => pdf.mutate()}>
          {t('invoicing.view.pdf')}
        </Button>
      )}
      {!draft && can('invoicing-invoices:issue') && (
        <Button variant="secondary" icon="mail" onClick={() => setAsking('send')}>
          {t('invoicing.view.send')}
        </Button>
      )}
      {invoice.zatca.status !== 'off' && (
        <Button variant="secondary" busy={xml.isPending} onClick={() => xml.mutate()}>
          {t('invoicing.view.xml')}
        </Button>
      )}
      {invoice.zatca.status === 'pending' && can('invoicing-invoices:issue') && (
        <Button variant="secondary" busy={resend.isPending} onClick={() => resend.mutate()}>
          {t('invoicing.view.resend')}
        </Button>
      )}
      {invoice.creditable > 0 && can('invoicing-invoices:issue') && (
        <Button variant="outline" onClick={() => setAsking('credit')}>
          {t('invoicing.view.creditNote')}
        </Button>
      )}
      <Dialog
        open={asking === 'issue'}
        title={t('invoicing.view.issueTitle')}
        onClose={() => setAsking(null)}
      >
        <p className="text-muted">{t('invoicing.view.issueText')}</p>
        <FormError error={issue.error} />
        <div className="flex flex-wrap justify-end gap-2.5">
          <Button variant="secondary" onClick={() => setAsking(null)}>
            {t('common.cancel')}
          </Button>
          <Button busy={issue.isPending} onClick={() => issue.mutate()}>
            {t('invoicing.view.issue')}
          </Button>
        </div>
      </Dialog>
      <ConfirmDialog
        open={asking === 'remove'}
        title={t('invoicing.view.removeTitle')}
        text={t('invoicing.view.removeText')}
        confirm={t('invoicing.view.remove')}
        busy={remove.isPending}
        error={remove.error}
        onConfirm={() => remove.mutate()}
        onClose={() => setAsking(null)}
      />
      {asking === 'credit' && <CreditDialog invoice={invoice} onClose={() => setAsking(null)} />}
      {asking === 'send' && <SendDialog invoice={invoice} onClose={() => setAsking(null)} />}
      <FormError error={pdf.error} />
    </div>
  );
}

/** Saves a file the API sent, with the session. */
function download(blob: Blob, name: string) {
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = name;
  a.click();
  URL.revokeObjectURL(url);
}

/** Emails the document, its PDF attached: to the buyer's address unless another is typed. */
function SendDialog({ invoice, onClose }: { invoice: TaxInvoice; onClose: () => void }) {
  const { t } = useTranslation();
  const toast = useToast();
  const [email, setEmail] = useState(invoice.buyer.email ?? '');
  const send = useMutation({
    mutationFn: () => api.invoicing.send(invoice.id, email.trim() || undefined),
    onSuccess: (r) => {
      toast(t('invoicing.view.sent', { email: r.email }));
      onClose();
    },
  });
  return (
    <Dialog
      open
      title={t('invoicing.view.sendTitle', { number: invoice.number })}
      onClose={onClose}
    >
      <Field label={t('invoicing.form.email')} error={fieldError(send.error, 'email')}>
        {(p) => (
          <Input
            {...p}
            type="email"
            dir="ltr"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
          />
        )}
      </Field>
      <FormError error={send.error} />
      <div className="flex flex-wrap justify-end gap-2.5">
        <Button variant="secondary" onClick={onClose}>
          {t('common.cancel')}
        </Button>
        <Button busy={send.isPending} disabled={!email.trim()} onClick={() => send.mutate()}>
          {t('invoicing.view.sendConfirm')}
        </Button>
      </div>
    </Dialog>
  );
}

/** A credit note on the invoice: why, and all its lines (or only some, chosen by quantity). */
function CreditDialog({ invoice, onClose }: { invoice: TaxInvoice; onClose: () => void }) {
  const { t } = useTranslation();
  const toast = useToast();
  const navigate = useNavigate();
  const client = useQueryClient();
  const [reason, setReason] = useState('');
  const [some, setSome] = useState(false);
  const [quantities, setQuantities] = useState(() => invoice.lines.map((l) => String(l.quantity)));
  const credit = useMutation({
    mutationFn: () =>
      api.invoicing.creditNote(invoice.id, {
        reason: reason.trim(),
        ...(some
          ? {
              lines: invoice.lines
                .map((l, i) => ({
                  name: l.name,
                  quantity: Number(quantities[i]),
                  unitPrice: l.unitPrice,
                  vatCategory: l.vatCategory,
                }))
                .filter((l) => l.quantity > 0),
            }
          : {}),
      }),
    onSuccess: (note) => {
      void client.invalidateQueries({ queryKey: keys.invoicing });
      toast(t('invoicing.view.creditIssued', { number: note.number }));
      onClose();
      void navigate(`/invoicing/${note.id}`);
    },
  });
  return (
    <Dialog
      open
      title={t('invoicing.view.creditTitle', { number: invoice.number })}
      onClose={onClose}
    >
      <p className="text-muted">
        {t('invoicing.view.creditText', { amount: money(invoice.creditable) })}
      </p>
      <Field label={t('invoicing.view.creditReason')}>
        {(p) => <Input {...p} value={reason} onChange={(e) => setReason(e.target.value)} />}
      </Field>
      <label className="flex items-center gap-2">
        <input type="checkbox" checked={some} onChange={(e) => setSome(e.target.checked)} />
        {t('invoicing.view.creditLines')}
      </label>
      {some &&
        invoice.lines.map((l, i) => (
          <Field key={i} label={l.name}>
            {(p) => (
              <Input
                {...p}
                inputMode="decimal"
                value={quantities[i]}
                onChange={(e) =>
                  setQuantities(quantities.map((q, j) => (j === i ? e.target.value : q)))
                }
              />
            )}
          </Field>
        ))}
      <FormError error={credit.error} />
      <div className="flex flex-wrap justify-end gap-2.5">
        <Button variant="secondary" onClick={onClose}>
          {t('common.cancel')}
        </Button>
        <Button busy={credit.isPending} disabled={!reason.trim()} onClick={() => credit.mutate()}>
          {t('invoicing.view.creditIssue')}
        </Button>
      </div>
    </Dialog>
  );
}

function ZatcaNotes({ invoice }: { invoice: TaxInvoice }) {
  const { t } = useTranslation();
  const notes = [...invoice.zatca.errors, ...invoice.zatca.warnings];
  return (
    <div className="flex flex-wrap items-center gap-2.5 print:hidden">
      <Chip tone={invoiceStatusTone(invoice.status)}>
        {t(`invoicing.statuses.${invoice.status}`)}
      </Chip>
      <Chip tone={zatcaTone[invoice.zatca.status]}>
        {t('invoicing.zatca')}: {t(`invoicing.zatcaStatuses.${invoice.zatca.status}`)}
      </Chip>
      {notes.length > 0 && (
        <Card className="w-full p-4" aria-label={t('invoicing.view.zatcaErrors')}>
          <h2 className="font-semibold">{t('invoicing.view.zatcaErrors')}</h2>
          <ul className="list-disc ps-5 text-[13.5px]" dir="ltr">
            {notes.map((n, i) => (
              <li key={i}>
                <span className="font-semibold">{n.code}</span>: {n.message}
              </li>
            ))}
          </ul>
        </Card>
      )}
    </div>
  );
}

/** The document as it prints: seller, buyer, lines, totals and the QR. */
function Document({
  invoice,
  seller,
}: {
  invoice: TaxInvoice;
  seller: InvoicingSeller | undefined;
}) {
  const { t } = useTranslation();
  const buyer = invoice.buyer;
  type AddressParts = Partial<
    Record<'buildingNumber' | 'street' | 'district' | 'city' | 'postalCode', string | null>
  >;
  const address = (a: AddressParts | undefined) =>
    a
      ? [a.buildingNumber, a.street, a.district, a.city, a.postalCode].filter(Boolean).join(COMMA)
      : '';
  return (
    <Card className="flex flex-col gap-5 p-5" aria-label={invoice.number ?? undefined}>
      <div className="flex flex-wrap justify-between gap-4">
        <section className="flex flex-col gap-1">
          <h2 className="text-[13px] font-semibold text-faint">{t('invoicing.view.seller')}</h2>
          {seller && (
            <>
              <p className="font-semibold">{seller.legalName}</p>
              <p className="text-[13.5px]">
                {t('invoicing.view.vatNumber')}: <bdi className="num">{seller.vatNumber}</bdi>
              </p>
              <p className="text-[13.5px]">
                {t('invoicing.view.crNumber')}: <bdi className="num">{seller.crNumber}</bdi>
              </p>
              <p className="text-[13.5px] text-muted">{address(seller)}</p>
            </>
          )}
        </section>
        <section className="flex flex-col gap-1">
          <h2 className="text-[13px] font-semibold text-faint">{t('invoicing.buyer')}</h2>
          <p className="font-semibold">{buyer.name ?? t('invoicing.noBuyer')}</p>
          {buyer.vatNumber && (
            <p className="text-[13.5px]">
              {t('invoicing.view.vatNumber')}: <bdi className="num">{buyer.vatNumber}</bdi>
            </p>
          )}
          {buyer.address && <p className="text-[13.5px] text-muted">{address(buyer.address)}</p>}
        </section>
        <section className="flex flex-col gap-1 text-[13.5px]">
          <p>
            {t('invoicing.number')}:{' '}
            <bdi className="num font-semibold">{invoice.number ?? t('invoicing.draftNumber')}</bdi>
          </p>
          <p>
            {t('invoicing.issuedAt')}:{' '}
            <span className="num">{invoice.issuedAt ? instantDate(invoice.issuedAt) : '—'}</span>
          </p>
          {invoice.corrects && (
            <p>
              {t('invoicing.view.corrects', {
                number: invoice.corrects.number,
                reason: invoice.correctionReason,
              })}
            </p>
          )}
        </section>
        {invoice.qr && <QrCode value={invoice.qr} label={t('invoicing.view.qr')} />}
      </div>
      <TableBox>
        <table className="t min-w-[640px]">
          <thead>
            <tr>
              <th scope="col">{t('invoicing.form.lineName')}</th>
              <th scope="col" className="text-end">
                {t('invoicing.form.quantity')}
              </th>
              <th scope="col" className="text-end">
                {t('invoicing.form.unitPrice')}
              </th>
              <th scope="col">{t('invoicing.form.vatCategory')}</th>
              <th scope="col" className="text-end">
                {t('invoicing.view.net')}
              </th>
            </tr>
          </thead>
          <tbody>
            {invoice.lines.map((l, i) => (
              <tr key={i}>
                <th scope="row">{l.name}</th>
                <td className="num text-end">{l.quantity}</td>
                <td className="num text-end">{money(l.unitPrice)}</td>
                <td>{t(`invoicing.form.categories.${l.vatCategory}`)}</td>
                <td className="num text-end">{money(l.net)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </TableBox>
      <dl className="ms-auto grid grid-cols-[auto_auto] gap-x-6 gap-y-1.5 text-[14px]">
        <dt>{t('invoicing.view.net')}</dt>
        <dd className="num text-end">{money(invoice.net)}</dd>
        <dt>{t('invoicing.view.vat')}</dt>
        <dd className="num text-end">{money(invoice.vatTotal)}</dd>
        <dt className="font-semibold">{t('invoicing.view.grandTotal')}</dt>
        <dd className="num text-end font-semibold">
          {money(invoice.grandTotal)} {t('common.sar')}
        </dd>
      </dl>
      {invoice.creditNotes.length > 0 && (
        <p className="text-[13.5px] print:hidden">
          {t('invoicing.view.creditNotes')}:{' '}
          {invoice.creditNotes.map((n) => (
            <Link key={n.id} to={`/invoicing/${n.id}`} className="num me-2">
              {n.number}
            </Link>
          ))}
        </p>
      )}
      {invoice.notes && <p className="text-[13.5px] text-muted">{invoice.notes}</p>}
    </Card>
  );
}
