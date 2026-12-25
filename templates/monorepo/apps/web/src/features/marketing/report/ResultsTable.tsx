import { Fragment, useState, type ReactNode } from 'react';
import { useTranslation } from 'react-i18next';
import { Link } from 'react-router';
import { Icon } from '@/components/Icon';
import { figureOf, inRiyals, type Figures, type Measure } from './measures';

export interface ResultsRow {
  id: string;
  name: string;
  results: Figures;
  /** Where its name leads: the requests of a channel, a campaign's page. */
  link?: { to: string; title?: string };
  /** Under the name. */
  note?: ReactNode;
  /** What it is made of (a campaign's channels), opened under it by what `partsName` says. */
  parts?: readonly ResultsRow[];
  partsName?: string;
}

/** In a table, the others are left out while no row has anything of them. */
const ALWAYS: readonly Measure[] = ['visits', 'leads'];
const COLUMNS: readonly Measure[] = [
  'visits',
  'contacts',
  'leads',
  'applications',
  'purchases',
  'revenue',
  'spend',
  'costPerLead',
  'returnOnSpend',
];

/** What each channel or campaign brought and cost: a table on a computer, cards on a phone. */
export function ResultsTable({
  rows,
  lead,
  total,
  columns: own,
}: {
  rows: readonly ResultsRow[];
  /** What a row is: «القناة». */
  lead: string;
  /** Everything that was asked for in the period, to draw each row's share of; none, no bar. */
  total?: number;
  /** Only these, where there is little room. */
  columns?: readonly Measure[];
}) {
  const { t } = useTranslation();
  const [open, setOpen] = useState<readonly string[]>([]);
  const columns =
    own ?? COLUMNS.filter((m) => ALWAYS.includes(m) || rows.some((r) => r.results[m]));
  return (
    <div className="relative md:overflow-x-auto">
      <table role="table" className="t records">
        <thead role="rowgroup">
          <tr role="row">
            <th role="columnheader" scope="col">
              {lead}
            </th>
            {columns.map((m) => (
              <th role="columnheader" scope="col" key={m}>
                {t(`marketing.measures.${m}`)}
              </th>
            ))}
          </tr>
        </thead>
        <tbody role="rowgroup">
          {rows.map((row) => {
            const { id, parts } = row;
            const opened = open.includes(id);
            return (
              <Fragment key={id}>
                <Row
                  row={row}
                  columns={columns}
                  total={total}
                  opened={parts && opened}
                  onOpen={() => setOpen(opened ? open.filter((o) => o !== id) : [...open, id])}
                />
                {opened &&
                  parts?.map((part) => <Row key={part.id} row={part} columns={columns} inside />)}
              </Fragment>
            );
          })}
        </tbody>
      </table>
    </div>
  );
}

function Row({
  row: { name, results, link, note, partsName },
  columns,
  total,
  inside = false,
  opened,
  onOpen,
}: {
  row: ResultsRow;
  columns: readonly Measure[];
  total?: number;
  /** It is a part of the row above it. */
  inside?: boolean;
  /** Whether what it is made of shows; undefined where it is one thing. */
  opened?: boolean;
  onOpen?: () => void;
}) {
  const { t } = useTranslation();
  const share = total ? (((results.leads ?? 0) + (results.applications ?? 0)) / total) * 100 : 0;
  const cell = (m: Measure) => {
    const value = results[m] ?? null;
    // Nothing spent is not «0 ر.س» spent well: there is no figure to compare.
    if (value === null || (inRiyals(m) && value === 0)) return '—';
    if (inRiyals(m)) return `${figureOf(m, value)} ${t('common.sar')}`;
    // How many of a hundred visitors asked, beside how many did.
    if (m === 'leads' && results.leadRate && value > 0)
      return `${figureOf(m, value)} (${figureOf('leadRate', results.leadRate)})`;
    return figureOf(m, value);
  };
  return (
    <tr role="row" className={inside ? 'bg-ground' : undefined}>
      <th role="rowheader" scope="row">
        <span className={`flex w-full min-w-40 flex-col gap-1 ${inside ? 'ps-5' : ''}`}>
          {link ? (
            <Link
              to={link.to}
              title={link.title}
              className="self-start font-semibold text-ink no-underline hover:text-brand hover:underline"
            >
              <bdi>{name}</bdi>
            </Link>
          ) : (
            <bdi className={`self-start ${inside ? 'font-medium text-ink-2' : 'font-semibold'}`}>
              {name}
            </bdi>
          )}
          {note && <span className="text-[12.5px] font-normal text-muted">{note}</span>}
          {opened !== undefined && (
            <button
              type="button"
              aria-expanded={opened}
              onClick={onOpen}
              className="-ms-1 inline-flex min-h-8 items-center gap-1 self-start rounded-md px-1 text-[12.5px] font-medium text-brand hover:underline"
            >
              {partsName}
              <Icon name="down" size={14} className={opened ? 'rotate-180' : ''} />
            </button>
          )}
          {Boolean(total) && (
            <span aria-hidden="true" className="h-1.5 rounded-full bg-sunken">
              <span className="block h-full rounded-full bg-brand" style={{ width: `${share}%` }} />
            </span>
          )}
        </span>
      </th>
      {columns.map((m) => (
        <td
          role="cell"
          key={m}
          data-phone="label"
          data-label={t(`marketing.measures.${m}`)}
          className="num"
        >
          {cell(m)}
        </td>
      ))}
    </tr>
  );
}
