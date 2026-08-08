# Midnightt

A private NFT minter running on [Midnight](https://midnight.network) as a
compact (unshielded) contract. `NftMinter` mints ERC-721-style tokens whose
ownership, metadata URIs, and disclosed names live on the contract **ledger**
(public), while the link between a token and its true owner is hidden behind
hash-keys derived from caller-held secrets.

## What's here

| Path | Purpose |
| --- | --- |
| `contracts/NftMinter.compact` | The Compact contract (ledger + 7 circuits) |
| `managed/nft-minter/` | Compiled contract + ZK circuit assets (generated, gitignored) |
| `src/witnesses.ts` | Private-state shape and witness implementations |
| `src/metadata.ts` | Shared metadata/secret helpers |
| `src/network.ts` | Network config (standalone stack endpoints) |
| `src/wallet.ts` | Wallet build/restore + midnight-js provider bridge |
| `src/setup.ts` | midnight-js provider wiring (`configureProviders`) |
| `src/deploy.ts` | Deploy / join / mint / transfer / disclose + ledger reads |
| `src/cli.ts` | Command-line interface |
| `tests/NftMinterSimulator.ts` | Headless contract simulator (real runtime, no node) |
| `tests/NftMinter.test.ts` | 13 simulator tests |
| `frontend/` | "Add to Home Screen" proof-of-mint web app |
| `compose.yml` | Local standalone Midnight stack |

## Contract & privacy model

The contract is a simple NFT registry:

- `mint(to, ipfsCid)` — mints a token, committing a hash of the caller's
  metadata to `metadataCommitments` and recording the owner under a hash-key.
- `transfer(to, tokenId)` — moves ownership (must be the current owner).
- `discloseName(tokenId)` — publishes the token's name to the public `tokenNames` map.
- Read circuits `ownerOf`, `tokenUri`, `tokenName`, `balanceOf`.

The owner hash-key is `generateHashKey(pubKey, secret)`. When minting to
yourself the secret is your local secret; when minting to someone else it is
the caller's *shared* secret. Only a party holding the matching secret can
re-derive a hash-key, so:

- ownership of tokens you minted to **yourself** is provable by you;
- ownership of tokens you minted to **someone else** is only visible to a
  party who also holds the same shared secret (this is by design — `balanceOf`
  for a third party returns 0).

## Prerequisites

- Node.js ≥ 20 (tested on 22)
- Docker (for the local network and for compiling the contract)

## Install & compile

```sh
npm install
npm run compile        # compiles contracts/NftMinter.compact → managed/ via docker
```

## Simulator tests

Run the contract headlessly against the real compiled runtime (no node,
no proofs):

```sh
npm test               # 13 tests
npm run typecheck
```

## Local network (standalone stack)

```sh
docker compose up -d
npm run cli network    # show endpoints
```

This runs `midnight-node` (9944), `indexer-standalone` (8088) and
`proof-server` (6300). The `node` service is a pre-funded dev node, so the
wallet below can be funded by the genesis account.

## CLI

Everything is driven by a wallet seed stored in `seed.txt` (gitignored).

```sh
# 1. Create a wallet (prints a seed to save; wait for sync & funds)
npm run cli wallet create

# 2. Deploy the contract
npm run cli deploy

# 3. Mint an NFT
npm run cli mint <toCoinPublicKeyHex|bech32Address> "Midnightt #1" '{"trait":"blue"}' "ipfs://Qm..."

# 4. Inspect
npm run cli status                    # minted count
npm run cli owner 0                   # owner hash of token #0
npm run cli name 0                    # published name (after disclose)
npm run cli balance <ownerKey>        # token balance for an owner

# Transfers / disclosure
npm run cli transfer <toKey> 0
npm run cli disclose 0

# Other wallet commands
npm run cli wallet restore <seed>     # restore an existing wallet
npm run cli wallet summary            # show addresses + balances
```

Operations default to the contract address stored in `contract.txt` (written
by `deploy`/`join`). Pass `--address <addr>` to target another instance.

The full command list is available via `npm run cli` with no arguments.

### Recipient addresses

`mint`/`transfer`/`balance` accept either:

- a 64-char hex coin public key (from `npm run cli wallet summary`), or
- a bech32 shielded address.

## Frontend (proof-of-mint PWA)

```sh
npm run frontend:dev      # vite dev server
npm run frontend:build    # production build
```

The app lets you claim a minted token by pasting a token id and proof data,
then installs it as a home-screen app (PWA). See `frontend/` for details.

## Project layout notes

- `managed/` is gitignored; it is produced by `npm run compile`.
- The private-state store (`nft-minter-private-state-*`), `seed.txt`,
  `contract.txt` and `logs/` are local-only.
