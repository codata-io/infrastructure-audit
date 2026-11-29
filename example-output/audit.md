# Infrastructure audit · 2026-11-26
A read-only audit by Claude Code (claude-opus-5-5) with the Codata audit kit. It read the repository only: no live system was connected, so nothing at any vendor was checked. No secret values were read. Every finding cites the line it rests on; an id in brackets, such as [D6], names the check behind a finding. The audit is about the service the owner runs for their own users; the same repository also ships a self-hosted edition (Docker image, compose file, one-click templates), which is covered only under "What you ship for others to run". How the service itself is hosted is not in the repository, so everything that depends on it is "could not tell".

## In short
> **Risk.** Who may see a document is decided again in each entry point (56 files build the team check themselves, across four API surfaces), and at least 7 of the last 300 commits closed an access hole in one route.
> **Cost.** AI field detection makes one Gemini call per page of a document, with no budget per team, no cap on output and no record of what each call cost.
> **First.** Check whether the production database is backed up, where the backup is kept, and when a restore was last tried; nothing in the repository shows any of it.
> **With Codata.** Codata would take over the job queue and its scheduler, the deploy and rollback, watching for errors, and a budget per team on model calls; whether it can also take sign-in depends on passkeys, two-factor codes and per-organisation OIDC, which Codata's material does not mention.

## Recommendations

| # | Do this | Why | Severity | Effort | Codata |
| --- | --- | --- | --- | --- | --- |
| 1 | **Check whether the database is backed up** and a restore was ever tried | Nothing in the repository shows backups for the service; signed contracts live in this database | ⚪ high if so | small | 🟩 Yes: Database (backups in a separate region) |
| 2 | **Check where a schema change runs first** before production | No staging environment or migration rehearsal is described; migrations run at container start | ⚪ high if so | small | 🟩 Yes: Versions and going back (branches on Pro only) |
| 3 | **Put a budget and a token cap** on AI calls, per team, and record their cost | One model call per page, no per-team budget, no output cap, no usage record | 🟠 medium | small | 🟩 Yes: Model gateway |
| 4 | **Route every entry point through one authorization layer**, tested in CI | Access is rebuilt per route; 7 recent commits closed holes one route at a time | 🟠 medium | large | 🟨 Partly: Sign-in and Database access rules; signer links, API tokens and embeds still check in their own routes |
| 5 | **Deploy the tagged commit only after its tests pass**, and write down rollback | A tag pushes whatever is on main to `release`, with no wait for CI or E2E | 🟠 medium | small | 🟩 Yes: Hosting |
| 6 | **Add server error tracking and an alert on failed jobs** | Server errors and failed jobs are only written to the log | 🟠 medium | small | 🟩 Yes: Codata (Run for you) |
| 7 | **Index and age out the tables that only grow** | `WebhookCall` is listed by webhook with no index; `BackgroundJob` has no index and no cleanup | 🟠 medium | small | 🟩 Yes: Database |
| 8 | **Set a budget and alert at every vendor**, and a pause switch for jobs | Nothing in the repository says how spending is noticed or what is cut first | 🟠 medium | small | 🟩 Yes: Codata (Spend control) |
| 9 | **Encrypt customer webhook secrets** and sign deliveries | Webhook secrets are stored as given and sent as a plain header | 🟠 medium | medium | 🟩 Yes: Secret manager |
| 10 | **Delete files with their documents**, and sweep for orphans | No code deletes a stored file; SES identities can outlive their rows | 🟠 medium | medium | 🟩 Yes: Database and Storage (Stripe stays outside the transaction) |
| 11 | **Replace in-house sign-in, queue and scheduler** with maintained services | 39 auth files and a hand-built job queue and cron poller to keep secure | 🟠 medium | large | 🟦 Depends: does Sign-in have passkeys, two-factor codes and per-organisation OIDC? |
| 12 | **Drop the two User columns** nothing reads | `identityProvider` and `lastSignedIn` have no reader | 🟡 low | small | 🟩 Yes: Database |
| 13 | **Upload PDFs straight to storage**, normalise them after | Every upload passes through the app server's memory | 🟡 low | medium | 🟩 Yes: Storage |

Marks: 🔴 high · 🟠 medium · 🟡 low · ⚪ high if so (a check). Codata: 🟩 Yes · 🟨 Partly · 🟦 Depends · ⬜ No.

