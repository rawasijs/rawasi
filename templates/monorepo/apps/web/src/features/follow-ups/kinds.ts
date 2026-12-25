import type { QueryKey } from '@tanstack/react-query';
import type { ParseKeys } from 'i18next';
// rawasi:feature cms
import { keys } from '@/api/keys';
// rawasi:end cms
import type { IconName } from '@/components/Icon';

interface Kind {
  /** One of them, in words: «رسالة من الموقع». */
  name?: ParseKeys;
  icon: IconName;
  /** The lists it shows in, which say who follows it too: read again when that changes. */
  list: QueryKey;
}

/**
 * How each kind of record the team follows up is shown, by its resource. **One of the project's own
 * gets its line here** beside its entry in the API's `follow-ups/subjects.ts`; without it, it is
 * shown with no name for what it is.
 */
const KINDS: Record<string, Kind> = {
  // rawasi:feature cms
  'cms-messages': {
    name: 'followUps.kinds.cmsMessage',
    icon: 'mail',
    list: keys.cms.messages,
  },
  // rawasi:end cms
};

export const kindOf = (entityType: string): Kind =>
  KINDS[entityType] ?? { icon: 'page', list: [entityType] };
