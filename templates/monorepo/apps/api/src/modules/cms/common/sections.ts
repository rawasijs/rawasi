import { sectionCatalog, type SectionCatalog, type SectionField } from '@rawasi/cms';
import { SHARED_LIST, SHARED_SECTION } from './shared-blocks';

const lead: SectionField = { name: 'lead', kind: 'text', max: 120 };
const title: SectionField = { name: 'title', kind: 'text', max: 160 };
const accent: SectionField = { name: 'accent', kind: 'text', max: 160 };
const text: SectionField = { name: 'text', kind: 'longText', max: 600 };
const points: SectionField = { name: 'points', kind: 'lines' };
const picture: SectionField = { name: 'media', kind: 'media', accept: 'image' };
const button: SectionField[] = [
  { name: 'button', kind: 'text', max: 60 },
  { name: 'href', kind: 'link' },
];

/**
 * The section types this site's pages are built from: the core ones and the project's own. A new
 * one is described here, named in `packages/strings` (`cms.sections`) and drawn by a component in
 * `apps/site/app/components/sections`.
 */
export const SECTIONS: SectionCatalog = sectionCatalog(
  // The top of a page: its promise beside a picture, two buttons, and a few figures under them.
  {
    type: 'hero',
    group: 'content',
    fields: [
      lead,
      { ...title, required: true },
      accent,
      text,
      ...button,
      { name: 'button2', kind: 'text', max: 60 },
      { name: 'href2', kind: 'link' },
      picture,
      {
        name: 'figures',
        kind: 'items',
        min: 0,
        max: 4,
        fields: [
          { name: 'value', kind: 'text', required: true, max: 12 },
          { name: 'label', kind: 'text', required: true, max: 60 },
        ],
      },
    ],
  },
  // Pictures side by side, each with a line under it.
  {
    type: 'gallery',
    group: 'content',
    fields: [
      lead,
      title,
      accent,
      text,
      {
        name: 'items',
        kind: 'items',
        min: 1,
        max: 12,
        fields: [
          { ...picture, required: true },
          { name: 'caption', kind: 'text', max: 120 },
        ],
      },
    ],
  },
  // What customers said, each with their name and picture.
  {
    type: 'stories',
    group: 'content',
    fields: [
      lead,
      title,
      accent,
      {
        name: 'items',
        kind: 'items',
        min: 1,
        max: 12,
        fields: [
          { name: 'quote', kind: 'longText', required: true, max: 600 },
          { name: 'name', kind: 'text', max: 80 },
          { name: 'role', kind: 'text', max: 120 },
          picture,
        ],
      },
    ],
  },
  // One kept once for many pages (`/cms/shared-sections`): the site gets that one in its place.
  {
    type: SHARED_SECTION,
    group: 'content',
    ownGround: true,
    fields: [{ name: 'section', kind: 'pick', from: SHARED_LIST, required: true }],
  },
  // An offer: what it holds, its price beside the old one, and the day it ends, counted down.
  {
    type: 'offer',
    group: 'action',
    fields: [
      lead,
      { ...title, required: true },
      accent,
      text,
      points,
      { name: 'price', kind: 'text', max: 40 },
      { name: 'oldPrice', kind: 'text', max: 40 },
      { name: 'endsOn', kind: 'date' },
      ...button,
    ],
  },
  // A request sent from the page itself: what is promised, and beside it the form.
  {
    type: 'form',
    group: 'action',
    fields: [
      lead,
      title,
      accent,
      text,
      points,
      picture,
      { name: 'formTitle', kind: 'text', max: 100 },
      // One the staff built (`/cms/forms`), in place of the site's own three.
      { name: 'form', kind: 'pick', from: 'forms' },
      // The less a form asks for, the more people send it.
      { name: 'asks', kind: 'choice', options: ['short', 'message', 'full'], default: 'short' },
      { name: 'button', kind: 'text', max: 60 },
      { name: 'note', kind: 'text', max: 160 },
      // The site's WhatsApp under the form, for whoever would rather write there.
      { name: 'whatsapp', kind: 'toggle', default: true },
      { name: 'thanks', kind: 'longText', max: 300 },
    ],
  },
);
