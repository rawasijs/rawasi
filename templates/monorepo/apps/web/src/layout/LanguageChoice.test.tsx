import { screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';
import { setLanguage } from '@/lib/language';
import { renderScreen } from '@/test/render';
import { LanguageChoice, OtherLanguage } from './LanguageChoice';

vi.mock('@/lib/language', () => ({
  LANGUAGES: { ar: 'العربية', en: 'English' },
  setLanguage: vi.fn(),
}));

describe('the choice of a language', () => {
  it('says which one it is in, and changes to the other', async () => {
    renderScreen(<LanguageChoice />);
    expect(screen.getByRole('button', { name: 'العربية' })).toHaveAttribute('aria-pressed', 'true');
    await userEvent.click(screen.getByRole('button', { name: 'English' }));
    expect(setLanguage).toHaveBeenLastCalledWith('en');
  });

  it('is offered by its own name to whoever is not signed in', async () => {
    renderScreen(<OtherLanguage />);
    expect(screen.queryByRole('button', { name: 'العربية' })).not.toBeInTheDocument();
    await userEvent.click(screen.getByRole('button', { name: 'English' }));
    expect(setLanguage).toHaveBeenLastCalledWith('en');
  });
});
