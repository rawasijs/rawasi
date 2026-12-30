import { writeLink } from '@rawasi/cms';
import { civilDaysBetween, formatDate, isCivilDate } from '@rawasi/shared';
import { asksOf } from '../../lib/contact';
import { plural, t, useLocale, useStrings } from '../../lib/i18n';
import { useLinkTo } from '../../lib/links';
import { useToday } from '../../lib/today';
import { ContentLink } from '../ContentLink';
import { Icon } from '../Icon';
import { MessageForm } from '../MessageForm';
import { StaffForm } from '../StaffForm';
import { items, lines, point, str, useSection, type SectionProps } from './data';
import { placesOf } from './gallery';
import { Button, Column, Head, Photo, Points, Words } from './parts';

/** What a page made for one purpose is built from: its promise, pictures, people, an offer, a form. */

type Opening = SectionProps & { first: boolean };

/** The top of a page: its promise and two buttons beside a picture; without one, in the middle. */
export function Hero({ data, first }: Opening) {
  const picture = point(data);
  const figures = items(data, 'figures');
  return (
    <Column
      className={picture ? 'grid items-center gap-10 lg:grid-cols-[1.1fr_0.9fr] lg:gap-16' : ''}
    >
      <div className={picture ? '' : 'mx-auto max-w-3xl text-center'}>
        <Head data={data} level={first ? 'h1' : 'h2'} size="text-[clamp(2.2rem,5.4vw,3.9rem)]" />
        <div
          className={`mt-8 flex flex-wrap gap-3 empty:hidden ${picture ? '' : 'justify-center'}`}
        >
          <Button data={data} />
          <Button data={data} label="button2" href="href2" look="outline" />
        </div>
        {figures.length > 0 && (
          <dl
            className={`mt-10 grid gap-y-6 border-t border-line-strong pt-7 sm:flex ${figures.length === 4 ? 'grid-cols-2' : 'grid-cols-3'} ${picture ? '' : 'sm:justify-center'}`}
          >
            {figures.map((figure, i) => (
              // The label names the figure under it; on the page it is drawn below. A line stands
              // before each but the first of its row: a phone has two rows of four.
              <div
                key={i}
                className={`flex flex-col-reverse justify-end border-line-strong px-3 first:ps-0 sm:px-6 ${figures.length === 4 && i === 2 ? 'max-sm:ps-0 sm:border-s' : 'not-first:border-s'}`}
              >
                <dt className="text-sm text-muted sm:text-base">
                  <Words at={`figures.${i}.label`} hint="…">
                    {str(figure, 'label')}
                  </Words>
                </dt>
                <dd className="font-display text-3xl font-bold text-ink tabular-nums">
                  <Words at={`figures.${i}.value`} hint="0">
                    {str(figure, 'value')}
                  </Words>
                </dd>
              </div>
            ))}
          </dl>
        )}
      </div>
      {picture && (
        <Photo
          at={picture}
          eager={first}
          className="aspect-[4/3] w-full rounded-picture lg:aspect-[5/6]"
        />
      )}
    </Column>
  );
}

/** Pictures side by side, a line under each; some larger, so that no row is left unfinished. */
export function Gallery({ data }: SectionProps) {
  const pictures = items(data);
  const { columns, places } = placesOf(pictures.length);
  return (
    <Column>
      <Head data={data} className="max-w-3xl" />
      <ul className={`mt-10 grid gap-3 first:mt-0 sm:gap-5 ${columns}`}>
        {pictures.map((picture, i) => (
          <li key={i} className={places[i]?.cell}>
            <figure className="flex h-full flex-col gap-2">
              <Photo
                at={point(picture)}
                className={`w-full rounded-picture ${places[i]?.picture ?? ''}`}
              />
              <Words as="figcaption" at={`items.${i}.caption`} className="text-sm text-muted">
                {str(picture, 'caption')}
              </Words>
            </figure>
          </li>
        ))}
      </ul>
    </Column>
  );
}

/** What customers said, each with their name and picture. */
export function Stories({ data }: SectionProps) {
  return (
    <Column>
      <Head data={data} className="max-w-3xl" />
      <ul className="mt-10 grid grid-cols-[repeat(auto-fit,minmax(min(100%,280px),1fr))] gap-5 first:mt-0">
        {items(data).map((story, i) => {
          const face = point(story);
          return (
            <li key={i}>
              <figure className="flex h-full flex-col gap-6 rounded-picture border border-line bg-surface p-7">
                <blockquote className="flex-1 text-lg leading-relaxed whitespace-pre-line text-ink">
                  <Words at={`items.${i}.quote`} hint="…">
                    {str(story, 'quote')}
                  </Words>
                </blockquote>
                <figcaption className="flex items-center gap-3 empty:hidden">
                  {face && <Photo at={face} className="size-12 shrink-0 rounded-full" />}
                  <span>
                    <Words
                      at={`items.${i}.name`}
                      className="block font-display font-semibold text-ink"
                    >
                      {str(story, 'name')}
                    </Words>
                    <Words at={`items.${i}.role`} className="block text-sm text-muted">
                      {str(story, 'role')}
                    </Words>
                  </span>
                </figcaption>
              </figure>
            </li>
          );
        })}
      </ul>
    </Column>
  );
}

