import { useEffect, useRef, useState } from 'react';
import { HttpError } from '@rawasi/http';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useTranslation } from 'react-i18next';
import type { SheetColumnMatch, SheetImportDetail } from '@starter/api-types';
import { COMMA, whole } from '@starter/shared';
import { api } from '@/api/client';
import { keys } from '@/api/keys';
import { saveFile } from '@/lib/save-file';
import { Button } from '../Button';
import { Select } from '../Field';
import { TableBox } from '../Layout';
import { ErrorState, FormError, Skeleton } from '../States';

/** How often a step running in the background is asked about. */
const POLL_MS = 1000;
const RUNNING = ['checking', 'saving'];

/** `2` → `C`: a column without a name, as Excel calls it. */
const letter = (index: number): string =>
  (index >= 26 ? letter(Math.floor(index / 26) - 1) : '') + String.fromCharCode(65 + (index % 26));

/** The steps of one import, whichever it is at (`importId`; none yet: the file is chosen). */
export function ImportSteps({
  resource,
  name,
  importId,
  onImport,
  onDone,
}: {
  resource: string;
  name: string;
  importId: string | null;
  onImport: (id: string | null) => void;
  onDone: () => void;
}) {
  const client = useQueryClient();
  const key = [...keys.sheetImports, importId];
  const q = useQuery({
    queryKey: key,
    queryFn: () => api.spreadsheets.get(importId!),
    enabled: importId !== null,
    // Each step answers with the import as it is: not asked for again at once.
    staleTime: POLL_MS,
    refetchInterval: (query) =>
      RUNNING.includes(query.state.data?.status ?? '') ? POLL_MS : false,
  });
  // Back to the columns, to match them another way.
  const [matching, setMatching] = useState(false);
  const status = q.data?.status;

  // The list behind shows the new records once, when they are saved.
  const saved = useRef<string | null>(null);
  useEffect(() => {
    if (status !== 'done' || saved.current === importId) return;
    saved.current = importId;
    onDone();
  }, [status, importId, onDone]);

  const show = (made: SheetImportDetail) => {
    client.setQueryData([...keys.sheetImports, made.id], made);
    setMatching(false);
    onImport(made.id);
  };
  const leave = () => {
    setMatching(false);
    onImport(null);
  };

  if (importId === null) return <FileStep resource={resource} name={name} onUploaded={show} />;
  if (q.isPending) return <Skeleton rows={3} />;
  if (q.isError) return <ErrorState error={q.error} onRetry={leave} />;
  const made = q.data;
  if (matching || made.status === 'mapping' || made.status === 'failed')
    return <ColumnsStep key={made.id} made={made} onChecked={show} onLeave={leave} />;
  if (made.status === 'ready')
    return (
      <ReviewStep
        made={made}
        name={name}
        onSaving={show}
        onBack={() => setMatching(true)}
        onLeave={leave}
      />
    );
  if (made.status === 'done') return <DoneStep made={made} name={name} onAnother={leave} />;
  return <RunningStep made={made} />;
}

/** «12 صفًا»: a count of rows in words. */
function useRows() {
  const { t } = useTranslation();
  return (count: number) => t('sheets.rows', { count, n: whole(count) });
}

// ── The file ──────────────────────────────────────────────────────────────────

