import { useState } from 'react';
import { useCan } from '@rawasi/react-hooks';
import { useTranslation } from 'react-i18next';
import { Button } from '../Button';
import { Dialog } from '../Dialog';
import { ImportSteps } from './ImportSteps';

/**
 * Records from an Excel or CSV file into a module's list: the file, its columns, a review, then
 * saved. The work is the API's, in the background: the dialog can be closed and opened again.
 * Hidden without `spreadsheets:import` and the module's own `create`.
 */
export function ImportButton({
  resource,
  name,
  onDone,
}: {
  /** The module (`invoices`). */
  resource: string;
  /** The list's title. */
  name: string;
  /** Its records are saved: show them. */
  onDone: () => void;
}) {
  const { t } = useTranslation();
  const { can } = useCan();
  const [open, setOpen] = useState(false);
  // Kept while the dialog is closed, so it opens where it was left.
  const [importId, setImportId] = useState<string | null>(null);
  if (!can('spreadsheets:import') || !can(`${resource}:create`)) return null;
  return (
    <>
      <Button variant="secondary" icon="upload" onClick={() => setOpen(true)}>
        {t('sheets.import')}
      </Button>
      <Dialog
        size="large"
        open={open}
        title={t('sheets.importTo', { name })}
        onClose={() => setOpen(false)}
      >
        <ImportSteps
          resource={resource}
          name={name}
          importId={importId}
          onImport={setImportId}
          onDone={onDone}
        />
      </Dialog>
    </>
  );
}
