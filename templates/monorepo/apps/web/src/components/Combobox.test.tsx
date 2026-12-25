import type { ComponentProps } from 'react';
import { fireEvent, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { paginated } from '@rawasi/shared';
import type { LookupParams } from '@rawasi/react-hooks';
import { renderScreen } from '@/test/render';
import { Combobox } from './Combobox';

interface City {
  id: string;
  name: string;
}
const CITIES: City[] = Array.from({ length: 20 }, (_, i) => ({
  id: `c${i + 1}`,
  name: `مدينة ${i + 1}`,
}));
const read = vi.fn((q: LookupParams) => {
  const found = CITIES.filter((c) => c.name.includes(q.search ?? ''));
  return Promise.resolve(
    paginated(found.slice((q.page - 1) * q.limit, q.page * q.limit), found.length, q.page, q.limit),
  );
});
const onChange = vi.fn();
const onNew = vi.fn();
const show = (more: Partial<ComponentProps<typeof Combobox<City>>> = {}) =>
  renderScreen(
    <Combobox<City>
      label="المدينة"
      value={null}
      placeholder="اختر"
      searchPlaceholder="ابحث"
      onChange={onChange}
      fetchPage={read}
      getId={(c) => c.id}
      render={(c) => ({ primary: c.name })}
      {...more}
    />,
  );
const button = () => screen.getByRole('button', { name: /^المدينة/ });

describe('Combobox', () => {
  beforeEach(() => {
    read.mockClear();
    onChange.mockClear();
    onNew.mockClear();
  });

  it('reads a page of fifteen when opened, and the next at the end of the list', async () => {
    show();
    expect(read).not.toHaveBeenCalled();
    await userEvent.click(button());
    expect(await screen.findAllByRole('option')).toHaveLength(15);
    fireEvent.scroll(screen.getByRole('listbox'));
    await waitFor(() => expect(screen.getAllByRole('option')).toHaveLength(20));
    expect(read).toHaveBeenLastCalledWith(expect.objectContaining({ page: 2, limit: 15 }));
  });

  it('searches in the API, and gives the keyboard back to the field once chosen', async () => {
    show();
    await userEvent.click(button());
    await userEvent.type(screen.getByRole('combobox'), 'مدينة 17');
    await waitFor(() => expect(screen.getAllByRole('option')).toHaveLength(1));
    expect(read).toHaveBeenLastCalledWith(expect.objectContaining({ search: 'مدينة 17' }));
    await userEvent.keyboard('{Enter}');
    expect(onChange).toHaveBeenCalledWith(CITIES[16]);
    expect(screen.queryByRole('listbox')).not.toBeInTheDocument();
    expect(button()).toHaveFocus();
  });

  it('chooses nothing at Enter while the list is still the last search’s', async () => {
    show();
    await userEvent.click(button());
    await screen.findAllByRole('option');
    await userEvent.type(screen.getByRole('combobox'), 'مدينة 17{Enter}');
    expect(onChange).not.toHaveBeenCalled();
    expect(await screen.findByRole('option', { name: 'مدينة 17' })).toBeInTheDocument();
    await waitFor(() => expect(screen.getAllByRole('option')).toHaveLength(1));
    await userEvent.keyboard('{Enter}');
    expect(onChange).toHaveBeenCalledWith(CITIES[16]);
  });

  it('takes a new one as it was typed, where one may be new, under what was found', async () => {
    show({
      create: { label: (text) => `أضف «${text}»`, is: (c, text) => c.name === text, onPick: onNew },
    });
    await userEvent.click(button());
    await screen.findAllByRole('option');
    // Nothing typed, nothing new to add; and one that is there is not added again.
    expect(screen.queryByRole('option', { name: /أضف/ })).not.toBeInTheDocument();
    await userEvent.type(screen.getByRole('combobox'), 'مدينة 20');
    await waitFor(() => expect(screen.getAllByRole('option')).toHaveLength(1));
    expect(screen.queryByRole('option', { name: /أضف/ })).not.toBeInTheDocument();
    await userEvent.type(screen.getByRole('combobox'), '27 ');
    expect(await screen.findByRole('option', { name: 'أضف «مدينة 2027»' })).toBeInTheDocument();
    expect(screen.queryByText('لا نتائج.')).not.toBeInTheDocument();
    await userEvent.keyboard('{Enter}');
    expect(onNew).toHaveBeenCalledWith('مدينة 2027');
    expect(button()).toHaveFocus();
  });

  it('stays shut while what it depends on is not chosen, and says what that is', async () => {
    show({ locked: 'اختر المنطقة أولًا', valueLabel: 'بلا مدينة' });
    expect(button()).toBeDisabled();
    expect(button()).toHaveTextContent('اختر المنطقة أولًا');
    await userEvent.click(button());
    expect(read).not.toHaveBeenCalled();
  });

  it('says a list that could not be read, never that it is empty, and tries again', async () => {
    read.mockRejectedValueOnce(new Error('offline'));
    show();
    await userEvent.click(button());
    expect(await screen.findByRole('alert')).toHaveTextContent('تعذّر تحميل القائمة.');
    expect(screen.queryByText('لا نتائج.')).not.toBeInTheDocument();
    await userEvent.click(screen.getByRole('button', { name: 'أعد المحاولة' }));
    expect(await screen.findAllByRole('option')).toHaveLength(15);
  });
});
