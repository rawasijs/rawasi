import { screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import type * as Client from '@/api/client';
import { renderScreen } from '@/test/render';
import { claude, EVERYTHING, INFO, pageOf } from './fixtures';
import { ProgramPage } from './ProgramPage';
import { ProgramsPage } from './ProgramsPage';

vi.mock('@/api/client', async (original) => ({
  ...(await original<typeof Client>()),
  api: {
    connections: {
      info: vi.fn(),
      list: vi.fn(),
      get: vi.fn(),
      create: vi.fn(),
      update: vi.fn(),
      end: vi.fn(),
    },
  },
}));

const client = async () => vi.mocked((await import('@/api/client')).api.connections);
const PATH = ['/connections/new', '/connections/:id'];

describe('ProgramsPage', () => {
  beforeEach(async () => {
    const api = await client();
    api.info.mockResolvedValue(INFO);
    api.list.mockResolvedValue(pageOf([claude, { ...claude, id: 'c2', isStopped: true }]));
  });

  it('says whom each works for and how far it goes, and which no longer work', async () => {
    renderScreen(<ProgramsPage />, { path: '/connections', permissions: EVERYTHING });
    const row = (await screen.findAllByRole('row'))[1]!;
    expect(within(row).getByText('سارة')).toBeInTheDocument();
    expect(await within(row).findByText('قراءة فقط')).toBeInTheDocument();
    expect(screen.getAllByText('متوقف')).toHaveLength(1);
    expect(screen.getByRole('link', { name: 'اربط برنامجًا' })).toHaveAttribute(
      'href',
      '/connections/connect',
    );
  });

  it('offers nothing to add to a person who may only look', async () => {
    renderScreen(<ProgramsPage />, { path: '/connections', permissions: ['connections:view'] });
    await screen.findAllByText('Claude');
    expect(screen.queryByRole('link', { name: 'اربط برنامجًا' })).not.toBeInTheDocument();
    expect(screen.queryByRole('link', { name: 'مفتاح جديد' })).not.toBeInTheDocument();
  });
});

describe('ProgramPage', () => {
  beforeEach(async () => {
    const api = await client();
    for (const fn of Object.values(api)) fn.mockReset();
    api.info.mockResolvedValue(INFO);
  });

  it('makes a key that may only read unless asked, and shows it once', async () => {
    const api = await client();
    api.create.mockResolvedValue({ ...claude, kind: 'key', token: 'mcp_test-token' });
    renderScreen(<ProgramPage />, {
      path: PATH,
      at: '/connections/new',
      permissions: EVERYTHING,
    });
    await userEvent.type(await screen.findByLabelText('اسم البرنامج'), 'المستودع');
    await userEvent.click(screen.getByRole('button', { name: 'أنشئ المفتاح' }));
    expect(await screen.findByText('mcp_test-token')).toBeInTheDocument();
    expect(api.create).toHaveBeenCalledWith({
      name: 'المستودع',
      permissions: ['teams:view'],
      days: 90,
    });
  });

  it('lets someone else’s program lose what it may do, and never gain', async () => {
    const api = await client();
    const theirs = {
      ...claude,
      isMine: false,
      permissions: ['teams:create', 'teams:view'],
    };
    api.get.mockResolvedValue(theirs);
    api.update.mockResolvedValue({ ...theirs, permissions: ['teams:view'] });
    renderScreen(<ProgramPage />, { path: PATH, at: '/connections/c1', permissions: EVERYTHING });
    expect(await screen.findByText(/يعمل هذا البرنامج باسم سارة/)).toBeInTheDocument();
    expect(screen.queryByRole('radio', { name: /قراءة وكتابة/ })).not.toBeInTheDocument();
    expect(screen.getByRole('checkbox', { name: 'حذف' })).toBeDisabled();
    await userEvent.click(screen.getByRole('radio', { name: /قراءة فقط/ }));
    await userEvent.click(screen.getByRole('button', { name: 'احفظ' }));
    await waitFor(() =>
      expect(api.update).toHaveBeenCalledWith('c1', {
        name: 'Claude',
        permissions: ['teams:view'],
      }),
    );
  });

  it('stops a program after asking', async () => {
    const api = await client();
    api.get.mockResolvedValue(claude);
    api.end.mockResolvedValue(undefined);
    renderScreen(<ProgramPage />, { path: PATH, at: '/connections/c1', permissions: EVERYTHING });
    await userEvent.click(await screen.findByRole('button', { name: 'أوقف البرنامج' }));
    expect(api.end).not.toHaveBeenCalled();
    await userEvent.click(await screen.findByRole('button', { name: 'أوقفه' }));
    await waitFor(() => expect(api.end).toHaveBeenCalledWith('c1'));
  });
});
