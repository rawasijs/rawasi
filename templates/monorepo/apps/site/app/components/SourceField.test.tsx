import type { Site } from '@starter/api-types';
import { cleanup, render } from '@testing-library/react';
import { renderToString } from 'react-dom/server';
import { MemoryRouter } from 'react-router';
import { afterEach, describe, expect, it } from 'vitest';
import { SiteDetails } from '../lib/site';
import { tracking } from '../test/site';
import { SourceField } from './SourceField';

const form = (at: string) => (
  <MemoryRouter initialEntries={[at]}>
    <SiteDetails value={{ tracking } as Site}>
      <SourceField />
    </SiteDetails>
  </MemoryRouter>
);
const field = (box: Element) => box.querySelector<HTMLInputElement>('[name=source]')!.value;
const shown = (at: string) => JSON.parse(field(render(form(at)).container)) as object;

describe('where a form’s visitor came from', () => {
  afterEach(() => {
    cleanup();
    sessionStorage.clear();
  });

  it('is what the address says, to a browser without script', () => {
    const box = document.createElement('div');
    box.innerHTML = renderToString(form('/winter?utm_source=x&gclid=c1&color=red'));
    expect(JSON.parse(field(box))).toEqual({
      ...{ utmSource: 'x', gclid: 'c1', landingPath: '/winter' },
    });
  });

  it('is the advert that brought them, on the page they went to after it', () => {
    const source = { utmSource: 'snapchat', landingPath: '/winter' };
    expect(shown('/winter?utm_source=snapchat')).toEqual(source);
    cleanup();
    expect(shown('/contact')).toEqual(source);
  });
});
