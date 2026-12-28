# Is your app ready for production?

**Codata Infrastructure Audit** checks your app against 30 production rules for data, architecture and cost,
and tells you what to fix first.

**Start here: https://codata-audit-service.codata-io.app**

## Two ways to run it

1. **In your coding agent.** Get the prompt on the page above (or use
   [`codata-audit-prompt.md`](codata-audit-prompt.md)) and paste it into Claude Code, Cursor or Codex at the
   root of your repository. Your agent reads the code, checks every rule, and writes the reports into
   `codata-audit/`. About fifteen minutes, longer in a very large repository; keep the
   computer awake until it ends. The prompt from the page also gets you a summary; the file here sends
   nothing.
2. **Scan a public GitHub repo.** Give the page the repository's address. Claude runs the same audit in a
   sandbox and shows the brief on the page when it is done.

## What you get

| File | For | What it holds |
| --- | --- | --- |
| `audit-brief.md` | people | A three-minute read: the biggest risk and cost, and the fix list in order of urgency |
| `audit.md` | your coding agent | One card per fix: evidence with `file:line`, steps, and how to know it is done |
| `fingerprint.json` | your summary | Your stack as vendor names, and the result of each rule. No names, paths, hosts or code |

Every fix is high, medium or low, points at a file and line (or says where the agent looked), and links to a page
that says why it matters and how to fix it.

[`example-output/`](example-output/) is a real run on a small made-up app, whose code is in
[`example-output/app/`](example-output/app/).

## What it checks

- **Data (8):** schema bloat and drift, missing indexes, integrity kept in app code, writes across stores with
  no transaction, access rules in many places, two user records, one database for every environment.
- **Architecture (14):** state on one machine, unproven restores, jobs in the web process, polling, uploads
  through the server, secrets, fragile webhooks, uncapped AI spend, deploys in place, the browser talking to
  the database, vendor sprawl, no outside monitoring, servers run by hand, platform parts built by hand.
- **Cost (8):** per-user sign-in pricing, metered hosting, the next plan step, per-read billing, fixed
  floors, per-token AI, spend seen only on the invoice, metered work with no limit.

## Privacy

- **Read only.** The agent adds one output folder and changes nothing else. It reads no secret values.
- **Your live system only with your yes.** If a vendor CLI or MCP is connected, the agent asks first.
- **Your code stays on your machine.** With the prompt from the page, your agent sends `fingerprint.json` once, at
  the end, to Codata IO, to create your summary. It tells you at the start and again right before. Say "don't send"
  at any point and nothing is sent. The service refuses any field outside its schema.
- **Your email** links the scan to you, and the team may write to you about it. Product updates come only if you
  tick the box.
- **The prompt in this repository sends nothing** and asks for no email.

## Support

Questions, a report that got something wrong, or a rule you think is missing:
[open an issue](https://github.com/codata-io/infrastructure-audit/issues).
