import 'reflect-metadata';
import { describe, expectTypeOf, it } from 'vitest';
import { SearchPaginationQueryDto, type ListQuery } from '../pagination';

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
