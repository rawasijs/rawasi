import { assertSafeUrl } from '@rawasi/server';

/** Refuses (`UrlNotAllowedError`) a mail server whose name leads to a private address, or nowhere. */
export type MailHostCheck = (host: string) => Promise<void>;
export const MAIL_HOST_CHECK = Symbol('MAIL_HOST_CHECK');

export const checkMailHost: MailHostCheck = async (host) => {
  await assertSafeUrl(`https://${host}`);
};
