# Infrastructure audit, in brief · 2026-11-26
Read-only audit of the repository by Claude Code with the Codata audit kit; no live system, no secrets read. Evidence and agent steps are in `audit.md`.

## In short
> **Risk.** Who may see a document is decided again in each entry point, and at least 7 recent commits closed an access hole one route at a time.
> **Cost.** AI field detection makes one Gemini call per page, with no budget per team, no output cap and no cost record.
> **First.** Check that the production database is backed up and that a restore was ever tried; the repository shows neither.
> **With Codata.** Codata would take the job queue and scheduler, deploy and rollback, error watching and a per-team AI budget; sign-in depends on passkeys, two-factor and per-organisation OIDC.

## What Codata takes off your hands
- **Background work:** the job queue and 8 schedules become Automated tasks; failed runs run again.
- **Deploy and rollback:** an ungated release becomes Hosting: live after tests, with versions to go back to.
- **AI spend:** Model gateway records each call's cost and checks a budget per user and task.
- **Watching for failures:** Codata collects errors that today only reach the log, and alerts you.

## What to do
| # | Do this | Severity | Codata |
| --- | --- | --- | --- |
| 1 | **Check database backups** and a tried restore | ⚪ high if so | 🟩 Yes: Database |
| 2 | **Check where migrations run** before production | ⚪ high if so | 🟩 Yes: Versions |
| 3 | **Budget and cap AI calls** per team, record cost | 🟠 medium | 🟩 Yes: Model gateway |
| 4 | **One authorization layer** for every entry point, tested | 🟠 medium | 🟨 Partly: Sign-in, Database |
| 5 | **Deploy the tagged commit** only after tests pass | 🟠 medium | 🟩 Yes: Hosting |
| 6 | **Server error tracking** and failed-job alerts | 🟠 medium | 🟩 Yes: Run for you |
| 7 | **Index and age out** growing log tables | 🟠 medium | 🟩 Yes: Database |

Six more in `audit.md`: four medium, two low.

Marks: 🔴 high · 🟠 medium · 🟡 low · ⚪ high if so. Codata: 🟩 Yes · 🟨 Partly · 🟦 Depends · ⬜ No.
Of the 12 findings, Codata removes **10** and part of **1**; **1** depends on a question.
Of the 11 recommendations, Codata solves **9**, partly solves **1**, **1** depends, **0** it does not solve.

## What it has already cost
At least 10 of the last 300 commits repaired infrastructure: build and CI, emails moved into jobs, Stripe state drift, a missing setting, a rate limit. 5 were of a kind Codata takes over.

## The three that matter most
🟠 🟩 **Budget and cap AI calls.** Every page of a document is a separate Gemini call, limited only to 3 requests a minute per IP. Record tokens per team, enforce a monthly limit, and cap pages and output.

🟠 🟨 **One authorization layer.** Four API surfaces and 56 files each build the team check themselves. Route every entry point through one check per resource, and test every route as another team's member in CI.

🟠 🟩 **Deploy the tagged commit after tests.** Any tag pushes the head of main to the release branch without waiting for CI. Deploy the tag itself, gate it on the tests, and write down rollback.

## Spending
Nothing in the repository says how a doubled bill would be noticed or what is cut first. The biggest driver is Gemini, priced per token, unrecorded per team. Codata tracks spend as it happens against a budget and pauses non-essential work while what you mark critical stays up.

## Moving to Codata
Core fit: the database, files, schedules, webhooks, secrets, email, model calls and public sites move; Stripe, document conversion and the signing provider keep running where they are.
- Changes: database calls move to Codata's SDK; signer links and API tokens are checked in server routes; sign-in is replaced.
- Keeps running: Stripe, Gotenberg, the KMS or CSC signing key, Turnstile, PostHog, the self-hosted edition.
- To confirm: can the React Router and Hono server run on Hosting as it is? Does Sign-in support passkeys, two-factor and per-organisation OIDC? How long may a task run?

## Next step
1. Confirm backups and restore one to a scratch instance; a few hours.
2. Try Codata free on Starter: connect Claude Code and import the project, which sends your agent's analysis, more than this audit does.
3. The fingerprint (slugs, counts, ranges) is all Codata received from this audit, sent with your yes.
