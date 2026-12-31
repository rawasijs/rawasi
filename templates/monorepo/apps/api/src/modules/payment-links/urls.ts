import type { Env } from '../../config/env';

const trimmed = (url: string) => url.replace(/\/+$/, '');

/** A page of the web app. */
export const appUrl = (env: Pick<Env, 'APP_URL'>, page: string) =>
  `${trimmed(env.APP_URL)}/${page}`;

/** A route of this API: on its own domain, or on the web app's, which sends `/api` here. */
export const apiUrl = (env: Pick<Env, 'APP_URL' | 'API_URL'>, route: string) =>
  `${env.API_URL ? trimmed(env.API_URL) : new URL(env.APP_URL).origin}/api/v1/${route}`;

/** Where a payer opens it. */
export const payUrl = (env: Pick<Env, 'APP_URL'>, token: string) => appUrl(env, `pay/${token}`);

/** The page of this API with the gateway's card form on it. */
export const cardPageUrl = (
  env: Pick<Env, 'APP_URL' | 'API_URL'>,
  token: string,
  attemptId: string,
) => apiUrl(env, `payment-links/pay/${token}/card/${attemptId}`);

/** Where a scope's gateway tells of its payments. */
export const webhookUrl = (env: Pick<Env, 'APP_URL' | 'API_URL'>, scopeId: string) =>
  apiUrl(env, `payment-links/webhook/${scopeId}`);
