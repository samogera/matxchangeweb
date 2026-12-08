# Contributing to MatXchange

Thank you for helping. MatXchange is used by people who earn their living from recyclables, so changes must be careful with money, weights and personal data.

## Ways to help

- **Report a bug or suggest a feature:** open an issue at https://github.com/samogera/matxchangeweb/issues. Say what you expected, what happened and how to repeat it. Never paste real people's names, phone numbers or ID numbers into an issue.
- **Improve the docs:** typo fixes and clearer explanations are welcome as pull requests.
- **Code:** for anything bigger than a small fix, open an issue first so we can agree the approach.
- **Security problems:** don't open an issue. Follow [SECURITY.md](SECURITY.md).

## Making a change

1. Fork the repository and create a branch from `main`.
2. Set up locally as in the [README](README.md#run-it-yourself).
3. Keep changes focused. Database changes go in a new file in `supabase/migrations/` (never edit an applied migration), with row-level security for any new table.
4. Run `npm run typecheck` and, for database changes, the SQL tests in `supabase/tests/`.
5. Open a pull request describing what changed and why, with screenshots for UI changes.

## Rules for code that touches money, weights or personal data

- Amounts are computed on the server from the price list. Never trust an amount from the browser.
- Posted records are corrected by reversal, never edited.
- Collect only the personal data a feature needs, and document it in [docs/PRIVACY_AND_SAFETY.md](docs/PRIVACY_AND_SAFETY.md).
- No secrets in the repository. Keys belong in environment variables or Supabase secrets.

## Style

- TypeScript, React server components and server actions; plain CSS.
- Write interface copy in plain, short English that a collector with a basic phone can follow.
- Pages must work on small phone screens and with a keyboard.

## Licence of contributions

By contributing you agree your contribution is licensed under the GNU AGPL-3.0-or-later, the project's licence. You keep your copyright. See [OWNERSHIP.md](OWNERSHIP.md).

Everyone taking part must follow the [Code of Conduct](CODE_OF_CONDUCT.md).
