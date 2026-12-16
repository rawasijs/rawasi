const HTML_ESCAPES: Record<string, string> = {
  '&': '&amp;',
  '<': '&lt;',
  '>': '&gt;',
  '"': '&quot;',
  "'": '&#39;',
};

/** Text safe inside HTML, between tags or in a quoted attribute. */
export function escapeHtml(text: string): string {
  return text.replace(/[&<>"']/g, (c) => HTML_ESCAPES[c] ?? c);
}

/** Whitespace runs (new lines included) as one space, trimmed. */
export function collapseWhitespace(text: string): string {
  return text.replace(/\s+/g, ' ').trim();
}

/**
 * At most `max` characters, cut at a word's end with «…» after it: a summary, a meta
 * description. Text that fits is returned whole (whitespace collapsed).
 */
export function truncateText(text: string, max: number): string {
  const clean = collapseWhitespace(text);
  if (clean.length <= max) return clean;
  const room = clean.slice(0, Math.max(1, max - 1));
  const space = room.lastIndexOf(' ');
  // The room ends at a word's end, or a word longer than the room is cut where it ends.
  const atWordEnd = /[\s.,،؛;:!?؟]/u.test(clean[room.length] ?? ' ');
  const cut = atWordEnd || space <= max / 2 ? room : room.slice(0, space);
  return `${cut.replace(/[\s.,،؛;:!?؟-]+$/u, '')}…`;
}
