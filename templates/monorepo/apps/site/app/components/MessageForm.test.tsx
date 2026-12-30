import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import type { Site } from '@starter/api-types';
import { createRoutesStub, data, useLocation } from 'react-router';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { FORM_ASKS, type MessageAnswer } from '../lib/contact';
import { stringsFor } from '../lib/i18n';
import { SiteDetails } from '../lib/site';
import { tracking } from '../test/site';
import { MessageForm } from './MessageForm';
import { Studio, type StudioState } from './useStudio';

const SENT = '8369049f-b137-4db4-be7e-9d2171edb5e5';
const PAGE = 'b6c6cc24-20bd-4d0b-a7f9-3889b0d9cbe1';
const words = stringsFor('ar').contact;
const site = { tracking: { ...tracking, codes: { metaPixel: '123456789012345' } } } as Site;

const answer = vi.fn<(form: Record<string, FormDataEntryValue>) => MessageAnswer>();
function open(at = '/winter', studio: Partial<StudioState> | null = null) {
  const Address = () => {
    const { pathname, search } = useLocation();
    return <p>{pathname + search}</p>;
  };
  const Stub = createRoutesStub([
    {
      path: '/winter',
      action: async ({ request }) => {
        const reply = answer(Object.fromEntries(await request.formData()));
        return data(reply, { status: reply.errors?.status ?? 200 });
      },
      Component: () => (
        <Studio value={studio as StudioState | null}>
          <SiteDetails value={site}>
            <Address />
            <MessageForm
              at="form-2-data"
              asks={FORM_ASKS.message}
              required={['name', 'mobile']}
              pageId={PAGE}
              button="احجز"
              thanks="وصل طلبك"
            >
              <p>لا نشارك رقمك</p>
            </MessageForm>
          </SiteDetails>
        </Studio>
      ),
    },
  ]);
  return render(<Stub initialEntries={[at]} />);
}
const type = (label: string, value: string) =>
  fireEvent.change(screen.getByLabelText(new RegExp(`^${label}`)), { target: { value } });

beforeEach(() => void answer.mockReset().mockReturnValue({ at: 'form-2-data', sent: SENT }));
afterEach(cleanup);

describe('a page’s own form', () => {
  it('asks for little, saying what may be left', () => {
    open();
    // The robots' own field is seen by nobody.
    expect(screen.getAllByRole('textbox').map((field) => field.getAttribute('name'))).toEqual([
      'name',
      'mobile',
      'body',
    ]);
    expect(screen.getByLabelText(words.name)).toBeRequired();
    expect(screen.getByLabelText(words.mobile)).toHaveAttribute('dir', 'ltr');
    expect(screen.getByLabelText(new RegExp(`^${words.body}`))).not.toBeRequired();
    expect(screen.getByText(words.optional)).toBeInTheDocument();
    expect(screen.getByText('لا نشارك رقمك')).toBeInTheDocument();
  });

  it('thanks the visitor in its place, and leaves the address as it can be shared', async () => {
    open('/winter?utm_source=x');
    type(words.name, 'سارة');
    type(words.mobile, '0551234567');
    fireEvent.click(screen.getByRole('button', { name: 'احجز' }));
    const thanks = await screen.findByRole('status');
    expect(thanks).toHaveTextContent('وصل طلبك');
    await waitFor(() => expect(thanks).toHaveFocus());
    expect(answer).toHaveBeenCalledExactlyOnceWith({
      ...{ name: 'سارة', mobile: '0551234567', body: '', website: '' },
      ...{ at: 'form-2-data', pageId: PAGE, inline: '1' },
      // rawasi:feature marketing
      source: '{"utmSource":"x","landingPath":"/winter"}',
      // rawasi:end marketing
    });
    expect(screen.queryByRole('button', { name: 'احجز' })).toBeNull();
    expect(screen.queryByText('لا نشارك رقمك')).toBeNull();
    expect(screen.getByText('/winter?utm_source=x')).toBeInTheDocument();
  });

  it('keeps what was typed when it is refused, and goes to the first thing to correct', async () => {
    answer.mockReturnValue({
      at: 'form-2-data',
      errors: { fields: { mobile: words.invalidMobile }, form: words.failed, status: 400 },
    });
    open();
    type(words.name, 'سارة');
    type(words.mobile, '123');
    fireEvent.click(screen.getByRole('button', { name: 'احجز' }));
    const mobile = screen.getByLabelText(words.mobile);
    await waitFor(() => expect(mobile).toHaveFocus());
    expect(mobile).toHaveAccessibleDescription(words.invalidMobile);
    expect(mobile).toHaveValue('123');
    expect(screen.getByLabelText(words.name)).toHaveValue('سارة');
    expect(screen.getByRole('alert')).toHaveTextContent(words.failed);
  });

  it('thanks a visitor without script too, who comes back with the message’s number', () => {
    open(`/winter?sent=${SENT}`);
    expect(screen.getByRole('status')).toHaveTextContent('وصل طلبك');
    cleanup();
    open('/winter?sent=1');
    expect(screen.queryByRole('status')).toBeNull();
    expect(screen.getByRole('button', { name: 'احجز' })).toBeInTheDocument();
  });

  it('sends nothing while its page is being written', () => {
    const { container } = open('/winter', { draft: null });
    expect(container.querySelector('form')).toHaveAttribute('inert');
  });
});