/** An offer: what it holds, its price beside the old one, and the day it ends, counted down. */
export function Offer({ data, first }: Opening) {
  const locale = useLocale();
  const words = useStrings().sections;
  const today = useToday();
  const written = str(data, 'endsOn');
  const endsOn = isCivilDate(written) ? written : null;
  const left = endsOn && isCivilDate(today) ? civilDaysBetween(today, endsOn) : null;
  const ended = left !== null && left < 0;
  return (
    <Column>
      <div className="ground-paper grid overflow-hidden rounded-picture border border-line-strong lg:grid-cols-[1.5fr_1fr]">
        <div className="flex flex-col justify-center gap-6 p-7 sm:p-10 lg:p-12">
          <Head data={data} level={first ? 'h1' : 'h2'} />
          <Points data={data} className="text-lg" />
        </div>
        <div className="flex flex-col items-center justify-center gap-6 border-dashed border-line-strong bg-sunken p-7 text-center max-lg:border-t-2 sm:p-10 lg:border-s-2">
          <p className="empty:hidden">
            {str(data, 'oldPrice') && <span className="sr-only">{words.oldPrice}: </span>}
            <Words
              at="oldPrice"
              className="block text-xl text-muted line-through decoration-danger decoration-2"
            >
              {str(data, 'oldPrice')}
            </Words>
            <Words
              at="price"
              className="block font-display text-[clamp(2.4rem,5vw,3.6rem)] leading-title font-bold text-ink"
            >
              {str(data, 'price')}
            </Words>
          </p>
          {ended ? (
            <p className="font-semibold text-danger">{words.offerEnded}</p>
          ) : (
            <>
              {endsOn && (
                <p className="flex flex-col items-center gap-2 text-muted">
                  {left !== null && (
                    <strong className="rounded-full bg-accent-fill px-4 py-1 text-on-accent">
                      {left === 0 ? words.offerToday : plural(locale, words, 'offerLeft', left)}
                    </strong>
                  )}
                  {t(words.offerEnds, { date: formatDate(`${endsOn}T12:00:00.000Z`, locale) })}
                </p>
              )}
              <Button data={data} className="w-full max-w-xs" />
            </>
          )}
        </div>
      </div>
    </Column>
  );
}

/** A request sent from the page itself: the form, beside what is promised for it when that is said. */
export function RequestForm({ data, first }: Opening) {
  const { index, layer = 'data', page, forms } = useSection();
  const { contact, sections } = useStrings();
  const asks = asksOf(data.asks);
  // One of the staff's in place of the site's own, while it is there.
  const built = forms?.find((f) => f.id === str(data, 'form'));
  const picture = point(data);
  const chat = writeLink({ kind: 'whatsapp', number: '', text: page?.title ?? '' }) ?? '';
  const chats = useLinkTo(chat) !== null && data.whatsapp !== false;
  const promised =
    picture !== null ||
    lines(data).length > 0 ||
    ['lead', 'title', 'accent', 'text'].some((name) => str(data, name));
  const at = `form-${index}-${layer}`;
  const under = (
    <>
      <Words as="p" at="note" className="mt-4 text-center text-sm text-muted">
        {str(data, 'note')}
      </Words>
      {chats && (
        <p className="mt-3 text-center">
          <ContentLink
            href={chat}
            className="inline-flex min-h-11 items-center gap-2 font-semibold text-brand hover:underline"
          >
            <Icon name="whatsapp" size={20} />
            {sections.orWhatsapp}
          </ContentLink>
        </p>
      )}
    </>
  );
  const card = (
    <div
      id={at}
      className="ground-paper rounded-picture border border-line-strong p-6 shadow-[0_24px_60px_-40px_rgb(0_0_0/0.55)] sm:p-8"
    >
      <Words
        as={promised ? 'h3' : 'h2'}
        at="formTitle"
        hint="…"
        className="mb-5 font-display text-2xl font-bold text-ink"
      >
        {str(data, 'formTitle') || (built?.title ?? '')}
      </Words>
      {built ? (
        <StaffForm
          at={at}
          form={built}
          pageId={page?.id}
          button={str(data, 'button')}
          thanks={str(data, 'thanks')}
        >
          {under}
        </StaffForm>
      ) : (
        <MessageForm
          at={at}
          asks={asks}
          // With no email asked for, the number is the only way to answer.
          required={asks.includes('email') ? ['name'] : ['name', 'mobile']}
          pageId={page?.id}
          button={str(data, 'button') || contact.request}
          thanks={str(data, 'thanks') || contact.requested}
        >
          {under}
        </MessageForm>
      )}
    </div>
  );
  if (!promised)
    return (
      <Column>
        <div className="mx-auto max-w-xl">{card}</div>
      </Column>
    );
  return (
    <Column className="grid items-start gap-10 lg:grid-cols-[1.15fr_0.85fr] lg:gap-16">
      <div className="flex flex-col gap-7 lg:pt-4">
        <Head data={data} level={first ? 'h1' : 'h2'} />
        <Points data={data} className="text-lg" />
        {picture && (
          <Photo
            at={picture}
            eager={first}
            className="aspect-[16/10] w-full rounded-picture max-lg:hidden"
          />
        )}
      </div>
      {card}
    </Column>
  );
}
