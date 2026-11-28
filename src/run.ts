// One digest run: fetch → summarize → post. Meant to be run once a day (see .github/workflows/daily.yml).
import { createClient } from "@1claw/sdk";
import { resolveVault, readSecret } from "./vault.ts";
import { githubActivity, topStories } from "./sources.ts";
import { buildPrompt, postToDiscord, summarize } from "./digest.ts";

const apiKey = process.env.ONECLAW_AGENT_API_KEY;
const user = process.env.DIGEST_GITHUB_USER;
if (!apiKey) throw new Error("Set ONECLAW_AGENT_API_KEY (see .env.example).");
if (!user) throw new Error("Set DIGEST_GITHUB_USER (see .env.example).");

const [activity, stories] = await Promise.all([
  githubActivity(user, new Date(Date.now() - 24 * 3600_000)),
  topStories(10),
]);

// 1Claw: the token exchange happens once; each secret is read right before it is used.
const client = createClient({ baseUrl: process.env.ONECLAW_BASE_URL ?? "https://api.1claw.co", apiKey });
const vaultId = await resolveVault(client);
const digest = await summarize(await readSecret(client, vaultId, process.env.GEMINI_KEY_PATH ?? "digest/gemini-api-key"), buildPrompt(user, activity, stories));
await postToDiscord(await readSecret(client, vaultId, process.env.WEBHOOK_PATH ?? "digest/webhook-url"), digest);
console.log(`Posted digest: ${activity.length} GitHub events, ${stories.length} HN stories, ${digest.length} chars.`);
