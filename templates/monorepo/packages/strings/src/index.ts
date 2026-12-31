import { ar } from './ar';

export { ar };
// rawasi:feature cms
export * from './site';
// rawasi:end cms

/** The shape every language's copy has (the Arabic one is the reference). */
export type Strings = typeof ar;

/** Arabic counts in six forms (`few_zero`, `few_two`…); English in two: the rest are left out. */
type ArabicForm = `${string}_${'zero' | 'two' | 'few' | 'many'}`;
export type English<T = Strings> = {
  [K in keyof T as K extends ArabicForm ? never : K]: T[K] extends string ? string : English<T[K]>;
};
