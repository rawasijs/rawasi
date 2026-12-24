import type { ReactNode } from 'react';
import { useTranslation } from 'react-i18next';
import { Field, Input, Textarea } from '@/components/Field';
import type { Words } from '../words';

/**
 * A text in both languages: side by side where there is room, one under the other where there is
 * not. What the site says by itself (`usual`) shows in the empty fields.
 */
export function WordsFields({
  label,
  hint,
  englishHint,
  value,
  usual,
  onChange,
  error,
  rows,
}: {
  label: string;
  hint?: ReactNode;
  englishHint?: ReactNode;
  value: Words;
  usual?: Words;
  onChange: (value: Words) => void;
  /** What the API found wrong with it, by language. */
  error?: (language: 'ar' | 'en') => string | undefined;
  /** A long text: a box of this many lines. */
  rows?: number;
}) {
  const { t } = useTranslation();
  const Box = rows ? Textarea : Input;
  return (
    <div className="@container min-w-0">
      <div className="grid gap-3 @lg:grid-cols-2">
        {(['ar', 'en'] as const).map((l) => (
          <Field
            key={l}
            label={l === 'ar' ? label : `${label} ${t('cms.settings.english')}`}
            hint={l === 'ar' ? hint : englishHint}
            error={error?.(l)}
          >
            {(p) => (
              <Box
                {...p}
                rows={rows}
                dir={l === 'en' ? 'ltr' : undefined}
                maxLength={500}
                placeholder={usual?.[l]}
                value={value[l]}
                onChange={(e) => onChange({ ...value, [l]: e.target.value })}
              />
            )}
          </Field>
        ))}
      </div>
    </div>
  );
}
