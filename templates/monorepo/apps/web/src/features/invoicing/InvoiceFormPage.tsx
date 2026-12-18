import { useState } from 'react';
import { normalizeDigits } from '@rawasi/shared';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useTranslation } from 'react-i18next';
import { useNavigate, useParams } from 'react-router';
import type { TaxInvoice, SaveTaxInvoice } from '@starter/api-types';
import { parseSar, sarInput } from '@starter/shared';
import { api } from '@/api/client';
import { keys } from '@/api/keys';
import { Button, IconButton } from '@/components/Button';
import { Field, Input, MoneyInput, Select, Textarea } from '@/components/Field';
import { Card, CardHeader, PageHeader } from '@/components/Layout';
import { ErrorState, FormError, Skeleton } from '@/components/States';
import { useToast } from '@/components/useToast';
import { fieldError } from '@/lib/errors';
import { EXEMPTION_CODES, UNTAXED, VAT_CATEGORIES, type Untaxed, type VatCategory } from './values';

const ADDRESS = [
  'street',
  'buildingNumber',
  'additionalNumber',
  'district',
  'city',
  'postalCode',
] as const;
type AddressPart = (typeof ADDRESS)[number];
const MEANS = ['10', '30', '48', '1'] as const;
type Means = (typeof MEANS)[number];

interface LineValues {
  name: string;
  quantity: string;
  unitPrice: string;
  vatCategory: VatCategory;
}
interface Values {
  name: string;
  email: string;
  vatNumber: string;
  crNumber: string;
  address: Record<AddressPart, string>;
  nationalId: string;
  lines: LineValues[];
  exemptions: Partial<Record<Untaxed, { code: string; reason: string }>>;
  paymentMeans: Means;
  notes: string;
}

const BLANK_LINE: LineValues = { name: '', quantity: '1', unitPrice: '', vatCategory: 'S' };

function valuesOf(invoice?: TaxInvoice): Values {
  const buyer = invoice?.buyer;
  const address = buyer?.address ?? {};
  return {
    name: buyer?.name ?? '',
    email: buyer?.email ?? '',
    vatNumber: buyer?.vatNumber ?? '',
    crNumber: buyer?.crNumber ?? '',
    address: Object.fromEntries(ADDRESS.map((k) => [k, address[k] ?? ''])) as Values['address'],
    nationalId: buyer?.identification?.scheme === 'NAT' ? buyer.identification.id : '',
    lines: invoice?.lines.map((l) => ({
      name: l.name,
      quantity: String(l.quantity),
      unitPrice: sarInput(l.unitPrice),
      vatCategory: l.vatCategory,
    })) ?? [{ ...BLANK_LINE }],
    exemptions: Object.fromEntries(
      UNTAXED.flatMap((c) => {
        const e = invoice?.exemptions?.[c];
        return e ? [[c, { code: e.code, reason: e.reason ?? '' }]] : [];
      }),
    ),
    paymentMeans: MEANS.find((m) => m === invoice?.paymentMeans) ?? '10',
    notes: invoice?.notes ?? '',
  };
}

/** What the form sends: numbers parsed, blank parts left out (the API works the rest out). */
function bodyOf(v: Values): SaveTaxInvoice {
  const used = new Set(v.lines.map((l) => l.vatCategory));
  const address: Partial<Record<AddressPart, string>> = {};
  for (const k of ADDRESS) if (v.address[k].trim()) address[k] = v.address[k].trim();
  return {
    buyer: {
      ...(v.name.trim() ? { name: v.name.trim() } : {}),
      ...(v.email.trim() ? { email: v.email.trim() } : {}),
      ...(v.vatNumber.trim() ? { vatNumber: v.vatNumber.trim() } : {}),
      ...(v.crNumber.trim() ? { crNumber: v.crNumber.trim() } : {}),
      ...(Object.keys(address).length ? { address } : {}),
      ...(v.nationalId.trim()
        ? { identification: { scheme: 'NAT', id: v.nationalId.trim() } }
        : {}),
    },
    lines: v.lines.map((l) => ({
      name: l.name.trim(),
      quantity: Number(normalizeDigits(l.quantity).replace(',', '.')),
      unitPrice: parseSar(l.unitPrice) ?? -1,
      vatCategory: l.vatCategory,
    })),
    exemptions: Object.fromEntries(
      UNTAXED.filter((c) => used.has(c) && v.exemptions[c]?.code).map((c) => [
        c,
        {
          code: v.exemptions[c]!.code,
          ...(v.exemptions[c]!.reason.trim() ? { reason: v.exemptions[c]!.reason.trim() } : {}),
        },
      ]),
    ),
    paymentMeans: v.paymentMeans,
    ...(v.notes.trim() ? { notes: v.notes.trim() } : {}),
  };
}

