---
'create-rawasi': minor
---

Payment links are paid in more ways: HyperPay (mada, Visa and Mastercard), and split with Tabby and Tamara.

- **HyperPay** is a gateway like the others, its card form on a page of the API's under a strict policy.
- **Tabby and Tamara** are turned on beside the gateway, each by itself. The payer picks how to pay, and writes what the one they picked needs (Tabby: an address) for that payment alone.
- `GET /payment-links/pay/:token` says the `ways` it may be paid and what each `needs`; the checkout takes the `way`. A client that sends none is paid the first way, as before. `DELETE /payment-links/settings?provider=` turns one off alone. No new table.
