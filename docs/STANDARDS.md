# Standards and best practices

## Open standards used

| Area | Standard |
|---|---|
| Web | HTML5, CSS, ECMAScript (W3C/WHATWG, Ecma), HTTP/1.1 and HTTP/2 over TLS 1.2+ |
| Data exchange | JSON (RFC 8259), CSV (RFC 4180), REST over HTTPS, OpenAPI-described PostgREST API |
| Dates and times | ISO 8601 (RFC 3339) timestamps, stored in UTC |
| Countries and currency | ISO 3166 (Kenya, KE), ISO 4217 (KES); amounts stored as integer cents |
| Identity and sign-in | OAuth 2.0 and OpenID Connect (Google sign-in), JSON Web Tokens (RFC 7519), one-time passwords |
| Integrity | SHA-256 evidence hashes (FIPS 180-4), HMAC-SHA256 signed scale readings (RFC 2104) |
| Location | WGS 84 latitude and longitude; OpenStreetMap data (ODbL) |
| Database | SQL (ISO/IEC 9075) on PostgreSQL |
| Spreadsheets | Office Open XML (ISO/IEC 29500) for Excel downloads |
| Feeds | Atom (RFC 4287) for the status page |
| Search and discovery | sitemaps.org, robots.txt (RFC 9309), schema.org JSON-LD, llms.txt, IndexNow |
| Licensing metadata | SPDX licence identifiers (AGPL-3.0-or-later) |
| Accessibility | WCAG 2.1 (target level AA): semantic HTML, keyboard access, visible focus, sufficient contrast, reduced-motion support |

## Best practices and principles followed

- **[Principles for Digital Development](https://digitalprinciples.org/):** designed with collectors and yards in Kenya; built for scale on open components; reuse and improve (open source, open data); privacy and security by design; data-driven (open statistics); collaborative.
- **[Digital Public Goods Standard](https://digitalpublicgoods.net/standard/):** see [DPG_APPLICATION.md](DPG_APPLICATION.md).
- **Security:** OWASP Top 10 and OWASP ASVS as a checklist; row-level security on every table; least privilege; secrets kept out of code; maker-checker for money; append-only audit log; dependency updates.
- **Privacy:** Kenya Data Protection Act, 2019 principles (lawfulness, purpose limitation, data minimisation, accuracy, storage limitation, integrity and confidentiality, accountability), aligned with EU GDPR.
- **Open source practice:** public repository, licence file, README, contributing guide, code of conduct, security policy, semantic, reviewed changes through pull requests.
- **Data:** FAIR principles for the open datasets (findable, accessible, interoperable, reusable), with an explicit CC BY 4.0 licence.
- **Waste and EPR:** records follow the Sustainable Waste Management Act, 2022 and the Sustainable Waste Management (Extended Producer Responsibility) Regulations, 2024 for traceable, verifiable recovery.
