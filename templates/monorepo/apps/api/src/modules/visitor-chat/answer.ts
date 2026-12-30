/** What the model wrote, taken apart: the answer, and the follow-ups it suggests. */
export interface Said {
  text: string;
  /** What the visitor may press instead of typing. */
  replies: string[];
}

const MOST_REPLIES = 3;
const REPLY_MAX = 80;

/** The answer without its last lines that start with `>>`: those are the buttons under it. */
export function saidOf(answer: string): Said {
  const replies: string[] = [];
  const lines = answer.split('\n').filter((line) => {
    const reply = /^\s*>>\s*(.*)$/.exec(line)?.[1];
    if (reply === undefined) return true;
    const words = reply.replaceAll('**', '').trim();
    if (words && words.length <= REPLY_MAX && replies.length < MOST_REPLIES) replies.push(words);
    return false;
  });
  return { text: ownLinks(lines.join('\n').trim()), replies };
}

/**
 * Only links to the site's own pages stay links: an address elsewhere, which nothing published by
 * the site gave, is left as its words.
 */
const ownLinks = (text: string) =>
  text.replace(/\[([^\]]*)\]\(([^)\s]*)\)/g, (whole, words: string, href: string) =>
    /^\/(?![/\\])/.test(href) ? whole : words,
  );
