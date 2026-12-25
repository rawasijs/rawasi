import { screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { renderScreen } from '@/test/render';
import { SettingsPage } from './SettingsPage';

describe('SettingsPage', () => {
  it('leads to each thing that is set once', () => {
    renderScreen(<SettingsPage />);
    expect(screen.getByRole('heading', { name: 'الفريق والنظام' })).toBeInTheDocument();
    expect(screen.getByRole('link', { name: /أدوار الفريق/ })).toHaveAttribute(
      'href',
      '/platform/roles',
    );
    // rawasi:feature cms
    expect(screen.getByRole('link', { name: /الهوية والمظهر/ })).toHaveAttribute(
      'href',
      '/cms/look',
    );
    // rawasi:end cms
  });

  it('shows a person only what they may open, and no group left empty', () => {
    renderScreen(<SettingsPage />, { permissions: ['users:view'] });
    expect(screen.getAllByRole('link')).toHaveLength(1);
    expect(screen.getByRole('link', { name: /الحسابات/ })).toHaveAttribute(
      'href',
      '/platform/users',
    );
    expect(screen.getAllByRole('heading', { level: 2 })).toHaveLength(1);
  });
});
