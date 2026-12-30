import { useState } from 'react';
import { useCan } from '@rawasi/react-hooks';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import type { CmsSeoSettings, CmsSettings, UpdateCmsSettings } from '@starter/api-types';
import { api } from '@/api/client';
import { keys } from '@/api/keys';
import { sameData } from '@/lib/same';
import { localized, wordsOf } from '../words';
import type { Contact } from './FooterBuilder';

type Hours = CmsSeoSettings['business']['hours'];

const contactOf = (s: CmsSettings): Contact => ({
  email: s.email ?? '',
  phone: s.phone ?? '',
  whatsapp: s.whatsapp ?? '',
  address: wordsOf(s.address),
});

/** The site's details as saved, with its contact details as the footer wrote them. */
export function settingsBody(s: CmsSettings, c: Contact): UpdateCmsSettings {
  return {
    name: s.name,
    tagline: s.tagline,
    description: s.description,
    address: localized(c.address),
    homePageId: s.homePage?.id ?? null,
    email: c.email.trim() || null,
    phone: c.phone.trim() || null,
    whatsapp: c.whatsapp.trim() || null,
    social: Object.fromEntries(Object.entries(s.social).filter(([, v]) => Boolean(v))),
  };
}

/**
 * What the footer shows that lives elsewhere (the site's contact details, its opening hours), to
 * be written in the footer and saved with it, each where it belongs.
 */
export function useFooterData() {
  const { can } = useCan();
  const client = useQueryClient();
  const settings = useQuery({
    queryKey: keys.cms.settings,
    queryFn: api.cms.settings.get,
    enabled: can('cms-settings:view'),
  });
  const seo = useQuery({
    queryKey: keys.cms.seo,
    queryFn: api.cms.seo.get,
    enabled: can('cms-seo:view'),
  });
  const [contact, setContact] = useState<Contact | null>(null);
  const [hours, setHours] = useState<Hours | null>(null);
  // Read once, as they arrive: a refetch must not undo what is being written.
  if (settings.data && !contact) setContact(contactOf(settings.data));
  if (seo.data && !hours) setHours(seo.data.business.hours);
  const contactDirty = !!settings.data && !!contact && !sameData(contact, contactOf(settings.data));
  const hoursDirty = !!seo.data && !!hours && !sameData(hours, seo.data.business.hours);
  return {
    contact: contact ?? { email: '', phone: '', whatsapp: '', address: { ar: '', en: '' } },
    // Each is changed by whoever may change its own page.
    setContact: can('cms-settings:update') ? setContact : undefined,
    hours: hours ?? [],
    setHours: can('cms-seo:update') ? setHours : undefined,
    dirty: contactDirty || hoursDirty,
    /** Saves what changed of them; the queries then hold what was saved. */
    async save() {
      if (contactDirty && settings.data && contact)
        await api.cms.settings.save(settingsBody(settings.data, contact));
      if (hoursDirty && seo.data && hours)
        await api.cms.seo.save({ ...seo.data, business: { ...seo.data.business, hours } });
      if (contactDirty) {
        await settings.refetch();
        // Whether a button to WhatsApp opens anything.
        void client.invalidateQueries({ queryKey: keys.cms.links });
      }
      if (hoursDirty) await seo.refetch();
    },
    /** As the site shows them: for the preview before a save. */
    shown: contact && {
      email: contact.email.trim() || null,
      phone: contact.phone.trim() || null,
      whatsapp: contact.whatsapp.trim() || null,
      address: contact.address.ar.trim() || null,
    },
  };
}
