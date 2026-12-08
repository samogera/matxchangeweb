# Security policy

## Reporting a vulnerability

Please report security problems privately, not in a public issue:

- Email **hello@matxchange.co.ke** with the subject "Security report", or
- Use GitHub's private vulnerability reporting: Security → Report a vulnerability on https://github.com/samogera/matxchangeweb.

Include what you found, how to reproduce it and the impact you expect. Don't access, change or delete other people's data beyond what you need to show the problem, and don't run tests that could disrupt payments or the live service.

We'll acknowledge your report within 3 working days, keep you updated, and credit you when the fix is released unless you'd rather stay anonymous. We won't take legal action against good-faith research that follows these rules.

## Supported versions

Only the `main` branch, which is what runs on matxchange.co.ke, receives security fixes.

## How the platform is protected

See [docs/PRIVACY_AND_SAFETY.md](docs/PRIVACY_AND_SAFETY.md): row-level security on every table, server-side pricing, signed scale readings, maker-checker payouts, append-only activity log, encryption in transit and at rest, and no secrets in the repository.
