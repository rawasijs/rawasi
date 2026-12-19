import { useState } from 'react';
import { useCan } from '@rawasi/react-hooks';
import { useMutation } from '@tanstack/react-query';
import { useTranslation } from 'react-i18next';
import type { SheetFormat } from '@starter/api-types';
import { saveFile } from '@/lib/save-file';
import { Button } from '../Button';
import { Dialog } from '../Dialog';
import { FormError } from '../States';

const FORMATS = ['xlsx', 'csv'] as const satisfies readonly SheetFormat[];

/**
 * A list as an Excel or CSV file: all of it, with the filters it shows (`download` asks the API
 * with them). Hidden without `spreadsheets:export`.
 */
export function ExportButton({
  name,
  download,
}: {
  /** The list's title, and the file's name. */
  name: string;
  download: (format: SheetFormat) => Promise<Blob>;
}) {
  const { t } = useTranslation();
  const { can } = useCan();
  const [open, setOpen] = useState(false);
  const file = useMutation({
    mutationFn: async (format: SheetFormat) =>
      saveFile(await download(format), `${name}.${format}`),
    onSuccess: () => setOpen(false),
  });
  if (!can('spreadsheets:export')) return null;
  return (
    <>
      <Button
        variant="secondary"
        icon="download"
        onClick={() => {
          file.reset();
          setOpen(true);
        }}
      >
        {t('sheets.export')}
      </Button>
      <Dialog open={open} title={t('sheets.exportAs', { name })} onClose={() => setOpen(false)}>
        <p className="text-muted" aria-live="polite">
          {file.isPending ? t('sheets.exporting') : t('sheets.exportNote')}
        </p>
        <FormError error={file.error} />
        <div className="flex flex-wrap gap-2.5">
          {FORMATS.map((format) => (
            <Button
              key={format}
              variant={format === 'xlsx' ? 'primary' : 'secondary'}
              className="flex-1"
              disabled={file.isPending}
              busy={file.isPending && file.variables === format}
              onClick={() => file.mutate(format)}
            >
              {t(`sheets.${format}`)}
            </Button>
          ))}
        </div>
      </Dialog>
    </>
  );
}
