/** An Arabic address as people read it. */
export function readable(path: string): string {
  try {
    return decodeURI(path);
  } catch {
    return path;
  }
}

/** What the assistant wrote, as plain words: its bold and its links without their marks. */
export const plain = (text: string): string =>
  text
    .replace(/\*\*([^*]+)\*\*/g, '$1')
    .replace(/\[([^\]]*)\]\(([^)\s]*)\)/g, (_, words: string, href: string) =>
      words ? `${words} (${readable(href)})` : readable(href),
    );
