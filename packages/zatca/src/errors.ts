export const ZATCA_ERROR_CODES = {
  /** A document the builder cannot write correctly: no lines, or VAT it does not support yet. */
  ZATCA_DOCUMENT_INVALID: 'ZATCA_DOCUMENT_INVALID',
  /** Not `sandbox`, `simulation` or `production`. */
  ZATCA_ENVIRONMENT: 'ZATCA_ENVIRONMENT',
  /**
   * The environment before this one has not passed "test the connection" on this code and these
   * legal details (`meta.before`).
   */
  ZATCA_TEST_FIRST: 'ZATCA_TEST_FIRST',
  /** The seller's legal details miss a part (`meta.gaps`). */
  ZATCA_SELLER_INCOMPLETE: 'ZATCA_SELLER_INCOMPLETE',
  /** The unit's details miss a part (`meta.missing`). */
  ZATCA_UNIT_INCOMPLETE: 'ZATCA_UNIT_INCOMPLETE',
  /** The unit is not connected, or its key can no longer be opened: connect again. */
  ZATCA_NOT_CONNECTED: 'ZATCA_NOT_CONNECTED',
  /** ZATCA refused a sample document while connecting (`meta.results`). */
  ZATCA_COMPLIANCE_FAILED: 'ZATCA_COMPLIANCE_FAILED',
  /** ZATCA refused the request: a wrong or used OTP, a CSR it would not take (`meta.httpStatus`). */
  ZATCA_REFUSED: 'ZATCA_REFUSED',
  /** Sample documents are never sent to production: they would be real invoices. */
  ZATCA_NO_PRODUCTION_TEST: 'ZATCA_NO_PRODUCTION_TEST',
  /** Real documents are signed only by a unit connected on production. */
  ZATCA_NOT_LIVE: 'ZATCA_NOT_LIVE',
} as const;

export type ZatcaErrorCode = (typeof ZATCA_ERROR_CODES)[keyof typeof ZATCA_ERROR_CODES];

/**
 * What stops a ZATCA step, with a stable `code` to turn into the project's API error. Never holds
 * a key, a secret or an OTP.
 */
export class ZatcaError extends Error {
  constructor(
    readonly code: ZatcaErrorCode,
    message: string,
    readonly meta: Record<string, unknown> = {},
  ) {
    super(message);
    this.name = 'ZatcaError';
  }
}
