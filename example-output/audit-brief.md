# Infrastructure audit, in brief · 2026-12-23
A read-only audit by Claude Code; the repository only, no live system; no secret values were read; the evidence and the steps for each fix are in `audit.md`.

## In short
> **Risk.** Anyone who can reach the server can read any owner's notes by naming the owner, since no route checks who is calling.  
> **Cost.** Model calls are the only metered cost found, and the public summarize route has no budget, rate limit or output cap.  
> **First.** Put sign-in in front of the service and allow each caller only their own notes.

## Fix list
8 fixes: 4 high, 4 medium, 0 low.

**1. 🔴 High · Put access control in front of every route**  
Require sign-in at a gateway or shared layer, allow each caller only their own notes, and test that in CI. Why: today the owner name in the address is all it takes.  
Where: `src/server.js:7`, `src/server.js:5`  
Rule: [Access rules in many places](https://codata-audit-service.codata-io.app/rules/D6.html)

**2. 🔴 High · Cap who can spend on the model, and how much**  
Require sign-in for summarizing, set a per-caller budget and output cap, and set a usage limit at OpenAI. Why: any caller can run paid requests without end.  
Where: `src/server.js:8`, `src/server.js:9`  
Rule: [Uncapped AI spend](https://codata-audit-service.codata-io.app/rules/A8.html)

**3. 🔴 High · Watch the service from outside**  
Add a health URL, an outside uptime check, error tracking and automatic restart. Why: nothing in the repository would tell you it is down.  
Where: looked in `src/server.js`, `package.json`, `Dockerfile`: no health route, error tracker or alert  
Rule: [Nothing watches from outside](https://codata-audit-service.codata-io.app/rules/A12.html)

**4. 🔴 High · Keep the database on durable, backed-up storage**  
Put the SQLite file on a persistent volume, replicate it continuously to object storage, and rehearse a restore. Why: replacing the container can erase every note.  
Where: `src/server.js:2`, `Dockerfile:1-4`  
Rule: [State on one machine](https://codata-audit-service.codata-io.app/rules/A1.html), [Restore never proven](https://codata-audit-service.codata-io.app/rules/A2.html)

**5. 🟠 Medium · Index notes by owner**  
Add an index on `notes(owner)` as a versioned schema step. Why: each read scans the whole table as it grows.  
Where: `src/server.js:6`, `src/server.js:7`  
Rule: [Queries without indexes](https://codata-audit-service.codata-io.app/rules/D3.html)

**6. 🟠 Medium · Build, test and roll back deploys in CI**  
Commit a lockfile, add `.dockerignore`, build tagged images in CI, check health, and keep the previous tag. Why: two builds of one commit can differ.  
Where: `Dockerfile:1`, `Dockerfile:3`  
Rule: [Deploy in place](https://codata-audit-service.codata-io.app/rules/A9.html)

**7. 🟠 Medium · Decide how spending is noticed and cut**  
Set budget alerts at OpenAI and your host, add a switch that turns summarizing off, and write down what stays up. Why: otherwise the invoice tells you first.  
Where: `src/server.js:9`; looked in all three files: no budget or switch  
Rule: [Spend seen only on the invoice](https://codata-audit-service.codata-io.app/rules/C7.html)

**8. 🟠 Medium · Record what each summary costs**  
Log tokens and model per caller, then compare a cheaper model on your own texts. Why: cost per summary is unknown today.  
Where: `src/server.js:9`, `src/server.js:10`  
Rule: [AI billed per token, unmeasured](https://codata-audit-service.codata-io.app/rules/C6.html)

## To check
Whether the host takes snapshots of the disk that holds `notes.db`: looked in `Dockerfile` and `package.json`; the answer is in your host's settings. [Restore never proven](https://codata-audit-service.codata-io.app/rules/A2.html)  
Whether port 3000 is open to the internet, which decides who can use fixes 1 and 2 against you: looked in `Dockerfile` and `src/server.js:12`; the answer is in your host or firewall settings. [Access rules in many places](https://codata-audit-service.codata-io.app/rules/D6.html)
