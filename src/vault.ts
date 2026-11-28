import { createClient } from "@1claw/sdk";

type Client = Pick<ReturnType<typeof createClient>, "vault" | "secrets">;

// Uses ONECLAW_VAULT_ID if set, else the first vault this agent can see (costs one extra API call).
export async function resolveVault(client: Client, vaultId = process.env.ONECLAW_VAULT_ID): Promise<string> {
  if (vaultId) return vaultId;
  const { data, error, meta } = await client.vault.list();
  if (error) fail("list vaults", "", error, meta?.status);
  const id = data?.vaults[0]?.id;
  if (!id) throw new Error("1Claw: this agent can see no vault. Set ONECLAW_VAULT_ID or check the agent's vault_ids.");
  return id;
}

// Reads one secret just in time. Never log the return value.
export async function readSecret(client: Client, vaultId: string, path: string): Promise<string> {
  const { data, error, meta } = await client.secrets.get(vaultId, path);
  if (error) fail(`read ${path}`, path, error, meta?.status);
  if (!data?.value) throw new Error(`1Claw: secret ${path} is empty.`);
  return data.value;
}

function fail(what: string, path: string, error: { message: string; detail?: string }, status?: number): never {
  const hint =
    status === 402 ? " Quota or payment required: check `1claw billing usage`. Not retrying." :
    status === 403 ? ` No policy grants this agent read on ${path || "this vault"}.` :
    status === 404 ? ` Store it with: 1claw secret set ${path}` : "";
  throw new Error(`1Claw: could not ${what} (${status ?? "?"}): ${error.detail ?? error.message}.${hint}`);
}
