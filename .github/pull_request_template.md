## What this changes

<!-- One or two sentences. Link the issue it fixes, e.g. "Fixes #12". -->

## How I tested it

<!-- e.g. npm test, npm run typecheck, scripts/qa-suite.mjs against a local stack, screenshots for UI. -->

## Checklist

- [ ] `npm run typecheck` and `npm test` pass
- [ ] If I changed calculation math, I updated `engine.test.ts` / `models.test.ts` and `explainEcl` still reproduces `computeEcl`
- [ ] If I changed the engine, I noted that the `calc-run` Edge Function needs `npm run edge:prepare` + redeploy
- [ ] Jurisdiction-specific values live in the country profile, not engine code
- [ ] New tables have a `GRANT` **and** a row-level-security policy
- [ ] New source files start with the SPDX licence header
- [ ] No real bank, borrower or personal data is included
- [ ] I have signed the [CLA](../CLA.md) (the bot will ask on your first PR)
