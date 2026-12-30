import type { CmsForm } from '../../../../generated/prisma';
import type { Db } from '../../../../database/prisma.service';
import type { FormField, Text } from '../form-fields';

export const CMS_FORMS_REPOSITORY = Symbol('CMS_FORMS_REPOSITORY');

export type FormRow = Omit<CmsForm, 'searchText'> & { messagesCount: number };
export interface FormData {
  name: string;
  title: Text | null;
  fields: FormField[];
  button: Text;
  thanks: Text;
  notifyEmails: string[];
}

export interface ICmsFormsRepository {
  findPage(
    q: { search?: string; skip: number; take: number },
    db?: Db,
  ): Promise<{ rows: FormRow[]; total: number }>;
  lookup(
    q: { search?: string; skip: number; take: number; ids: string[] },
    db?: Db,
  ): Promise<{ rows: { id: string; name: string }[]; total: number }>;
  findById(id: string, db?: Db): Promise<FormRow | null>;
  findMany(ids: readonly string[], db?: Db): Promise<FormRow[]>;
  create(data: FormData, db?: Db): Promise<{ id: string }>;
  update(id: string, data: Partial<FormData>, db?: Db): Promise<void>;
  delete(id: string, db?: Db): Promise<void>;
  /** The form the contact page shows in place of the site's own, by its id. */
  contactId(db?: Db): Promise<string | null>;
}
