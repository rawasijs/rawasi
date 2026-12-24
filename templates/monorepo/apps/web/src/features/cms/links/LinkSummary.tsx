import { Chip } from '@/components/Chip';
import { Icon } from '@/components/Icon';
import { useLinkTarget } from './context';
import { useLinkWords } from './words';

/** A link as it is read: what it opens by its name, its address under it, and why it does not open. */
export function LinkSummary({ href }: { href: string }) {
  const target = useLinkTarget(href);
  const { icon, title, note, ltr, problem } = useLinkWords().of(href, target);
  return (
    <span className="flex min-w-0 flex-1 items-center gap-2.5">
      <Icon
        name={icon}
        size={18}
        className={`shrink-0 ${problem?.tone === 'danger' ? 'text-danger' : 'text-brand'}`}
      />
      <span className="flex min-w-0 flex-1 flex-col leading-tight">
        <bdi className="truncate font-medium text-ink">{title}</bdi>
        {note && (
          <bdi dir={ltr ? 'ltr' : undefined} className="truncate text-end text-[12px] text-faint">
            {note}
          </bdi>
        )}
      </span>
      {problem && (
        <Chip tone={problem.tone} className="shrink-0">
          {problem.text}
        </Chip>
      )}
    </span>
  );
}
