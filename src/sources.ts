const HN = "https://hacker-news.firebaseio.com/v0";

export type Story = { title: string; url?: string; score: number; id: number };

export async function topStories(n = 10, fetchFn: typeof fetch = fetch): Promise<Story[]> {
  const ids: number[] = await (await fetchFn(`${HN}/topstories.json`)).json();
  return Promise.all(ids.slice(0, n).map(async (id) => (await fetchFn(`${HN}/item/${id}.json`)).json()));
}

// One line per public GitHub event since `since`. No token needed (60 req/h unauthenticated).
export async function githubActivity(user: string, since: Date, fetchFn: typeof fetch = fetch): Promise<string[]> {
  if (!/^[A-Za-z0-9](?:[A-Za-z0-9-]{0,38})$/.test(user)) throw new Error(`DIGEST_GITHUB_USER "${user}" is not a valid GitHub username.`);
  const res = await fetchFn(`https://api.github.com/users/${user}/events/public?per_page=100`, {
    headers: { accept: "application/vnd.github+json", "user-agent": "morning-ping" },
  });
  if (!res.ok) throw new Error(`GitHub events: HTTP ${res.status}`);
  const events: any[] = await res.json();
  return events.filter((e) => Date.parse(e.created_at) >= since.getTime()).map(describe);
}

function describe(e: any): string {
  const r = e.repo?.name, p = e.payload ?? {};
  switch (e.type) {
    case "PushEvent": {
      const msgs = (p.commits ?? []).map((c: any) => c.message.split("\n")[0]);
      // GitHub dropped commit lists from PushEvent payloads in 2025; keep them when present, else show the branch.
      const ref = String(p.ref ?? "").replace("refs/heads/", "");
      return `pushed to ${r}${ref ? ` (${ref})` : ""}${msgs.length ? `: ${msgs.join("; ")}` : ""}`;
    }
    case "PullRequestEvent": return `${p.action} PR in ${r}: ${p.pull_request?.title ?? ""}`;
    case "IssuesEvent": return `${p.action} issue in ${r}: ${p.issue?.title ?? ""}`;
    case "IssueCommentEvent": return `commented on "${p.issue?.title ?? ""}" in ${r}`;
    case "CreateEvent": return `created ${p.ref_type} ${p.ref ?? ""} in ${r}`.replace(/ +/g, " ");
    case "ReleaseEvent": return `released ${p.release?.tag_name ?? ""} in ${r}`;
    case "WatchEvent": return `starred ${r}`;
    case "ForkEvent": return `forked ${r}`;
    default: return `${String(e.type).replace(/Event$/, "")} in ${r}`;
  }
}
