import 'reflect-metadata';
import { plainToInstance } from 'class-transformer';
import { IsString, validateSync } from 'class-validator';
import { describe, expect, expectTypeOf, it } from 'vitest';
import {
  LookupQueryDto,
  PaginationQueryDto,
  SearchPaginationQueryDto,
  UuidLookupQueryDto,
  type ListQuery,
} from '../pagination';
import { IsOmittable } from '../validation';

class FilterThingDto extends SearchPaginationQueryDto {
  isActive?: boolean;
}

describe('ListQuery', () => {
  it('takes a plain object, so a job can call list() without building the DTO', () => {
    expectTypeOf({ page: 1, limit: 100, isActive: true }).toExtend<ListQuery<FilterThingDto>>();
  });
  it('still takes the validated DTO the controller has', () => {
    expectTypeOf<FilterThingDto>().toExtend<ListQuery<FilterThingDto>>();
  });
  it('still needs the page and the limit', () => {
    expectTypeOf({ isActive: true }).not.toExtend<ListQuery<FilterThingDto>>();
  });
});

/** The fields a request is refused for. */
const refused = <T extends object>(dto: new () => T, query: Record<string, unknown>): string[] =>
  validateSync(plainToInstance(dto, query), { whitelist: true }).map((e) => e.property);

describe('PaginationQueryDto', () => {
  it('takes a page however far it is, never one no database can count to', () => {
    expect(refused(PaginationQueryDto, { page: '2147483647', limit: '100' })).toEqual([]);
    for (const page of ['2147483648', '99999999999999999999', '1e308', '0', '-1', '1.5', 'x'])
      expect(refused(PaginationQueryDto, { page }), page).toEqual(['page']);
  });
});

describe('UuidLookupQueryDto', () => {
  const ID = '0191d0f2-7c3a-4b5e-8f00-1c2d3e4f5a6b';
  it('is a picker’s query, its chosen ids uuids', () => {
    const q = plainToInstance(UuidLookupQueryDto, { includeIds: `${ID}, ${ID}` });
    expect(q).toMatchObject({ page: 1, limit: 15, includeIds: [ID, ID] });
    expect(refused(UuidLookupQueryDto, { includeIds: ID })).toEqual([]);
    expect(refused(UuidLookupQueryDto, { includeIds: '' })).toEqual([]);
    expect(refused(UuidLookupQueryDto, {})).toEqual([]);
  });
  it('refuses an id a uuid column cannot be asked for', () => {
    for (const includeIds of ['abc', `${ID},abc`, `${ID}0`])
      expect(refused(UuidLookupQueryDto, { includeIds }), includeIds).toEqual(['includeIds']);
    // A picker of names (a campaign's, a kind of record) keeps its own.
    expect(refused(LookupQueryDto, { includeIds: 'summer-sale' })).toEqual([]);
  });
});

describe('IsOmittable', () => {
  class ChangeDto {
    @IsOmittable()
    @IsString()
    name?: string;
  }
  it('takes a field left out, and refuses null as it refuses any other wrong value', () => {
    for (const body of [{}, { name: undefined }, { name: 'فرع' }])
      expect(refused(ChangeDto, body)).toEqual([]);
    for (const name of [null, 1, []]) expect(refused(ChangeDto, { name })).toEqual(['name']);
  });
});
