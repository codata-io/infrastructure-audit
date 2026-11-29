# Is your app ready for production?

**Codata Infrastructure Audit** checks your app against 30 production rules for data, architecture and cost,
and tells you what to fix first.

**Start here: https://codata-audit-service.codata-io.app**

## Two ways to run it

1. **In your coding agent.** Get the prompt on the page above (or use
   [`codata-audit-prompt.md`](codata-audit-prompt.md)) and paste it into Claude Code, Cursor or Codex at the
   root of your repository. Your agent reads the code, checks every rule, and writes the reports into
   `codata-audit/`. About fifteen minutes.
2. **Scan a public GitHub repo.** Give the page the repository's address. Claude runs the same audit in a
   sandbox and shows the brief on the page when it is done.

## What you get

| File | For | What it holds |
| --- | --- | --- |
| `audit-brief.md` | people | A three-minute read: the biggest risk and cost, what to do first, what Codata fixes |
| `audit.md` | your coding agent | One card per recommendation: evidence with `file:line`, steps, and how to know it is done |
| `fingerprint.json` | Codata, only with your yes | Slugs, counts and ranges. No names, paths, hosts or code |

[`example-output/`](example-output/) is a real run on [documenso](https://github.com/documenso/documenso), an
open-source document-signing app.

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
- **One file, your choice.** The only thing about your code that Codata can receive is `fingerprint.json`,
  shown to you before it is sent. Codata's service refuses any field outside its schema.
- **Your email** links your scan to you, so Codata can follow up. Anonymous results (the stack and the
  findings, never names or code) may be shared.

## Fix it with Codata

[Codata](https://codata.io) is a managed cloud for apps built with coding agents. To fix what the audit
found, connect it to your agent and ask it to import the project:

```bash
claude mcp add --transport http codata https://mcp.codata.io/mcp
```

Then: *"Import this project into Codata and fix what codata-audit/audit.md found."*

## Support

Questions, a report that got something wrong, or a rule you think is missing:
[open an issue](https://github.com/codata-io/infrastructure-audit/issues).
