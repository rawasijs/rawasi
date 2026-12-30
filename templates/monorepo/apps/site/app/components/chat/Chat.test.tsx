import type { ChatConfig } from '@starter/api-types';
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { createRoutesStub } from 'react-router';
import type { ReactNode } from 'react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { tracking } from '../../test/site';
import { ChatPanel } from './ChatPanel';
import { VisitorChat } from './VisitorChat';

const chat: ChatConfig = {
  name: 'المساعد',
  greeting: 'أهلًا بك!',
  suggestions: ['ما خدماتكم؟'],
  whatsapp: '+966551234567',
  thanks: 'نتصل بك اليوم.',
};
const answer = (over: object = {}) => ({
  answer: {
    chatId: 'c1',
    token: 't1',
    text: 'انظر [التوصيل](/delivery).',
    handover: false,
    left: 5,
    replies: [],
    contact: null,
    ...over,
  },
});
const json = (body: unknown) => Promise.resolve(new Response(JSON.stringify(body)));
const show = (page: ReactNode, path = '/services') => {
  const Stub = createRoutesStub([{ path: '*', Component: () => <>{page}</> }]);
  return render(<Stub initialEntries={[path]} />);
};

describe('the site’s chat', () => {
  const fetch = vi.fn<(url: string, init?: RequestInit) => Promise<Response>>();
  beforeEach(() => {
    sessionStorage.clear();
    fetch.mockReset();
    vi.stubGlobal('fetch', fetch);
  });
  afterEach(() => {
    cleanup();
    vi.unstubAllGlobals();
  });
  const open = () =>
    show(<ChatPanel chat={chat} tracking={tracking} locale="ar" onClose={() => undefined} />);
  const type = (text: string) => {
    const box = screen.getByRole('textbox', { name: 'اكتب سؤالك' });
    fireEvent.change(box, { target: { value: text } });
    fireEvent.keyDown(box, { key: 'Enter' });
  };
  const body = (call: number) =>
    JSON.parse(fetch.mock.calls[call]![1]!.body as string) as Record<string, unknown>;

  it('shows nothing while it is off', async () => {
    fetch.mockImplementation(() => json({ chat: null }));
    show(<VisitorChat tracking={tracking} locale="ar" over={false} />);
    await waitFor(() => expect(fetch).toHaveBeenCalled(), { timeout: 3000 });
    expect(screen.queryByRole('button')).not.toBeInTheDocument();
  });

  it('opens from its button once the team has it on', async () => {
    fetch.mockImplementation(() => json({ chat }));
    show(<VisitorChat tracking={tracking} locale="ar" over={false} />);
    fireEvent.click(await screen.findByRole('button', { name: 'اسأل المساعد' }, { timeout: 3000 }));
    expect(await screen.findByText('أهلًا بك!')).toBeInTheDocument();
  });

  it('asks a suggested question, links to the page, and goes on in the same chat', async () => {
    fetch.mockImplementation(() => json(answer({ replies: ['كم المدة؟'] })));
    open();
    fireEvent.click(screen.getByRole('button', { name: 'ما خدماتكم؟' }));
    const link = await screen.findByRole('link', { name: 'التوصيل' });
    expect(link).toHaveAttribute('href', '/delivery');
    fireEvent.click(screen.getByRole('button', { name: 'كم المدة؟' }));
    await waitFor(() => expect(fetch).toHaveBeenCalledTimes(2));
    expect(body(1)).toEqual({ text: 'كم المدة؟', page: '/services', chatId: 'c1', token: 't1' });
  });

  it('asks again after a failure without saying it twice, and ends at its limit', async () => {
    fetch.mockImplementationOnce(() => json({ problem: 'failed' }));
    fetch.mockImplementation(() => json(answer({ left: 0 })));
    open();
    type('سؤال');
    fireEvent.click(await screen.findByRole('button', { name: 'أعد المحاولة' }));
    expect(await screen.findByText(/وصلت إلى حد الأسئلة/)).toBeInTheDocument();
    expect(screen.getAllByText('سؤال')).toHaveLength(1);
    expect(screen.getByRole('textbox', { name: 'اكتب سؤالك' })).toBeDisabled();
  });

  it('takes a name and a mobile once, starting with what was already said', async () => {
    const contact = { name: 'سالم', phone: '0551234567', about: 'توصيل يومي' };
    fetch.mockImplementationOnce(() => json(answer({ handover: true, contact })));
    fetch.mockImplementationOnce(() => json({ problem: 'phone' }));
    fetch.mockImplementationOnce(() => json({ id: 'm1' }));
    open();
    type('أنا سالم ورقمي 0551234567');
    const phone = await screen.findByRole('textbox', { name: 'رقم الجوال' });
    expect(phone).toHaveValue('0551234567');
    expect(screen.getByRole('textbox', { name: 'الاسم' })).toHaveValue('سالم');
    fireEvent.click(screen.getByRole('button', { name: 'اطلب الاتصال' }));
    await waitFor(() => expect(phone).toHaveAttribute('aria-invalid', 'true'));
    fireEvent.click(screen.getByRole('button', { name: 'اطلب الاتصال' }));
    expect(await screen.findByText('نتصل بك اليوم.')).toBeInTheDocument();
    expect(fetch.mock.calls[2]![0]).toBe('/chat/request?locale=ar');
    expect(body(2)).toMatchObject({ ...contact, page: '/services', chatId: 'c1', token: 't1' });
    // The chat goes on, and does not ask for the number again.
    expect(screen.queryByRole('textbox', { name: 'رقم الجوال' })).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'اتصلوا بي' })).not.toBeInTheDocument();
  });

  it('lets a visitor ask to be called, and change their mind', () => {
    open();
    fireEvent.click(screen.getByRole('button', { name: 'اتصلوا بي' }));
    fireEvent.click(screen.getByRole('button', { name: 'اطلب الاتصال' }));
    // Nothing goes out without a name.
    expect(screen.getByRole('textbox', { name: 'الاسم' })).toHaveAttribute('aria-invalid', 'true');
    expect(fetch).not.toHaveBeenCalled();
    fireEvent.click(screen.getByRole('button', { name: 'ليس الآن' }));
    expect(screen.queryByRole('textbox', { name: 'الاسم' })).not.toBeInTheDocument();
  });
});