function FileStep({
  resource,
  name,
  onUploaded,
}: {
  resource: string;
  name: string;
  onUploaded: (made: SheetImportDetail) => void;
}) {
  const { t } = useTranslation();
  const input = useRef<HTMLInputElement>(null);
  // One left halfway (the page closed while it was checked): offered, not forced.
  const last = useQuery({
    queryKey: [...keys.sheetImports, 'last', resource],
    queryFn: () => api.spreadsheets.imports({ resource, limit: 1 }),
    staleTime: 0,
  });
  const left = last.data?.data.find((i) => i.status !== 'done');
  const resume = useMutation({
    mutationFn: (id: string) => api.spreadsheets.get(id),
    onSuccess: onUploaded,
  });
  const upload = useMutation({
    mutationFn: (file: File) => api.spreadsheets.upload(resource, file, file.name),
    onSuccess: onUploaded,
  });
  const template = useMutation({
    mutationFn: async () => saveFile(await api.spreadsheets.template(resource), `${name}.xlsx`),
  });
  return (
    <>
      <p className="text-muted">{t('sheets.intro')}</p>
      {left && (
        <div className="flex flex-wrap items-center justify-between gap-2.5 rounded-[10px] bg-sunken px-3 py-2.5">
          <span className="min-w-0 truncate">{t('sheets.resume', { file: left.fileName })}</span>
          <Button
            variant="secondary"
            busy={resume.isPending}
            onClick={() => resume.mutate(left.id)}
          >
            {t('sheets.resumeOpen')}
          </Button>
        </div>
      )}
      <FormError error={upload.error ?? template.error ?? resume.error} />
      <input
        ref={input}
        type="file"
        accept=".xlsx,.csv,.tsv,.txt"
        className="sr-only"
        aria-label={t('sheets.choose')}
        onChange={(e) => {
          const file = e.target.files?.[0];
          if (file) upload.mutate(file);
          e.target.value = '';
        }}
      />
      <div className="flex flex-wrap gap-2.5">
        <Button icon="upload" busy={upload.isPending} onClick={() => input.current?.click()}>
          {upload.isPending ? t('sheets.uploading') : t('sheets.choose')}
        </Button>
        <Button
          variant="ghost"
          icon="download"
          busy={template.isPending}
          onClick={() => template.mutate()}
        >
          {t('sheets.template')}
        </Button>
      </div>
    </>
  );
}

// ── Its columns ───────────────────────────────────────────────────────────────

