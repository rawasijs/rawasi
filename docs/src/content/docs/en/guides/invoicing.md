---
title: Invoices and ZATCA
description: Tax invoices and credit notes numbered without gaps, the QR, and the ZATCA (phase 2) connection from a settings screen.
---

A project made with invoicing (the `invoicing` feature: on by default, or added later with
`pnpm rawasi add invoicing`) issues tax invoices and credit notes in the organization's name, and
connects them to ZATCA's Fatoora platform. Everything underneath comes from `@rawasi/zatca` (see
[ZATCA](/rawasi/en/guides/zatca/)).

## What people see

Under «الفواتير» in the menu:

- **The list:** number, buyer, total, issue date, status (draft or issued) and what ZATCA made of
  it. People can search it by number or buyer name.
- **A new invoice:** the buyer, the lines (description, quantity, price before VAT, VAT category)
  and the payment means.
  - **The invoice's type:** a business with a VAT number and a full national address gets a
    standard invoice (cleared by ZATCA); anyone else gets a simplified one (reported).
  - **An untaxed line** (zero rated, exempt or out of scope) needs ZATCA's reason for it, such
    as `VATEX-SA-30` for a residential lease.
- **An invoice's page:**
  - **Before it is issued:** the draft can be edited or deleted.
  - **Issuing:** the draft gets the next number of its year (`INV-2027-000001`) and its QR, and
    never changes after that.
  - **Once issued:** it can be printed, its signed XML downloaded, and a credit note issued on it
    (`CRN-2027-000001`) for all its lines or some. Its credit notes never come to more than the
    invoice.
- **«بيانات البائع وزاتكا»:** the legal name, VAT number, commercial registration and national
  address (issuing is refused until they are complete: `INVOICING_SELLER_INCOMPLETE`), and the
  connection to ZATCA.

**On the phone** (under «المزيد», for `invoicing-invoices:view`): the list (all, drafts, issued),
an invoice's page with its buyer, lines, totals and where it stands with ZATCA, and issuing a draft
for `invoicing-invoices:issue`. An issued one's PDF goes to the phone's share sheet (save to
Files, mail, WhatsApp, print), and those who may issue can email it. Invoices are written and edited on the web.

## PDF and email

- **PDF:** every issued invoice and credit note downloads as a PDF in Arabic and English, with the
  figures it was issued with and its QR. It needs Chromium on the server (`PDF_CHROMIUM_PATH`); the
  API's Docker image has Chromium and an Arabic font. Without it, invoices print from the browser and
  the route answers `INVOICING_PDF_UNAVAILABLE`.
- **Email:** when the buyer's email is on the invoice, it reaches them when issued, with the PDF
  attached. «أرسل بالبريد» sends it to any address. A standard invoice is sent only once ZATCA has
  cleared it, and a rejected one never.

## Connecting to ZATCA

1. **The unit's details:** branch, unit name, serial, location and industry. Start on the sandbox.
2. **Connect:** the OTP from the Fatoora portal, then «اربط». The unit gets its key and
   certificate, and ZATCA's six compliance samples are sent.
3. **Test the connection:** «اختبر الربط». A pass on the sandbox opens simulation; a pass on
   simulation opens production.
4. **Production:** once connected on production, every invoice is signed in the transaction that
   issues it. The `zatca-submit` job sends it after the commit:
   - **A standard invoice is cleared:** ZATCA's XML and QR are kept from then on.
   - **A simplified one is reported.**
   - **If ZATCA does not answer:** twelve tries over 24 hours, then a «أعد الإرسال» button.
   - **If ZATCA rejects it:** its messages are kept, and the invoice is corrected by a credit
     note.

Before production, invoices carry the phase-1 QR and are not sent. The unit's key and secrets are
sealed with `ENCRYPTION_KEYS`. Before the certificate lapses its days left show: renew it with a new
OTP.

## Each organization its own

The seller is the organization the request acts in (`x-organization-id`). Each organization has
its own unit and its own number series. Without organizations there is one seller (`default`).
Invoices are not deleted with an organization: a tax document is kept for years.

## Permissions

- `invoicing-invoices:view|create|update|delete`: drafts, and reading invoices.
- `invoicing-invoices:issue`: issuing and credit notes, since issuing is final.
- `invoicing-settings:view|update`: the seller's details and the ZATCA connection.

## Routes

```text
GET    /api/v1/invoicing/invoices                  invoices (status, kind, zatcaStatus, search)
POST   /api/v1/invoicing/invoices                  a draft
PATCH  /api/v1/invoicing/invoices/:id              the draft saved again
POST   /api/v1/invoicing/invoices/:id/issue        issue
POST   /api/v1/invoicing/invoices/:id/credit-notes a credit note
POST   /api/v1/invoicing/invoices/:id/zatca        send to ZATCA again
GET    /api/v1/invoicing/invoices/:id/pdf          the PDF
POST   /api/v1/invoicing/invoices/:id/send         { email? }: by email, the PDF attached
GET    /api/v1/invoicing/invoices/:id/xml          the signed XML
GET|PUT /api/v1/invoicing/seller                   the seller's details
GET|PUT /api/v1/invoicing/zatca                    the unit's state and details
POST   /api/v1/invoicing/zatca/connect|renew|test  connect, renew, test
```

## Trying it on ZATCA's sandbox

```bash
ZATCA_SANDBOX=1 pnpm --filter <project>/api test:e2e
```

This connects a unit on ZATCA's developer portal (with ZATCA's own sample taxpayer) and passes its
test. It then issues a simplified invoice, a standard invoice with an exempt line, and a credit note
on it. ZATCA clears or reports each one, with no error and no warning. Run it before releasing any
change to how invoices are built.
