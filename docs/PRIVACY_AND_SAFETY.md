# Privacy and safety by design

MatXchange handles money and personal data for informal workers, so it is designed to prevent harm, not just react to it.

## Laws it is built to comply with

- Kenya **Data Protection Act, 2019** and the Data Protection (General) Regulations, 2021. Matxchange Ltd is the data controller for the hosted service; contact hello@matxchange.co.ke. Complaints can go to the Office of the Data Protection Commissioner.
- **Sustainable Waste Management Act, 2022** and its Extended Producer Responsibility Regulations, 2024 (traceable records, EPR reporting).
- **Computer Misuse and Cybercrimes Act, 2018**.
- **Consumer Protection Act, 2012** (clear prices and terms).
- **Kenya Information and Communications Act** (electronic records and transactions).
- Follows **EU GDPR** principles for users and partners outside Kenya.

Public policies: [Privacy Policy](https://matxchange.co.ke/privacy) · [Terms](https://matxchange.co.ke/terms) · [Cookie Policy](https://matxchange.co.ke/cookies) · [Refund Policy](https://matxchange.co.ke/refunds)

## Personal data collected, stored or distributed

| Data | Whose | Why | Who can see it |
|---|---|---|---|
| Name, email, phone, role, sign-in method | Every user | Run the account | The user, their organization's admins, platform admins |
| Name, mobile money number, ward, gender (optional, "undisclosed" allowed), national ID (only if a yard must verify identity) | Collectors | Receipts, payments, fair-pay reporting | The collector and the yard(s) they sell to |
| Weights, materials, prices, receipts, photos taken at the scale | Collectors, yards | Proof of each sale | The parties to the sale; auditors of that organization |
| Pickup photos and location | Collectors | Evidence a pickup happened where stated | The collector and the yard that attaches it |
| Mobile money references, last 4 digits of cards or accounts | Payers and payees | Reconcile payments | The organization and platform finance admins |
| Live GPS position | Drivers, only during an active trip | Track deliveries | The fleet's organization and the receiving recycler |
| Waste reports (text, photos, location) | Any user | Show problems to counties | County and platform admins |
| IP address, device, sign-in times | Every user | Security | Platform admins |

Not collected: biometrics, health data, religion, ethnicity or anything not needed for the service. Full card or bank account numbers are never stored. Payment cards are handled by the payment provider.

## Steps taken to prevent harm

**Privacy and security of personal data**
- Data minimisation: optional fields are optional; national ID only when a yard must verify identity; collectors' home-area points are rounded to about 100 m and shown on maps only as anonymous points.
- Row-level security on every table: an organization sees only its own records; a collector sees only their own.
- Encryption in transit (TLS) and at rest; secrets kept in Supabase secrets and Vault, never in code or the browser.
- Maker-checker approval for payouts above a limit; prices set on the server; posted records corrected only by reversal; append-only activity log of who did what.
- Signed scale readings stop weight tampering; evidence hashes make batch and EPR records tamper-evident.
- Retention limits: scale readings and old notifications are pruned automatically; account data is kept only as long as the Privacy Policy states.
- Open data is aggregated and suppresses small cells so no person or single transaction can be identified.
- Data subject rights (access, correction, deletion, portability, objection) handled by email within 30 days.
- People under 18 can't use the service; yards must not register collectors under 18.

**Content (photos, waste reports, marketplace listings)**
- Policy: no illegal content, no photos of people without their agreement, no personal details of others, no misleading listings or fake evidence ([Code of Conduct](../CODE_OF_CONDUCT.md), [Terms](https://matxchange.co.ke/terms)).
- Detection: platform admins review new waste reports and marketplace listings; any user can report content through Help or hello@matxchange.co.ke.
- Moderation: admins can hide or delete reports, listings and photos, and suspend accounts. Illegal content is removed and, where required, reported to the authorities.
- Pickup photos and organization and vehicle documents are stored in private storage and shown only through short-lived signed links. Marketplace listing photos, organization logos and profile pictures are public by design, so they must not show people or personal details.

**Interaction between users (bids, orders, invites, trips)**
- Interactions are limited to business actions (bids, orders, delivery confirmations); there is no open chat or public profile of people.
- Users can report harassment, threats, cheating or exploitation under the [Code of Conduct](../CODE_OF_CONDUCT.md); reports are answered within 2 working days and kept confidential.
- Admins can remove a user from an organization, suspend accounts and pause payouts while a complaint is investigated.

**Financial harm**
- Collectors always get a receipt with weight, price and amount; deductions can't be hidden.
- Payouts are idempotent, so nobody is paid twice or missed by a network failure; failed payouts are retried and refunded to the yard's float.
