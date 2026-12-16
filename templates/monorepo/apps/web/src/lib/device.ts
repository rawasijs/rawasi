/** Browsers, most specific first: Edge and Opera say "Chrome" too, and Chrome says "Safari". */
const BROWSERS: [RegExp, string][] = [
  [/Edg\//, 'Edge'],
  [/OPR\//, 'Opera'],
  [/SamsungBrowser\//, 'Samsung Internet'],
  [/Firefox\//, 'Firefox'],
  [/Chrome\//, 'Chrome'],
  [/Safari\//, 'Safari'],
];

/** Systems, most specific first: an iPhone says "Mac OS X", Android says "Linux". */
const SYSTEMS: [RegExp, string][] = [
  [/iPhone/, 'iPhone'],
  [/iPad/, 'iPad'],
  [/Android/, 'Android'],
  [/Windows/, 'Windows'],
  [/Macintosh|Mac OS X/, 'macOS'],
  [/CrOS/, 'ChromeOS'],
  [/Linux/, 'Linux'],
];

/**
 * What this browser calls itself in the person's list of signed-in devices: `Chrome · Windows`.
 * Undefined when the user agent says nothing known.
 */
export function deviceName(userAgent: string): string | undefined {
  const browser = BROWSERS.find(([re]) => re.test(userAgent))?.[1];
  const system = SYSTEMS.find(([re]) => re.test(userAgent))?.[1];
  return [browser, system].filter(Boolean).join(' · ') || undefined;
}

/** This browser's name, for signing in. */
export const thisDevice = () =>
  typeof navigator === 'undefined' ? undefined : deviceName(navigator.userAgent);
