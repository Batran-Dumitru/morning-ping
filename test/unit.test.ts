// All HTTP is mocked: no 1Claw, Gemini, GitHub or Discord calls.
import { test } from "node:test";
import assert from "node:assert/strict";
import { readSecret, resolveVault } from "../src/vault.ts";
import { githubActivity, topStories } from "../src/sources.ts";
import { buildPrompt, postToDiscord, summarize } from "../src/digest.ts";

const ok = <T>(data: T) => Promise.resolve({ data, error: null, meta: { status: 200 } });
const err = (status: number) => Promise.resolve({ data: null, error: { type: "x", message: "nope" }, meta: { status } });
const res = (body: unknown, status = 200) => ({ ok: status < 300, status, json: async () => body, text: async () => JSON.stringify(body) });

test("vault: pinned id skips discovery, otherwise first visible vault", async () => {
  const client: any = { vault: { list: () => ok({ vaults: [{ id: "v1" }] }) }, secrets: {} };
  assert.equal(await resolveVault(client, "pinned"), "pinned");
  assert.equal(await resolveVault(client, undefined), "v1");
  await assert.rejects(resolveVault({ vault: { list: () => ok({ vaults: [] }) } } as any, undefined), /no vault/);
});

test("vault: reads a secret; 402 stops without retry, 403 names the path", async () => {
  const calls: string[] = [];
  const client: any = { secrets: { get: (v: string, p: string) => { calls.push(`${v}:${p}`); return ok({ value: "k" }); } } };
  assert.equal(await readSecret(client, "v1", "digest/gemini-api-key"), "k");
  assert.deepEqual(calls, ["v1:digest/gemini-api-key"]);
  const mk = (s: number): any => ({ secrets: { get: () => err(s) } });
  await assert.rejects(readSecret(mk(402), "v1", "a"), /Not retrying/);
  await assert.rejects(readSecret(mk(403), "v1", "digest/x"), /No policy grants this agent read on digest\/x/);
});

test("github: keeps only the last 24h and describes events", async () => {
  const now = Date.parse("2026-11-26T08:00:00Z");
  const events = [
    { type: "PushEvent", created_at: "2026-11-26T07:00:00Z", repo: { name: "me/app" }, payload: { ref: "refs/heads/main", commits: [{ message: "fix bug\n\nbody" }] } },
    { type: "PullRequestEvent", created_at: "2026-11-25T20:00:00Z", repo: { name: "me/app" }, payload: { action: "opened", pull_request: { title: "Add X" } } },
    { type: "WatchEvent", created_at: "2026-11-20T00:00:00Z", repo: { name: "old/one" }, payload: {} },
  ];
  let url = "";
  const fake = (async (u: string) => { url = u; return res(events); }) as unknown as typeof fetch;
  const lines = await githubActivity("me", new Date(now - 24 * 3600_000), fake);
  assert.deepEqual(lines, ["pushed to me/app (main): fix bug", "opened PR in me/app: Add X"]);
  assert.match(url, /users\/me\/events\/public/);
  await assert.rejects(githubActivity("../evil", new Date(), fake), /not a valid GitHub username/);
});

test("hn: fetches the top N stories", async () => {
  const fake = (async (u: string) => res(u.endsWith("topstories.json") ? [1, 2, 3] : { id: Number(u.match(/(\d+)\.json/)![1]), title: "T", score: 9 })) as unknown as typeof fetch;
  assert.equal((await topStories(2, fake)).length, 2);
});

test("prompt: includes data, fallback HN link, and the untrusted-data warning", () => {
  const p = buildPrompt("me", [], [{ id: 7, title: "Hi", score: 1 }], new Date("2026-11-26T08:00:00Z"));
  assert.match(p, /2026-11-26/);
  assert.match(p, /news\.ycombinator\.com\/item\?id=7/);
  assert.match(p, /untrusted data/);
});

test("gemini: sends the key in a header and returns the text", async () => {
  let seen: any;
  const fake = (async (u: string, init: any) => { seen = { u, init }; return res({ candidates: [{ content: { parts: [{ text: " hello " }] } }] }); }) as unknown as typeof fetch;
  assert.equal(await summarize("KEY", "p", "m", fake), "hello");
  assert.match(seen.u, /models\/m:generateContent$/);
  assert.equal(seen.init.headers["x-goog-api-key"], "KEY");
  assert.doesNotMatch(seen.u, /KEY/);
  await assert.rejects(summarize("KEY", "p", "m", (async () => res({ error: "bad" }, 400)) as any), /HTTP 400/);
});

test("discord: validates the URL, blocks mentions, caps length, hides URL in errors", async () => {
  const url = "https://discord.com/api/webhooks/123/abc-DEF_9";
  let body: any;
  const fake = (async (_u: string, init: any) => { body = JSON.parse(init.body); return res({}, 204); }) as unknown as typeof fetch;
  await postToDiscord(url, "x".repeat(3000), fake);
  assert.equal(body.content.length, 2000);
  assert.deepEqual(body.allowed_mentions, { parse: [] });
  await assert.rejects(postToDiscord("https://evil.example/hook", "x", fake), /not a Discord webhook/);
  await assert.rejects(postToDiscord(url, "x", (async () => res({}, 404)) as any), (e: Error) => !e.message.includes("abc-DEF_9"));
});