function ColumnsStep({
  made,
  onChecked,
  onLeave,
}: {
  made: SheetImportDetail;
  onChecked: (made: SheetImportDetail) => void;
  onLeave: () => void;
}) {
  const { t } = useTranslation();
  const [columns, setColumns] = useState<Partial<Record<string, number>>>(() =>
    Object.fromEntries(made.columns.map((c) => [c.field, c.column])),
  );
  const [checked, setChecked] = useState(false);
  const missing = made.fields.filter((f) => f.required && columns[f.name] === undefined);
  const check = useMutation({
    mutationFn: (matches: SheetColumnMatch[]) => api.spreadsheets.check(made.id, matches),
    onSuccess: onChecked,
  });
  const stopped =
    made.status === 'failed' && made.error
      ? new HttpError({ status: 0, code: made.error, message: '' })
      : null;
  return (
    <form
      className="flex flex-col gap-3.5"
      onSubmit={(e) => {
        e.preventDefault();
        setChecked(true);
        if (missing.length === 0)
          check.mutate(
            Object.entries(columns).flatMap(([field, column]) =>
              column === undefined ? [] : [{ field, column }],
            ),
          );
      }}
    >
      <FormError error={check.error ?? stopped} />
      <p className="text-muted">{t('sheets.columnsHint')}</p>
      <div className="max-h-[50dvh] overflow-y-auto rounded-[10px] border border-line">
        <table className="t min-w-[480px]">
          <thead>
            <tr>
              <th scope="col">{t('sheets.field')}</th>
              <th scope="col">{t('sheets.column')}</th>
              <th scope="col">{t('sheets.sample')}</th>
            </tr>
          </thead>
          <tbody>
            {made.fields.map((f) => {
              const at = columns[f.name];
              const without = checked && f.required && at === undefined;
              return (
                <tr key={f.name}>
                  <th scope="row">
                    {f.label}
                    {f.required && <span className="text-danger"> *</span>}
                  </th>
                  <td>
                    <Select
                      aria-label={`${t('sheets.column')}: ${f.label}`}
                      aria-invalid={without || undefined}
                      value={at ?? ''}
                      onChange={(e) =>
                        setColumns((c) => ({
                          ...c,
                          [f.name]: e.target.value === '' ? undefined : Number(e.target.value),
                        }))
                      }
                    >
                      <option value="">{t('sheets.skip')}</option>
                      {made.headers.map((h, i) => (
                        <option key={i} value={i}>
                          {h || t('sheets.unnamed', { letter: letter(i) })}
                        </option>
                      ))}
                    </Select>
                  </td>
                  <td className="max-w-[220px] truncate text-muted">
                    <bdi>{at === undefined ? '' : made.samples.find((row) => row[at])?.[at]}</bdi>
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
      {missing.length > 0 && (
        // Said from the start (the field may be past the scroll), and as an error once asked to check.
        <p role={checked ? 'alert' : undefined} className={checked ? 'text-danger' : 'text-muted'}>
          {t('sheets.missing', { fields: missing.map((f) => f.label).join(COMMA) })}
        </p>
      )}
      <div className="flex flex-wrap justify-end gap-2.5">
        <DiscardButton id={made.id} onDiscarded={onLeave} />
        <Button type="submit" busy={check.isPending}>
          {t('sheets.check')}
        </Button>
      </div>
    </form>
  );
}

// ── Checking, and saving ──────────────────────────────────────────────────────

function RunningStep({ made }: { made: SheetImportDetail }) {
  const { t } = useTranslation();
  const rows = useRows();
  const checking = made.status === 'checking';
  const words = checking
    ? t('sheets.checking', { percent: made.progress })
    : t('sheets.saving', { rows: rows(made.validRows) });
  return (
    <div className="flex flex-col gap-3 py-4">
      <p role="status" className="font-semibold">
        {words}
      </p>
      <div
        role="progressbar"
        aria-label={words}
        aria-valuemin={0}
        aria-valuemax={100}
        // Saving is one step: no share of it to show.
        aria-valuenow={checking ? made.progress : undefined}
        className="h-2 overflow-hidden rounded-full bg-line"
      >
        <div
          className={`h-full rounded-full bg-brand transition-[width] ${checking ? '' : 'animate-pulse'}`}
          style={{ width: checking ? `${made.progress}%` : '100%' }}
        />
      </div>
      <p className="text-[13px] text-muted">
        {t(checking ? 'sheets.checkingNote' : 'sheets.savingNote')}
      </p>
    </div>
  );
}

// ── The review ────────────────────────────────────────────────────────────────

function ReviewStep({
  made,
  name,
  onSaving,
  onBack,
  onLeave,
}: {
  made: SheetImportDetail;
  name: string;
  onSaving: (made: SheetImportDetail) => void;
  onBack: () => void;
  onLeave: () => void;
}) {
  const { t } = useTranslation();
  const rows = useRows();
  const confirm = useMutation({
    mutationFn: () => api.spreadsheets.confirm(made.id),
    onSuccess: onSaving,
  });
  return (
    <>
      <div className="flex flex-wrap gap-2.5">
        <Figure label={t('sheets.valid')} value={rows(made.validRows)} />
        <Figure
          label={t('sheets.invalid')}
          value={rows(made.invalidRows)}
          danger={made.invalidRows > 0}
        />
      </div>
      <div className="flex max-h-[50dvh] flex-col gap-3.5 overflow-y-auto">
        {made.preview.length > 0 && (
          <section aria-label={t('sheets.preview')} className="flex flex-col gap-2">
            <h3 className="font-semibold">{t('sheets.preview')}</h3>
            <div className="rounded-[10px] border border-line">
              <TableBox>
                <table className="t" style={{ minWidth: made.fields.length * 130 }}>
                  <thead>
                    <tr>
                      {made.fields.map((f) => (
                        <th key={f.name} scope="col">
                          {f.label}
                        </th>
                      ))}
                    </tr>
                  </thead>
                  <tbody>
                    {made.preview.map((r) => (
                      <tr key={r.line}>
                        {r.values.map((v, i) => (
                          <td key={i} className="max-w-[240px] truncate">
                            <bdi>{v || '—'}</bdi>
                          </td>
                        ))}
                      </tr>
                    ))}
                  </tbody>
                </table>
              </TableBox>
            </div>
          </section>
        )}
        {made.invalidRows > 0 && <Problems made={made} name={name} />}
      </div>
      <FormError error={confirm.error} />
      {made.validRows === 0 && <p className="text-muted">{t('sheets.nothing')}</p>}
      <div className="flex flex-wrap justify-end gap-2.5">
        <DiscardButton id={made.id} onDiscarded={onLeave} />
        <Button variant="secondary" onClick={onBack}>
          {t('sheets.back')}
        </Button>
        <Button
          busy={confirm.isPending}
          disabled={made.validRows === 0}
          onClick={() => confirm.mutate()}
        >
          {t('sheets.save', { rows: rows(made.validRows) })}
        </Button>
      </div>
    </>
  );
}

function Figure({ label, value, danger }: { label: string; value: string; danger?: boolean }) {
  return (
    <div className="flex min-w-0 flex-[1_1_180px] flex-col rounded-[10px] bg-sunken px-3.5 py-2.5">
      <span className="text-[13px] text-muted">{label}</span>
      <span className={`num text-lg font-semibold ${danger ? 'text-danger' : ''}`}>{value}</span>
    </div>
  );
}

/** The first refused rows with their lines, and a file of them all to fix and send again. */
function Problems({ made, name }: { made: SheetImportDetail; name: string }) {
  const { t } = useTranslation();
  const file = useMutation({
    mutationFn: async () =>
      saveFile(await api.spreadsheets.problems(made.id), `${t('sheets.invalid')} - ${name}.xlsx`),
  });
  return (
    <section aria-label={t('sheets.problems')} className="flex flex-col gap-2">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <h3 className="font-semibold">{t('sheets.problems')}</h3>
          <p className="text-[13px] text-muted">{t('sheets.problemsHint')}</p>
        </div>
        <Button
          variant="secondary"
          icon="download"
          busy={file.isPending}
          onClick={() => file.mutate()}
        >
          {t('sheets.problemsFile')}
        </Button>
      </div>
      <FormError error={file.error} />
      {made.problems.length > 0 && (
        <div className="rounded-[10px] border border-line">
          <TableBox>
            <table className="t min-w-[560px]">
              <thead>
                <tr>
                  <th scope="col">{t('sheets.line')}</th>
                  <th scope="col">{t('sheets.field')}</th>
                  <th scope="col">{t('sheets.value')}</th>
                  <th scope="col">{t('sheets.problem')}</th>
                </tr>
              </thead>
              <tbody>
                {made.problems.map((p) => (
                  <tr key={`${p.line}-${p.field}`}>
                    <th scope="row" className="num">
                      {p.line}
                    </th>
                    <td>{p.label}</td>
                    <td className="max-w-[200px] truncate">
                      <bdi>{p.value || '—'}</bdi>
                    </td>
                    <td className="text-danger">{p.message}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </TableBox>
        </div>
      )}
    </section>
  );
}

// ── The end ───────────────────────────────────────────────────────────────────

function DoneStep({
  made,
  name,
  onAnother,
}: {
  made: SheetImportDetail;
  name: string;
  onAnother: () => void;
}) {
  const { t } = useTranslation();
  const rows = useRows();
  return (
    <>
      <p role="status" className="text-lg font-semibold">
        {t('sheets.done', { rows: rows(made.validRows) })}
      </p>
      {made.invalidRows > 0 && <Problems made={made} name={name} />}
      <div className="flex justify-end">
        <Button variant="secondary" onClick={onAnother}>
          {t('sheets.another')}
        </Button>
      </div>
    </>
  );
}

function DiscardButton({ id, onDiscarded }: { id: string; onDiscarded: () => void }) {
  const { t } = useTranslation();
  const client = useQueryClient();
  const discard = useMutation({
    mutationFn: () => api.spreadsheets.discard(id),
    onSuccess: () => {
      void client.invalidateQueries({ queryKey: [...keys.sheetImports, 'last'] });
      onDiscarded();
    },
  });
  return (
    <Button variant="ghost" busy={discard.isPending} onClick={() => discard.mutate()}>
      {t('sheets.discard')}
    </Button>
  );
}
