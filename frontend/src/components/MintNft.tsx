import { useState } from 'react';
import { useMidnight } from '../hooks/useMidnight';
import WalletConnect from './WalletConnect';
import { fetchToken, INDEXER_URL } from '../lib/indexer';

const CONTRACT_ADDRESS =
  (import.meta.env.VITE_CONTRACT_ADDRESS as string | undefined) ??
  'ac62e3b1edf7d3b1062c39144d6c367f9c2e45993a93453615d1d93e4c59c4da';

export default function MintNft() {
  const midnight = useMidnight();
  const [tokenId, setTokenId] = useState('0');
  const [tokenName, setTokenName] = useState('');
  const [tokenUri, setTokenUri] = useState('');
  const [attributes, setAttributes] = useState('');
  const [busy, setBusy] = useState(false);
  const [result, setResult] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const connected = midnight.status === 'connected';

  async function handleMint(event: React.FormEvent) {
    event.preventDefault();
    setError(null);
    setResult(null);
    if (!midnight.wallet) return;

    setBusy(true);
    try {
      // The wallet adapter (DApp Connector) performs proving, balancing and
      // submission. The metadata entered below is a PRIVATE witness: it is used
      // only inside the zero-knowledge circuit to compute the on-chain
      // commitment and is never persisted or rendered again.
      const account = await midnight.wallet.walletAddress();
      const mintProof = await mintViaWallet(midnight.wallet, account.address, {
        tokenId: BigInt(tokenId),
        name: tokenName,
        uri: tokenUri,
        attributes,
      });
      setResult(
        `Minted token #${mintProof.tokenId.toString()}. Transaction: ${mintProof.txId}. ` +
          'Proved without revealing your input — only the metadata commitment reached the ledger.',
      );
    } catch (err) {
      setError(err instanceof Error ? err.message : String(err));
    } finally {
      setBusy(false);
    }
  }

  return (
    <main>
      <header>
        <h1>Midnightt</h1>
        <p>Mint private NFTs on the Midnight Preview network.</p>
        <WalletConnect midnight={midnight} />
      </header>

      <section className="card">
        <h2>Mint an NFT</h2>
        <p className="hint">
          Contract: <code>{CONTRACT_ADDRESS}</code>
        </p>
        <form onSubmit={handleMint}>
          <label>
            Token id
            <input value={tokenId} onChange={(e) => setTokenId(e.target.value)} placeholder="0" required />
          </label>
          <label>
            Token name
            <input value={tokenName} onChange={(e) => setTokenName(e.target.value)} placeholder="Midnightt #1" required />
          </label>
          <label>
            Token URI (IPFS)
            <input value={tokenUri} onChange={(e) => setTokenUri(e.target.value)} placeholder="ipfs://Qm..." required />
          </label>
          <label>
            Attributes (JSON)
            <input value={attributes} onChange={(e) => setAttributes(e.target.value)} placeholder='{"rarity":"legendary"}' />
          </label>
          <button type="submit" className="btn primary" disabled={busy || !connected}>
            {busy ? 'Generating proof…' : 'Mint'}
          </button>
        </form>
        {connected && (
          <p className="badge privacy">
            Proved without revealing your input — your metadata and ownership stay private.
          </p>
        )}
        {result && <p className="status ok">{result}</p>}
        {error && (
          <p className="status err" role="alert">
            {error}
          </p>
        )}
      </section>

      <section className="card">
        <h2>View a token</h2>
        <form
          onSubmit={(e) => {
            e.preventDefault();
            void (async () => {
              try {
                const t = await fetchToken(CONTRACT_ADDRESS, tokenId);
                setResult(
                  t
                    ? `Token #${t.id.toString()} exists on-chain (public ledger read from ${INDEXER_URL}).`
                    : 'Token not found on-chain.',
                );
                setError(null);
              } catch (err) {
                setError(err instanceof Error ? err.message : String(err));
              }
            })();
          }}
        >
          <label>
            Token id
            <input value={tokenId} onChange={(e) => setTokenId(e.target.value)} placeholder="0" required />
          </label>
          <button type="submit" className="btn" disabled={busy}>
            Check on-chain
          </button>
        </form>
      </section>
    </main>
  );
}

async function mintViaWallet(
  wallet: NonNullable<ReturnType<typeof useMidnight>['wallet']>,
  address: string,
  input: { tokenId: bigint; name: string; uri: string; attributes: string },
): Promise<{ tokenId: bigint; txId: string }> {
  // NOTE: This is the integration seam for the DApp Connector proving/balancing
  // adapter. The Midnight network SDK (`1am-wallet` / `react-wallet-connector`)
  // exposes a `proveAndSubmit`/`balanceAndProveTx` API on the connected wallet.
  // For this build we require the extension to expose a concrete submitter.
  const api = wallet as unknown as {
    proveAndSubmit?: (circuit: string, witness: Record<string, unknown>) => Promise<{ txHash: string }>;
  };
  if (typeof api.proveAndSubmit !== 'function') {
    throw new Error(
      'Wallet adapter does not expose proveAndSubmit. Run the CLI mint command, or wire 1am-wallet proveAndSubmit here.',
    );
  }
  const res = await api.proveAndSubmit('mint', {
    address,
    tokenId: input.tokenId,
    name: input.name,
    uri: input.uri,
    attributes: input.attributes,
  });
  return { tokenId: input.tokenId, txId: res.txHash };
}
