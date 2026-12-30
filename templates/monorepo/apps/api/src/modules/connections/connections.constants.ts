/** Every token an outside program sends starts with it (`API_KEY_PREFIX`): a leaked one is known. */
export const TOKEN_PREFIX = 'mcp';
/** What an app exchanges for a new token: never accepted as one. */
export const REFRESH_PREFIX = 'mcpr';

export const ACCESS_MINUTES = 60;
/** An app nobody used for this long asks again. */
export const REFRESH_DAYS = 90;
/** From the person's yes to the app taking its tokens. */
export const CODE_SECONDS = 120;
/** An app that asked to connect and nobody allowed is forgotten after this long. */
export const UNUSED_CLIENT_DAYS = 7;
/** One made by hand, with a secret, waits longer for its service to be set up. */
export const UNUSED_SECRET_CLIENT_DAYS = 90;
/** How long what a program asked for is kept. */
export const CALL_DAYS = 90;
/** «Last used» is a hint, not a log: one write in this long, however busy the program is. */
export const TOUCH_SECONDS = 60;

/** The one OAuth scope: what an app may do is what the person ticks, not what it asks for. */
export const OAUTH_SCOPE = 'app';

export const MCP_PATH = 'mcp';
/** The page of the web app that asks the person. */
export const CONSENT_PATH = 'connect';
/** Tool calls one MCP request may hold, for clients that send several together. */
export const MAX_BATCH = 20;
