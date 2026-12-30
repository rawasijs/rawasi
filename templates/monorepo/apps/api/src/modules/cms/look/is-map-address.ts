import { applyDecorators } from '@nestjs/common';
import { isMapAddress } from '@rawasi/cms';
import { registerDecorator } from 'class-validator';

/** A place on Google Maps, as a link or the code of «Embed a map»: refused with the field's name otherwise. */
export const IsMapAddress = () =>
  applyDecorators((target: object, key: string | symbol) =>
    registerDecorator({
      name: 'isMapAddress',
      target: target.constructor,
      propertyName: String(key),
      validator: {
        validate: (v: unknown) => typeof v === 'string' && isMapAddress(v),
        defaultMessage: () =>
          `${String(key)} must be an https link to Google Maps, or its «Embed a map» code`,
      },
    }),
  );
