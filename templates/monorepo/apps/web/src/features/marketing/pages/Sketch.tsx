/** A page's sections in small, as grey shapes: enough to tell one template from another. */
export function Sketch({ sections }: { sections: readonly string[] }) {
  return (
    <span
      aria-hidden="true"
      className="flex h-[168px] flex-col gap-1.5 overflow-hidden rounded-xl border border-line-soft bg-sunken p-2.5"
    >
      {sections.length === 0 ? (
        <span className="flex flex-1 items-center justify-center rounded-lg border border-dashed border-line-strong text-[22px] text-faint">
          +
        </span>
      ) : (
        sections.map((section, i) => <Shape key={i} section={section} first={i === 0} />)
      )}
    </span>
  );
}

const line = 'block h-1 rounded-full';

function Lines({ on = 'bg-line-strong' }: { on?: string }) {
  return (
    <>
      <span className={`${line} w-3/5 ${on}`} />
      <span className={`${line} w-2/5 opacity-60 ${on}`} />
    </>
  );
}

function Fields() {
  return (
    <span className="flex flex-col gap-1 rounded-sm bg-surface p-1.5">
      <span className="block h-1.5 rounded-sm bg-line" />
      <span className="block h-1.5 rounded-sm bg-line" />
      <span className="block h-2 rounded-sm bg-brand" />
    </span>
  );
}

function Shape({ section, first }: { section: string; first: boolean }) {
  switch (section) {
    // The words beside the form: a page's opening, or its end.
    case 'form':
      return (
        <span
          className={`grid shrink-0 grid-cols-[1.3fr_1fr] gap-2 rounded-md p-2 ${first ? 'bg-brand' : 'border border-line bg-ground'}`}
        >
          <span className="flex flex-col justify-center gap-1">
            <Lines on={first ? 'bg-on-brand' : undefined} />
          </span>
          <Fields />
        </span>
      );
    case 'hero':
      return (
        <span className="flex h-12 shrink-0 flex-col justify-end gap-1 rounded-md bg-brand p-2">
          <Lines on="bg-on-brand" />
        </span>
      );
    case 'offer':
      return (
        <span className="flex shrink-0 items-center gap-2 rounded-md bg-amber-soft p-2">
          <span className="block h-4 w-9 rounded-sm bg-amber" />
          <span className="flex flex-1 flex-col gap-1">
            <Lines />
          </span>
        </span>
      );
    case 'action':
      return (
        <span className="flex shrink-0 items-center justify-between rounded-md bg-brand px-2 py-1.5">
          <span className={`${line} w-2/5 bg-on-brand`} />
          <span className="block h-2 w-6 rounded-full bg-on-brand" />
        </span>
      );
    case 'questions':
      return (
        <span className="flex shrink-0 flex-col gap-1">
          {[0, 1, 2].map((n) => (
            <span key={n} className="block h-2 rounded-sm border border-line bg-surface" />
          ))}
        </span>
      );
    // Cards of something: reasons, steps, services.
    default:
      return (
        <span className="grid shrink-0 grid-cols-3 gap-1.5">
          {[0, 1, 2].map((n) => (
            <span key={n} className="block h-6 rounded-sm border border-line bg-surface" />
          ))}
        </span>
      );
  }
}
