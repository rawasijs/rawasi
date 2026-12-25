import { QueryObserver } from '@tanstack/react-query';
import { describe, expect, it } from 'vitest';
import { AppQueryClient } from './queryClient';

const KEY = ['tasks'];

/** A list whose answers arrive when the test says. */
function slowList(client: AppQueryClient) {
  const answers: ((rows: string) => void)[] = [];
  const list = new QueryObserver(client, {
    queryKey: KEY,
    queryFn: () => new Promise<string>((resolve) => answers.push(resolve)),
    staleTime: 30_000,
  });
  return { list, answers };
}

describe('what is asked before a change', () => {
  it('is asked again, though its first answer is still on its way', async () => {
    const client = new AppQueryClient();
    const { list, answers } = slowList(client);
    list.subscribe(() => {});
    const changed = client.invalidateQueries({ queryKey: KEY });
    expect(answers).toHaveLength(2);
    answers[0]!('before');
    answers[1]!('after');
    await changed;
    expect(list.getCurrentResult().data).toBe('after');
  });

  it('is asked again, though the person has left the list while it loaded', async () => {
    const client = new AppQueryClient();
    const { list, answers } = slowList(client);
    client.setQueryData(KEY, 'old', { updatedAt: 0 });
    list.subscribe(() => {})();
    await client.invalidateQueries({ queryKey: KEY });
    answers[0]!('before');
    await Promise.resolve();
    // Back on the list.
    list.subscribe(() => {});
    expect(answers).toHaveLength(2);
    answers[1]!('after');
    await expect.poll(() => list.getCurrentResult().data).toBe('after');
  });

  it('leaves alone what the change has nothing to do with, and what it already wrote', async () => {
    const client = new AppQueryClient();
    const { list, answers } = slowList(client);
    list.subscribe(() => {});
    await client.invalidateQueries({ queryKey: ['others'] });
    await client.invalidateQueries({ queryKey: KEY, predicate: () => false });
    expect(answers).toHaveLength(1);
    // The answer to a save is shown at once, and stays while the list is asked again.
    client.setQueryData(KEY, 'saved');
    void client.invalidateQueries({ queryKey: KEY });
    expect(list.getCurrentResult().data).toBe('saved');
    expect(answers).toHaveLength(2);
  });

  it('is waited for where the change asks for nothing again', async () => {
    const client = new AppQueryClient();
    const { list, answers } = slowList(client);
    list.subscribe(() => {});
    await client.invalidateQueries({ queryKey: KEY, refetchType: 'none' });
    answers[0]!('rows');
    await expect.poll(() => list.getCurrentResult().data).toBe('rows');
  });
});
