// Opt-in live check: ONECLAW_SMOKE=1 npm run smoke. Uses about 3 1Claw API calls. Never prints secret values.
import { test } from "node:test";
import assert from "node:assert/strict";
import { createClient } from "@1claw/sdk";
import { readSecret, resolveVault } from "../src/vault.ts";

test("live: agent can read both digest secrets from 1Claw", { skip: process.env.ONECLAW_SMOKE !== "1" }, async () => {
  const client = createClient({ baseUrl: process.env.ONECLAW_BASE_URL ?? "https://api.1claw.co", apiKey: process.env.ONECLAW_AGENT_API_KEY });
  const vaultId = await resolveVault(client);
  const key = await readSecret(client, vaultId, process.env.GEMINI_KEY_PATH ?? "digest/gemini-api-key");
  const hook = await readSecret(client, vaultId, process.env.WEBHOOK_PATH ?? "digest/webhook-url");
  assert.ok(key.length > 20, "Gemini key looks too short");
  assert.match(hook, /^https:\/\/(discord|discordapp)\.com\/api\/webhooks\//, "webhook secret is not a Discord webhook URL");
  console.log(`OK: both secrets fetched (${key.length} and ${hook.length} chars, values hidden)`);
});
