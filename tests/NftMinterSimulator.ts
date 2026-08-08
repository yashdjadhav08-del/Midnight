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
import {
  secretFromSeed,
  sharedSecretFromSeed,
  padBytes,
  metadataFromText,
  ipfsCidFromText,
  type NftMinterMetadata,
} from '../src/metadata.js';

export type { NftMinterMetadata };
export { padBytes, metadataFromText, ipfsCidFromText };

/**
 * Simulates the NftMinter contract headlessly using the real compiled
 * Contract runtime (no node, no proofs). Mirrors the pattern from the
 * midnightntwrk/example-counter simulator.
 */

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
