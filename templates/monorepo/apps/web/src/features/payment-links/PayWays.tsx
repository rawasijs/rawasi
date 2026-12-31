import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import type { PayWay, StartCheckout } from '@starter/api-types';
import { Button } from '@/components/Button';
import { Field, Input } from '@/components/Field';
import { fieldError } from '@/lib/errors';

type Detail = PayWay['needs'][number];
/** How each is typed, and what a browser fills it from. */
const INPUTS: Record<Detail, { type?: string; autoComplete: string; ltr?: boolean }> = {
  email: { type: 'email', autoComplete: 'email', ltr: true },
  phone: { type: 'tel', autoComplete: 'tel', ltr: true },
  city: { autoComplete: 'address-level2' },
  street: { autoComplete: 'street-address' },
  postcode: { autoComplete: 'postal-code', ltr: true },
};

/** The ways a link may be paid, what the chosen one needs of its payer, and the way to it. */
export function PayWays({
  ways,
  busy,
  again,
  error,
  onPay,
}: {
  ways: PayWay[];
  busy: boolean;
  /** They are back from the gateway already: paying once more is not what stands out. */
  again: boolean;
  error: unknown;
  onPay: (body: StartCheckout) => void;
}) {
  const { t } = useTranslation();
  const [picked, setPicked] = useState<PayWay['way']>();
  const [typed, setTyped] = useState<Partial<Record<Detail, string>>>({});
  const [checked, setChecked] = useState(false);
  const chosen = ways.find((w) => w.way === picked) ?? ways[0];
  if (!chosen) return null;
  const { way, needs } = chosen;
  const empty = (d: Detail) => !typed[d]?.trim();
  return (
    <form
      noValidate
      className="flex flex-col gap-5"
      onSubmit={(e) => {
        e.preventDefault();
        setChecked(true);
        if (needs.some(empty)) return;
        onPay({
          way,
          ...Object.fromEntries(needs.map((d) => [d, typed[d]?.trim() || undefined])),
        });
      }}
    >
      {ways.length > 1 && (
        <fieldset className="flex min-w-0 flex-col gap-2">
          <legend className="mb-2 font-semibold">{t('pay.how')}</legend>
          {ways.map((w) => (
            <label
              key={w.way}
              className={`flex min-h-12 cursor-pointer items-center gap-2.5 rounded-xl border px-3.5 py-2.5 ${w.way === way ? 'border-brand bg-brand-wash' : 'border-line hover:bg-ground'}`}
            >
              <input
                type="radio"
                name="way"
                className="size-4 accent-brand"
                checked={w.way === way}
                onChange={() => {
                  setChecked(false);
                  setPicked(w.way);
                }}
              />
              {t(`pay.ways.${w.way}`)}
            </label>
          ))}
        </fieldset>
      )}
      {needs.map((d) => {
        const { ltr, ...input } = INPUTS[d];
        return (
          <Field
            key={d}
            label={t(`pay.details.${d}`)}
            error={checked && empty(d) ? t('common.required') : fieldError(error, d)}
          >
            {(p) => (
              <Input
                {...p}
                {...input}
                dir={ltr ? 'ltr' : undefined}
                value={typed[d] ?? ''}
                onChange={(e) => {
                  const { value } = e.target;
                  setTyped((all) => ({ ...all, [d]: value }));
                }}
              />
            )}
          </Field>
        );
      })}
      <Button type="submit" icon="lock" variant={again ? 'secondary' : 'primary'} busy={busy}>
        {t('pay.pay')}
      </Button>
      <p className="text-center text-[13px] text-faint">{t('pay.safe')}</p>
    </form>
  );
}
