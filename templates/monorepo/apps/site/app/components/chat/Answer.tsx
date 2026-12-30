import { linesOf } from '../../lib/chat';
import { Inline } from '../Blocks';

/** What the assistant wrote: paragraphs and lists, never HTML. */
export function Answer({ text }: { text: string }) {
  return (
    <div
      dir="auto"
      className="flex flex-col gap-2 leading-relaxed [overflow-wrap:anywhere] [&_a]:font-semibold [&_a]:text-brand [&_a]:underline"
    >
      {linesOf(text).map((line, i) =>
        line.kind === 'list' ? (
          <ul key={i} className="flex list-disc flex-col gap-1 ps-5">
            {line.items.map((item, k) => (
              <li key={k}>
                <Inline text={item} />
              </li>
            ))}
          </ul>
        ) : (
          <p key={i}>
            <Inline text={line.text} />
          </p>
        ),
      )}
    </div>
  );
}