/** A draft invoice, new (`/invoicing/new`) or opened again (`/invoicing/:id/edit`). */
export function InvoiceFormPage() {
  const { id } = useParams();
  const { t } = useTranslation();
  const q = useQuery({
    queryKey: [...keys.invoicing, id],
    queryFn: () => api.invoicing.get(id!),
    enabled: Boolean(id),
  });
  return (
    <>
      <PageHeader
        title={id ? t('invoicing.form.editTitle') : t('invoicing.form.newTitle')}
        subtitle={t('invoicing.form.subtitle')}
      />
      {!id ? (
        <InvoiceForm />
      ) : q.isPending ? (
        <Skeleton rows={6} />
      ) : q.isError ? (
        <ErrorState error={q.error} onRetry={() => void q.refetch()} />
      ) : (
        <InvoiceForm invoice={q.data} />
      )}
    </>
  );
}

function InvoiceForm({ invoice }: { invoice?: TaxInvoice }) {
  const { t } = useTranslation();
  const toast = useToast();
  const navigate = useNavigate();
  const client = useQueryClient();
  const [v, setV] = useState<Values>(() => valuesOf(invoice));
  const save = useMutation({
    mutationFn: () =>
      invoice ? api.invoicing.update(invoice.id, bodyOf(v)) : api.invoicing.create(bodyOf(v)),
    onSuccess: (saved) => {
      void client.invalidateQueries({ queryKey: keys.invoicing });
      toast(t('invoicing.form.saved'));
      void navigate(`/invoicing/${saved.id}`);
    },
  });
  const err = (field: string) => fieldError(save.error, field);
  const setLine = (i: number, patch: Partial<LineValues>) =>
    setV({ ...v, lines: v.lines.map((l, j) => (j === i ? { ...l, ...patch } : l)) });
  const untaxed = UNTAXED.filter((c) => v.lines.some((l) => l.vatCategory === c));

  return (
    <form
      noValidate
      className="flex flex-col gap-4"
      onSubmit={(e) => {
        e.preventDefault();
        save.mutate();
      }}
    >
      <Card aria-labelledby="invoice-buyer">
        <CardHeader id="invoice-buyer" title={t('invoicing.form.buyer')} />
        <div className="flex flex-col gap-3.5 px-4 pb-4">
          <p className="text-[13px] text-faint">{t('invoicing.form.buyerHint')}</p>
          <div className="flex flex-wrap gap-3.5">
            <Field
              className="flex-[2_1_240px]"
              label={`${t('invoicing.form.buyerName')} ${t('common.optional')}`}
              error={err('buyer.name')}
            >
              {(p) => (
                <Input
                  {...p}
                  value={v.name}
                  onChange={(e) => setV({ ...v, name: e.target.value })}
                />
              )}
            </Field>
            <Field
              className="flex-[2_1_220px]"
              label={`${t('invoicing.form.email')} ${t('common.optional')}`}
              hint={t('invoicing.form.emailHint')}
              error={err('buyer.email')}
            >
              {(p) => (
                <Input
                  {...p}
                  type="email"
                  dir="ltr"
                  value={v.email}
                  onChange={(e) => setV({ ...v, email: e.target.value })}
                />
              )}
            </Field>
            <Field
              className="flex-[1_1_180px]"
              label={`${t('invoicing.form.vatNumber')} ${t('common.optional')}`}
              error={err('buyer.vatNumber')}
            >
              {(p) => (
                <Input
                  {...p}
                  dir="ltr"
                  inputMode="numeric"
                  value={v.vatNumber}
                  onChange={(e) => setV({ ...v, vatNumber: e.target.value })}
                />
              )}
            </Field>
            <Field
              className="flex-[1_1_160px]"
              label={`${t('invoicing.form.crNumber')} ${t('common.optional')}`}
            >
              {(p) => (
                <Input
                  {...p}
                  dir="ltr"
                  value={v.crNumber}
                  onChange={(e) => setV({ ...v, crNumber: e.target.value })}
                />
              )}
            </Field>
          </div>
          <fieldset className="flex flex-wrap gap-3.5">
            <legend className="mb-1.5 text-[13px] font-semibold text-ink-2">
              {t('invoicing.form.address')} {t('common.optional')}
            </legend>
            {ADDRESS.map((part) => (
              <Field
                key={part}
                className="flex-[1_1_150px]"
                label={t(`invoicing.form.${part}`)}
                error={err(`buyer.address.${part}`)}
              >
                {(p) => (
                  <Input
                    {...p}
                    value={v.address[part]}
                    onChange={(e) =>
                      setV({ ...v, address: { ...v.address, [part]: e.target.value } })
                    }
                  />
                )}
              </Field>
            ))}
          </fieldset>
        </div>
      </Card>

      <Card aria-labelledby="invoice-lines">
        <CardHeader id="invoice-lines" title={t('invoicing.form.lines')} />
        <div className="flex flex-col gap-3 px-4 pb-4">
          {v.lines.map((line, i) => (
            <div key={i} className="flex flex-wrap items-end gap-2.5">
              <Field
                className="flex-[3_1_220px]"
                label={t('invoicing.form.lineName')}
                error={err(`lines.${i}.name`)}
              >
                {(p) => (
                  <Input
                    {...p}
                    value={line.name}
                    onChange={(e) => setLine(i, { name: e.target.value })}
                  />
                )}
              </Field>
              <Field
                className="flex-[1_1_90px]"
                label={t('invoicing.form.quantity')}
                error={err(`lines.${i}.quantity`)}
              >
                {(p) => (
                  <Input
                    {...p}
                    inputMode="decimal"
                    value={line.quantity}
                    onChange={(e) => setLine(i, { quantity: e.target.value })}
                  />
                )}
              </Field>
              <Field
                className="flex-[1_1_140px]"
                label={t('invoicing.form.unitPrice')}
                error={err(`lines.${i}.unitPrice`)}
              >
                {(p) => (
                  <MoneyInput
                    {...p}
                    currency={t('common.sar')}
                    value={line.unitPrice}
                    onChange={(e) => setLine(i, { unitPrice: e.target.value })}
                  />
                )}
              </Field>
              <Field className="flex-[1_1_120px]" label={t('invoicing.form.vatCategory')}>
                {(p) => (
                  <Select
                    {...p}
                    value={line.vatCategory}
                    onChange={(e) => setLine(i, { vatCategory: e.target.value as VatCategory })}
                  >
                    {VAT_CATEGORIES.map((c) => (
                      <option key={c} value={c}>
                        {t(`invoicing.form.categories.${c}`)}
                      </option>
                    ))}
                  </Select>
                )}
              </Field>
              <IconButton
                icon="trash"
                label={t('invoicing.form.removeLine', { n: i + 1 })}
                disabled={v.lines.length === 1}
                onClick={() => setV({ ...v, lines: v.lines.filter((_, j) => j !== i) })}
              />
            </div>
          ))}
          <div>
            <Button
              variant="secondary"
              icon="plus"
              onClick={() => setV({ ...v, lines: [...v.lines, { ...BLANK_LINE }] })}
            >
              {t('invoicing.form.addLine')}
            </Button>
          </div>
          {untaxed.map((c) => (
            <div key={c} className="flex flex-wrap gap-2.5">
              <Field
                className="flex-[2_1_260px]"
                label={t('invoicing.form.exemption', {
                  category: t(`invoicing.form.categories.${c}`),
                })}
                error={err(`exemptions.${c}`)}
              >
                {(p) => (
                  <Select
                    {...p}
                    value={v.exemptions[c]?.code ?? ''}
                    onChange={(e) =>
                      setV({
                        ...v,
                        exemptions: {
                          ...v.exemptions,
                          [c]: { code: e.target.value, reason: v.exemptions[c]?.reason ?? '' },
                        },
                      })
                    }
                  >
                    <option value="">{t('common.pick')}</option>
                    {EXEMPTION_CODES[c].map((r) => (
                      <option key={r.code} value={r.code}>
                        {r.label} ({r.code})
                      </option>
                    ))}
                  </Select>
                )}
              </Field>
              {c === 'O' && (
                <Field className="flex-[1_1_200px]" label={t('invoicing.form.exemptionReason')}>
                  {(p) => (
                    <Input
                      {...p}
                      value={v.exemptions.O?.reason ?? ''}
                      onChange={(e) =>
                        setV({
                          ...v,
                          exemptions: {
                            ...v.exemptions,
                            O: { code: v.exemptions.O?.code ?? '', reason: e.target.value },
                          },
                        })
                      }
                    />
                  )}
                </Field>
              )}
            </div>
          ))}
          {untaxed.includes('Z') && (
            <Field
              label={`${t('invoicing.form.nationalId')} ${t('common.optional')}`}
              hint={t('invoicing.form.nationalIdHint')}
              error={err('buyer.identification')}
            >
              {(p) => (
                <Input
                  {...p}
                  dir="ltr"
                  inputMode="numeric"
                  value={v.nationalId}
                  onChange={(e) => setV({ ...v, nationalId: e.target.value })}
                />
              )}
            </Field>
          )}
        </div>
      </Card>

      <Card>
        <div className="flex flex-col gap-3.5 p-4">
          <Field label={t('invoicing.form.paymentMeans')}>
            {(p) => (
              <Select
                {...p}
                value={v.paymentMeans}
                onChange={(e) =>
                  setV({ ...v, paymentMeans: MEANS.find((m) => m === e.target.value) ?? '10' })
                }
              >
                {MEANS.map((m) => (
                  <option key={m} value={m}>
                    {t(`invoicing.form.means.${m}`)}
                  </option>
                ))}
              </Select>
            )}
          </Field>
          <Field label={`${t('invoicing.form.notes')} ${t('common.optional')}`}>
            {(p) => (
              <Textarea
                {...p}
                value={v.notes}
                onChange={(e) => setV({ ...v, notes: e.target.value })}
              />
            )}
          </Field>
          <FormError error={save.error} />
          <div className="flex flex-wrap justify-end gap-2.5">
            <Button variant="secondary" onClick={() => void navigate(-1)}>
              {t('common.cancel')}
            </Button>
            <Button type="submit" busy={save.isPending}>
              {t('invoicing.form.save')}
            </Button>
          </div>
        </div>
      </Card>
    </form>
  );
}
