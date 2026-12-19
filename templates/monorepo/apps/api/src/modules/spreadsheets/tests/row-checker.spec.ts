import { IsInt, IsOptional, IsString, IsUUID, MaxLength, Min } from 'class-validator';
import { Transform } from 'class-transformer';
import { describe, expect, it, vi } from 'vitest';
import { RowChecker, type FindRefs } from '../row-checker';
import type { Sheet } from '../sheet';

class CreateThingDto {
  @Transform(({ value }: { value: unknown }) =>
    typeof value === 'string' ? value.toUpperCase() : value,
  )
  @IsString()
  @MaxLength(5)
  name: string;
  @IsOptional() @IsInt() @Min(1) count?: number | null;
  @IsOptional() @IsUUID() ownerId?: string | null;
}
const SHEET: Sheet = {
  resource: 'things',
  table: 'things',
  dto: CreateThingDto,
  columns: [
    {
      name: 'name',
      column: 'name',
      kind: 'string',
      label: { ar: 'الاسم', en: 'Name' },
      required: true,
    },
    { name: 'count', column: 'count', kind: 'int', label: { ar: 'العدد', en: 'Count' } },
    {
      name: 'ownerId',
      column: 'owner_id',
      kind: 'ref',
      label: { ar: 'المالك', en: 'Owner' },
      ref: { table: 'owners', by: ['name'], scope: 'app' },
    },
  ],
};
const ID = '7d2c1a40-3e8b-4f6a-9c1d-2b5e8f0a1c33';
const OTHER = '1f4e9b20-6a7c-4d3e-8b2a-5c6d7e8f9a01';

/** The owners: «أحمد», and two named «سارة». */
const owners = (): FindRefs =>
  vi.fn<FindRefs>((_column, match, names) =>
    Promise.resolve(
      [
        { exact: 'أحمد', spelled: 'احمد', id: ID, n: 1 },
        { exact: 'سارة', spelled: 'ساره', id: OTHER, n: 2 },
      ].flatMap((o) => {
        const name = match === 'id' ? o.id : o[match];
        return names.includes(name) ? [{ name, id: o.id, n: match === 'id' ? 1 : o.n }] : [];
      }),
    ),
  );
const line = (n: number, ...cells: (string | null)[]) => ({ line: n, cells });

describe('RowChecker', () => {
  it('gives the record a row is, as the DTO leaves it, its ref found by name, spelling or id', async () => {
    const checker = new RowChecker(SHEET, { name: 0, count: 1, ownerId: 2 }, owners());
    const rows = await checker.check([
      line(2, 'ab', '٣', 'أحمد'),
      line(3, 'cd', null, 'احمد'),
      line(4, 'ef', null, OTHER),
      line(5, 'gh', null, null),
    ]);
    expect(rows.map((r) => r.data)).toEqual([
      { name: 'AB', count: 3, ownerId: ID },
      { name: 'CD', count: null, ownerId: ID },
      { name: 'EF', count: null, ownerId: OTHER },
      { name: 'GH', count: null, ownerId: null },
    ]);
  });

  it('says every problem of a row once: the cell’s own, then the DTO’s rules', async () => {
    const checker = new RowChecker(SHEET, { name: 0, count: 1, ownerId: 2 }, owners());
    const [bad] = await checker.check([line(9, 'too long a name', '0', 'سارة')]);
    expect(bad).toEqual({
      line: 9,
      data: null,
      problems: [
        { field: 'ownerId', code: 'MORE_THAN_ONE' },
        { field: 'name', code: 'TOO_LONG' },
        { field: 'count', code: 'TOO_SMALL' },
      ],
      cells: ['too long a name', '0', 'سارة'],
    });
    const [empty] = await checker.check([line(10, null, 'x', 'لا أحد')]);
    expect(empty!.problems).toEqual([
      { field: 'name', code: 'REQUIRED' },
      { field: 'count', code: 'NOT_A_NUMBER' },
      { field: 'ownerId', code: 'NOT_FOUND' },
    ]);
  });

  it('asks for a batch’s names together, and never for a name twice', async () => {
    const find = owners();
    const checker = new RowChecker(SHEET, { name: 0, ownerId: 1 }, find);
    await checker.check([line(2, 'a', 'أحمد'), line(3, 'b', 'أحمد'), line(4, 'c', 'لا أحد')]);
    expect(vi.mocked(find).mock.calls.map(([, match, names]) => [match, names])).toEqual([
      ['exact', ['أحمد', 'لا أحد']],
      ['spelled', ['لا احد']],
    ]);
    await checker.check([line(5, 'a', 'أحمد'), line(6, 'b', 'لا أحد')]);
    expect(find).toHaveBeenCalledTimes(2);
  });
});
