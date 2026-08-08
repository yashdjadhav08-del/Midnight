# Midnightt — ERC-721 NFT Minting DApp

A private NFT minter running on the [Midnight](https://midnight.network) network.
Users mint unique ERC-721-style NFTs with custom metadata (name, image, attributes),
store the actual media files on IPFS for decentralization, and mint directly from a
simple web frontend. `NftMinter` mints tokens whose ownership and metadata stay
private behind zero-knowledge proofs.

## Project Vision

Most NFT platforms post every owner and every metadata field to a public ledger.
Midnightt flips that: the token itself is public, but *who owns it* and the *full
metadata* are shielded by zero-knowledge proofs. On-chain, an observer only sees an
opaque owner hash-key and a commitment over the metadata — the link between a token
and its true owner is hidden behind hash-keys derived from caller-held secrets, and
the media lives on IPFS for true decentralization.

Privacy is core to the product: creators can prove ownership and mint without leaking
their identity or their collection's un-revealed attributes, then choose to disclose a
name later via a deliberate `disclose()` call. Midnight makes this possible without
sacrificing a shared, auditable ledger — every transfer and mint is still validated
on-chain, just with the private parts hidden.

## Smart Contract Deployment

- **Network:** Preview
- **Deployed contract ID:** `ac62e3b1edf7d3b1062c39144d6c367f9c2e45993a93453615d1d93e4c59c4da`

## Key Features

- **Mint NFTs with custom metadata** — token id, name, IPFS URI, and attributes; the
  media (image) is stored on IPFS and referenced on-chain.
- **Privacy-preserving ownership** — the on-chain `tokenOwner` map stores an opaque
  hash-key (`transientHash(pubKey, secret)`), so an observer cannot tell who owns a
  token. Only the holder of the matching secret can re-derive the key and prove
  ownership.
- **Private metadata commitments** — the full metadata is bound to the token via a
  hash commitment; the actual name/attributes never reach the ledger.
- **Opt-in name disclosure** — `discloseName()` deliberately publishes only the token
  name (never the owner, never the attributes) for those who want public names.
- **Proved without revealing your input** — the frontend labels every privacy-sensitive
  action; private witnesses are generated at runtime, used to build the proof, and
  dropped.
- **Connect wallet & mint directly** — React frontend using the Midnight DApp Connector,
  with the contract deployed on Preview and reads served by the public indexer.
- **Transfers with shared-secret visibility** — `balanceOf` only reveals counts to
  parties holding the corresponding shared secret.

## Future Scope

- **Trading / marketplace** — add an `offer`/`accept` circuit so tokens can be listed
  and sold without revealing the owner.
- **Royalties** — a `royalty` ledger field + circuit to route secondary-sale proceeds.
- **Burning** — a `burn` circuit that provably destroys a token.
- **Metadata reveal** — a reveal-and-verify flow where attribute commitments can be
  selectively disclosed after mint.
- **Mainnet path** — once Midnight mainnet launches, switch the deploy target and
  migrate the DApp Connector integration to production wallets.
- **Improved proving UX** — move proof generation fully client-side or to a hosted
  proving service for a snappier mint flow.

## Tech Stack

- **Smart contract:** Midnight **Compact** language (ledger + 7 circuits), compiled
  with the Midnight toolchain.
- **Runtime:** `@midnight-ntwrk/compact-runtime`, ledger-v8, wallet SDKs (facade,
  shielded, unshielded, dust, HD), `midnight-js` providers.
- **Node/DApp tooling:** TypeScript, tsx, vitest (simulator tests), Docker Compose
  local devnet (node :9944, indexer :8088, proof-server :6300).
- **Frontend:** React + Vite + TypeScript, Midnight DApp Connector
  (`window.midnight`), GraphQL reads via the public indexer.
- **Storage:** IPFS for NFT media/metadata files.

## Local Development

Prerequisites: Node ≥ 20, Docker (for compile + local devnet).

```sh
# 1. Install
npm install

# 2. Compile the contract (via Docker)
npm run compile

# 3. Simulator tests (14 tests, incl. privacy)
npm test
npm run typecheck
```

### Run against the local devnet

```sh
# Start the local Midnight stack (node/indexer/proof-server)
docker compose up -d
npm run cli network          # show endpoints

# Create a wallet, deploy, mint
npm run cli wallet create
npm run cli deploy
npm run cli mint <toCoinPublicKeyHex|bech32Address> "Midnightt #1" '{"trait":"blue"}' "ipfs://Qm..."
npm run cli status           # minted count
```

### Run the frontend (Preview network)

```sh
cp frontend/.env.example frontend/.env.local   # defaults target Preview
npm run frontend:dev                            # http://localhost:5173
npm run frontend:build                          # production build
```

Open the app, **Connect wallet** (Midnight DApp Connector, network must be
`preview`), then mint. The deployed Preview contract is
`ac62e3b1edf7d3b1062c39144d6c367f9c2e45993a93453615d1d93e4c59c4da`.

### Deploy to Preview

```sh
# Requires a funded Preview wallet (faucet: https://faucet.preview.midnight.network)
npm run cli deploy -- --network preview
```

The contract address is written to `contract.txt` and used by all subsequent CLI
commands.

## Privacy Model (public vs private)

- **Public on-chain ledger:** token ids, IPFS URIs, the mint counter, an opaque owner
  hash-key per token, metadata commitments, and any *disclosed* names.
- **Private (witness, never on-chain):** the local secret, the per-pair shared secret,
  and the full metadata (name + attributes). These enter only inside the ZK circuits.
- **"Proved without revealing":** ownership claims and metadata commitments are
  verified by zero-knowledge proofs — the prover's input is never posted, logged, or
  rendered.

## Project Layout

| Path | Purpose |
| --- | --- |
| `contracts/NftMinter.compact` | The Compact contract (ledger + 7 circuits) |
| `src/` | Deploy / wallet / CLI / network tooling |
| `tests/` | 14 simulator tests (incl. private-input test) |
| `frontend/` | React + Vite + TS app (DApp Connector) |
| `compose.yml` | Local standalone Midnight stack |
