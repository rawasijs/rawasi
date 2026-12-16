import { useId, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Icon } from '@/components/Icon';

/** Words a post is filed under: type one, Enter (or a comma) adds it; each has its remove button. */
export function TagsInput({
  label,
  value,
  onChange,
  error,
}: {
  label: string;
  value: string[];
  onChange: (tags: string[]) => void;
  error?: string;
}) {
  const { t } = useTranslation();
  const id = useId();
  const [text, setText] = useState('');
  const add = () => {
    const tag = text.trim().replace(/\s+/g, ' ');
    if (tag && !value.includes(tag)) onChange([...value, tag]);
    setText('');
  };
  return (
    <div className="flex flex-col gap-1.5">
      <label htmlFor={id} className="text-[13px] font-medium text-ink-2">
        {label}
      </label>
      {value.length > 0 && (
        <ul className="flex flex-wrap gap-1.5">
          {value.map((tag) => (
            <li
              key={tag}
              className="flex items-center gap-1 rounded-full bg-brand-soft ps-3 pe-1 text-[13px] text-brand"
            >
              {tag}
              <button
                type="button"
                aria-label={t('cms.posts.removeTag', { tag })}
                onClick={() => onChange(value.filter((x) => x !== tag))}
                className="flex size-7 items-center justify-center rounded-full hover:bg-brand-wash"
              >
                <Icon name="close" size={14} />
              </button>
            </li>
          ))}
        </ul>
      )}
      <input
        id={id}
        value={text}
        onChange={(e) => setText(e.target.value)}
        onKeyDown={(e) => {
          if (e.key === 'Enter' || e.key === ',' || e.key === '،') {
            e.preventDefault();
            add();
          }
        }}
        onBlur={add}
        aria-describedby={`${id}-hint`}
        className={`min-h-11 w-full rounded-[10px] border bg-surface px-3 text-ink ${error ? 'border-danger' : 'border-field'}`}
      />
      <span id={`${id}-hint`} className={`text-[12.5px] ${error ? 'text-danger' : 'text-faint'}`}>
        {error ?? t('cms.posts.tagsHint')}
      </span>
    </div>
  );
}
