import { screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { useState } from 'react';
import { Link, useLocation } from 'react-router';
import { describe, expect, it, vi } from 'vitest';
import { renderScreen } from '@/test/render';
import { SaveBar } from './SaveBar';

const save = vi.fn();

function Form({ wholeAddress }: { wholeAddress?: boolean }) {
  const [name, setName] = useState('');
  const { pathname } = useLocation();
  if (pathname !== '/') return <p>خرجت</p>;
  return (
    <form
      onSubmit={(e) => {
        e.preventDefault();
        save(name);
      }}
    >
      <input aria-label="الاسم" value={name} onChange={(e) => setName(e.target.value)} />
      <Link to="/away">صفحة أخرى</Link>
      <Link to="?tab=two">تبويب آخر</Link>
      <SaveBar
        dirty={name !== ''}
        busy={false}
        error={null}
        onUndo={() => setName('')}
        wholeAddress={wholeAddress}
      />
    </form>
  );
}

describe('SaveBar', () => {
  it('shows once something is changed, says so, and goes when it is undone', async () => {
    renderScreen(<Form />);
    expect(screen.queryByRole('button', { name: 'احفظ' })).not.toBeInTheDocument();
    await userEvent.type(screen.getByLabelText('الاسم'), 'سارة');
    expect(screen.getByText('لديك تغييرات لم تُحفظ.')).toBeInTheDocument();
    await userEvent.click(screen.getByRole('button', { name: 'تراجع' }));
    expect(screen.queryByRole('button', { name: 'احفظ' })).not.toBeInTheDocument();
  });

  it('saves from the keyboard, whatever the language it types', async () => {
    save.mockReset();
    renderScreen(<Form />);
    await userEvent.type(screen.getByLabelText('الاسم'), 'سارة');
    await userEvent.keyboard('{Control>}[KeyS]{/Control}');
    expect(save).toHaveBeenCalledWith('سارة');
  });

  it('asks before the page is left with something unsaved, and only then', async () => {
    const { unmount } = renderScreen(<Form />, { path: ['/', '/away'] });
    await userEvent.type(screen.getByLabelText('الاسم'), 'سارة');
    await userEvent.click(screen.getByRole('link', { name: 'صفحة أخرى' }));
    expect(await screen.findByRole('dialog', { name: 'تخرج بلا حفظ؟' })).toBeInTheDocument();
    await userEvent.click(screen.getByRole('button', { name: 'إلغاء' }));
    await waitFor(() => expect(screen.queryByText('تخرج بلا حفظ؟')).not.toBeInTheDocument());
    expect(screen.getByLabelText('الاسم')).toHaveValue('سارة');
    await userEvent.click(screen.getByRole('link', { name: 'صفحة أخرى' }));
    await userEvent.click(await screen.findByRole('button', { name: 'اخرج بلا حفظ' }));
    expect(await screen.findByText('خرجت')).toBeInTheDocument();
    unmount();
    renderScreen(<Form />, { path: ['/', '/away'] });
    await userEvent.click(screen.getByRole('link', { name: 'صفحة أخرى' }));
    expect(await screen.findByText('خرجت')).toBeInTheDocument();
  });

  it('asks before another tab is opened, where the tab is what is being changed', async () => {
    const { unmount } = renderScreen(<Form />);
    await userEvent.type(screen.getByLabelText('الاسم'), 'سارة');
    await userEvent.click(screen.getByRole('link', { name: 'تبويب آخر' }));
    expect(screen.queryByText('تخرج بلا حفظ؟')).not.toBeInTheDocument();
    unmount();
    renderScreen(<Form wholeAddress />);
    await userEvent.type(screen.getByLabelText('الاسم'), 'سارة');
    await userEvent.click(screen.getByRole('link', { name: 'تبويب آخر' }));
    expect(await screen.findByRole('dialog', { name: 'تخرج بلا حفظ؟' })).toBeInTheDocument();
  });
});
