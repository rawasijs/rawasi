import { useTranslation } from 'react-i18next';
import { Button, IconButton } from '@/components/Button';
import { Icon } from '@/components/Icon';
import { SortableList } from '@/components/Sortable';
import { sharedIdOf } from '../shared-sections/kinds';
import type { Body } from './body';
import { STARTS, type Start } from './panes';
import { gistOf, partIcon, useSectionWords } from './words';

/** The page's parts in their order: dragged up and down, hidden, each opened by a press on it. */
export function PartsList({
  body,
  sharedNames,
  editable,
  onChoose,
  onHide,
  onOrder,
  onAdd,
  onStart,
}: {
  body: Body;
  /** What each shared section is called, by its id. */
  sharedNames: ReadonlyMap<string, string>;
  editable: boolean;
  onChoose: (index: number) => void;
  onHide: (index: number) => void;
  onOrder: (keys: string[]) => void;
  onAdd: () => void;
  onStart: (name: Start) => void;
}) {
  const { t } = useTranslation();
  const words = useSectionWords();
  const rows = body.keys.map((id, i) => ({ id, block: body.blocks[i]!, i }));
  if (rows.length === 0)
    return (
      <div className="flex flex-col gap-2.5 p-2">
        <p className="text-muted">{t('cms.builder.empty')}</p>
        {editable && (
          <>
            {(Object.keys(STARTS) as Start[]).map((name) => (
              <Button key={name} variant="secondary" onClick={() => onStart(name)}>
                {t(`cms.builder.starts.${name}`)}
              </Button>
            ))}
            <Button variant="outline" icon="plus" onClick={onAdd}>
              {t('cms.builder.addFirst')}
            </Button>
          </>
        )}
      </div>
    );
  return (
    <div className="flex flex-col gap-2.5">
      <SortableList
        items={rows}
        nameOf={(r) => words.part(r.block)}
        onReorder={(next) => editable && onOrder(next.map((r) => r.id))}
      >
        {(r) => {
          const hidden = r.block.type === 'section' && r.block.style.hidden;
          return (
            <div className="group flex items-center rounded-[11px] hover:bg-sunken">
              <button
                type="button"
                onClick={() => onChoose(r.i)}
                className={`flex min-h-[54px] min-w-0 flex-1 items-center gap-3 px-2 text-start ${hidden ? 'opacity-50' : ''}`}
              >
                <Icon name={partIcon(r.block)} size={19} className="shrink-0 text-brand" />
                <span className="flex min-w-0 flex-1 flex-col">
                  <span className="truncate text-[14.5px] font-semibold">
                    {words.part(r.block)}
                  </span>
                  <span className="truncate text-[12.5px] text-muted">
                    {hidden
                      ? t('cms.builder.isHidden')
                      : (sharedNames.get(sharedIdOf(r.block) ?? '') ?? gistOf(r.block))}
                  </span>
                </span>
              </button>
              {r.block.type === 'section' && editable && (
                <IconButton
                  icon={hidden ? 'hidden' : 'eye'}
                  label={t(hidden ? 'cms.builder.show' : 'cms.builder.hide')}
                  onClick={() => onHide(r.i)}
                  className={`size-9 border-0 bg-transparent ${hidden ? '' : 'lg:opacity-0 lg:group-hover:opacity-100 lg:focus:opacity-100'}`}
                />
              )}
            </div>
          );
        }}
      </SortableList>
      {editable && (
        <Button variant="outline" icon="plus" className="border-dashed" onClick={onAdd}>
          {t('cms.builder.add')}
        </Button>
      )}
      <p className="px-2 text-[12.5px] text-faint">{t('cms.builder.partsHint')}</p>
    </div>
  );
}
