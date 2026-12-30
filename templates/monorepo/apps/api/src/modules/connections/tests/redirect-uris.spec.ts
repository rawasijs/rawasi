import { describe, expect, it } from 'vitest';
import { isRedirectUri, matchesRedirect, returnsTo, withQuery } from '../redirect-uris';

describe('where an app may send people back to', () => {
  it.each([
    'https://claude.ai/api/mcp/auth_callback',
    'http://localhost:33418/callback',
    'http://127.0.0.1/oauth/callback',
    'http://[::1]:8080/cb',
    'cursor://anysphere.cursor-mcp/oauth/callback',
    'com.acme.app:/oauth/callback',
  ])('takes %s', (uri) => expect(isRedirectUri(uri)).toBe(true));

  it.each([
    'http://example.com/callback',
    'http://localhost.example.com/callback',
    'https://user:pass@example.com/cb',
    'https://example.com/cb#part',
    'javascript:alert(1)',
    'javascript://example.com/%0aalert(1)',
    'data:text/html,x',
    'file:///etc/passwd',
    'mailto:a@example.com',
    // What a browser hands to a program that runs it.
    'ms-msdt://example.com/x',
    'intent://example.com/#Intent;end',
    'search-ms://example.com/x',
    'anything://example.com/cb',
    'com.acme.app:cb',
    'not an address',
    `https://example.com/${'a'.repeat(2000)}`,
  ])('refuses %s', (uri) => expect(isRedirectUri(uri)).toBe(false));

  it('matches what was registered letter for letter, but for a port on this computer', () => {
    const uris = ['https://claude.ai/cb', 'http://localhost:1234/cb'];
    expect(matchesRedirect('https://claude.ai/cb', uris)).toBe(true);
    expect(matchesRedirect('http://localhost:9999/cb', uris)).toBe(true);
    expect(matchesRedirect('https://claude.ai/cb/', uris)).toBe(false);
    expect(matchesRedirect('https://claude.ai:444/cb', uris)).toBe(false);
    expect(matchesRedirect('http://localhost:9999/other', uris)).toBe(false);
    expect(matchesRedirect('http://127.0.0.1:1234/cb', uris)).toBe(false);
  });

  it('names the place as people know it, and keeps the query it had', () => {
    expect(returnsTo('https://claude.ai/cb')).toBe('claude.ai');
    expect(returnsTo('http://localhost:1234/cb')).toBe('localhost');
    expect(returnsTo('cursor://anysphere.cursor-mcp/cb')).toBe('cursor');
    expect(withQuery('https://a.example/cb?x=1', { code: 'c', state: undefined })).toBe(
      'https://a.example/cb?x=1&code=c',
    );
  });
});