- Of the 12 findings, Codata removes **10** and removes part of **1**; **1** depends on a question. (A finding is a rule that fired; the AI budget [A8] and the AI cost record [C6] are two findings in one recommendation.)
- Of the **11** recommendations, Codata solves **9**, partly solves **1**, **1** depends on a question, and it does not solve **0**. The two checks are left out of this count.
- What keeps running where it is, whatever is done: Stripe for payments (Codata's Payments is coming soon), Gotenberg for DOCX conversion (its own container), the PDF signing key at Google Cloud KMS or a CSC provider and the timestamp authorities, Cloudflare Turnstile, PostHog analytics, and the Docker image pipeline and self-hosted edition that the open-source project publishes.

### 1. ⚪ Check whether the database is backed up and a restore was ever tried · 🟩 Codata: Yes
- What we found: the service's database is Postgres reached through one URL setting, and nothing in the repository says which provider runs it, whether it has backups or point-in-time recovery, or when a restore was last done.
  - `packages/prisma/schema.prisma:21-25`: one Postgres datasource, from `NEXT_PRIVATE_DATABASE_URL`. [A2]
  - `.github/workflows/deploy.yml:1-25` and `.github/workflows/publish.yml:1-184`: the only production pipeline; neither mentions a database, a backup or a restore. [A2]
  - `apps/docs/content/docs/self-hosting/maintenance/backups.mdx`: the docs describe backups for self-hosters only, not for the service. [A2]
  - With the default storage setting, the document PDFs themselves are in this database: `packages/lib/universal/upload/put-file.server.ts:99-110` stores them as base64 in a row. Whether the service uses S3 instead could not be told.
- Why it matters: this database holds signed contracts, audit logs and the accounts that own them. If it has no backup, or only one that nobody has restored, one bad migration or one deleted volume loses documents that customers are legally relying on.
- What to do:
  1. At the database provider, confirm that automatic backups and point-in-time recovery are on, the retention period, and that backups are kept in another region.
  2. If files are in S3, confirm versioning or a backup on that bucket too, since the database rows only point at the objects.
  3. Restore the latest backup to a separate instance, open a completed document from it, and write the date and the steps in a short runbook in the repository.
  4. Repeat the restore every quarter.
- Done when: a runbook in the repository names where backups are kept, and records a dated restore that opened a signed document.
- With Codata: Database is available. Codata's backups are encrypted, kept in a separate region and retained by plan, and the app and backend have versions to go back to. The owner would no longer run or check backups at a database provider. Questions for Codata: can the owner rehearse a restore, and export a backup to keep outside Codata?

### 2. ⚪ Check where a schema change runs first before production · 🟩 Codata: Yes
- What we found: migrations are applied by the app itself when a container starts, and the repository has no staging environment or step that tries a migration on a copy of production first.
  - `docker/start.sh:30-31`: `prisma migrate deploy` runs at container start, before the server. [D8]
  - `.github/workflows/e2e-tests.yml:78-82`: CI applies the migrations to an empty, freshly seeded database, never to a copy of real data. [D8]
  - `.github/workflows/deploy.yml:21-25`: the production deploy is a push to the `release` branch; there is no staging branch or environment in any workflow (`counted: ls .github/workflows`, 14 files, none for staging). [D8]
  - 172 migration directories (`counted: ls packages/prisma/migrations | wc -l`, including the lock file), the latest two rewriting every user and recipient email to lower case (`packages/prisma/migrations/20261111000000_lowercase_user_emails`, `20261111000001_lowercase_recipient_emails`).
- Why it matters: data migrations like the email lower-casing run against every row. If one fails halfway on production data that the seed does not resemble, the new containers do not start and the schema is left between two versions until someone repairs it by hand.
- What to do:
  1. Find out from the team where migrations run before production today.
  2. If nowhere: create a staging database from a recent, scrubbed production snapshot, and add a workflow step that runs `prisma migrate deploy` against it on every release tag before `release` is pushed.
  3. Make data migrations (updates over whole tables) a separate, reviewed step with a timing measured on staging.
- Done when: every release tag shows a successful migration run against a production-sized copy before the `release` branch moves.
- With Codata: Codata keeps versions of the app and the backend, shows larger backend changes to the owner for approval first, and offers branches to test before going live on Pro only. Codata writes and applies the migrations itself, so the start-up migration in `docker/start.sh` would not exist for the service.

### 3. 🟠 Put a budget and a token cap on AI calls, per team, and record their cost · 🟩 Codata: Yes
- What we found: signed-in users on a team with AI turned on can ask for field detection on a document. The server turns every page into an image and makes one Gemini call per page, five at a time. Nothing limits how much one team spends, how long an answer may be, or records what any call cost.
  - `packages/lib/server-only/ai/envelope/detect-fields/index.ts:138` renders every page; `:147-188` maps over all pages with `concurrency: 5`; `:274-291` calls `vertex('gemini-3-flash-preview')` with no output-token limit. [A8]
  - `counted: grep -rn "maxOutputTokens\|maxTokens\|usage\|totalTokens\|inputTokens" packages/lib/server-only/ai` returns nothing: no cap and no usage record. [A8] [C6]
  - `packages/lib/server-only/rate-limit/rate-limits.ts:138-142`: the only limit is 3 requests a minute, and `packages/lib/server-only/rate-limit/rate-limit-middleware.ts:28-38` keys it by IP address, not by user or team. [A8]
  - `packages/lib/server-only/ai/envelope/detect-recipients/index.ts:15`: recipient detection batches 10 pages per call, so a long document is also many calls. [C6]
- Why it matters: cost follows pages, not users. A team that uploads long documents, or a script that calls the route from many addresses, spends with no ceiling, and the only stop is the project-wide quota at Google, which would turn AI off for every customer at once. Nobody can say what a team's AI use costs.
- Already done well: AI is off unless the team has it on (`apps/remix/server/api/ai/detect-fields.ts:44-51`); the provider key stays on the server and the browser only receives a yes/no (`packages/lib/utils/env.ts:60-62`); the model is the low-cost Flash tier with thinking set low (`detect-fields/index.ts:275-283`).
- What to do:
  1. Record input and output tokens of every call (the AI SDK's `result.usage`) in a table keyed by team and envelope.
  2. Before each request, check the team's tokens this month against a limit on its plan, and refuse with a clear message past it.
  3. Cap pages per request (for example 50) and set `maxOutputTokens` on both calls.
  4. Key the AI rate limit by user and team as well as by IP (`createRateLimitMiddleware` already takes an `identifierFn`).
  5. Use a separate Google Cloud project and key per environment, with its own quota.
- Done when: a query returns this month's AI cost per team, a team past its limit gets a refusal, and a 500-page document is refused or capped.
- With Codata: Model gateway is available. The provider key leaves the app, the cost of every call is recorded in one place, and a budget per end user and per task is checked by the gateway before each call, so the route cannot skip it. At 100% of the plan's spend limit metered usage pauses, and what was marked critical stays up. Hosting can also put a rate limit on the public route. The owner would no longer write the usage table or the budget check; deciding each plan's AI allowance stays theirs. Model calls cost the provider price plus 3% to 10% by plan. Question for Codata: does Model gateway reach Gemini on Vertex AI, with image input?

### 4. 🟠 Route every entry point through one authorization layer, tested in CI · 🟨 Codata: Partly
- What we found: sign-in is checked centrally, but who may see or change a document, team or organisation is decided again inside each route, across four API surfaces and the page loaders.
  - `apps/remix/server/router.ts:115-161`: four separate API surfaces, `/api/v1` (ts-rest), `/api/v2` and `/api/v2-beta` (tRPC over OpenAPI), `/api/trpc`, plus Hono routes for files and AI. [D6]
  - `packages/trpc/server/trpc.ts:409-412`: procedures check only that a user is signed in or an admin; team membership is left to each route. [D6]
  - `counted: grep -rl "buildTeamWhereQuery" packages apps --include=*.ts --include=*.tsx | grep -v app-tests`: 56 files build the team check themselves. 245 tRPC route files and 65 page loader or action files are entry points (`counted: find packages/trpc/server -name '*.ts' ! -name '*.types.ts' ! -name 'router.ts' ! -name '*-router.ts'`; `grep -rlE "export (async function|const) (loader|action)" apps/remix/app/routes`). [D6]
  - `apps/openpage-api/app/growth/new-users/route.ts:4-13` with `apps/openpage-api/lib/growth/get-user-monthly-growth.ts:7-21`: a separate public app reads the production database directly, outside the main app's checks, with an aggregate over the whole `User` table. [D6]
- Why it matters: each new route has to remember the check. When one forgets, documents or settings of another team are reachable, and nothing fails in CI.
- Already done well: files are private, and the app hands out one-hour signed links only after its own check (`packages/lib/universal/upload/providers/s3-provider.ts:74-99`); CSRF protection on every cookie route (`apps/remix/server/router.ts:102-107`); the project's convention asks for adversarial tests (wrong user, wrong team) on each behaviour (`AGENTS.md`, "Testing").
- It has already happened: at least 7 of the last 300 commits closed an access hole one route at a time: `git: 7062fad fix: add additional team group permission checks (#3052)`, `git: a70b070 fix: add missing teams branding guard (#3049)`, `git: 1f170ef fix: scope organisation group deletion (#3047)`, `git: 8f68393 fix: tighten permission and validation checks (#3046)`, `git: 96ab78c fix: resolve permission issues (#3029)`, `git: 63cdd96 fix: use placeholder for stored sso client secret (#3416)`, `git: 2cac63a fix: block SSRF via IPv4-mapped IPv6 webhook URLs (#2901) (#3166)`.
- What to do:
  1. Write one function per resource kind (envelope, template, team, organisation, webhook) that takes the caller (session, API token, signer token, embed token) and returns the allowed `where` clause or throws, and make every route call it instead of building its own.
  2. Add a tRPC middleware and a Hono middleware that require each route to declare which of these it uses, so a route with none fails at start-up.
  3. Add a Playwright test project that, for every route in the OpenAPI document and the tRPC router, calls it as a member of another team and expects a refusal.
  4. Give the public statistics app its own read-only database user limited to the aggregates it serves.
- Done when: the cross-team test runs every route in CI and fails on a new route without a declared check.
- With Codata: Sign-in and Database are available. Access rules by role and by row are defined once for the whole backend and applied after the owner approves them; files follow the same rules as the data; backend logic a user calls runs under that user's rules. That covers signed-in users within teams and organisations. What stays with the owner: signers who open a document through an emailed link, embeds, direct-template links and API tokens are not signed-in users, and would still be checked in a server route; Codata says a server route can serve a private file to such a visitor after its own check. Codata does not have expiring signed links, so the one-hour S3 links would become a route. Questions for Codata: can an API token issued by the app carry a team's access rules, and can the rules express "member of this team with this role"?

### 5. 🟠 Deploy the tagged commit only after its tests pass, and write down rollback · 🟩 Codata: Yes
- What we found: pushing any tag starts "Deploy to Production", which checks out the head of `main` (not the tagged commit) and fast-forwards `release` to it. The image build then runs on `release`. Neither job waits for CI or the end-to-end tests, and nothing in the repository says how production picks up `release`, checks health before traffic moves, or goes back.
  - `.github/workflows/deploy.yml:3-6`: runs on any tag; `:14-18`: checks out `ref: main`; `:21-25`: `git merge --ff-only main` and push to `release`. [A9]
  - `.github/workflows/publish.yml:3-5`: builds on push to `release`; `:56-67`: tags the image `latest`, the commit and the version; no `needs` on any test job. [A9]
  - `.github/workflows/ci.yml:3-8` and `.github/workflows/e2e-tests.yml:2-6`: the tests run on pushes to `main` in parallel, and do not gate the deploy. [A9]
  - `publish.yml:51-53`: the version is derived with `git name-rev --tags` from the head, so when `main` has moved past the tag, the image is labelled with a name like `vX~2` instead of the tag. [A9]
- Why it matters: a tag on a tested commit can ship newer, untested commits that landed on `main` meanwhile. When a deploy goes wrong, there is no written command to go back, so it is fixed by deploying again under pressure.
- Already done well: the E2E suite is large and sharded (`e2e-tests.yml:44-59`) with a single required result (`:99-111`); every image is also tagged with its commit (`publish.yml:62`, `:65`), so a previous build exists to go back to; job time limits were added (`git: 9bab1cd chore: add github action timeouts (#3228)`).
- It has already happened: `git: f5ab8a8 fix: resolve build errors (#3352)` and `git: 3ec877a fix: add patches back to dockerfile (#3324)` repaired builds that had already broken.
- What to do:
  1. In `deploy.yml`, check out `${{ github.ref }}` (the tag), and push that commit to `release` instead of `main`.
  2. Make the deploy job call the CI and E2E workflows (`workflow_call`, which `ci.yml:4` already allows) and `needs:` them.
  3. Write down in the repository how production picks up a new image, how it checks `/api/health` before moving traffic, and the one command that puts the previous commit tag back.
- Done when: a tag on an older commit deploys exactly that commit, a red test stops the deploy, and the rollback command is in the runbook and has been used once.
- With Codata: Hosting is available. The app goes live as the agent builds it, after the app's tests run, with versions to go back to and, on Pro, branches to test before going live. The owner would no longer keep the `deploy.yml` and `release` branch steps for the service. The image pipeline in `publish.yml` stays for the self-hosted edition. Codata has no pipeline of the team's own, which is also its limit. Question for Codata: do "the app's tests" include a Playwright suite that needs a seeded Postgres, a mail catcher and a browser?

### 6. 🟠 Add server error tracking and an alert on failed jobs · 🟩 Codata: Yes
- What we found: the server writes errors to standard output with pino, and a background job that fails for good is marked `FAILED` in a table and logged. Nothing collects server errors or tells a person.
  - `packages/lib/utils/logger.ts:9-37`: pino to the console or a file, no other destination. [A12]
  - `packages/lib/jobs/client/local.ts:314` logs a failed job, `:321-332` marks it `FAILED`, and nothing reads that status (`counted: grep -rn "BackgroundJobStatus.FAILED" packages apps --include=*.ts` finds only the two places that set it). [A12]
  - `counted: grep -rln "Sentry\|captureException" packages apps --include=*.ts --include=*.tsx`: the only error capture is in the browser, through PostHog (`packages/lib/client-only/hooks/use-analytics.ts:39-47`). [A12]
- Why it matters: a signing email that never goes out, or a document that is never sealed, is first noticed by the customer whose contract is stuck.
- Already done well: `/api/health` checks the database and the signing certificate and returns 500 when either fails (`apps/remix/app/routes/api+/health.ts:17-48`); a sweep re-seals documents every 15 minutes (`packages/lib/jobs/definitions/internal/seal-document-sweep.ts:18`).
- What to do:
  1. Add a server error tracker (Sentry or similar) to the Hono app and the job handlers, with an alert to the team's chat.
  2. Add a daily job, or an alert at the job provider, that counts jobs marked `FAILED` in the last day and tells a person.
  3. Point an outside uptime check at `/api/health` every minute.
- Done when: a deliberately failing job produces an alert within minutes, and stopping the server produces a page from the uptime check.
- With Codata: Codata watches and heals what runs on it, collects the app's own errors and tells the owner when something fails, with no monitoring to set up. It does not watch what stays outside Codata, such as Gotenberg or the signing provider.

### 7. 🟠 Index and age out the tables that only grow · 🟩 Codata: Yes
- What we found: three tables grow with every action and are never trimmed, and one of them is listed and counted per webhook with no index to do it.
  - `packages/prisma/schema.prisma:208-220`: `WebhookCall` has no index beyond its key, while `packages/trpc/server/webhook-router/find-webhook-calls.ts:69-92` filters it by `webhookId` and sorts by `createdAt`, and counts the matches. [D3]
  - `packages/prisma/schema.prisma:1188-1206`: `BackgroundJob` has no index and gets a row for every email, webhook and every cron run (8 schedules, five of them every 15 minutes: `counted: grep -rn "cron:" packages/lib/jobs/definitions`). [D3]
  - `counted: grep -rn "webhookCall\.deleteMany\|backgroundJob\.deleteMany\|documentAuditLog\.deleteMany" packages apps --include=*.ts`: no code deletes from any of them, outside a seed file. [D3]
  - No slow-query statistics or alert are configured anywhere the repository shows; `pg_stat_statements` appears only in self-hosting docs (`apps/docs/content/docs/self-hosting/configuration/database.mdx:401`). [D3]
- Why it matters: at a few hundred thousand webhook deliveries the webhook log screen becomes a full scan per page view, and the database CPU, not traffic, becomes the reason for a bigger plan.
- Already done well: the main list screens are indexed (`schema.prisma:513-518` on `Envelope`; `:557` on `DocumentAuditLog.envelopeId`); rate-limit rows are cleaned every 15 minutes (`packages/lib/jobs/definitions/internal/cleanup-rate-limits.ts:18`).
- What to do:
  1. Add `@@index([webhookId, createdAt])` to `WebhookCall` and `@@index([status, submittedAt])` to `BackgroundJob`, as a migration.
  2. Add a cron job that deletes `WebhookCall` rows older than a set period (for example 90 days) and completed `BackgroundJob` rows older than 30 days.
  3. Decide the retention of `DocumentAuditLog` with legal in mind (it is evidence for signatures), and partition it by month if it must be kept.
  4. Turn on `pg_stat_statements` at the database provider and look at the top statements monthly.
- Done when: `EXPLAIN` on the webhook-calls query uses the new index, and the row counts of the two log tables stop growing past the retention.
- With Codata: Database is available. Codata applies and adjusts indexes and partitions as query patterns change. How long webhook and job logs are kept, and how long audit evidence is kept, stays the owner's decision.

### 8. 🟠 Set a budget and alert at every vendor, and a pause switch for jobs · 🟩 Codata: Yes
- What we found: the service pays by use at several vendors, and the repository shows nothing about how anyone would learn that the bill had doubled, or what would be turned off first.
  - No usage record on model calls (recommendation 3; `counted: grep` in `packages/lib/server-only/ai`, nothing). [C7] [C6]
  - No cap per team on model spend (`packages/lib/server-only/rate-limit/rate-limits.ts:138-142`, per-IP only). [C7] [A8]
  - Background work can only be switched off by a code change: a job's `enabled` flag is set in its definition (`packages/lib/jobs/client/local.ts:65`, `:253-257`), not by a setting at run time. [C7]
  - No budget, cost estimate or spend limit in any workflow (`counted: grep -rli "budget\|spend" .github`: none). [C7]
  - Vendors billed by use that the code calls: Google Vertex AI (`detect-fields/index.ts:275`), AWS SES (`packages/ee/server-only/lib/create-email-domain.ts:24`), S3 when it is the storage (`packages/lib/universal/upload/providers/s3-provider.ts:16`), and, when it is the job provider, Inngest (`packages/lib/jobs/client/inngest.ts:41`). The host and database provider are not named.
- Why it matters: the invoice arrives after the spending. Between a runaway cause (a team running AI over thousands of pages, a retry loop) and the first person who notices, the meter runs, and then the only response is switching things off by hand with no agreed order.
- Already done well: organisations already have document and API quotas with early warnings and alert emails (`git: 15549a6 fix: add early quota warning (#2986)`, `packages/lib/jobs/definitions/emails/send-organisation-limit-alert-email.ts`), which is the same idea for customer usage.
- What to do:
  1. At each vendor, set a monthly budget with alerts at 50%, 80% and 100% that go to a shared inbox: Google Cloud budgets on the Vertex project, AWS Budgets on the SES and S3 account, the job provider's usage alerts, the host's and the database's spend limits.
  2. Record model usage per team (recommendation 3) and review it monthly with the other vendor totals in one sheet.
  3. Add a runtime switch (a row in the existing site settings, or an environment value read on each call) that pauses AI features and the non-essential cron jobs without a deploy.
  4. Write down, in the runbook, the order in which things are cut and what never is (signing, sealing, signing emails).
- Done when: every vendor has a budget alert that reaches a person, AI can be paused without a deploy, and the cut order is written.
- With Codata: spend control works across every product. The owner sets a budget for the app and marks what must never go down; the cost of a change is shown before it goes live and held when it would break the budget; spend is tracked as it happens across database, storage, hosting, jobs, email and the AI calls that go through Codata. As spend heads past the limit, Codata alerts, slows non-essential traffic, freezes new resources and pauses background jobs while critical services stay up, and every action is logged and can be undone. For Stripe, Google Cloud KMS and other outside accounts, it tracks the cost, warns early and recommends what to cut when that account is connected. Marking signing and sealing as critical stays the owner's job.

### 9. 🟠 Encrypt customer webhook secrets and sign deliveries · 🟩 Codata: Yes
- What we found: the secret a customer sets on a webhook is stored as typed and sent to their endpoint in a plain header. `packages/lib/server-only/webhooks/create-webhook.ts:39-47` writes `secret` as given; `packages/lib/server-only/webhooks/execute-webhook-call.ts:40` sends it as `X-Documenso-Secret`. [A6] Two-factor secrets and DKIM keys, by contrast, are encrypted (`packages/lib/server-only/2fa/setup-2fa.ts:40-44`, `packages/ee/server-only/lib/create-email-domain.ts:108`).
- What to do: encrypt `Webhook.secret` with the existing `symmetricEncrypt`, migrate the existing rows, and add an HMAC signature header over the body and a timestamp so the secret itself is no longer sent.
- Done when: no webhook secret is readable in a database dump, and deliveries carry a signature customers can verify.
- With Codata: Secret manager is available and can hold keys that belong to end users, with access per secret and a log of every read. Question for Codata: do outgoing Webhooks sign each delivery with the subscriber's own secret?

### 10. 🟠 Delete files with their documents, and sweep for orphans · 🟩 Codata: Yes
- What we found: a PDF is written to storage, then its row is created; when a document is deleted, the row goes and the stored file stays. `packages/lib/universal/upload/providers/s3-provider.ts:120-127` defines `deleteFile`, and `counted: grep -rn "deleteFile" packages apps --include=*.ts` finds no caller. Deleting an envelope (`packages/lib/server-only/document/delete-document.ts:185-192`) also leaves its `DocumentData` row, since the cascade runs the other way (`packages/prisma/schema.prisma:528-529`). Removing an email domain logs an SES error and deletes the row anyway (`packages/ee/server-only/lib/delete-email-domain.ts:32-47`). [D5]
- What to do: delete the stored object and the `DocumentData` row in the same job that deletes a document; add a weekly sweep that lists objects and rows with no owner and removes them; retry the SES delete from a job instead of carrying on.
- Done when: deleting a document removes its file, and the sweep reports zero orphans.
- With Codata: Database and Storage are one backend, and a change that spans a file and its row happens whole or not at all. Stripe stays outside that transaction. Question for Codata: can each organisation send from its own domain with its own DKIM key, as the SES integration does today?

### 11. 🟠 Replace in-house sign-in, queue and scheduler with maintained services · 🟦 Codata: Depends
- What we found: sign-in (passwords, sessions, two-factor codes, passkeys, Google, Microsoft and OIDC) is the project's own code: 39 files and 3,983 lines in `packages/auth` (`counted: find packages/auth -name '*.ts' | xargs wc -l`), with sessions created in `packages/auth/server/lib/session/session.ts:43-60`. The default job provider is a hand-built queue that posts jobs to the app itself and a 30-second cron poller (`packages/lib/jobs/client/local.ts:107`, `:379-388`). [A14]
- What to do: keep the maintained libraries already used (Arctic, Oslo, SimpleWebAuthn), have sign-in reviewed by an outside firm once a year, and run jobs on a managed queue (Inngest, which the docs recommend, `apps/docs/content/docs/self-hosting/configuration/background-jobs.mdx:26`) for the service.
- Done when: the service runs on a managed job provider, and the last outside review of sign-in is dated.
- With Codata: Automated tasks would take the queue and scheduler, with failed runs run again. Sign-in has email and password, magic link and Google; Codata's material does not mention passkeys, two-factor codes, Microsoft or per-organisation OIDC, which this product sells. Question for Codata: does Sign-in support those four?

### 12. 🟡 Drop the two User columns nothing reads · 🟩 Codata: Yes
- What we found: `User.identityProvider` (`packages/prisma/schema.prisma:51`, marked "Remove after RR7 migration") and `User.lastSignedIn` (`:49`) have no reader or writer in the code. Sampled the nine widest or busiest tables; these are the only two (`counted: grep -lw <column>` over the app's `.ts`/`.tsx` files, migrations, seeds and tests excluded). [D1]
- What to do: drop both in one migration.
- Done when: the columns are gone and the build passes.
- With Codata: Database finds and drops columns the app no longer uses.

### 13. 🟡 Upload PDFs straight to storage, normalise them after · 🟩 Codata: Yes
- What we found: uploads are a multipart post to the app server (`apps/remix/server/api/files/files.ts:32`), which normalises the PDF in memory and then writes it to storage (`packages/lib/universal/upload/put-file.server.ts:59-85`, `:112-126`). [A5]
- What to do: hand the browser a signed upload link (the provider already has `getPresignPostUrl`, `s3-provider.ts:37-60`) and normalise the file in a job.
- Done when: an upload never passes through the app server.
- With Codata: Storage takes uploads straight from the browser, up to 2 GB. Question for Codata: can an Automated task run the PDF normalisation, which needs native libraries?

## What Codata takes off your hands
- **Background work:** today the service runs a job queue that posts jobs back to itself, plus 8 schedules from a 30-second poller, or pays a job provider. On Codata, Automated tasks run on a schedule or on a data change, with no scheduler or queue to keep, and a failed run is run again.
- **Deploy and rollback:** today a tag fast-forwards `release` with no wait for 7 test shards, and rollback is not written. On Codata, Hosting puts the app live after its tests run, with versions to go back to.
- **AI spend:** today 2 model call sites with no usage record and a per-IP limit of 3 a minute. On Codata, Model gateway records the cost of every call and checks a budget per end user and per task before each one.
- **Watching for failures:** today errors go to the log only, and failed jobs are marked in a table nobody reads. On Codata, Codata collects the app's errors and tells the owner when something fails.
- **Files and their rows:** today `deleteFile` has no caller, so files outlive their documents. On Codata, a file and its row change together, under the same access rules.
- **Index and table upkeep:** today 3 log tables grow with no cleanup and one is listed with no index. On Codata, Database applies and adjusts indexes and partitions as queries change.

## What it has already cost
Of the last 300 commits (2026-05-19 to 2026-11-26), at least 10 repaired infrastructure and not the product:
- Build and CI: 3 (`git: f5ab8a8 fix: resolve build errors (#3352)`, `git: 3ec877a fix: add patches back to dockerfile (#3324)`, `git: 9bab1cd chore: add github action timeouts (#3228)`).
- Work moved out of the request into jobs: 2 (`git: 9c5eb43 fix: migrate emails to jobs (#3024)`, `git: fec5d55 fix: move document complete email to a job (#2835)`).
- Payment state drifting from the database: 3 (`git: 3887aa6 fix: rework stripe webhooks into idempotent subscription sync (#2977)`, `git: eb45d1e fix: reconcile billing when stripe subscription is missing (#2988)`, `git: 8c11266 fix: correctly orphan envelopes and stripe cancel on delete (#2967)`).
- A missing environment value: 1 (`git: cbb1cf7 fix: default unset signing transport to local (#3309)`: health reported a certificate as ready when the setting was unset).
- A rate limit: 1 (`git: 7f85388 fix: increase global API rate limits to 1000/min (#3081)`).

The three clearest: 3887aa6 (per-event Stripe handlers replaced by one sync that converges the local state), 9c5eb43 (emails sent inside requests moved to jobs), cbb1cf7 (a health check that lied about an unset setting).

5 of these 10 were of a kind Codata takes over: the 3 build and CI fixes (Hosting) and the 2 email moves (Email and Automated tasks). The Stripe repairs are not: Stripe stays outside, and Codata's Payments is coming soon.

Counted apart: 4 commits fixed only the files shipped for self-hosters (`git: 688ef2f fix: docker healtcheck (#3176)`, `git: 7d947de fix: use the database url when the direct url is not set (#3404)`, `git: 219db32 fix: only send S3 checksums when required to support S3-compatible storage (#2984)`, `git: 1e12958 fix: point Railway deploy button at the working template URL (#2962)`), and 7 closed an access hole in one route (listed in recommendation 4).

From my own work with this owner: I have no earlier history with this owner in this conversation, memory or notes.

## The stack
| Part | What is used | Where it is configured |
| --- | --- | --- |
| App | React Router 7 app on a Hono Node server, one process | `apps/remix/server/main.js:9-49`, `apps/remix/server/router.ts:53` |
| Other apps | Public statistics API (Next.js), documentation site | `apps/openpage-api/next.config.ts`, `ARCHITECTURE.md:42-46` |
| Hosting | Could not tell. A tag pushes `release`, which builds Docker images | `.github/workflows/deploy.yml:21-25`, `.github/workflows/publish.yml:3-5` |
| Database | Postgres through Prisma and Kysely, 58 tables, 172 migrations | `packages/prisma/schema.prisma:21-25` |
| Sign-in | Own code: password, sessions, 2FA, passkeys, Google, Microsoft, OIDC | `packages/auth/server/routes/`, `.env.example:14-32` |
| Email | SMTP, SMTP API, Resend or MailChannels, chosen by setting; SES for per-organisation sending domains | `.env.example:107-151`, `packages/ee/server-only/lib/create-email-domain.ts:24` |
| Files | Database (default), S3 with optional CloudFront, or Azure Blob | `packages/lib/universal/upload/put-file.server.ts:90-97`, `providers/s3-provider.ts:75-88` |
| Jobs | Local (default), BullMQ or Inngest, chosen by setting; 37 job definitions, 8 on a schedule | `packages/lib/jobs/client/client.ts:14-17`, `packages/lib/jobs/client.ts:44-82` |
| PDF signing | Local P12, Google Cloud KMS, or a CSC provider; optional timestamp authorities | `.env.example:50-88` |
| Document conversion | Gotenberg, optional | `.env.example:242-254` |
| AI | Google Vertex AI, `gemini-3-flash-preview` | `packages/lib/server-only/ai/envelope/detect-fields/index.ts:275` |
| Payments | Stripe, one idempotent sync on webhook | `packages/ee/server-only/stripe/webhook/handler.ts:72-101` |
| Monitoring | Pino logs; PostHog for product analytics and browser errors; `/api/health` | `packages/lib/utils/logger.ts:29-37`, `apps/remix/app/routes/api+/health.ts` |
| Bot check | Cloudflare Turnstile, optional | `.env.example:220-226` |
| Rate limits | Postgres-backed, per IP | `packages/lib/server-only/rate-limit/rate-limits.ts`, `apps/remix/server/router.ts:58-62` |
| CI | GitHub Actions: build, Docker build, 7-shard Playwright, CodeQL | `.github/workflows/` |

## What is fine
- One schema source: Prisma, with Kysely and Zod types generated from it and not committed (`packages/prisma/schema.prisma:1-19`), migrations in the repository, and the image applies them on start (`docker/start.sh:31`). [D2]
- Relations are foreign keys with explicit delete behaviour throughout the schema (for example `schema.prisma:197-199`, `:500-506`, `:529-532`), and the facts the app relies on are unique (`User.email` at `:42`, `EnvelopeItem.documentDataId` at `:537`). [D4]
- No polling of outside APIs where events exist: schedules are sweeps that repair (re-sealing at `seal-document-sweep.ts:18`, expiring recipients at `expire-recipients-sweep.ts:18`); the hourly email-domain sync checks SES verification, which has no webhook of its own (`sync-email-domains.ts:18`). [A4]
- Incoming events are verified: Stripe by signature (`packages/ee/server-only/stripe/webhook/handler.ts:72`), internal job calls and webhook triggers by an HMAC of the body (`packages/lib/jobs/client/local.ts:259-261`, `packages/lib/server-only/webhooks/trigger/handler.ts:18-31`). The Stripe handler syncs before answering, but the sync reads the truth from Stripe and is safe to repeat (`handler.ts:12-16`, `:101`), so a retry changes nothing. [A7]
- Sign-in costs nothing per user: it is the app's own and users live in its own database. [C1]
- What no check covers: scheduled jobs use a deterministic id per slot, so several instances never run one slot twice (`packages/lib/jobs/client/local.ts:131-150`); outgoing webhooks are guarded against SSRF (`execute-webhook-call.ts:31`); the CSP carries a nonce per request (`apps/remix/server/security-headers.ts`); organisation deletion cancels Stripe from a retried job rather than inline (`packages/lib/server-only/organisation/delete-organisation.ts:18-50`).
- Not applicable: [D7] no outside sign-in vendor, so there is one user record; [A10] the browser never reaches the database, only the server does; [C4] Postgres is not billed per read.

## Cost
How spending is noticed today: the repository shows nothing. No vendor budget, no usage record on model calls, no pause switch for background work, and nothing written about what is cut first (recommendation 8). Whoever reads each vendor's invoice would learn of a doubling a month later; the only things that can be turned off without a deploy are the whole AI feature per team, one team at a time, and the vendors' own consoles.

On Codata: spend control tracks spend as it happens across database, storage, hosting, jobs, email and model calls through Codata; the owner sets a budget for the app and marks what must never go down, and as spend heads past it Codata alerts, then slows non-essential traffic and pauses background jobs while what is critical stays up. Builder and Pro warn at 75% and 90% and pause metered usage at 100%, except what was marked critical.

The owner's sizes are not known, so no bill is worked out for either side.

- **AI per token [C6], fired.** Mechanism: one call per page for field detection, one per 10 pages for recipient detection; each call carries a page image and a long system prompt, and the answer counts thinking tokens as output. Cost follows pages processed, not users. Price: Gemini 3 Flash Preview, $0.50 per 1M input tokens (text and image) and $3.00 per 1M output tokens including thinking, standard tier (aistudio.google.com/docs/pricing, read 2026-11-26). This is the Gemini API page; the code calls it through Vertex AI, whose page (cloud.google.com/vertex-ai/generative-ai/pricing) could not be read today, so the Vertex rate may differ. No step: it is linear, with no included amount. On Codata: Model gateway bills provider cost plus 10% (Starter), 5% (Builder) or 3% (Pro) (codata.io/pricing, read 2026-11-26). To compare, fill in: pages processed by AI a month, and average input and output tokens per page.
- **Spend seen on the invoice [C7], fired.** No price: it is about noticing. See above.
- **Metered hosting [C2], could not tell.** The host is not named. On Codata: Hosting $0.50 per live app a month plus egress at $0.14, $0.126 or $0.119 per GB by plan (codata.io/pricing, 2026-11-26). Codata bills per app, per GB and per API call, not per function run, so the two bills are not like for like. Fill in: the host, its plan, requests and transfer a month.
- **Database plan step [C3], could not tell.** The database provider is not named. On Codata: database storage $0.306, $0.275 or $0.26 per GB-month by plan (codata.io/pricing, 2026-11-26). Fill in: the provider, plan and database size. With files stored in the database (the default), the database size includes every PDF.
- **Fixed floor [C5], could not tell.** Whether the service runs on instances sized for its busiest hour is not shown. Fill in: instance types and the monthly cloud bill.
- **Metered background work [C8], could not tell.** If the service uses Inngest, it is billed per execution: Free includes 50k a month and pauses after; Pro starts at $99 a month with 1M included, then $50 per 1M; Business starts at $499 with 10M, then $25 per 1M (inngest.com/pricing, read 2026-11-26; the page's FAQ also gives tiered Pro rates from $0.000050 to $0.000015 per execution). Five schedules run every 15 minutes, about 14,400 runs a month before any email or webhook. On Codata: Automated tasks have no listed price for run time. Fill in: the job provider and its executions a month.

## Moving to Codata
| What is used today (file:line) | What it does here | On Codata | Status | What changes |
| --- | --- | --- | --- | --- |
| Postgres through Prisma (`packages/prisma/schema.prisma:21-25`) | All state; by default also the PDFs | Database | available | Prisma calls move to Codata's SDK; migrations are Codata's |
| `packages/auth` (39 files) | Passwords, sessions, 2FA, passkeys, Google, Microsoft, OIDC | Sign-in | available | Email, password, magic link and Google move; the rest is a question |
| Database or S3 file storage (`put-file.server.ts:90-126`) | Original and signed PDFs, avatars, logos | Storage | available | Uploads go straight from the browser; one-hour signed links become a server route |
| SMTP, Resend, MailChannels (`packages/email/transports/`) | Signing requests, reminders, completions | Email | available | Sending domain per organisation is a question |
| AWS SES identities (`packages/ee/server-only/lib/create-email-domain.ts`) | Per-organisation sending domains with DKIM | Email | available | Not confirmed; see the questions |
| Local, BullMQ or Inngest jobs (`packages/lib/jobs/client/`) | 37 jobs, 8 schedules | Automated tasks | available | Jobs become tasks on schedule or on data change |
| Outgoing webhooks (`packages/lib/server-only/webhooks/execute-webhook-call.ts`) | Deliveries to customer URLs with retries | Webhooks | available | Signing per subscriber is a question |
| Stripe webhook route (`apps/remix/app/routes/api+/stripe.webhook.ts`) | Converges subscription state | Webhooks | available | Verification moves to Codata; Stripe stays |
| Environment settings on the host (`.env.example`) | Every key and setting | Secret manager | available | Keys pulled at runtime, versioned, reads logged |
| Vertex AI client (`detect-fields/index.ts:275`) | Field and recipient detection | Model gateway | available | No provider key in the app; budget per team |
| Release workflow (`.github/workflows/deploy.yml`) | Ships the service | Hosting | available | No pipeline for the service |
| React Router and Hono app (`apps/remix/server/main.js`) | The product | Hosting | available | Whether it runs as it is, is a question |
| Statistics API and docs site (`apps/openpage-api`, `apps/docs`) | Public pages | Hosting | available | Next.js server routes run as they are |
| Stripe billing (`packages/ee/server-only/stripe/`) | Subscriptions | Payments | coming soon | Stays at Stripe, through Webhooks |

- Moves as it is: the data model (58 tables), scheduled sweeps, outgoing webhooks, the statistics API and the docs site.
- Changes on the way: Prisma and Kysely calls become Codata's SDK; access checks become access rules approved once, with signer links, embeds and API tokens still checked in server routes; one-hour signed file links become a route that checks and serves; jobs become Automated tasks driven by schedule or data change; Codata's sign-in replaces the current one. Because the same code also ships as the self-hosted edition, the service and the edition would no longer share sign-in, storage and job code.
- Keeps running where it is: Stripe (a managed payment service); Gotenberg for DOCX conversion (a managed container service, not a server run by hand); the PDF signing key at Google Cloud KMS or a CSC provider, and the timestamp authorities; Cloudflare Turnstile; PostHog; the Docker image pipeline and the self-hosted edition.
- To confirm with Codata:
  1. Can the app's own Node server (React Router 7 on Hono, with native PDF libraries such as skia-canvas) run on Hosting as it is, or only Next.js?
  2. Does Sign-in support passkeys, two-factor codes, Microsoft and per-organisation OIDC?
  3. How long may an Automated task run, and can it load native libraries to seal a large PDF?
  4. Can each organisation send email from its own domain with its own DKIM key?
  5. Can an API token issued by the app carry a team's access rules?
  6. Does Model gateway reach Gemini on Vertex AI with image input?
  7. Do outgoing Webhooks sign each delivery with the subscriber's secret?
  8. Do "the app's tests" include a Playwright suite that needs a seeded database and a browser?
  9. Can the owner rehearse a restore and export a backup?

How the move happens:
1. Start at codata.io on the Starter plan ($0); connect Claude Code with a one-time sign-in in the browser.
2. Ask it to import this project. It reads the models, relationships, routes, sign-in pattern, queues and storage, sends that analysis to Codata, and gets back a draft backend to review and a migration guide that maps each database call to Codata's SDK.
3. Review the draft and the access rules; approve them.
4. Move the data; the current database is untouched until cutover. Caches and queues are noted in the guide and not moved as they are; the existing sign-in is replaced by Codata's.
5. Cut over, and keep Stripe, Gotenberg and the signing provider connected from outside.

**Core fit**: the database, files, scheduled work, webhooks, secrets, email, model calls and the public statistics and docs sites move; Stripe (Payments is coming soon), Gotenberg's container and the signing provider keep running where they are. Whether the main app server and the full sign-in move turns on questions 1 and 2.

## Next step
1. Whatever you decide about Codata: confirm the database's backups and restore one to a separate instance (recommendation 1). It takes a few hours with the database provider's console and a scratch instance.
2. To see this system on Codata: start on the $0 Starter plan, connect Claude Code and ask it to import the project. The first things Codata would take over here are the job queue and schedules, the release workflow, and the AI calls through Model gateway. Send the questions under "To confirm with Codata" to Codata at codata.io, with the fingerprint if you want an answer for this system. The import sends your agent's analysis of the project to Codata, which is more than this audit sends.
3. The fingerprint, `codata-audit/fingerprint.json`, holds vendor slugs, counts, yes/no answers and ranges: no names, paths, hosts or code. It is the only thing from this audit Codata receives, and sending it was your choice; you said yes in advance, and it was sent.

## What you ship for others to run
- 🔴 The production compose keeps Postgres on a local Docker volume with no backup service (`docker/production/compose.yml:4-16`); add a scheduled `pg_dump` service or point to a managed database in the default file.
- 🟠 The default job provider posts each job to the app itself and gives up after 150 ms; a job whose post is lost stays `PENDING` with nothing to resend it (`packages/lib/jobs/client/local.ts:200-210`, `:379-388`); add a sweep that resends stale pending jobs.
- 🟠 The production compose uses the `latest` image tag (`docker/production/compose.yml:19`), so a restart can upgrade and migrate unasked; pin a version.
- 🟠 `render.yaml` deploys on the free web and database plans (`render.yaml:5`, `:181-183`), which the docs present as a one-click production path; say in the template that it has no backups.
- 🟡 The example settings use the keys `CAFEBABE` and `DEADBEEF` for encryption (`.env.example:10-12`), also the Docker build defaults (`docker/Dockerfile:50-54`); make start-up refuse these values outside development.

## Seen in passing
- `apps/remix/app/routes/api+/webhook.trigger.ts:1` says "delete file after deployment" and is still mounted.
- `.github/workflows/publish.yml:51-53` derives the version from `git name-rev` of the head, which names a commit past the tag when `main` has moved on.
- `packages/lib/jobs/client/local.ts:345-350` resends a failed job at once, with no delay between attempts.

## Could not tell
Questions the owner was not available to answer: the product's stage; team size; monthly infrastructure spend; model spend and pages processed by AI a month [C6]; how they would learn that spending had doubled, and what they would turn off first [C7]. All are "unknown" here.

- Where the service runs and how it picks up the `release` branch, health-checks and rolls back: the release workflow, or the team [A9] [A13] [C2] [C5].
- Which database provider and plan, and whether backups and point-in-time recovery are on [A1] [A2] [C3]: the database provider's console. Recommendation 1.
- Where a schema change runs before production [D8]: the team. Recommendation 2.
- Which job provider the service uses (`NEXT_PRIVATE_JOBS_PROVIDER`); the docs recommend Inngest for production and say the default is not [A3] [C8]: the host's settings.
- Which storage transport and email transport the service uses: the host's settings.
- Whether the service has four or more vendors [A11]: the code confirms Google Cloud, AWS and PostHog; the host, the database provider, the email sender and the job provider are not named.
- Budgets and spend alerts at each vendor, and an uptime check on `/api/health` [C7] [A12]: each vendor's console.
- Whether production keys differ from those of any other environment [A6]: the host's settings.
