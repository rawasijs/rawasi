import { Module } from '@nestjs/common';
import { Outside, OUTSIDE_REQUEST, requestOutside } from './outside';

/** Reading the open web safely: pages, feeds and files whose addresses the staff give. */
@Module({
  providers: [{ provide: OUTSIDE_REQUEST, useValue: requestOutside }, Outside],
  exports: [Outside],
})
export class OutsideModule {}
