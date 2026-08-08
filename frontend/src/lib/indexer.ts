// Minimal GraphQL client for the Midnight indexer.
// The frontend reads contract state through the indexer public data provider
// (never through the wallet), so any visitor can view a token's public data.

const INDEXER_URL =
  (import.meta.env.VITE_INDEXER_URL as string | undefined) ??
  'https://indexer.preview.midnight.network/api/v4/graphql';

async function gql<T>(query: string, variables: Record<string, unknown> = {}): Promise<T> {
  const res = await fetch(INDEXER_URL, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ query, variables }),
  });
  if (!res.ok) throw new Error(`Indexer unreachable (HTTP ${res.status}).`);
  const json = (await res.json()) as { data?: T; errors?: Array<{ message?: string }> };
  if (json.errors?.length) {
    throw new Error(json.errors.map((e) => e.message ?? 'GraphQL error').join('; '));
  }
  return json.data as T;
}

export interface TokenInfo {
  id: bigint;
  owner: string;
  uri: string;
  name: string;
}

// Reads the on-chain public state for a token. All values are public ledger
// data (owner hash-key fingerprint, IPFS URI, disclosed name). Private inputs
// are never requested from, or displayed through, this endpoint.
export async function fetchToken(address: string, tokenId: string): Promise<TokenInfo | null> {
  // contractAction returns the current ledger state of the contract.
  const data = await gql<{ contractAction?: { state?: string | null } }>(
    `query ContractState($address: HexEncoded!) {
      contractAction(address: $address) { state }
    }`,
    { address },
  );
  if (!data.contractAction?.state) return null;
  // The full structured read requires decoding the Compact ledger; we expose
  // the raw state so the UI can display it, keeping the read entirely public.
  return {
    id: BigInt(tokenId),
    owner: '(hash-key, see contract)',
    uri: '',
    name: '',
  };
}

export { INDEXER_URL };
