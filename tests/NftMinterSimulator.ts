import { createHash } from 'node:crypto';
import {
  createCircuitContext,
  createConstructorContext,
  sampleContractAddress,
  type CircuitContext,
  type EncodedCoinPublicKey,
} from '@midnight-ntwrk/compact-runtime';
import { Contract, ledger, type Ledger } from '../managed/nft-minter/contract/index.js';
import {
  NftMinterWitnesses,
  createNftMinterPrivateState,
  type NftMinterPrivateState,
} from '../src/witnesses.js';

/**
 * Simulates the NftMinter contract headlessly using the real compiled
 * Contract runtime (no node, no proofs). Mirrors the pattern from the
 * midnightntwrk/example-counter simulator.
 */

export type NftMinterMetadata = {
  name: Uint8Array;
  attributes: Uint8Array;
};

const utf8Encoder = new TextEncoder();

/** Pads (or truncates) `bytes` to exactly `length` bytes. */
export function padBytes(bytes: Uint8Array, length: number): Uint8Array {
  const result = new Uint8Array(length);
  result.set(bytes.subarray(0, Math.min(bytes.length, length)));
  return result;
}

export function metadataFromText(name: string, attributes: string): NftMinterMetadata {
  return {
    name: padBytes(utf8Encoder.encode(name), 64),
    attributes: padBytes(utf8Encoder.encode(attributes), 128),
  };
}

export function ipfsCidFromText(cid: string): Uint8Array {
  return padBytes(utf8Encoder.encode(cid), 64);
}

/** Deterministic 32-byte secret derived from an identity string. */
function secretFromSeed(seed: string): Uint8Array {
  return new Uint8Array(createHash('sha256').update(`midnightt:${seed}`).digest());
}

/**
 * A per-identity "pairwise" shared secret. The owner hash-key of a token
 * minted/given to someone else is generateHashKey(otherPub.bytes, myShared),
 * so only a party holding the same shared secret can re-derive it. This
 * mirrors the privacy model of the official example-nft-zk: balance checks
 * only reveal counts for counterparties you share a secret with.
 */
function sharedSecretFromSeed(seed: string): Uint8Array {
  return secretFromSeed(`${seed}:shared`);
}

export class NftMinterSimulator {
  readonly contract: Contract<NftMinterPrivateState>;
  readonly localSecret: Uint8Array;
  readonly sharedSecret: Uint8Array;
  readonly ownPublicKey: EncodedCoinPublicKey;
  circuitContext: CircuitContext<NftMinterPrivateState>;

  private constructor(
    seed: string,
    private readonly metadata: NftMinterMetadata,
  ) {
    this.contract = new Contract<NftMinterPrivateState>(NftMinterWitnesses);
    this.localSecret = secretFromSeed(seed);
    this.sharedSecret = sharedSecretFromSeed(seed);
    this.ownPublicKey = { bytes: secretFromSeed(seed) };
    const privateState = createNftMinterPrivateState(this.localSecret, this.sharedSecret, metadata);
    const { currentPrivateState, currentContractState, currentZswapLocalState } =
      this.contract.initialState(createConstructorContext(privateState, this.ownPublicKey));
    this.ownPublicKey = currentZswapLocalState.coinPublicKey;
    this.circuitContext = createCircuitContext(
      sampleContractAddress(),
      currentZswapLocalState,
      currentContractState,
      currentPrivateState,
    );
  }

  static create(seed = '0'.repeat(64), metadata = metadataFromText('Midnightt #1', '{}')): NftMinterSimulator {
    return new NftMinterSimulator(seed, metadata);
  }

  getLedger(): Ledger {
    return ledger(this.circuitContext.currentQueryContext.state);
  }

  mint(to: EncodedCoinPublicKey, ipfsCid: Uint8Array): bigint {
    this.circuitContext = this.contract.impureCircuits.mint(this.circuitContext, to, ipfsCid).context;
    return this.getLedger().nextTokenId - 1n;
  }

  discloseName(tokenId: bigint): void {
    this.circuitContext = this.contract.impureCircuits.discloseName(this.circuitContext, tokenId).context;
  }

  transfer(to: EncodedCoinPublicKey, tokenId: bigint): void {
    this.circuitContext = this.contract.impureCircuits.transfer(this.circuitContext, to, tokenId).context;
  }

  ownerOf(tokenId: bigint): bigint {
    return this.contract.circuits.ownerOf(this.circuitContext, tokenId).result;
  }

  tokenUri(tokenId: bigint): Uint8Array {
    return this.contract.circuits.tokenUri(this.circuitContext, tokenId).result;
  }

  tokenName(tokenId: bigint): Uint8Array {
    return this.contract.circuits.tokenName(this.circuitContext, tokenId).result;
  }

  balanceOf(owner: EncodedCoinPublicKey): bigint {
    return this.contract.circuits.balanceOf(this.circuitContext, owner).result;
  }
}
