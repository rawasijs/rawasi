import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { contentPolicy } from '../../content-policy';

describe('contentPolicy', () => {
  const html = readFileSync('index.html', 'utf8');

  it('runs the page’s own scripts, and none written into it', () => {
    const scripts = /script-src ([^;]+)/.exec(contentPolicy(html))![1]!;
    expect(scripts).toMatch(/^'self' 'sha256-[\w+/]+=*'$/);
    expect(contentPolicy(html.replace("'en'", "'fr'"))).not.toContain(scripts);
  });

  it('calls the API where it is, and nowhere else', () => {
    expect(contentPolicy(html)).toContain("connect-src 'self';");
    expect(contentPolicy(html, '/api/v1')).toContain("connect-src 'self';");
    expect(contentPolicy(html, 'https://api.example.com/api/v1')).toContain(
      "connect-src 'self' https://api.example.com;",
    );
  });
});
