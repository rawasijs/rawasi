/** Tells other systems of what happened: inject with `@Inject(WEBHOOKS)`, from any module. */
export const WEBHOOKS = Symbol('WEBHOOKS');

export interface Label {
  ar: string;
  en: string;
}
/** What happens to a record, by its action: `paid`, `issued`. */
export type WebhookActions = Readonly<Record<string, Label>>;

export interface WebhookHappened {
  /** The organization it happened in; left out in an app without them. */
  scopeId?: string;
  /**
   * What the other system gets: the record's id and what it can act on at once (a number, a
   * status). Never a person's name, number or email: it reads those through the API, by its own key.
   */
  data: { id: string } & Record<string, unknown>;
  /** The same for the same thing, where it may be said again (a job tried twice): told once. */
  once?: string;
}

export interface IWebhooks {
  /**
   * Told once, as its module starts: records of this resource (its name in the permissions) say what
   * happens to them. `created`, `updated` and `deleted` when no actions are named.
   */
  kind(resource: string, actions?: WebhookActions): void;
  /**
   * It happened: `payment-links.paid`. After the change is saved, never inside its transaction.
   * It never throws: the change stands whether others are told or not.
   */
  happened(resource: string, action: string, what: WebhookHappened): Promise<void>;
}
