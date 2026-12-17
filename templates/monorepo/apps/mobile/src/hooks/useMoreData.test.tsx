import { describe, expect, it, jest } from '@jest/globals';
import { act, renderHook } from '@testing-library/react-native';
import { session } from '@/services/api';
import { useHomeStore, useMembersStore } from '@/store';
import { useMoreData } from './useMoreData';

const org = (id: string, name: string) => ({
  id,
  name,
  isActive: true,
  role: { id: `r-${id}`, name: 'المالك', isOwner: true },
  permissions: [],
});
const mockSignedIn = {
  status: 'signed-in',
  accessToken: 'a',
  organizationId: 'o1',
  user: {
    id: 'me',
    name: 'سارة',
    permissions: [],
    isAdmin: false,
    organizations: [org('o1', 'Sara Co'), org('o2', 'Other Co')],
  },
};
jest.mock('@/services/api', () => ({
  api: { auth: { logout: jest.fn() } },
  session: {
    subscribe: () => () => undefined,
    get: () => mockSignedIn,
    chooseOrganization: jest.fn(),
  },
}));

describe('useMoreData', () => {
  it('moves to another organization, and the people list starts again', async () => {
    useMembersStore
      .getState()
      .setPage({ data: [], meta: { total: 3, page: 1, limit: 20, totalPages: 1 } }, false);
    const { result } = await renderHook(() => useMoreData());
    expect(result.current.active?.name).toBe('Sara Co');
    await act(() => result.current.choose(result.current.organizations[1]!));
    expect(session.chooseOrganization).toHaveBeenCalledWith('o2');
    expect(useMembersStore.getState().status).toBe('idle');
    expect(useHomeStore.getState().stale).toBe(true);
  });

  it('does nothing for the organization already chosen', async () => {
    jest.mocked(session.chooseOrganization).mockClear();
    const { result } = await renderHook(() => useMoreData());
    await act(() => result.current.choose(result.current.organizations[0]!));
    expect(session.chooseOrganization).not.toHaveBeenCalled();
  });
});
