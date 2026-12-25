/** Whether this is the first time in the tab. Only a «1» is kept, for the tab. */
export function firstTime(key: string): boolean {
  try {
    if (sessionStorage.getItem(key)) return false;
    sessionStorage.setItem(key, '1');
  } catch {
    // No storage: each time is a first.
  }
  return true;
}
