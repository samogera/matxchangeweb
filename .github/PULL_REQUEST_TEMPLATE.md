## What this changes

<!-- One or two sentences, and link the issue: Closes #123 -->

## Why

## How to test

1.
2.

## Checklist

- [ ] `npm run typecheck` passes
- [ ] Database changes are in a **new** migration with row-level security for any new table
- [ ] Money and weights are still computed on the server; posted records are only reversed, never edited
- [ ] No new personal data, or it is documented in `docs/PRIVACY_AND_SAFETY.md`
- [ ] Works on a small phone screen and with a keyboard
- [ ] Screenshots added for UI changes
- [ ] Docs and `CHANGELOG.md` updated where needed
