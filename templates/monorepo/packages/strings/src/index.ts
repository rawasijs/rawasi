import { ar } from './ar';

export { ar };
// rawasi:feature cms
export * from './site';
// rawasi:end cms

/** The shape every language's copy has (the Arabic one is the reference). */
export type Strings = typeof ar;
