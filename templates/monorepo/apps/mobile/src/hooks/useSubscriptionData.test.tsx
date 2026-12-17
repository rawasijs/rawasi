import { beforeEach, describe, expect, it, jest } from '@jest/globals';
import { act, renderHook } from '@testing-library/react-native';
import { Alert, AppState, type AppStateStatus } from 'react-native';
import * as WebBrowser from 'expo-web-browser';
import type { MySubscription, Plan, Subscription } from '@starter/api-types';
import { api } from '@/services/api';
import { useSubscriptionData } from './useSubscriptionData';

const mockSignedIn = {
  status: 'signed-in',
  accessToken: 'a',
  organizationId: 'o1',
  user: {
    id: 'me',
    name: 'سارة',
    permissions: [],
    isAdmin: false,
    // The subscription is the organization's: its keys come with the person's role there.
    organizations: [
      {
        id: 'o1',
        name: 'Sara Co',
        isActive: true,
        role: { id: 'r1', name: 'المالك', isOwner: true },
        permissions: ['subscriptions:view', 'subscriptions:update'],
      },
    ],
  },
};
jest.mock('@/services/api', () => ({
  api: {
    subscriptions: {
      plans: jest.fn(),
      mine: jest.fn(),
      subscribe: jest.fn(),
      change: jest.fn(),
      cancel: jest.fn(),
      resume: jest.fn(),
      forgetCard: jest.fn(),
      checkout: jest.fn(),
      confirm: jest.fn(),
    },
  },
  session: { subscribe: () => () => undefined, get: () => mockSignedIn },
}));
jest.mock('expo-router', () => ({ useFocusEffect: jest.fn() }));
jest.mock('expo-web-browser', () => ({
  openBrowserAsync: jest.fn(),
  WebBrowserResultType: { OPENED: 'opened', CANCEL: 'cancel', DISMISS: 'dismiss' },
}));

const subs = api.subscriptions as jest.Mocked<typeof api.subscriptions>;
const browser = WebBrowser as jest.Mocked<typeof WebBrowser>;
const plans: Plan[] = [
  {
    key: 'basic',
    name: { ar: 'الأساسية' },
    prices: [
      { interval: 'month', amount: 4_900 },
      { interval: 'year', amount: 49_000 },
    ],
    trialDays: 0,
    features: [],
    limits: {},
  },
];
const active = {
  id: 's1',
  plan: 'basic',
  interval: 'year',
  quantity: 1,
  status: 'active',
  periodEnd: '2027-12-31',
  trialEnd: null,
  retryOn: null,
  cancelAtPeriodEnd: false,
  pendingChange: null,
  card: null,
} as unknown as Subscription;
const invoice = { id: 'i1', total: 4_900, status: 'open' } as MySubscription['openInvoice'];
const none: MySubscription = { subscription: null, plan: null, openInvoice: null, access: false };

/** Renders the hook and loads it, as the screen does when it comes into view. */
async function loaded() {
  const hook = await renderHook(() => useSubscriptionData());
  await act(() => hook.result.current.retry());
  return hook;
}

describe('useSubscriptionData', () => {
  beforeEach(() => {
    jest.restoreAllMocks();
    jest.clearAllMocks();
    subs.plans.mockResolvedValue(plans);
    subs.mine.mockResolvedValue(none);
  });

  it('loads my subscription and the plans, priced for the interval chosen', async () => {
    const { result } = await loaded();
    expect(result.current.status).toBe('ready');
    expect(result.current.current).toBeNull();
    expect(result.current.priceOf(plans[0]!)).toBe(4_900);
    await act(() => result.current.chooseInterval('year'));
    expect(result.current.priceOf(plans[0]!)).toBe(49_000);
    expect(result.current.mayChange).toBe(true);
  });

  it('starts on the subscription’s own interval, with its next date', async () => {
    subs.mine.mockResolvedValue({ ...none, subscription: active, plan: plans[0]!, access: true });
    const { result } = await loaded();
    expect(result.current.interval).toBe('year');
    expect(result.current.next).toEqual({ kind: 'renews', date: '2027-12-31' });
  });

  it('subscribes, then pays the first invoice in the browser and asks the API about it', async () => {
    subs.subscribe.mockResolvedValue({ subscription: active, invoice: invoice! });
    subs.checkout.mockResolvedValue({ redirectUrl: 'https://pay.example/p1' });
    browser.openBrowserAsync.mockResolvedValue({ type: WebBrowser.WebBrowserResultType.CANCEL });
    subs.confirm.mockResolvedValue({ ...invoice!, status: 'paid' } as never);
    const { result } = await loaded();

    await act(async () => {
      result.current.choose(plans[0]!);
      await new Promise((r) => setTimeout(r, 0));
    });
    expect(subs.subscribe).toHaveBeenCalledWith({ plan: 'basic', interval: 'month', quantity: 1 });
    expect(subs.checkout).toHaveBeenCalledWith('i1', { locale: 'ar' });
    expect(browser.openBrowserAsync).toHaveBeenCalledWith('https://pay.example/p1');
    expect(subs.confirm).toHaveBeenCalledWith('i1');
    expect(result.current.busy).toBeNull();
  });

  it('waits on Android until the app is back from the browser', async () => {
    let listener: ((state: AppStateStatus) => void) | undefined;
    jest.spyOn(AppState, 'addEventListener').mockImplementation((_type, handler) => {
      listener = handler;
      return { remove: jest.fn() };
    });
    subs.mine.mockResolvedValue({ ...none, subscription: active, openInvoice: invoice });
    subs.checkout.mockResolvedValue({ redirectUrl: 'https://pay.example/p1' });
    browser.openBrowserAsync.mockResolvedValue({ type: WebBrowser.WebBrowserResultType.OPENED });
    subs.confirm.mockResolvedValue({ ...invoice!, status: 'open' } as never);
    const { result } = await loaded();

    await act(async () => {
      result.current.pay('i1');
      await new Promise((r) => setTimeout(r, 0));
    });
    expect(subs.confirm).not.toHaveBeenCalled();
    await act(async () => {
      listener?.('active');
      await new Promise((r) => setTimeout(r, 0));
    });
    expect(subs.confirm).toHaveBeenCalledWith('i1');
  });

  it('cancels after a yes, and shows a failure in the person’s words', async () => {
    jest.spyOn(Alert, 'alert').mockImplementation((_title, _message, buttons) => {
      void buttons?.[1]?.onPress?.();
    });
    subs.mine.mockResolvedValue({ ...none, subscription: active });
    subs.cancel.mockResolvedValue({ ...active, cancelAtPeriodEnd: true });
    const { result } = await loaded();
    await act(async () => {
      result.current.cancel();
      await new Promise((r) => setTimeout(r, 0));
    });
    expect(subs.cancel).toHaveBeenCalled();

    subs.checkout.mockRejectedValue(new Error('down'));
    await act(async () => {
      result.current.pay('i1');
      await new Promise((r) => setTimeout(r, 0));
    });
    expect(result.current.failure).toBeTruthy();
  });

  it('shows the error when it cannot load', async () => {
    subs.mine.mockRejectedValue(new Error('offline'));
    const { result } = await loaded();
    expect(result.current.status).toBe('error');
    expect(result.current.error).toBeTruthy();
  });
});
