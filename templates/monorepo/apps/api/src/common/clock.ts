/** The current time, injected so tests control it. Never `new Date()` in a service. */
export const CLOCK = Symbol('CLOCK');
export type Clock = () => Date;
