# morning-ping ☀️

A daily Discord digest: your public GitHub activity from the last 24 hours plus the top Hacker News stories, summarized by Gemini and posted to a channel through a webhook.

**Both the LLM API key and the webhook URL live in a [1Claw](https://1claw.co) vault.** The only credential stored in GitHub is a scoped 1Claw agent key. The bot fetches each secret just in time, right before it uses it. No secret is ever written to a `.env` file, a log or the repo.

![demo](docs/demo.gif)

![A morning-ping digest posted in Discord](docs/screenshot.png)

## Why I built this

_Build log #01._

- **Goal:** A morning digest of my GitHub activity and the HN top 10, posted to Discord by a cron job, with no Gemini key or webhook URL in the repo or CI.
- **Snag:** Some Gemini models hang instead of returning an error, so the job just sat there.
- **Fix:** The job reads both secrets from a 1Claw vault right before it uses them, and the model call has a timeout.
- **What I learned:** A scheduled job needs a timeout on every LLM call, not only on the network.

## How 1Claw is used

| Feature | File | 1Claw endpoint / tool |
|---|---|---|
| Agent auth (scoped `ocv_` key → short-lived JWT, exchanged once per run) | `src/run.ts` | `POST /v1/auth/agent-token` (via `@1claw/sdk` `createClient`) |
| Vault discovery when `ONECLAW_VAULT_ID` is unset | `src/vault.ts` `resolveVault` | `GET /v1/vaults` |
| Just-in-time read of the Gemini API key | `src/vault.ts` `readSecret`, `src/run.ts` | `GET /v1/vaults/:id/secrets/digest/gemini-api-key` |
| Just-in-time read of the Discord webhook URL | `src/vault.ts` `readSecret`, `src/run.ts` | `GET /v1/vaults/:id/secrets/digest/webhook-url` |
| Deny-by-default path policy: the agent can only read `digest/**` | setup step 3 below | `POST /v1/vaults/:id/policies` (`1claw policy create`) |
| Clear errors on 402 (quota: stop, no retry), 403 (no policy) and 404 (missing secret) | `src/vault.ts` `fail` | RFC 7807 `detail` |
| Your editor's agent can reach the vault too | setup step 1 below | `@1claw/mcp` via `npx @1claw/cli setup` |

```
GitHub Actions cron ──► run.ts ──► GitHub events + HN (public, no keys)
                           │
                           ├─► 1Claw: digest/gemini-api-key ──► Gemini generateContent
                           └─► 1Claw: digest/webhook-url    ──► Discord webhook
```

## Setup

You need Node 22.18 or later, a 1Claw account (the free tier is enough), a Gemini API key (free from [aistudio.google.com](https://aistudio.google.com/apikey)) and a Discord server where you can manage webhooks.

1. **Connect your editor's agent to 1Claw:**
   ```bash
   npx @1claw/cli login
   npx @1claw/cli setup
   ```
2. **Create a Discord webhook:** go to Channel settings → Integrations → Webhooks → New Webhook → Copy Webhook URL.
3. **Create a vault, the two secrets, and a scoped agent.** You can use the dashboard at https://1claw.co instead of the CLI.
   ```bash
   npx @1claw/cli vault create morning-ping
   npx @1claw/cli secret set digest/gemini-api-key --vault <vault-id> --stdin   # paste the key, Enter, Ctrl-D
   npx @1claw/cli secret set digest/webhook-url --vault <vault-id> --stdin      # paste the URL, Enter, Ctrl-D
   npx @1claw/cli agent create morning-ping --token-ttl 300 --vault-ids <vault-id>
   npx @1claw/cli policy create --vault <vault-id> --agent <agent-id> --path 'digest/**' --permissions read
   ```
   Copy the `ocv_…` agent key; it is shown once. Check the exact flags with `npx @1claw/cli <command> --help`.
4. **Run it locally:**
   ```bash
   cp .env.example .env      # fill in ONECLAW_AGENT_API_KEY, ONECLAW_VAULT_ID, DIGEST_GITHUB_USER
   npm install
   npm test                  # mocked, no network
   ONECLAW_SMOKE=1 npm run smoke   # one live check that the agent can read both secrets
   npm start                 # posts today's digest
   ```
5. **Schedule it daily.** In the GitHub repo, go to Settings → Secrets and variables → Actions:
   - Secret `ONECLAW_AGENT_API_KEY`
   - Variable `ONECLAW_VAULT_ID`
   - Optional variable `DIGEST_GITHUB_USER` (defaults to the repo owner)

   `.github/workflows/daily.yml` runs at 07:00 UTC every day. Use *Run workflow* to trigger it by hand.

## Budget

Each run makes about 3 1Claw API calls: the token exchange plus 2 secret reads, or 4 without `ONECLAW_VAULT_ID`. That is about 90 calls a month. Check your limit with `npx @1claw/cli billing usage`. If it is tight, change the cron to weekdays (`0 7 * * 1-5`). A 402 stops the run and is never retried.

## Safety

- The GitHub activity, HN titles and LLM output are all treated as untrusted. The prompt marks the data as non-instructions, the webhook post disables every mention (`allowed_mentions: { parse: [] }`, so no `@everyone`), and messages are capped at Discord's 2,000 characters.
- The webhook secret must match `https://discord.com/api/webhooks/<id>/<token>`, so a tampered value can't send the digest anywhere else. Error messages never contain the URL.
- The Gemini key is sent in the `x-goog-api-key` header, never in the URL.

## License

MIT
