import { isHttpError } from '@rawasi/http';

/**
 * What to tell a person about a failed call: the app's own words for the codes it knows (`errors`
 * is the copy's error section, in the person's language), else the server's message (the API
 * translates the common codes), else the generic line. Branches on `code`, never on the message.
 */
export function messageFor(
  error: unknown,
  errors: { generic: string } & Record<string, string>,
): string {
  if (isHttpError(error)) {
    const known = errors[error.code];
    if (known) return known;
    if (error.message) return error.message;
  }
  return errors.generic;
}

/** The API's message for one field (validation), keyed by the field's name. */
export function fieldError(error: unknown, field: string): string | undefined {
  return isHttpError(error) ? error.fieldErrors[field] : undefined;
}
