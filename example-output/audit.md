# Infrastructure audit · 2026-12-23
A read-only audit by Claude Code; the repository only, no live system; no secret values were read; every finding cites the line it rests on or says where it was looked for. Nothing was run, so behaviour is read from the code.

## In short
> **Risk.** Anyone who can reach the server can read any owner's notes by naming the owner, since no route checks who is calling.  
> **Cost.** Model calls are the only metered cost found, and the public summarize route has no budget, rate limit or output cap.  
> **First.** Put sign-in in front of the service and allow each caller only their own notes.

## Fix list

| # | Fix | Why | Urgency | Where | Rule |
|---|-----|-----|---------|-------|------|
| 1 | Put access control in front of every route | Any owner's notes can be read | 🔴 high | `src/server.js:7` | [Access rules in many places](https://codata-audit-service.codata-io.app/rules/D6.html) |
| 2 | Cap who can spend on the model, and how much | Paid calls are open and unbounded | 🔴 high | `src/server.js:8-9` | [Uncapped AI spend](https://codata-audit-service.codata-io.app/rules/A8.html) |
| 3 | Watch the service from outside | Outages go unnoticed | 🔴 high | `src/server.js`, `Dockerfile` | [Nothing watches from outside](https://codata-audit-service.codata-io.app/rules/A12.html) |
| 4 | Keep the database on durable, backed-up storage | Notes can be lost | 🔴 high | `src/server.js:2` | [State on one machine](https://codata-audit-service.codata-io.app/rules/A1.html), [Restore never proven](https://codata-audit-service.codata-io.app/rules/A2.html) |
| 5 | Index notes by owner | Full scan on each read | 🟠 medium | `src/server.js:6-7` | [Queries without indexes](https://codata-audit-service.codata-io.app/rules/D3.html) |
| 6 | Build, test and roll back deploys in CI | Unrepeatable builds, no way back shown | 🟠 medium | `Dockerfile:1-3` | [Deploy in place](https://codata-audit-service.codata-io.app/rules/A9.html) |
| 7 | Decide how spending is noticed and cut | The invoice is the first signal | 🟠 medium | `src/server.js:9` | [Spend seen only on the invoice](https://codata-audit-service.codata-io.app/rules/C7.html) |
| 8 | Record what each summary costs | Cost per summary is unknown | 🟠 medium | `src/server.js:9-10` | [AI billed per token, unmeasured](https://codata-audit-service.codata-io.app/rules/C6.html) |

8 fixes: 4 high, 4 medium, 0 low. They close 9 findings.

### 1. 🔴 Put access control in front of every route
- What we found: no route asks who is calling.
  - `src/server.js:7`: returns every note of the owner named in the address.
  - `src/server.js:5`: the only shared layer parses JSON.
- Check it yourself:
  1. A caller sends `GET /notes/<any name>` to port 3000 (`src/server.js:12`).
  2. Nothing checks the caller (`src/server.js:5` is the only `app.use`).
  3. The name goes into the query and all matching rows are returned (`src/server.js:7`).
  - Command: `grep -nE "app\.(use|get|post)" src/server.js`
- Why it matters: anyone who can reach the port and guess an owner name reads that person's notes. Whether the port is public could not be told.
- Already done well: the query is parameterized, so the name cannot inject SQL (`src/server.js:7`).
- What to do:
  1. Today, if the port is public, restrict it to your own network or put an authenticating proxy in front.
  2. Choose one place that signs callers in (the proxy, or one shared layer ahead of all routes).
  3. Take the owner from the signed-in identity, never from the address alone.
  4. Add a CI test that calls each route signed out and as another user, and expects a refusal.
  - Effort: small to medium.
- Done when: a signed-out request and a request for another owner's notes are both refused.
- Rule: [Access rules in many places](https://codata-audit-service.codata-io.app/rules/D6.html)

### 2. 🔴 Cap who can spend on the model, and how much
- What we found: a public route sends the caller's text to a paid model.
  - `src/server.js:8`: no sign-in or rate limit.
  - `src/server.js:9`: model `gpt-4o`, no output cap, no budget.
- Check it yourself:
  1. A caller sends `POST /summarize` with a `text` field (`src/server.js:8`).
  2. The body is parsed and nothing checks the caller (`src/server.js:5`).
  3. The text goes straight to the model on your key (`src/server.js:9`). Repeating this repeats the charge.
  - Command: `grep -niE "max_tokens|max_completion|limit" src/server.js` (no output)
- Why it matters: a script or a loop can run up the bill. The route is also a free general model for strangers, because the caller writes the whole message.
- Already done well: the key stays on the server. `express.json()` has no options (`src/server.js:5`), so the library's documented default body limit of 100 KB applies to each request (not checked here).
- What to do:
  1. Put the route behind the sign-in of fix 1.
  2. Set a per-caller daily budget and rate limit at the gateway, or in a model gateway that holds the key.
  3. Set a maximum output length on the model call, and a fixed instruction so the route only summarizes.
  4. In OpenAI's project settings, set a usage limit and alert, with a separate key per environment.
  - Effort: small.
- Done when: a signed-out call is refused and a caller over budget is refused before the model is called.
- Rule: [Uncapped AI spend](https://codata-audit-service.codata-io.app/rules/A8.html)

### 3. 🔴 Watch the service from outside
- What we found: looked in `src/server.js`, `package.json` and `Dockerfile`: no health route, error tracker, alert or healthcheck.
- Check it yourself:
  1. A model call fails: an API error, a missing key, or a body with no `text` (`src/server.js:9`).
  2. The async handler has no error handling (`src/server.js:8-11`), and `package.json:1` pins Express 4, which does not catch a rejected promise.
  3. On Node 22 (`Dockerfile:1`) an unhandled rejection ends the process by default.
  4. No restart or alert is defined (`Dockerfile:4`). A restart policy may exist at the host, which could not be told.
  - Command: `grep -rniE "health|sentry|uncaught|catch" src Dockerfile package.json` (no output)
- Why it matters: one bad request can take the whole service down, and a user is the first to tell you.
- What to do:
  1. Add a health route that reads the database.
  2. Point an outside uptime check at it that messages you.
  3. Add error tracking with alerts.
  4. Set the host to restart the container on exit, and fix the unhandled error (see "Seen in passing").
  - Effort: small.
- Done when: stopping a test copy sends you an alert within minutes.
- Rule: [Nothing watches from outside](https://codata-audit-service.codata-io.app/rules/A12.html)

### 4. 🔴 Keep the database on durable, backed-up storage
- What we found: all notes live in one SQLite file, with no volume, backup or restore steps in the repository.
  - `src/server.js:2`: `./notes.db`, on the server's own disk.
  - `Dockerfile:1-4`: no volume and no working directory, so the file sits inside the container's filesystem.
- Check it yourself:
  1. A deploy builds a new image and replaces the container (`Dockerfile:2-4`).
  2. The new process opens `./notes.db` (`src/server.js:2`).
  3. It gets the new container's file, empty or whatever was copied in at build, unless your host mounts storage there. That setting is not in the repository.
  - Command: `grep -niE "volume|backup|litestream" Dockerfile package.json src/server.js` (no output)
- Why it matters: a redeploy or a lost disk can erase every note, and a second instance would have different data.
- What to do:
  1. Before the next deploy, check where `notes.db` is on the running host and copy it off with SQLite's backup command.
  2. Move it to a persistent volume, in its own directory.
  3. Replicate it continuously to object storage (Litestream), or move to managed Postgres with point-in-time recovery.
  4. Restore to a separate machine, write down the steps and the date, and repeat each quarter.
  - Effort: medium.
- Done when: a redeploy keeps the notes, and a dated restore rehearsal is recorded.
- Rule: [State on one machine](https://codata-audit-service.codata-io.app/rules/A1.html), [Restore never proven](https://codata-audit-service.codata-io.app/rules/A2.html)

### 5. 🟠 Index notes by owner
- What we found: reads filter by `owner` (`src/server.js:7`) and the table has only its primary key (`src/server.js:6`).
- Why it matters: each read scans every note, and the synchronous driver holds up other requests meanwhile.
- Already done well: the filter is a single column, so one index covers it.
- What to do: add an index on `notes(owner)` through a versioned migration applied at deploy, since `create table if not exists` never alters an existing table. Effort: small.
- Done when: `explain query plan` for the read shows the index.
- Rule: [Queries without indexes](https://codata-audit-service.codata-io.app/rules/D3.html)

### 6. 🟠 Build, test and roll back deploys in CI
- What we found: the image uses a moving `node:22` tag and installs without a lockfile.
  - `Dockerfile:1` and `Dockerfile:3`.
  - Looked in the three tracked files: no CI, tests, healthcheck, rollback step, `.dockerignore` or `.gitignore`.
- Why it matters: a rebuild can pull different code, and no step stops a bad one. `COPY . .` (`Dockerfile:2`) also bakes into the image whatever sits in the folder, such as `.git`, a local `.env` or `notes.db`.
- Already done well: the Node major version is fixed, and each dependency is held to a major version (`package.json:1`).
- What to do:
  1. Commit a lockfile and use `npm ci`.
  2. Add `.dockerignore` and `.gitignore` for `.env`, `*.db` and `node_modules`.
  3. Pin the base image by digest.
  4. In CI, run tests, build a tagged image, deploy it, check health, and keep the last good tag.
  - Effort: medium.
- Done when: one command returns to the previous image.
- Rule: [Deploy in place](https://codata-audit-service.codata-io.app/rules/A9.html)

### 7. 🟠 Decide how spending is noticed and cut
- What we found: the repository records no model usage and defines no budget, alert, off switch or order of what to cut.
  - `src/server.js:10`: only the message is kept; usage is dropped.
  - `src/server.js:8`: no budget per caller, and no switch to turn the route off.
- Why it matters: between a loop or an abuser and the first person who notices, the charges run.
- What to do:
  1. Set a budget with email alerts in OpenAI's billing settings and at your host.
  2. Add an environment setting that turns summarizing off while notes stay readable.
  3. Write down that reading notes stays up and summarizing is cut first.
  4. Log usage per call (fix 8).
  - Effort: small.
- Done when: a test alert reaches you, and the switch has been tried.
- Rule: [Spend seen only on the invoice](https://codata-audit-service.codata-io.app/rules/C7.html)

### 8. 🟠 Record what each summary costs
- What we found: `src/server.js:10` returns the message and drops the token usage from the `gpt-4o` call at `src/server.js:9`.
- What to do: log model, tokens and caller for each call. Then try `gpt-4o-mini` on real texts and keep it if the quality holds. Effort: small.
- Done when: you can state the average cost of one summary.
- Rule: [AI billed per token, unmeasured](https://codata-audit-service.codata-io.app/rules/C6.html)

## To check
Whether the host takes snapshots of the disk that holds `notes.db`: looked in `Dockerfile` and `package.json`; the answer is in your host's settings. [Restore never proven](https://codata-audit-service.codata-io.app/rules/A2.html)  
Whether port 3000 is open to the internet: looked in `Dockerfile` and `src/server.js:12`; the answer is in your host or firewall settings. [Access rules in many places](https://codata-audit-service.codata-io.app/rules/D6.html)

## What it has already cost
The history is one commit (`git: f43e4ec Notes app`) and there are no earlier sessions about this repository, so there is nothing to count.

## What breaks as it grows

| Limit | Where it is set | When it is reached | What users see |
|-------|-----------------|--------------------|----------------|
| All of an owner's notes returned at once, read synchronously | `src/server.js:7` | Depends on notes per owner and their size | Slow or failed responses, for other users too |

## What it will need next

| Capability | Evidence | On today's stack |
|------------|----------|------------------|
| Sign-in and accounts | an `owner` column with no users (`src/server.js:6-7`) | a sign-in library or vendor, a users table, a session check on each route |
| A way to write notes | a table with a reader and no writer (`src/server.js:6-7`; counted: `grep -ciE "insert|update " src/server.js` = 0) | a write route or an import job; no new vendor |

## The stack

| Part | What is used | Where |
|------|--------------|-------|
| Runtime | Node 22, Express 4 | `Dockerfile:1`, `package.json:1` |
| Database | SQLite file (better-sqlite3) | `src/server.js:2` |
| AI | OpenAI, `gpt-4o` | `src/server.js:9` |
| Hosting | a container image; the host is not shown | `Dockerfile:1-4` |
| Sign-in, email, files, jobs, realtime, payments, monitoring | none found | looked in the three tracked files |

## What is fine
- Schema defined in one place and applied at start (`src/server.js:6`); it has no way to change an existing table (see fix 5).
- No column problem in the one table (`src/server.js:6-7`).
- No relations or uniqueness rules the code depends on, so missing foreign keys change nothing today (`src/server.js:6`).
- One vendor found, OpenAI (`package.json:1`).
- No hand-built platform parts (`src/server.js:1-12`).
- Queries are parameterized (`src/server.js:7`).
- Do not apply: writes across stores (one store), a second user record (no sign-in vendor), jobs and polling (no scheduled work), uploads (no files), webhooks (none), browser-to-database (server only), sign-in pricing, plan steps and per-read billing (no such service), metered run-time work (no job runner or event store).

## Cost
Spending on the model would be noticed on OpenAI's invoice or dashboard; nothing in the repository alerts anyone. The summarize route can be turned off only by changing or stopping the service.

- **Model calls**, billed per token. `gpt-4o`: $2.50 per million input tokens, $1.25 cached input, $10.00 output. `gpt-4o-mini`: $0.15, $0.075, $0.60. Source: https://developers.openai.com/api/docs/pricing, 2026-12-23.
- No bill is worked out. You would need: summaries a month, and average input and output tokens each.
- Hosting cost could not be told.

## Seen in passing
- `src/server.js:8-11`: no error handling, so a failed or empty request can end the process.

## Could not tell
- Monthly active users, and monthly infrastructure and model spend (you).
- How you would learn today that spending had doubled, and what you would turn off first (you).
- Where it runs, whether it is public, whether storage is mounted or snapshotted, and the restart policy (your host).
- Budgets and usage limits set at OpenAI (its dashboard).
- Whether environments have separate databases and keys, and where a schema change is tried first (you).
- How the OpenAI key is stored and rotated (your host).
- How notes get into the table; this may be only part of the system (you).
